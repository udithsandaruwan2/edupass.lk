import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BatchStaffRole, StaffRole } from '@prisma/client';
import type { AuthUser } from './decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';

/**
 * What an actor may do inside one batch (see FEAT-029 role matrix).
 * - view:     read roster, submissions, gradebook
 * - moderate: view + grade, announce, moderate discussions
 * - author:   moderate + create/edit/delete content
 * - manage:   author + batch settings, staff assignment, enrolment
 */
export type BatchLevel = 'view' | 'moderate' | 'author' | 'manage';
export type BatchRole = 'COORDINATOR' | BatchStaffRole;

const ROLE_RANK: Record<BatchRole, number> = {
  MODERATOR: 1,
  LECTURER: 2,
  COORDINATOR: 3,
};

const RANK_NEEDED: Record<BatchLevel, number> = {
  view: ROLE_RANK.MODERATOR,
  moderate: ROLE_RANK.MODERATOR,
  author: ROLE_RANK.LECTURER,
  manage: ROLE_RANK.COORDINATOR,
};

@Injectable()
export class LmsAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the actor's role in a batch, or throw 403/400. */
  async assertBatch(
    user: AuthUser,
    organisationId: string,
    batchId: string,
    level: BatchLevel,
  ): Promise<BatchRole> {
    const batch = await this.prisma.batch.findUnique({
      where: { id: batchId },
      select: { organisationId: true },
    });
    if (!batch || batch.organisationId !== organisationId) {
      throw new BadRequestException('Batch not found for organisation');
    }
    const role = await this.roleInBatch(user, organisationId, batchId);
    if (!role)
      throw new ForbiddenException('You are not assigned to this batch');
    if (ROLE_RANK[role] < RANK_NEEDED[level]) {
      throw new ForbiddenException(
        level === 'manage'
          ? 'Only institute owners and admins can do this'
          : 'Your role cannot change course content',
      );
    }
    return role;
  }

  async roleInBatch(
    user: AuthUser,
    organisationId: string,
    batchId: string,
  ): Promise<BatchRole | null> {
    if (user.isPlatformAdmin) return 'COORDINATOR';
    const membership = await this.prisma.staffMembership.findUnique({
      where: {
        userId_organisationId: { userId: user.userId, organisationId },
      },
    });
    if (!membership) return null;
    if (
      membership.role === StaffRole.OWNER ||
      membership.role === StaffRole.ADMIN
    ) {
      return 'COORDINATOR';
    }
    if (
      membership.role !== StaffRole.TEACHER &&
      membership.role !== StaffRole.MODERATOR
    ) {
      return null;
    }
    const assignment = await this.prisma.batchStaff.findUnique({
      where: { batchId_userId: { batchId, userId: user.userId } },
    });
    return assignment?.role ?? null;
  }

  /** Batch ids the actor can see; `null` means every batch in the org. */
  async accessibleBatchIds(
    user: AuthUser,
    organisationId: string,
  ): Promise<string[] | null> {
    if (user.isPlatformAdmin) return null;
    const membership = await this.prisma.staffMembership.findUnique({
      where: {
        userId_organisationId: { userId: user.userId, organisationId },
      },
    });
    if (!membership)
      throw new ForbiddenException('Not a member of this organisation');
    if (
      membership.role === StaffRole.OWNER ||
      membership.role === StaffRole.ADMIN
    ) {
      return null;
    }
    const rows = await this.prisma.batchStaff.findMany({
      where: { organisationId, userId: user.userId },
      select: { batchId: true },
    });
    return rows.map((r) => r.batchId);
  }

  async assertModule(
    user: AuthUser,
    organisationId: string,
    moduleId: string,
    level: BatchLevel,
  ) {
    const mod = await this.prisma.courseModule.findUnique({
      where: { id: moduleId },
    });
    if (!mod || mod.organisationId !== organisationId) {
      throw new NotFoundException('Module not found');
    }
    await this.assertBatch(user, organisationId, mod.batchId, level);
    return mod;
  }

  async assertAssignment(
    user: AuthUser,
    organisationId: string,
    assignmentId: string,
    level: BatchLevel,
  ) {
    const row = await this.prisma.assignment.findUnique({
      where: { id: assignmentId },
      include: { module: true },
    });
    if (!row || row.module.organisationId !== organisationId) {
      throw new NotFoundException('Assignment not found');
    }
    await this.assertBatch(user, organisationId, row.module.batchId, level);
    return row;
  }

  async assertMaterial(
    user: AuthUser,
    organisationId: string,
    materialId: string,
    level: BatchLevel,
  ) {
    const row = await this.prisma.material.findUnique({
      where: { id: materialId },
      include: { module: true },
    });
    if (!row || row.module.organisationId !== organisationId) {
      throw new NotFoundException('Material not found');
    }
    await this.assertBatch(user, organisationId, row.module.batchId, level);
    return row;
  }

  async assertQuiz(
    user: AuthUser,
    organisationId: string,
    quizId: string,
    level: BatchLevel,
  ) {
    const row = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { module: true },
    });
    if (!row || row.module.organisationId !== organisationId) {
      throw new NotFoundException('Quiz not found');
    }
    await this.assertBatch(user, organisationId, row.module.batchId, level);
    return row;
  }

  /** Student must hold an active enrolment in the batch. */
  async assertEnrolled(studentUserId: string, batchId: string) {
    const enrolled = await this.prisma.instituteEnrollment.findFirst({
      where: { studentUserId, batchId, status: 'active' },
      include: { batch: true },
    });
    if (!enrolled || enrolled.batch?.archivedAt) {
      throw new ForbiddenException('Not enrolled in this batch');
    }
    return enrolled;
  }
}
