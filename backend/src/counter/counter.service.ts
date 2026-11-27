import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CounterLineKind,
  CounterSaleStatus,
  CounterTender,
  Prisma,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'crypto';
import { PlanLimitService } from '../billing/plan-limit.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { CheckoutService } from '../commerce/checkout.service';
import { MailService } from '../mail/mail.service';
import { SmsService } from '../notify/sms.service';
import { PrismaService } from '../prisma/prisma.service';
import { TuitionService } from '../tuition/tuition.service';
import {
  CreateCounterSaleDto,
  CreateCounterStudentDto,
  EnrolCounterStudentDto,
  VoidCounterSaleDto,
} from './dto/counter.dto';
import { buildReceiptPdf } from './receipt-pdf';

const TEMP_PASSWORD_LEN = 10;

@Injectable()
export class CounterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tuition: TuitionService,
    private readonly limits: PlanLimitService,
    private readonly mail: MailService,
    private readonly sms: SmsService,
    private readonly checkout: CheckoutService,
  ) {}

  // ---------- Students ----------

  async searchStudents(organisationId: string, q: string) {
    const term = q.trim();
    if (term.length < 2) return [];

    const enrollments = await this.prisma.instituteEnrollment.findMany({
      where: {
        organisationId,
        status: 'active',
        OR: [
          { displayName: { contains: term, mode: 'insensitive' } },
          {
            studentUserId: {
              in: (
                await this.prisma.user.findMany({
                  where: {
                    OR: [
                      { email: { contains: term, mode: 'insensitive' } },
                      { name: { contains: term, mode: 'insensitive' } },
                    ],
                  },
                  select: { id: true },
                  take: 40,
                })
              ).map((u) => u.id),
            },
          },
        ],
      },
      take: 30,
      orderBy: { displayName: 'asc' },
      include: {
        batch: { select: { id: true, name: true } },
      },
    });

    const userIds = [
      ...new Set(
        enrollments
          .map((e) => e.studentUserId)
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: {
        id: true,
        name: true,
        email: true,
        student: { select: { phone: true } },
      },
    });
    const byId = new Map(users.map((u) => [u.id, u]));

    // Also surface platform users matching email who are not yet enrolled here.
    const outsiders = await this.prisma.user.findMany({
      where: {
        email: { contains: term, mode: 'insensitive' },
        id: { notIn: userIds },
        student: { isNot: null },
      },
      select: {
        id: true,
        name: true,
        email: true,
        student: { select: { phone: true } },
      },
      take: 10,
    });

    const fromEnrol = enrollments
      .filter((e) => e.studentUserId)
      .map((e) => {
        const u = byId.get(e.studentUserId!);
        return {
          userId: e.studentUserId!,
          name: u?.name ?? e.displayName,
          email: u?.email ?? null,
          phone: u?.student?.phone ?? null,
          enrollmentId: e.id,
          batchId: e.batchId,
          batchName: e.batch?.name ?? null,
          linked: true,
        };
      });

    const seen = new Set(fromEnrol.map((r) => r.userId));
    const fromOut = outsiders
      .filter((u) => !seen.has(u.id))
      .map((u) => ({
        userId: u.id,
        name: u.name,
        email: u.email,
        phone: u.student?.phone ?? null,
        enrollmentId: null as string | null,
        batchId: null as string | null,
        batchName: null as string | null,
        linked: false,
      }));

    return [...fromEnrol, ...fromOut].slice(0, 40);
  }

  async createOrLinkStudent(dto: CreateCounterStudentDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || null;
    let user = await this.prisma.user.findUnique({ where: { email } });
    let tempPassword: string | null = null;
    let created = false;

    if (!user) {
      tempPassword = randomBytes(TEMP_PASSWORD_LEN)
        .toString('base64url')
        .slice(0, TEMP_PASSWORD_LEN);
      const passwordHash = await bcrypt.hash(tempPassword, 10);
      user = await this.prisma.user.create({
        data: {
          email,
          name: dto.name.trim(),
          passwordHash,
          student: {
            create: {
              school: dto.school,
              stream: dto.stream,
              examYear: dto.examYear,
              phone,
            },
          },
        },
      });
      created = true;
      void this.mail.counterWelcome(user.email, user.name, tempPassword);
    } else {
      const profile = await this.prisma.studentProfile.findUnique({
        where: { userId: user.id },
      });
      if (!profile) {
        await this.prisma.studentProfile.create({
          data: {
            userId: user.id,
            school: dto.school,
            stream: dto.stream,
            examYear: dto.examYear,
            phone,
          },
        });
      } else if (phone && phone !== profile.phone) {
        await this.prisma.studentProfile.update({
          where: { userId: user.id },
          data: { phone },
        });
      }
    }

    const savedPhone =
      (
        await this.prisma.studentProfile.findUnique({
          where: { userId: user.id },
          select: { phone: true },
        })
      )?.phone ?? null;

    return {
      userId: user.id,
      name: user.name,
      email: user.email,
      phone: savedPhone,
      created,
      temporaryPassword: tempPassword,
    };
  }

  async enrolStudent(
    studentUserId: string,
    dto: EnrolCounterStudentDto,
  ) {
    const batch = await this.prisma.batch.findUnique({
      where: { id: dto.batchId },
    });
    if (!batch || batch.organisationId !== dto.organisationId) {
      throw new BadRequestException('Batch not found for organisation');
    }
    if (batch.archivedAt) {
      throw new BadRequestException('Cannot enrol into an archived course');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: studentUserId },
      select: { id: true, name: true },
    });
    if (!user) throw new NotFoundException('Student not found');

    const existing = await this.prisma.instituteEnrollment.findFirst({
      where: { batchId: dto.batchId, studentUserId },
    });
    if (existing?.status === 'active') {
      return {
        enrollmentId: existing.id,
        batchId: dto.batchId,
        alreadyEnrolled: true,
      };
    }
    if (existing) {
      await this.prisma.instituteEnrollment.update({
        where: { id: existing.id },
        data: { status: 'active' },
      });
      return {
        enrollmentId: existing.id,
        batchId: dto.batchId,
        alreadyEnrolled: false,
      };
    }

    await this.limits.assertCanEnrollStudent(dto.organisationId);
    const row = await this.prisma.instituteEnrollment.create({
      data: {
        organisationId: dto.organisationId,
        batchId: dto.batchId,
        studentUserId,
        displayName: user.name,
      },
    });
    return {
      enrollmentId: row.id,
      batchId: dto.batchId,
      alreadyEnrolled: false,
    };
  }

  async listBatches(organisationId: string) {
    return this.prisma.batch.findMany({
      where: { organisationId, archivedAt: null },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        programme: true,
        joinCode: true,
      },
    });
  }

  async listFeePlans(organisationId: string) {
    return this.prisma.tuitionFeePlan.findMany({
      where: { organisationId, active: true },
      orderBy: { name: 'asc' },
    });
  }

  async listPublishedSeminars(organisationId: string) {
    const rows = await this.prisma.seminar.findMany({
      where: {
        organisationId,
        status: 'PUBLISHED',
        startsAt: { gte: new Date(Date.now() - 6 * 60 * 60 * 1000) },
      },
      orderBy: { startsAt: 'asc' },
      take: 40,
      select: {
        id: true,
        title: true,
        subject: true,
        venue: true,
        startsAt: true,
        ticketTypes: {
          select: {
            id: true,
            name: true,
            priceLkr: true,
            capacity: true,
            sold: true,
          },
        },
      },
    });
    return rows.map((s) => ({
      id: s.id,
      title: s.title,
      subject: s.subject,
      venue: s.venue,
      startsAt: s.startsAt.toISOString(),
      ticketTypes: s.ticketTypes.map((t) => ({
        id: t.id,
        name: t.name,
        priceLkr: t.priceLkr,
        capacity: t.capacity,
        sold: t.sold,
        available: Math.max(0, t.capacity - t.sold),
      })),
    }));
  }

  // ---------- Sales ----------

  async createSale(cashier: AuthUser, dto: CreateCounterSaleDto) {
    const existing = await this.prisma.counterSale.findUnique({
      where: {
        organisationId_clientSaleId: {
          organisationId: dto.organisationId,
          clientSaleId: dto.clientSaleId,
        },
      },
      include: { lines: true },
    });
    if (existing) return this.mapSale(existing);

    const hasTuition = Boolean(dto.tuition);
    const seminarLines = dto.seminars ?? [];
    if (!hasTuition && seminarLines.length === 0) {
      throw new BadRequestException('Add a fee plan and/or seminar tickets');
    }
    if (seminarLines.length > 0 && dto.tender !== CounterTender.CASH) {
      throw new BadRequestException('Seminar tickets at the counter require cash tender');
    }
    if (dto.tender === CounterTender.BANK_SLIP && !dto.slipReference?.trim()) {
      throw new BadRequestException('Bank slip reference is required');
    }

    const student = await this.prisma.user.findUnique({
      where: { id: dto.studentUserId },
      select: { id: true, name: true, email: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    const lineCreates: {
      kind: CounterLineKind;
      refId: string;
      description: string;
      qty: number;
      unitPriceLkr: number;
      amountLkr: number;
    }[] = [];
    let totalLkr = 0;

    if (dto.tuition) {
      const enrollment = await this.prisma.instituteEnrollment.findFirst({
        where: {
          id: dto.tuition.enrollmentId,
          organisationId: dto.organisationId,
          studentUserId: dto.studentUserId,
          status: 'active',
        },
      });
      if (!enrollment) {
        throw new BadRequestException('Active enrolment required for tuition');
      }

      const plan = await this.prisma.tuitionFeePlan.findFirst({
        where: {
          id: dto.tuition.feePlanId,
          organisationId: dto.organisationId,
          active: true,
        },
      });
      if (!plan) throw new BadRequestException('Fee plan not found');

      const amountLkr = dto.tuition.amountLkr ?? plan.amountLkr;
      if (amountLkr < 1) throw new BadRequestException('Amount must be at least 1');

      const invoice = await this.tuition.createInvoice({
        organisationId: dto.organisationId,
        enrollmentId: enrollment.id,
        feePlanId: plan.id,
        title: plan.name,
        amountLkr,
      });

      if (dto.tender === CounterTender.CASH) {
        await this.tuition.recordCash(invoice.id, cashier.userId, {
          organisationId: dto.organisationId,
          amountLkr,
          note: dto.note,
        });
      } else {
        await this.tuition.recordSlip(invoice.id, cashier.userId, {
          organisationId: dto.organisationId,
          amountLkr,
          slipReference: dto.slipReference!.trim(),
          note: dto.note,
        });
      }

      lineCreates.push({
        kind: CounterLineKind.TUITION,
        refId: invoice.id,
        description: plan.name,
        qty: 1,
        unitPriceLkr: amountLkr,
        amountLkr,
      });
      totalLkr += amountLkr;
    }

    if (seminarLines.length > 0) {
      const walkUp = await this.checkout.counterWalkUpCash({
        organisationId: dto.organisationId,
        studentUserId: student.id,
        buyerName: student.name,
        buyerEmail: student.email,
        lines: seminarLines.map((l) => ({
          ticketTypeId: l.ticketTypeId,
          quantity: l.qty,
        })),
      });
      for (const l of walkUp.lines) {
        lineCreates.push({
          kind: CounterLineKind.SEMINAR_TICKET,
          refId: l.ticketTypeId,
          description: l.description,
          qty: l.qty,
          unitPriceLkr: l.unitPriceLkr,
          amountLkr: l.amountLkr,
        });
        totalLkr += l.amountLkr;
      }
    }

    const receiptNumber = await this.nextReceiptNumber(dto.organisationId);
    const sale = await this.prisma.counterSale.create({
      data: {
        organisationId: dto.organisationId,
        receiptNumber,
        studentUserId: student.id,
        cashierUserId: cashier.userId,
        status:
          dto.tender === CounterTender.CASH
            ? CounterSaleStatus.COMPLETED
            : CounterSaleStatus.PENDING,
        tender: dto.tender,
        totalLkr,
        paidLkr: dto.tender === CounterTender.CASH ? totalLkr : 0,
        clientSaleId: dto.clientSaleId,
        slipReference: dto.slipReference?.trim(),
        note: dto.note,
        lines: { create: lineCreates },
      },
      include: { lines: true },
    });

    const org = await this.prisma.organisation.findUnique({
      where: { id: dto.organisationId },
      select: { name: true },
    });
    const orgName = org?.name ?? 'Institute';
    void this.mail.counterReceipt({
      to: student.email,
      studentName: student.name,
      orgName,
      receiptNumber: sale.receiptNumber,
      totalLkr: sale.totalLkr,
      tender: sale.tender,
      lines: lineCreates.map((l) => ({
        description: l.description,
        amountLkr: l.amountLkr,
      })),
      pending: sale.status === CounterSaleStatus.PENDING,
    });
    this.sms.counterReceiptSms({
      to: dto.smsTo,
      orgName,
      receiptNumber: sale.receiptNumber,
      totalLkr: sale.totalLkr,
      tender: sale.tender,
    });

    await this.prisma.counterAuditEvent.create({
      data: {
        organisationId: dto.organisationId,
        actorUserId: cashier.userId,
        action: 'SALE_CREATED',
        saleId: sale.id,
        receiptNumber: sale.receiptNumber,
        payload: {
          tender: sale.tender,
          totalLkr: sale.totalLkr,
          status: sale.status,
          lineKinds: lineCreates.map((l) => l.kind),
        },
      },
    });

    return this.mapSale(sale);
  }

  async listAudit(organisationId: string, limit = 50) {
    const rows = await this.prisma.counterAuditEvent.findMany({
      where: { organisationId },
      orderBy: { createdAt: 'desc' },
      take: Math.min(Math.max(limit, 1), 200),
    });
    return rows.map((r) => ({
      id: r.id,
      action: r.action,
      saleId: r.saleId,
      receiptNumber: r.receiptNumber,
      actorUserId: r.actorUserId,
      payload: r.payload,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async dailyReport(organisationId: string, dayIso?: string) {
    const day = dayIso ? new Date(dayIso) : new Date();
    if (Number.isNaN(day.getTime())) {
      throw new BadRequestException('Invalid date');
    }
    const start = new Date(day);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);

    const sales = await this.prisma.counterSale.findMany({
      where: {
        organisationId,
        createdAt: { gte: start, lt: end },
      },
      include: { lines: true },
      orderBy: { createdAt: 'asc' },
    });

    const completed = sales.filter((s) => s.status === CounterSaleStatus.COMPLETED);
    const pending = sales.filter((s) => s.status === CounterSaleStatus.PENDING);
    const voided = sales.filter((s) => s.status === CounterSaleStatus.VOID);

    const sum = (rows: typeof sales) =>
      rows.reduce((n, s) => n + s.totalLkr, 0);

    return {
      day: start.toISOString().slice(0, 10),
      organisationId,
      counts: {
        completed: completed.length,
        pending: pending.length,
        voided: voided.length,
        total: sales.length,
      },
      totalsLkr: {
        completed: sum(completed),
        pending: sum(pending),
        voided: sum(voided),
        cashCompleted: sum(
          completed.filter((s) => s.tender === CounterTender.CASH),
        ),
        slipPending: sum(pending),
      },
      sales: sales.map((s) => this.mapSale(s)),
    };
  }

  /** Student portal: non-void counter receipts (Paid / Awaiting slip). */
  async listReceiptsForStudent(studentUserId: string) {
    const rows = await this.prisma.counterSale.findMany({
      where: {
        studentUserId,
        status: { in: [CounterSaleStatus.COMPLETED, CounterSaleStatus.PENDING] },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { lines: true },
    });
    const orgIds = [...new Set(rows.map((r) => r.organisationId))];
    const orgs = await this.prisma.organisation.findMany({
      where: { id: { in: orgIds } },
      select: { id: true, name: true },
    });
    const orgById = new Map(orgs.map((o) => [o.id, o.name]));
    return rows.map((r) => ({
      ...this.mapSale(r),
      organisationName: orgById.get(r.organisationId) ?? 'Institute',
      displayStatus:
        r.status === CounterSaleStatus.COMPLETED
          ? 'Paid'
          : r.status === CounterSaleStatus.PENDING
            ? 'Awaiting slip'
            : r.status,
    }));
  }

  async getReceiptForStudent(studentUserId: string, saleId: string) {
    const sale = await this.prisma.counterSale.findFirst({
      where: {
        id: saleId,
        studentUserId,
        status: { in: [CounterSaleStatus.COMPLETED, CounterSaleStatus.PENDING] },
      },
      include: { lines: true },
    });
    if (!sale) return null;
    const org = await this.prisma.organisation.findUnique({
      where: { id: sale.organisationId },
      select: { name: true },
    });
    return {
      ...this.mapSale(sale),
      organisationName: org?.name ?? 'Institute',
      displayStatus:
        sale.status === CounterSaleStatus.COMPLETED
          ? 'Paid'
          : 'Awaiting slip',
    };
  }

  async listSales(
    organisationId: string,
    opts: { cashierUserId?: string; limit?: number } = {},
  ) {
    const rows = await this.prisma.counterSale.findMany({
      where: {
        organisationId,
        ...(opts.cashierUserId ? { cashierUserId: opts.cashierUserId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: opts.limit ?? 50,
      include: { lines: true },
    });
    const userIds = [
      ...new Set(rows.flatMap((r) => [r.studentUserId, r.cashierUserId])),
    ];
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return rows.map((r) => ({
      ...this.mapSale(r),
      studentName: byId.get(r.studentUserId)?.name ?? 'Student',
      studentEmail: byId.get(r.studentUserId)?.email ?? null,
      cashierName: byId.get(r.cashierUserId)?.name ?? 'Cashier',
    }));
  }

  async getSale(organisationId: string, saleId: string) {
    const sale = await this.prisma.counterSale.findFirst({
      where: { id: saleId, organisationId },
      include: { lines: true },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    const [student, cashier, org] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: sale.studentUserId },
        select: { name: true, email: true },
      }),
      this.prisma.user.findUnique({
        where: { id: sale.cashierUserId },
        select: { name: true },
      }),
      this.prisma.organisation.findUnique({
        where: { id: organisationId },
        select: { name: true },
      }),
    ]);
    return {
      ...this.mapSale(sale),
      studentName: student?.name ?? 'Student',
      studentEmail: student?.email ?? null,
      cashierName: cashier?.name ?? 'Cashier',
      organisationName: org?.name ?? 'Institute',
    };
  }

  /** PDF bytes for staff receipt download (FR-C33). */
  async receiptPdfForOrg(organisationId: string, saleId: string): Promise<{
    filename: string;
    buffer: Buffer;
  }> {
    const sale = await this.getSale(organisationId, saleId);
    return {
      filename: `${sale.receiptNumber}.pdf`,
      buffer: buildReceiptPdf({
        orgName: sale.organisationName ?? 'Institute',
        receiptNumber: sale.receiptNumber,
        studentName: sale.studentName ?? 'Student',
        studentEmail: sale.studentEmail,
        cashierName: sale.cashierName,
        tender: sale.tender,
        status: sale.status,
        createdAt: sale.createdAt,
        lines: sale.lines.map((l) => ({
          description: l.description,
          qty: l.qty,
          amountLkr: l.amountLkr,
        })),
        totalLkr: sale.totalLkr,
      }),
    };
  }

  /** PDF bytes for the owning student. */
  async receiptPdfForStudent(studentUserId: string, saleId: string): Promise<{
    filename: string;
    buffer: Buffer;
  } | null> {
    const sale = await this.getReceiptForStudent(studentUserId, saleId);
    if (!sale) return null;
    return {
      filename: `${sale.receiptNumber}.pdf`,
      buffer: buildReceiptPdf({
        orgName: sale.organisationName ?? 'Institute',
        receiptNumber: sale.receiptNumber,
        studentName: 'Student',
        tender: sale.tender,
        status: sale.displayStatus ?? sale.status,
        createdAt: sale.createdAt,
        lines: sale.lines.map((l) => ({
          description: l.description,
          qty: l.qty,
          amountLkr: l.amountLkr,
        })),
        totalLkr: sale.totalLkr,
      }),
    };
  }

  async voidSale(
    actor: AuthUser,
    saleId: string,
    dto: VoidCounterSaleDto,
  ) {
    const sale = await this.prisma.counterSale.findFirst({
      where: { id: saleId, organisationId: dto.organisationId },
    });
    if (!sale) throw new NotFoundException('Sale not found');
    if (sale.status === CounterSaleStatus.VOID) {
      throw new ConflictException('Sale already voided');
    }
    // M1: void header only (tuition ledger stays; owner reconciles manually).
    const updated = await this.prisma.counterSale.update({
      where: { id: saleId },
      data: {
        status: CounterSaleStatus.VOID,
        voidedAt: new Date(),
        voidReason: dto.reason,
        voidedByUserId: actor.userId,
      },
      include: { lines: true },
    });
    await this.prisma.counterAuditEvent.create({
      data: {
        organisationId: dto.organisationId,
        actorUserId: actor.userId,
        action: 'SALE_VOIDED',
        saleId: updated.id,
        receiptNumber: updated.receiptNumber,
        payload: { reason: dto.reason },
      },
    });
    return this.mapSale(updated);
  }

  private async nextReceiptNumber(organisationId: string) {
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    for (let i = 0; i < 8; i++) {
      const n = await this.prisma.counterSale.count({
        where: {
          organisationId,
          createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
      });
      const candidate = `C-${day}-${String(n + 1 + i).padStart(4, '0')}`;
      const clash = await this.prisma.counterSale.findUnique({
        where: {
          organisationId_receiptNumber: { organisationId, receiptNumber: candidate },
        },
      });
      if (!clash) return candidate;
    }
    return `C-${day}-${randomBytes(3).toString('hex').toUpperCase()}`;
  }

  private mapSale(
    sale: Prisma.CounterSaleGetPayload<{ include: { lines: true } }>,
  ) {
    return {
      id: sale.id,
      organisationId: sale.organisationId,
      receiptNumber: sale.receiptNumber,
      studentUserId: sale.studentUserId,
      cashierUserId: sale.cashierUserId,
      status: sale.status,
      tender: sale.tender,
      totalLkr: sale.totalLkr,
      paidLkr: sale.paidLkr,
      clientSaleId: sale.clientSaleId,
      slipReference: sale.slipReference,
      note: sale.note,
      createdAt: sale.createdAt.toISOString(),
      voidedAt: sale.voidedAt?.toISOString() ?? null,
      voidReason: sale.voidReason,
      lines: sale.lines.map((l) => ({
        id: l.id,
        kind: l.kind,
        refId: l.refId,
        description: l.description,
        qty: l.qty,
        unitPriceLkr: l.unitPriceLkr,
        amountLkr: l.amountLkr,
      })),
    };
  }
}
