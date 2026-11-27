import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BatchStaffRole, StaffRole } from '@prisma/client';
import { randomBytes } from 'crypto';
import { PlanLimitService } from '../billing/plan-limit.service';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import {
  EnrolByEmailDto,
  SetBatchStaffDto,
  UpdateBatchDto,
} from './dto/lms.dto';
import { LmsAccessService } from '../common/lms-access.service';
import { LmsProgressService } from './lms-progress.service';
import { iso } from './lms.mappers';

const JOIN_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newJoinCode() {
  const bytes = randomBytes(8);
  return Array.from(bytes, (b) => JOIN_ALPHABET[b % JOIN_ALPHABET.length]).join(
    '',
  );
}

/** Staff course workspace: course list, roster, gradebook, batch settings, staffing. */
@Injectable()
export class LmsCourseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: LmsAccessService,
    private readonly progress: LmsProgressService,
    private readonly limits: PlanLimitService,
  ) {}

  // ---------- My courses ----------

  async listCourses(user: AuthUser, organisationId: string) {
    const ids = await this.access.accessibleBatchIds(user, organisationId);
    const batches = await this.prisma.batch.findMany({
      where: { organisationId, ...(ids ? { id: { in: ids } } : {}) },
      orderBy: [
        { archivedAt: { sort: 'asc', nulls: 'first' } },
        { createdAt: 'desc' },
      ],
      include: {
        staff: true,
        _count: { select: { courseModules: true } },
        enrollments: { where: { status: 'active' }, select: { id: true } },
        sessions: {
          where: { startsAt: { gte: new Date(Date.now() - 3600_000) } },
          orderBy: { startsAt: 'asc' },
          take: 1,
        },
      },
    });
    const pending = await this.prisma.submission.groupBy({
      by: ['assignmentId'],
      where: {
        gradedAt: null,
        assignment: { module: { batchId: { in: batches.map((b) => b.id) } } },
      },
      _count: { _all: true },
    });
    const assignmentBatch = await this.prisma.assignment.findMany({
      where: { id: { in: pending.map((p) => p.assignmentId) } },
      select: { id: true, module: { select: { batchId: true } } },
    });
    const batchOf = new Map(
      assignmentBatch.map((a) => [a.id, a.module.batchId]),
    );
    const pendingByBatch = new Map<string, number>();
    for (const p of pending) {
      const b = batchOf.get(p.assignmentId);
      if (b)
        pendingByBatch.set(b, (pendingByBatch.get(b) ?? 0) + p._count._all);
    }
    const names = await this.userNames(
      batches.flatMap((b) => b.staff.map((s) => s.userId)),
    );

    return Promise.all(
      batches.map(async (b) => {
        const role = await this.access.roleInBatch(user, organisationId, b.id);
        return {
          id: b.id,
          name: b.name,
          programme: b.programme,
          description: b.description,
          archived: b.archivedAt != null,
          myRole: role,
          studentCount: b.enrollments.length,
          moduleCount: b._count.courseModules,
          pendingGrading: pendingByBatch.get(b.id) ?? 0,
          staff: b.staff.map((s) => ({
            userId: s.userId,
            name: names.get(s.userId) ?? 'Staff',
            role: s.role,
          })),
          nextSession: b.sessions[0]
            ? {
                id: b.sessions[0].id,
                title: b.sessions[0].title,
                startsAt: b.sessions[0].startsAt.toISOString(),
              }
            : null,
        };
      }),
    );
  }

  async getCourse(user: AuthUser, organisationId: string, batchId: string) {
    const role = await this.access.assertBatch(
      user,
      organisationId,
      batchId,
      'view',
    );
    const batch = await this.prisma.batch.findUniqueOrThrow({
      where: { id: batchId },
      include: {
        staff: true,
        enrollments: { where: { status: 'active' }, select: { id: true } },
      },
    });
    const names = await this.userNames(batch.staff.map((s) => s.userId));
    return {
      id: batch.id,
      name: batch.name,
      programme: batch.programme,
      description: batch.description,
      archived: batch.archivedAt != null,
      myRole: role,
      // Join codes are only shown to people allowed to share them.
      joinCode: role === 'MODERATOR' ? null : batch.joinCode,
      studentCount: batch.enrollments.length,
      staff: batch.staff.map((s) => ({
        userId: s.userId,
        name: names.get(s.userId) ?? 'Staff',
        role: s.role,
      })),
    };
  }

  // ---------- Roster ----------

  async roster(user: AuthUser, organisationId: string, batchId: string) {
    await this.access.assertBatch(user, organisationId, batchId, 'view');
    const enrollments = await this.prisma.instituteEnrollment.findMany({
      where: { batchId },
      orderBy: { displayName: 'asc' },
    });
    const userIds = enrollments.flatMap((e) =>
      e.studentUserId ? [e.studentUserId] : [],
    );
    const [prog, users, attendance] = await Promise.all([
      this.progress.forStudents(batchId, userIds),
      this.prisma.user.findMany({
        where: { id: { in: userIds } },
        select: { id: true, name: true, email: true },
      }),
      this.prisma.attendanceRecord.groupBy({
        by: ['enrollmentId', 'status'],
        where: { enrollmentId: { in: enrollments.map((e) => e.id) } },
        _count: { _all: true },
      }),
    ]);
    const byUser = new Map(users.map((u) => [u.id, u]));
    const att = new Map<string, { present: number; total: number }>();
    for (const row of attendance) {
      const cur = att.get(row.enrollmentId) ?? { present: 0, total: 0 };
      cur.total += row._count._all;
      if (row.status === 'PRESENT' || row.status === 'LATE')
        cur.present += row._count._all;
      att.set(row.enrollmentId, cur);
    }
    return enrollments.map((e) => {
      const u = e.studentUserId ? byUser.get(e.studentUserId) : undefined;
      const p = e.studentUserId ? prog.get(e.studentUserId) : undefined;
      const a = att.get(e.id);
      return {
        enrollmentId: e.id,
        studentUserId: e.studentUserId,
        displayName: e.displayName,
        email: u?.email ?? null,
        status: e.status,
        progressPercent: p?.percent ?? 0,
        itemsDone: p?.done ?? 0,
        itemsTotal: p?.total ?? 0,
        lastActiveAt: p?.lastActiveAt ?? null,
        attendancePercent:
          a && a.total ? Math.round((a.present / a.total) * 100) : null,
        linked: Boolean(e.studentUserId),
      };
    });
  }

  // ---------- Gradebook ----------

  async gradebook(user: AuthUser, organisationId: string, batchId: string) {
    await this.access.assertBatch(user, organisationId, batchId, 'view');
    const modules = await this.prisma.courseModule.findMany({
      where: { batchId, published: true },
      orderBy: { sortOrder: 'asc' },
      include: {
        assignments: { orderBy: { createdAt: 'asc' } },
        quizzes: {
          where: { published: true },
          orderBy: { createdAt: 'asc' },
          include: { questions: { select: { points: true } } },
        },
      },
    });
    const columns = modules.flatMap((m) => [
      ...m.assignments.map((a) => ({
        key: `a:${a.id}`,
        kind: 'ASSIGNMENT' as const,
        id: a.id,
        title: a.title,
        moduleTitle: m.title,
        maxScore: a.maxScore,
        dueAt: iso(a.dueAt),
      })),
      ...m.quizzes.map((q) => ({
        key: `q:${q.id}`,
        kind: 'QUIZ' as const,
        id: q.id,
        title: q.title,
        moduleTitle: m.title,
        maxScore: q.questions.reduce((n, x) => n + x.points, 0),
        dueAt: null,
      })),
    ]);

    const enrollments = await this.prisma.instituteEnrollment.findMany({
      where: { batchId, status: 'active', studentUserId: { not: null } },
      orderBy: { displayName: 'asc' },
    });
    const ids = enrollments.map((e) => e.studentUserId!);
    const [subs, attempts] = await Promise.all([
      this.prisma.submission.findMany({
        where: {
          studentUserId: { in: ids },
          assignmentId: {
            in: columns.filter((c) => c.kind === 'ASSIGNMENT').map((c) => c.id),
          },
        },
      }),
      this.prisma.quizAttempt.findMany({
        where: {
          studentUserId: { in: ids },
          quizId: {
            in: columns.filter((c) => c.kind === 'QUIZ').map((c) => c.id),
          },
        },
      }),
    ]);
    const subKey = new Map(
      subs.map((s) => [`a:${s.assignmentId}:${s.studentUserId}`, s]),
    );
    const bestQuiz = new Map<string, number>();
    for (const a of attempts) {
      const k = `q:${a.quizId}:${a.studentUserId}`;
      if (a.score > (bestQuiz.get(k) ?? -1)) bestQuiz.set(k, a.score);
    }

    const rows = enrollments.map((e) => {
      let total = 0;
      let max = 0;
      const cells = columns.map((c) => {
        const k = `${c.key}:${e.studentUserId}`;
        if (c.kind === 'ASSIGNMENT') {
          const s = subKey.get(k);
          if (!s)
            return { key: c.key, status: 'MISSING' as const, score: null };
          if (s.gradedAt == null) {
            return {
              key: c.key,
              status: 'SUBMITTED' as const,
              score: null,
              submissionId: s.id,
            };
          }
          total += s.gradeScore ?? 0;
          max += c.maxScore;
          return {
            key: c.key,
            status: 'GRADED' as const,
            score: s.gradeScore,
            submissionId: s.id,
          };
        }
        const best = bestQuiz.get(k);
        if (best == null)
          return { key: c.key, status: 'MISSING' as const, score: null };
        total += best;
        max += c.maxScore;
        return { key: c.key, status: 'GRADED' as const, score: best };
      });
      return {
        enrollmentId: e.id,
        studentUserId: e.studentUserId!,
        displayName: e.displayName,
        cells,
        totalScore: total,
        totalMax: max,
        percent: max ? Math.round((total / max) * 100) : null,
      };
    });
    return { columns, rows };
  }

  // ---------- Batch settings (coordinator) ----------

  async updateBatch(user: AuthUser, batchId: string, dto: UpdateBatchDto) {
    await this.access.assertBatch(user, dto.organisationId, batchId, 'manage');
    let joinCode: string | null | undefined;
    if (dto.joinEnabled === true) {
      joinCode = await this.uniqueJoinCode();
    } else if (dto.joinEnabled === false) {
      joinCode = null;
    }
    await this.prisma.batch.update({
      where: { id: batchId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.programme !== undefined ? { programme: dto.programme } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.archived !== undefined
          ? { archivedAt: dto.archived ? new Date() : null }
          : {}),
        ...(joinCode !== undefined ? { joinCode } : {}),
      },
    });
    return this.getCourse(user, dto.organisationId, batchId);
  }

  private async uniqueJoinCode() {
    for (let i = 0; i < 5; i++) {
      const code = newJoinCode();
      const clash = await this.prisma.batch.findUnique({
        where: { joinCode: code },
      });
      if (!clash) return code;
    }
    throw new ConflictException('Could not allocate a join code, try again');
  }

  async setStaff(user: AuthUser, batchId: string, dto: SetBatchStaffDto) {
    await this.access.assertBatch(user, dto.organisationId, batchId, 'manage');
    const userIds = dto.staff.map((s) => s.userId);
    if (new Set(userIds).size !== userIds.length) {
      throw new BadRequestException('A person can only be listed once');
    }
    const memberships = await this.prisma.staffMembership.findMany({
      where: { organisationId: dto.organisationId, userId: { in: userIds } },
    });
    const roleOf = new Map(memberships.map((m) => [m.userId, m.role]));
    for (const entry of dto.staff) {
      const staffRole = roleOf.get(entry.userId);
      if (!staffRole) {
        throw new BadRequestException(
          'Everyone assigned must be staff of this institute',
        );
      }
      if (staffRole === StaffRole.OWNER || staffRole === StaffRole.ADMIN) {
        throw new BadRequestException(
          'Owners and admins already see every course; assign teachers or moderators',
        );
      }
      const needed =
        entry.role === BatchStaffRole.LECTURER
          ? StaffRole.TEACHER
          : StaffRole.MODERATOR;
      if (staffRole !== needed) {
        throw new BadRequestException(
          `${entry.role === BatchStaffRole.LECTURER ? 'Lecturers' : 'Moderators'} must have the ${needed.toLowerCase()} staff role`,
        );
      }
    }
    await this.prisma.$transaction([
      this.prisma.batchStaff.deleteMany({ where: { batchId } }),
      this.prisma.batchStaff.createMany({
        data: dto.staff.map((s) => ({
          organisationId: dto.organisationId,
          batchId,
          userId: s.userId,
          role: s.role,
        })),
      }),
    ]);
    return this.getCourse(user, dto.organisationId, batchId);
  }

  // ---------- Enrolment (coordinator) ----------

  async enrolByEmail(user: AuthUser, batchId: string, dto: EnrolByEmailDto) {
    await this.access.assertBatch(user, dto.organisationId, batchId, 'manage');
    const student = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!student) {
      throw new NotFoundException('No EduPass account uses that email yet');
    }
    const existing = await this.prisma.instituteEnrollment.findFirst({
      where: { batchId, studentUserId: student.id },
    });
    if (existing?.status === 'active') {
      throw new ConflictException('Already enrolled in this course');
    }
    if (existing) {
      await this.prisma.instituteEnrollment.update({
        where: { id: existing.id },
        data: { status: 'active' },
      });
      return { enrollmentId: existing.id };
    }
    await this.limits.assertCanEnrollStudent(dto.organisationId);
    const row = await this.prisma.instituteEnrollment.create({
      data: {
        organisationId: dto.organisationId,
        batchId,
        studentUserId: student.id,
        displayName: student.name,
      },
    });
    return { enrollmentId: row.id };
  }

  async removeStudent(
    user: AuthUser,
    organisationId: string,
    batchId: string,
    enrollmentId: string,
  ) {
    await this.access.assertBatch(user, organisationId, batchId, 'manage');
    const row = await this.prisma.instituteEnrollment.findUnique({
      where: { id: enrollmentId },
    });
    if (
      !row ||
      row.batchId !== batchId ||
      row.organisationId !== organisationId
    ) {
      throw new NotFoundException('Enrolment not found');
    }
    // Keep history (attendance, grades) but revoke access.
    await this.prisma.instituteEnrollment.update({
      where: { id: enrollmentId },
      data: { status: 'dropped' },
    });
    return { ok: true };
  }

  private async userNames(ids: string[]) {
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(ids)] } },
      select: { id: true, name: true },
    });
    return new Map(users.map((u) => [u.id, u.name]));
  }
}
