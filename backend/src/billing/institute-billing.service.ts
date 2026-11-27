import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { LmsAccessService } from '../common/lms-access.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateBatchDto,
  CreateEnrollmentDto,
  PlatformSlipDto,
  UpgradeDto,
} from './dto/billing.dto';
import { PlanLimitService } from './plan-limit.service';

@Injectable()
export class InstituteBillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly limits: PlanLimitService,
    private readonly access: LmsAccessService,
  ) {}

  getUsage(organisationId: string) {
    return this.limits.getUsage(organisationId);
  }

  async getSubscription(organisationId: string) {
    const sub = await this.prisma.organisationSubscription.findFirst({
      where: { organisationId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    if (!sub) return null;
    return {
      id: sub.id,
      status: sub.status,
      plan: {
        id: sub.plan.id,
        code: sub.plan.code,
        name: sub.plan.name,
        priceLkr: sub.plan.priceLkr,
        maxBatches: sub.plan.maxBatches,
        maxStudents: sub.plan.maxStudents,
        maxStaff: sub.plan.maxStaff,
      },
      currentPeriodStart: sub.currentPeriodStart.toISOString(),
      currentPeriodEnd: sub.currentPeriodEnd?.toISOString() ?? null,
    };
  }

  async upgrade(dto: UpgradeDto) {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.planCode },
    });
    if (!plan || !plan.active) {
      throw new NotFoundException('Plan not found');
    }
    if (plan.priceLkr <= 0) {
      // Free: assign immediately
      const existing = await this.prisma.organisationSubscription.findFirst({
        where: { organisationId: dto.organisationId },
        orderBy: { createdAt: 'desc' },
      });
      if (existing) {
        await this.prisma.organisationSubscription.update({
          where: { id: existing.id },
          data: { planId: plan.id, status: 'ACTIVE' },
        });
      } else {
        await this.prisma.organisationSubscription.create({
          data: {
            organisationId: dto.organisationId,
            planId: plan.id,
            status: 'ACTIVE',
          },
        });
      }
      return {
        mode: 'immediate' as const,
        planCode: plan.code,
        invoice: null,
      };
    }

    const invoice = await this.prisma.platformInvoice.create({
      data: {
        organisationId: dto.organisationId,
        planId: plan.id,
        amountLkr: plan.priceLkr,
        status: 'AWAITING_SLIP',
      },
    });

    const platformBank = await this.prisma.bankAccount.findFirst({
      where: { isPlatform: true },
    });

    return {
      mode: 'invoice' as const,
      planCode: plan.code,
      invoice: {
        id: invoice.id,
        amountLkr: invoice.amountLkr,
        status: invoice.status,
      },
      platformBank: platformBank
        ? {
            bankName: platformBank.bankName,
            accountName: platformBank.accountName,
            accountNumber: platformBank.accountNumber,
            branch: platformBank.branch,
          }
        : null,
    };
  }

  async uploadPlatformSlip(dto: PlatformSlipDto) {
    const invoice = await this.prisma.platformInvoice.findUnique({
      where: { id: dto.invoiceId },
    });
    if (!invoice) throw new NotFoundException('Invoice not found');
    if (invoice.organisationId !== dto.organisationId) {
      throw new BadRequestException('Invoice does not belong to organisation');
    }
    if (
      invoice.status !== 'AWAITING_SLIP' &&
      invoice.status !== 'REJECTED'
    ) {
      throw new BadRequestException('Invoice is not awaiting a slip');
    }

    return this.prisma.platformInvoice.update({
      where: { id: invoice.id },
      data: {
        status: 'UNDER_REVIEW',
        slipReference: dto.slipReference,
        note: dto.note,
        rejectionReason: null,
      },
    });
  }

  async createBatch(user: AuthUser, dto: CreateBatchDto) {
    await this.limits.assertCanCreateBatch(dto.organisationId);
    const batch = await this.prisma.batch.create({
      data: {
        organisationId: dto.organisationId,
        name: dto.name,
        programme: dto.programme,
        description: dto.description,
      },
    });
    // A teacher who creates a course teaches it; owners/admins see everything anyway.
    const membership = await this.prisma.staffMembership.findUnique({
      where: {
        userId_organisationId: {
          userId: user.userId,
          organisationId: dto.organisationId,
        },
      },
    });
    if (membership?.role === 'TEACHER') {
      await this.prisma.batchStaff.create({
        data: {
          organisationId: dto.organisationId,
          batchId: batch.id,
          userId: user.userId,
          role: 'LECTURER',
        },
      });
    }
    return batch;
  }

  async createEnrollment(user: AuthUser, dto: CreateEnrollmentDto) {
    if (dto.batchId) {
      await this.access.assertBatch(user, dto.organisationId, dto.batchId, 'manage');
    }
    await this.limits.assertCanEnrollStudent(dto.organisationId);
    return this.prisma.instituteEnrollment.create({
      data: {
        organisationId: dto.organisationId,
        displayName: dto.displayName,
        batchId: dto.batchId,
        studentUserId: dto.studentUserId,
      },
    });
  }

  async listBatches(user: AuthUser, organisationId: string) {
    const ids = await this.access.accessibleBatchIds(user, organisationId);
    return this.prisma.batch.findMany({
      where: { organisationId, ...(ids ? { id: { in: ids } } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }
}
