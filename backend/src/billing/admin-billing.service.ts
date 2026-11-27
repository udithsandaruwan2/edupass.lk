import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CommerceOrderStatus,
  CommercePaymentMethod,
  FeeLineStatus,
  OrderSource,
  Prisma,
  RefundStatus,
  SeminarStatus,
  StaffRole,
  TicketLifecycle,
} from '@prisma/client';
import { randomBytes } from 'crypto';
import { CheckoutService } from '../commerce/checkout.service';
import { PlatformSettingsService } from '../prisma/platform-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdminCompTicketDto,
  PatchAdminSeminarDto,
  UpsertAnnouncementDto,
  UpsertBannerDto,
  UpsertCategoryDto,
  UpsertFaqDto,
} from './dto/admin-cms.dto';
import {
  AssignSubscriptionDto,
  PatchOrganisationDto,
  PatchUserDto,
  UpdateSettingsDto,
  UpdatePlanDto,
  UpsertPlanDto,
} from './dto/billing.dto';

function mapPlan(p: {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceLkr: number;
  billingPeriod: string;
  maxBatches: number | null;
  maxStudents: number | null;
  maxStaff: number | null;
  maxSeminarsPerMonth: number | null;
  instituteEnabled: boolean;
  seminarsEnabled: boolean;
  ticketCommissionPercent: Prisma.Decimal | null;
  isPublic: boolean;
  sortOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
    priceLkr: p.priceLkr,
    billingPeriod: p.billingPeriod,
    maxBatches: p.maxBatches,
    maxStudents: p.maxStudents,
    maxStaff: p.maxStaff,
    maxSeminarsPerMonth: p.maxSeminarsPerMonth,
    instituteEnabled: p.instituteEnabled,
    seminarsEnabled: p.seminarsEnabled,
    ticketCommissionPercent:
      p.ticketCommissionPercent != null
        ? Number(p.ticketCommissionPercent)
        : null,
    isPublic: p.isPublic,
    sortOrder: p.sortOrder,
    active: p.active,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function mapSettings(s: {
  ticketCommissionPercent: Prisma.Decimal;
  payhereEnabled: boolean;
  platformName: string;
  supportEmail: string;
  maxTicketsPerOrder: number;
  requireOrganiserApproval: boolean;
  maintenanceMode: boolean;
  updatedAt: Date;
}) {
  return {
    ticketCommissionPercent: Number(s.ticketCommissionPercent),
    payhereEnabled: s.payhereEnabled,
    platformName: s.platformName,
    supportEmail: s.supportEmail,
    maxTicketsPerOrder: s.maxTicketsPerOrder,
    requireOrganiserApproval: s.requireOrganiserApproval,
    maintenanceMode: s.maintenanceMode,
    updatedAt: s.updatedAt.toISOString(),
  };
}

@Injectable()
export class AdminBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly checkout: CheckoutService,
    private readonly settings: PlatformSettingsService,
  ) {}

  listPlans() {
    return this.prisma.subscriptionPlan
      .findMany({ orderBy: { sortOrder: 'asc' } })
      .then((rows) => rows.map(mapPlan));
  }

  private async assertPlanCodeFree(code: string) {
    const dup = await this.prisma.subscriptionPlan.findUnique({ where: { code } });
    if (dup) throw new ConflictException(`Plan code "${code}" already exists`);
  }

  async createPlan(dto: UpsertPlanDto) {
    await this.assertPlanCodeFree(dto.code);
    const row = await this.prisma.subscriptionPlan.create({
      data: {
        code: dto.code,
        name: dto.name,
        description: dto.description,
        priceLkr: dto.priceLkr,
        billingPeriod: dto.billingPeriod,
        maxBatches: dto.maxBatches ?? null,
        maxStudents: dto.maxStudents ?? null,
        maxStaff: dto.maxStaff ?? null,
        maxSeminarsPerMonth: dto.maxSeminarsPerMonth ?? null,
        instituteEnabled: dto.instituteEnabled ?? true,
        seminarsEnabled: dto.seminarsEnabled ?? true,
        ticketCommissionPercent: dto.ticketCommissionPercent ?? null,
        isPublic: dto.isPublic ?? true,
        sortOrder: dto.sortOrder ?? 0,
        active: dto.active ?? true,
      },
    });
    return mapPlan(row);
  }

  async updatePlan(id: string, dto: UpdatePlanDto) {
    const existing = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Plan not found');
    if (dto.code !== undefined && dto.code !== existing.code) {
      await this.assertPlanCodeFree(dto.code);
    }
    const row = await this.prisma.subscriptionPlan.update({
      where: { id },
      data: {
        ...(dto.code !== undefined ? { code: dto.code } : {}),
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.priceLkr !== undefined ? { priceLkr: dto.priceLkr } : {}),
        ...(dto.billingPeriod !== undefined
          ? { billingPeriod: dto.billingPeriod }
          : {}),
        ...(dto.maxBatches !== undefined ? { maxBatches: dto.maxBatches } : {}),
        ...(dto.maxStudents !== undefined
          ? { maxStudents: dto.maxStudents }
          : {}),
        ...(dto.maxStaff !== undefined ? { maxStaff: dto.maxStaff } : {}),
        ...(dto.maxSeminarsPerMonth !== undefined
          ? { maxSeminarsPerMonth: dto.maxSeminarsPerMonth }
          : {}),
        ...(dto.instituteEnabled !== undefined
          ? { instituteEnabled: dto.instituteEnabled }
          : {}),
        ...(dto.seminarsEnabled !== undefined
          ? { seminarsEnabled: dto.seminarsEnabled }
          : {}),
        ...(dto.ticketCommissionPercent !== undefined
          ? { ticketCommissionPercent: dto.ticketCommissionPercent }
          : {}),
        ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
      },
    });
    return mapPlan(row);
  }

  async getSettings() {
    return mapSettings(await this.settings.get());
  }

  async updateSettings(dto: UpdateSettingsDto) {
    const data = {
      ticketCommissionPercent: dto.ticketCommissionPercent,
      payhereEnabled: dto.payhereEnabled,
      platformName: dto.platformName?.trim(),
      supportEmail: dto.supportEmail?.trim().toLowerCase(),
      maxTicketsPerOrder: dto.maxTicketsPerOrder,
      requireOrganiserApproval: dto.requireOrganiserApproval,
      maintenanceMode: dto.maintenanceMode,
    };
    const s = await this.prisma.platformSettings.upsert({
      where: { id: 'default' },
      update: data,
      create: { id: 'default', ...data },
    });
    return mapSettings(s);
  }

  async deletePlan(id: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { id },
      include: { _count: { select: { subscriptions: true, platformInvoices: true } } },
    });
    if (!plan) throw new NotFoundException('Plan not found');
    if (plan._count.subscriptions || plan._count.platformInvoices) {
      throw new ConflictException(
        'Plan is in use; deactivate it instead of deleting',
      );
    }
    await this.prisma.subscriptionPlan.delete({ where: { id } });
    return { ok: true };
  }

  async patchOrganisation(id: string, dto: PatchOrganisationDto) {
    const org = await this.prisma.organisation.findUnique({ where: { id } });
    if (!org) throw new NotFoundException('Organisation not found');
    const updated = await this.prisma.organisation.update({
      where: { id },
      data: { ...(dto.status !== undefined ? { status: dto.status } : {}) },
    });
    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      type: updated.type,
      status: updated.status,
    };
  }

  async assignSubscription(organisationId: string, dto: AssignSubscriptionDto) {
    const [org, plan] = await Promise.all([
      this.prisma.organisation.findUnique({ where: { id: organisationId } }),
      this.prisma.subscriptionPlan.findUnique({ where: { id: dto.planId } }),
    ]);
    if (!org) throw new NotFoundException('Organisation not found');
    if (!plan) throw new NotFoundException('Plan not found');

    const existing = await this.prisma.organisationSubscription.findFirst({
      where: { organisationId },
      orderBy: { createdAt: 'desc' },
    });
    const sub = existing
      ? await this.prisma.organisationSubscription.update({
          where: { id: existing.id },
          data: {
            planId: dto.planId,
            status: dto.status ?? 'ACTIVE',
          },
          include: { plan: true },
        })
      : await this.prisma.organisationSubscription.create({
          data: {
            organisationId,
            planId: dto.planId,
            status: dto.status ?? 'ACTIVE',
          },
          include: { plan: true },
        });

    return {
      id: sub.id,
      organisationId: sub.organisationId,
      status: sub.status,
      plan: mapPlan(sub.plan),
    };
  }

  async listPlatformFees() {
    const rows = await this.prisma.platformFeeLine.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { organisation: { select: { id: true, name: true, slug: true } } },
    });
    const active = rows.filter((r) => r.status === 'ACTIVE');
    const voided = rows.filter((r) => r.status === 'VOID');
    return {
      summary: {
        activeFeeLkr: active.reduce((n, r) => n + r.feeAmountLkr, 0),
        voidedFeeLkr: voided.reduce((n, r) => n + r.feeAmountLkr, 0),
        activeTicketSubtotalLkr: active.reduce((n, r) => n + r.ticketSubtotalLkr, 0),
        lineCount: rows.length,
        activeCount: active.length,
      },
      lines: rows.map((r) => ({
        id: r.id,
        orderId: r.orderId,
        organisationId: r.organisationId,
        organisationName: r.organisation.name,
        organisationSlug: r.organisation.slug,
        commissionPercent: Number(r.commissionPercent),
        ticketSubtotalLkr: r.ticketSubtotalLkr,
        feeAmountLkr: r.feeAmountLkr,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  async listSubscriptionInvoices() {
    const rows = await this.prisma.platformInvoice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      include: { plan: true, organisation: true },
    });
    return rows.map((r) => ({
      id: r.id,
      organisationId: r.organisationId,
      organisationName: r.organisation.name,
      planCode: r.plan.code,
      amountLkr: r.amountLkr,
      status: r.status,
      slipReference: r.slipReference,
      paidAt: r.paidAt?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async reviewPlatformInvoice(
    id: string,
    action: 'approve' | 'reject',
    reason?: string,
  ) {
    const invoice = await this.prisma.platformInvoice.findUnique({
      where: { id },
      include: { plan: true },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');

    if (action === 'reject') {
      return this.prisma.platformInvoice.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionReason: reason ?? 'Rejected by admin',
        },
      });
    }

    return this.prisma.$transaction(async (tx) => {
      const paid = await tx.platformInvoice.update({
        where: { id },
        data: { status: 'PAID', paidAt: new Date() },
      });
      const existing = await tx.organisationSubscription.findFirst({
        where: { organisationId: invoice.organisationId },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        await tx.organisationSubscription.update({
          where: { id: existing.id },
          data: { planId: invoice.planId, status: 'ACTIVE' },
        });
      } else {
        await tx.organisationSubscription.create({
          data: {
            organisationId: invoice.organisationId,
            planId: invoice.planId,
            status: 'ACTIVE',
          },
        });
      }
      return paid;
    });
  }

  listUsers() {
    return this.prisma.user
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          email: true,
          name: true,
          globalRole: true,
          isPlatformAdmin: true,
          suspendedAt: true,
          createdAt: true,
          student: {
            select: {
              school: true,
              district: true,
              stream: true,
              examYear: true,
            },
          },
          memberships: {
            select: {
              role: true,
              organisation: { select: { id: true, name: true, slug: true } },
            },
          },
          _count: { select: { orders: true, tickets: true } },
        },
      })
      .then((rows) =>
        rows.map((u) => ({
          id: u.id,
          email: u.email,
          name: u.name,
          globalRole: u.globalRole,
          isPlatformAdmin: u.isPlatformAdmin,
          suspended: u.suspendedAt != null,
          createdAt: u.createdAt.toISOString(),
          student: u.student,
          memberships: u.memberships.map((m) => ({
            role: m.role,
            organisationId: m.organisation.id,
            organisationName: m.organisation.name,
            organisationSlug: m.organisation.slug,
          })),
          orderCount: u._count.orders,
          ticketCount: u._count.tickets,
          kind: u.isPlatformAdmin
            ? 'ADMIN'
            : u.memberships.length
              ? 'STAFF'
              : u.student
                ? 'STUDENT'
                : 'USER',
        })),
      );
  }

  async patchUser(id: string, dto: PatchUserDto, actingAdminId: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    if (dto.suspended && (user.isPlatformAdmin || user.id === actingAdminId)) {
      throw new BadRequestException('Platform admins cannot be suspended');
    }
    await this.prisma.user.update({
      where: { id },
      data: { suspendedAt: dto.suspended ? new Date() : null },
    });
    return this.getUser(id);
  }

  async getUser(id: string) {
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        name: true,
        globalRole: true,
        isPlatformAdmin: true,
        suspendedAt: true,
        createdAt: true,
        student: true,
        memberships: {
          select: {
            role: true,
            organisation: {
              select: {
                id: true,
                name: true,
                slug: true,
                type: true,
                status: true,
              },
            },
          },
        },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            status: true,
            totalLkr: true,
            source: true,
            createdAt: true,
            organisation: { select: { name: true } },
          },
        },
        tickets: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            code: true,
            status: true,
            holderName: true,
            seminarId: true,
            createdAt: true,
            seminar: { select: { title: true, slug: true } },
            order: { select: { source: true } },
          },
        },
      },
    });
    if (!u) throw new NotFoundException('User not found');
    return {
      id: u.id,
      email: u.email,
      name: u.name,
      globalRole: u.globalRole,
      isPlatformAdmin: u.isPlatformAdmin,
      suspended: u.suspendedAt != null,
      createdAt: u.createdAt.toISOString(),
      student: u.student
        ? {
            school: u.student.school,
            district: u.student.district,
            stream: u.student.stream,
            examYear: u.student.examYear,
          }
        : null,
      memberships: u.memberships.map((m) => ({
        role: m.role,
        organisationId: m.organisation.id,
        organisationName: m.organisation.name,
        organisationSlug: m.organisation.slug,
        organisationType: m.organisation.type,
        organisationStatus: m.organisation.status,
      })),
      orders: u.orders.map((o) => ({
        id: o.id,
        status: o.status,
        totalLkr: o.totalLkr,
        source: o.source,
        organisationName: o.organisation.name,
        createdAt: o.createdAt.toISOString(),
      })),
      tickets: u.tickets.map((t) => ({
        id: t.id,
        code: t.code,
        status: t.status,
        holderName: t.holderName,
        seminarId: t.seminarId,
        seminarTitle: t.seminar.title,
        seminarSlug: t.seminar.slug,
        source: t.order.source,
        createdAt: t.createdAt.toISOString(),
      })),
      kind: u.isPlatformAdmin
        ? 'ADMIN'
        : u.memberships.length
          ? 'STAFF'
          : u.student
            ? 'STUDENT'
            : 'USER',
    };
  }

  listOrganisations() {
    return this.prisma.organisation
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          name: true,
          slug: true,
          type: true,
          status: true,
          createdAt: true,
          memberships: {
            where: { role: { in: [StaffRole.OWNER, StaffRole.ADMIN] } },
            take: 1,
            orderBy: { createdAt: 'asc' },
            select: {
              role: true,
              user: { select: { email: true, name: true } },
            },
          },
          subscriptions: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { plan: { select: { code: true, name: true } } },
          },
          _count: { select: { seminars: true, orders: true } },
        },
      })
      .then((rows) =>
        rows.map((o) => {
          const owner = o.memberships[0];
          const sub = o.subscriptions[0];
          return {
            id: o.id,
            name: o.name,
            slug: o.slug,
            type: o.type,
            status: o.status,
            createdAt: o.createdAt.toISOString(),
            ownerEmail: owner?.user.email ?? null,
            ownerName: owner?.user.name ?? null,
            planCode: sub?.plan.code ?? null,
            planName: sub?.plan.name ?? null,
            seminarCount: o._count.seminars,
            orderCount: o._count.orders,
          };
        }),
      );
  }

  async getOrganisation(id: string) {
    const o = await this.prisma.organisation.findUnique({
      where: { id },
      include: {
        entitlements: true,
        memberships: {
          select: {
            role: true,
            user: { select: { id: true, name: true, email: true } },
          },
        },
        bankAccounts: {
          where: { isPlatform: false },
          take: 1,
          select: {
            bankName: true,
            accountName: true,
            accountNumber: true,
            branch: true,
          },
        },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { plan: true },
        },
        seminars: {
          orderBy: { startsAt: 'desc' },
          take: 20,
          select: {
            id: true,
            slug: true,
            title: true,
            status: true,
            startsAt: true,
            featured: true,
          },
        },
        orders: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: {
            id: true,
            status: true,
            totalLkr: true,
            source: true,
            buyerName: true,
            createdAt: true,
          },
        },
      },
    });
    if (!o) throw new NotFoundException('Organisation not found');
    const sub = o.subscriptions[0];
    return {
      id: o.id,
      name: o.name,
      slug: o.slug,
      type: o.type,
      status: o.status,
      createdAt: o.createdAt.toISOString(),
      entitlements: o.entitlements.map((e) => ({
        code: e.code,
        status: e.status,
      })),
      staff: o.memberships.map((m) => ({
        userId: m.user.id,
        name: m.user.name,
        email: m.user.email,
        role: m.role,
      })),
      bankAccount: o.bankAccounts[0] ?? null,
      plan: sub
        ? {
            id: sub.plan.id,
            code: sub.plan.code,
            name: sub.plan.name,
            status: sub.status,
          }
        : null,
      seminars: o.seminars.map((s) => ({
        id: s.id,
        slug: s.slug,
        title: s.title,
        status: s.status,
        featured: s.featured,
        startsAt: s.startsAt.toISOString(),
      })),
      orders: o.orders.map((ord) => ({
        id: ord.id,
        status: ord.status,
        totalLkr: ord.totalLkr,
        source: ord.source,
        buyerName: ord.buyerName,
        createdAt: ord.createdAt.toISOString(),
      })),
    };
  }

  listSeminars() {
    return this.prisma.seminar
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          organisationId: true,
          slug: true,
          title: true,
          status: true,
          featured: true,
          startsAt: true,
          createdAt: true,
          organisation: { select: { name: true, slug: true } },
          ticketTypes: {
            select: {
              id: true,
              name: true,
              capacity: true,
              sold: true,
              priceLkr: true,
            },
          },
        },
      })
      .then((rows) =>
        rows.map((s) => ({
          id: s.id,
          organisationId: s.organisationId,
          organisationName: s.organisation.name,
          organisationSlug: s.organisation.slug,
          slug: s.slug,
          title: s.title,
          status: s.status,
          featured: s.featured,
          startsAt: s.startsAt.toISOString(),
          createdAt: s.createdAt.toISOString(),
          ticketTypes: s.ticketTypes,
        })),
      );
  }

  async patchSeminar(id: string, dto: PatchAdminSeminarDto) {
    const seminar = await this.prisma.seminar.findUnique({ where: { id } });
    if (!seminar) throw new NotFoundException('Seminar not found');
    const data: Prisma.SeminarUpdateInput = {};
    if (dto.status !== undefined) {
      data.status = dto.status as SeminarStatus;
      if (dto.status !== 'PUBLISHED') data.featured = false;
    }
    if (dto.featured !== undefined) {
      if (
        dto.featured &&
        seminar.status !== SeminarStatus.PUBLISHED &&
        dto.status !== 'PUBLISHED'
      ) {
        throw new BadRequestException('Only published seminars can be featured');
      }
      data.featured = dto.featured;
    }
    const updated = await this.prisma.seminar.update({ where: { id }, data });
    return {
      id: updated.id,
      slug: updated.slug,
      title: updated.title,
      status: updated.status,
      featured: updated.featured,
      startsAt: updated.startsAt.toISOString(),
    };
  }

  listOrders() {
    return this.prisma.order
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          studentUserId: true,
          organisationId: true,
          status: true,
          totalLkr: true,
          source: true,
          buyerName: true,
          buyerEmail: true,
          createdAt: true,
          organisation: { select: { name: true } },
        },
      })
      .then((rows) =>
        rows.map((o) => ({
          id: o.id,
          studentUserId: o.studentUserId,
          organisationId: o.organisationId,
          organisationName: o.organisation.name,
          status: o.status,
          totalLkr: o.totalLkr,
          source: o.source,
          buyerName: o.buyerName,
          buyerEmail: o.buyerEmail,
          createdAt: o.createdAt.toISOString(),
        })),
      );
  }

  listTickets() {
    return this.prisma.ticket
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          code: true,
          orderId: true,
          seminarId: true,
          studentUserId: true,
          holderName: true,
          status: true,
          checkedInAt: true,
          createdAt: true,
          seminar: { select: { title: true, slug: true } },
          order: { select: { source: true, buyerEmail: true } },
        },
      })
      .then((rows) =>
        rows.map((t) => ({
          id: t.id,
          code: t.code,
          orderId: t.orderId,
          seminarId: t.seminarId,
          seminarTitle: t.seminar.title,
          seminarSlug: t.seminar.slug,
          studentUserId: t.studentUserId,
          holderName: t.holderName,
          status: t.status,
          source: t.order.source,
          buyerEmail: t.order.buyerEmail,
          checkedInAt: t.checkedInAt?.toISOString() ?? null,
          createdAt: t.createdAt.toISOString(),
        })),
      );
  }

  async getTicket(id: string) {
    const t = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        seminar: { select: { id: true, title: true, slug: true } },
        order: {
          select: {
            id: true,
            source: true,
            status: true,
            totalLkr: true,
            adminNote: true,
            buyerName: true,
            buyerEmail: true,
          },
        },
        checkIns: {
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: { result: true, message: true, createdAt: true },
        },
      },
    });
    if (!t) throw new NotFoundException('Ticket not found');
    return {
      id: t.id,
      code: t.code,
      orderId: t.orderId,
      seminarId: t.seminarId,
      seminarTitle: t.seminar.title,
      seminarSlug: t.seminar.slug,
      studentUserId: t.studentUserId,
      holderName: t.holderName,
      status: t.status,
      source: t.order.source,
      orderStatus: t.order.status,
      orderTotalLkr: t.order.totalLkr,
      adminNote: t.order.adminNote,
      buyerName: t.order.buyerName,
      buyerEmail: t.order.buyerEmail,
      checkedInAt: t.checkedInAt?.toISOString() ?? null,
      createdAt: t.createdAt.toISOString(),
      checkIns: t.checkIns.map((c) => ({
        result: c.result,
        message: c.message,
        createdAt: c.createdAt.toISOString(),
      })),
    };
  }

  async issueCompTicket(adminUserId: string, dto: AdminCompTicketDto) {
    const [student, seminar, ticketType] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: dto.studentUserId },
        include: { student: true },
      }),
      this.prisma.seminar.findUnique({ where: { id: dto.seminarId } }),
      this.prisma.ticketType.findUnique({ where: { id: dto.ticketTypeId } }),
    ]);
    if (!student) throw new NotFoundException('Student user not found');
    if (!seminar) throw new NotFoundException('Seminar not found');
    if (!ticketType) throw new NotFoundException('Ticket type not found');
    if (ticketType.seminarId !== seminar.id) {
      throw new BadRequestException('Ticket type does not belong to seminar');
    }

    const remaining = ticketType.capacity - ticketType.sold;
    const holderName = dto.holderName?.trim() || student.name;
    const note = dto.note?.trim() || null;

    const result = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.create({
        data: {
          studentUserId: student.id,
          organisationId: seminar.organisationId,
          status: CommerceOrderStatus.PAID,
          paymentMethod: CommercePaymentMethod.BANK_TRANSFER,
          source: OrderSource.ADMIN_COMP,
          adminNote: note,
          createdByAdminUserId: adminUserId,
          buyerName: student.name,
          buyerEmail: student.email,
          buyerPhone: '0000000000',
          subtotalLkr: 0,
          bookingFeeLkr: 0,
          totalLkr: 0,
          commissionPercentSnapshot: 0,
          lines: {
            create: {
              seminarId: seminar.id,
              ticketTypeId: ticketType.id,
              quantity: 1,
              unitPriceLkr: 0,
              attendeeNames: [holderName],
            },
          },
        },
        include: { lines: true },
      });
      const line = order.lines[0]!;
      const ticket = await tx.ticket.create({
        data: {
          code: `EDP-${randomBytes(5).toString('hex').toUpperCase()}`,
          orderId: order.id,
          orderLineId: line.id,
          studentUserId: student.id,
          seminarId: seminar.id,
          ticketTypeId: ticketType.id,
          organisationId: seminar.organisationId,
          holderName,
          status: TicketLifecycle.VALID,
        },
      });
      return { order, ticket, remaining };
    });

    return {
      orderId: result.order.id,
      ticketId: result.ticket.id,
      code: result.ticket.code,
      source: OrderSource.ADMIN_COMP,
      holderName: result.ticket.holderName,
      seminarId: seminar.id,
      capacityRemainingPaid: result.remaining,
      warning:
        result.remaining <= 0
          ? 'Paid capacity is full; complimentary ticket issued anyway'
          : undefined,
    };
  }

  listRefunds() {
    return this.prisma.refundRequest
      .findMany({
        orderBy: { createdAt: 'desc' },
        take: 500,
        select: {
          id: true,
          orderId: true,
          studentUserId: true,
          amountLkr: true,
          status: true,
          createdAt: true,
        },
      })
      .then((rows) =>
        rows.map((r) => ({
          ...r,
          createdAt: r.createdAt.toISOString(),
        })),
      );
  }

  async reviewRefund(id: string, action: 'approve' | 'reject') {
    const refund = await this.prisma.refundRequest.findUnique({
      where: { id },
      include: { order: true },
    });
    if (!refund) throw new NotFoundException('Refund not found');
    if (refund.status !== RefundStatus.OPEN) {
      throw new BadRequestException('Refund already reviewed');
    }

    if (action === 'reject') {
      const updated = await this.prisma.refundRequest.update({
        where: { id },
        data: { status: RefundStatus.REJECTED },
      });
      return {
        id: updated.id,
        status: updated.status,
        createdAt: updated.createdAt.toISOString(),
      };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const r = await tx.refundRequest.update({
        where: { id },
        data: { status: RefundStatus.APPROVED },
      });
      await tx.order.update({
        where: { id: refund.orderId },
        data: { status: CommerceOrderStatus.REFUNDED },
      });
      await this.checkout.voidTicketsForOrder(tx, refund.orderId);
      await tx.platformFeeLine.updateMany({
        where: { orderId: refund.orderId, status: FeeLineStatus.ACTIVE },
        data: { status: FeeLineStatus.VOID },
      });
      return r;
    });
    return {
      id: updated.id,
      status: updated.status,
      createdAt: updated.createdAt.toISOString(),
    };
  }

  // —— CMS ——

  listBanners() {
    return this.prisma.banner
      .findMany({ orderBy: { sortOrder: 'asc' } })
      .then((rows) =>
        rows.map((b) => ({
          id: b.id,
          title: b.title,
          body: b.body,
          href: b.href,
          imageUrl: b.imageUrl,
          active: b.active,
          sortOrder: b.sortOrder,
          createdAt: b.createdAt.toISOString(),
        })),
      );
  }

  async createBanner(dto: UpsertBannerDto) {
    const b = await this.prisma.banner.create({ data: dto });
    return {
      id: b.id,
      title: b.title,
      createdAt: b.createdAt.toISOString(),
    };
  }

  async updateBanner(id: string, dto: Partial<UpsertBannerDto>) {
    const b = await this.prisma.banner.update({ where: { id }, data: dto });
    return {
      id: b.id,
      title: b.title,
      createdAt: b.createdAt.toISOString(),
    };
  }

  async deleteBanner(id: string) {
    await this.prisma.banner.delete({ where: { id } });
    return { id, deleted: true };
  }

  listFaqs() {
    return this.prisma.faq
      .findMany({ orderBy: { sortOrder: 'asc' } })
      .then((rows) =>
        rows.map((f) => ({
          id: f.id,
          question: f.question,
          answer: f.answer,
          category: f.category,
          active: f.active,
          sortOrder: f.sortOrder,
          createdAt: f.createdAt.toISOString(),
        })),
      );
  }

  async createFaq(dto: UpsertFaqDto) {
    const f = await this.prisma.faq.create({ data: dto });
    return {
      id: f.id,
      question: f.question,
      answer: f.answer,
      category: f.category,
      active: f.active,
      createdAt: f.createdAt.toISOString(),
    };
  }

  async updateFaq(id: string, dto: Partial<UpsertFaqDto>) {
    const f = await this.prisma.faq.update({ where: { id }, data: dto });
    return {
      id: f.id,
      question: f.question,
      createdAt: f.createdAt.toISOString(),
    };
  }

  async deleteFaq(id: string) {
    await this.prisma.faq.delete({ where: { id } });
    return { id, deleted: true };
  }

  listAnnouncements() {
    return this.prisma.announcement
      .findMany({ orderBy: { createdAt: 'desc' } })
      .then((rows) =>
        rows.map((a) => ({
          id: a.id,
          title: a.title,
          audience: a.audience,
          active: a.active,
          createdAt: a.createdAt.toISOString(),
        })),
      );
  }

  async createAnnouncement(dto: UpsertAnnouncementDto) {
    const a = await this.prisma.announcement.create({ data: dto });
    return {
      id: a.id,
      title: a.title,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async updateAnnouncement(id: string, dto: Partial<UpsertAnnouncementDto>) {
    const a = await this.prisma.announcement.update({
      where: { id },
      data: dto,
    });
    return {
      id: a.id,
      title: a.title,
      createdAt: a.createdAt.toISOString(),
    };
  }

  async deleteAnnouncement(id: string) {
    await this.prisma.announcement.delete({ where: { id } });
    return { id, deleted: true };
  }

  listCategories() {
    return this.prisma.category
      .findMany({ orderBy: { name: 'asc' } })
      .then((rows) =>
        rows.map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          description: c.description,
          icon: c.icon,
          createdAt: c.createdAt.toISOString(),
        })),
      );
  }

  async createCategory(dto: UpsertCategoryDto) {
    const c = await this.prisma.category.create({ data: dto });
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      icon: c.icon,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async updateCategory(id: string, dto: Partial<UpsertCategoryDto>) {
    const c = await this.prisma.category.update({ where: { id }, data: dto });
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      icon: c.icon,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async deleteCategory(id: string) {
    await this.prisma.category.delete({ where: { id } });
    return { id, deleted: true };
  }
}
