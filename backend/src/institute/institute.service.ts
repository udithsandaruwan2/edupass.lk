import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { StaffRole } from '@prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { LmsAccessService } from '../common/lms-access.service';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateSessionDto,
  InviteStaffDto,
  MarkAttendanceDto,
  UpdateSessionDto,
} from './dto/institute.dto';

@Injectable()
export class InstituteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
    private readonly access: LmsAccessService,
  ) {}

  async listStaff(organisationId: string) {
    const rows = await this.prisma.staffMembership.findMany({
      where: { organisationId },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return rows.map((m) => ({
      id: m.id,
      role: m.role,
      userId: m.userId,
      name: m.user.name,
      email: m.user.email,
      createdAt: m.createdAt.toISOString(),
    }));
  }

  async getSettings(organisationId: string) {
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: {
        id: true,
        name: true,
        blockLmsWhenTuitionOverdue: true,
      },
    });
    if (!org) throw new NotFoundException('Organisation not found');
    return org;
  }

  async updateSettings(dto: {
    organisationId: string;
    blockLmsWhenTuitionOverdue?: boolean;
  }) {
    const org = await this.prisma.organisation.update({
      where: { id: dto.organisationId },
      data: {
        ...(dto.blockLmsWhenTuitionOverdue !== undefined
          ? { blockLmsWhenTuitionOverdue: dto.blockLmsWhenTuitionOverdue }
          : {}),
      },
      select: {
        id: true,
        name: true,
        blockLmsWhenTuitionOverdue: true,
      },
    });
    return org;
  }

  async inviteStaff(dto: InviteStaffDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user) {
      throw new NotFoundException(
        'No user with that email — they must register first',
      );
    }
    const org = await this.prisma.organisation.findUnique({
      where: { id: dto.organisationId },
    });
    if (!org) throw new NotFoundException('Organisation not found');

    const membership = await this.prisma.staffMembership.upsert({
      where: {
        userId_organisationId: {
          userId: user.id,
          organisationId: dto.organisationId,
        },
      },
      update: { role: dto.role ?? StaffRole.TEACHER },
      create: {
        userId: user.id,
        organisationId: dto.organisationId,
        role: dto.role ?? StaffRole.TEACHER,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    const role = membership.role;
    void this.mail.staffInvite(
      membership.user.email,
      membership.user.name,
      org.name,
      role,
    );

    return {
      id: membership.id,
      role: membership.role,
      userId: membership.userId,
      name: membership.user.name,
      email: membership.user.email,
    };
  }

  /** Batch filter limited to what the actor may see (undefined = no limit). */
  private async batchScope(user: AuthUser, organisationId: string, batchId?: string) {
    if (batchId) {
      await this.access.assertBatch(user, organisationId, batchId, 'view');
      return { batchId };
    }
    const ids = await this.access.accessibleBatchIds(user, organisationId);
    return ids ? { batchId: { in: ids } } : {};
  }

  async listEnrollments(user: AuthUser, organisationId: string, batchId?: string) {
    const rows = await this.prisma.instituteEnrollment.findMany({
      where: {
        organisationId,
        ...(await this.batchScope(user, organisationId, batchId)),
      },
      orderBy: { displayName: 'asc' },
    });
    return rows.map((e) => ({
      id: e.id,
      batchId: e.batchId,
      displayName: e.displayName,
      studentUserId: e.studentUserId,
      status: e.status,
      createdAt: e.createdAt.toISOString(),
    }));
  }

  async createSession(user: AuthUser, dto: CreateSessionDto) {
    await this.access.assertBatch(user, dto.organisationId, dto.batchId, 'author');
    const session = await this.prisma.classSession.create({
      data: {
        organisationId: dto.organisationId,
        batchId: dto.batchId,
        title: dto.title,
        startsAt: new Date(dto.startsAt),
        endsAt: dto.endsAt ? new Date(dto.endsAt) : null,
        notes: dto.notes,
        joinUrl: dto.joinUrl,
        recordingUrl: dto.recordingUrl,
      },
    });
    return this.mapSession(session);
  }

  async updateSession(user: AuthUser, sessionId: string, dto: UpdateSessionDto) {
    const existing = await this.requireSession(sessionId, dto.organisationId);
    await this.access.assertBatch(user, dto.organisationId, existing.batchId, 'author');
    const session = await this.prisma.classSession.update({
      where: { id: sessionId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.startsAt !== undefined ? { startsAt: new Date(dto.startsAt) } : {}),
        ...(dto.endsAt !== undefined ? { endsAt: dto.endsAt ? new Date(dto.endsAt) : null } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.joinUrl !== undefined ? { joinUrl: dto.joinUrl || null } : {}),
        ...(dto.recordingUrl !== undefined ? { recordingUrl: dto.recordingUrl || null } : {}),
      },
    });
    return this.mapSession(session);
  }

  async deleteSession(user: AuthUser, organisationId: string, sessionId: string) {
    const existing = await this.requireSession(sessionId, organisationId);
    await this.access.assertBatch(user, organisationId, existing.batchId, 'author');
    await this.prisma.classSession.delete({ where: { id: sessionId } });
    return { ok: true };
  }

  private async requireSession(sessionId: string, organisationId: string) {
    const session = await this.prisma.classSession.findUnique({ where: { id: sessionId } });
    if (!session || session.organisationId !== organisationId) {
      throw new NotFoundException('Session not found');
    }
    return session;
  }

  async listSessions(user: AuthUser, organisationId: string, batchId?: string) {
    const rows = await this.prisma.classSession.findMany({
      where: {
        organisationId,
        ...(await this.batchScope(user, organisationId, batchId)),
      },
      orderBy: { startsAt: 'desc' },
    });
    return rows.map((s) => this.mapSession(s));
  }

  async getSessionAttendance(user: AuthUser, sessionId: string, organisationId: string) {
    const session = await this.prisma.classSession.findUnique({
      where: { id: sessionId },
      include: {
        attendance: true,
        batch: { include: { enrollments: { where: { status: 'active' } } } },
      },
    });
    if (!session || session.organisationId !== organisationId) {
      throw new NotFoundException('Session not found');
    }
    await this.access.assertBatch(user, organisationId, session.batchId, 'view');
    const byEnrollment = new Map(
      session.attendance.map((a) => [a.enrollmentId, a]),
    );
    return {
      session: this.mapSession(session),
      /** Class roll — not CheckInEvent / seminar tickets. */
      roll: session.batch.enrollments.map((e) => {
        const mark = byEnrollment.get(e.id);
        return {
          enrollmentId: e.id,
          displayName: e.displayName,
          status: mark?.status ?? null,
          markedAt: mark?.markedAt.toISOString() ?? null,
          note: mark?.note ?? null,
        };
      }),
    };
  }

  async markAttendance(
    sessionId: string,
    user: AuthUser,
    dto: MarkAttendanceDto,
  ) {
    const markedByUserId = user.userId;
    const session = await this.requireSession(sessionId, dto.organisationId);
    await this.access.assertBatch(user, dto.organisationId, session.batchId, 'moderate');

    const results = [];
    for (const mark of dto.marks) {
      const enrollment = await this.prisma.instituteEnrollment.findUnique({
        where: { id: mark.enrollmentId },
      });
      if (
        !enrollment ||
        enrollment.organisationId !== dto.organisationId ||
        enrollment.batchId !== session.batchId
      ) {
        throw new BadRequestException(
          `Enrollment ${mark.enrollmentId} is not on this session's batch`,
        );
      }
      const row = await this.prisma.attendanceRecord.upsert({
        where: {
          sessionId_enrollmentId: {
            sessionId,
            enrollmentId: mark.enrollmentId,
          },
        },
        update: {
          status: mark.status,
          note: mark.note,
          markedByUserId,
          markedAt: new Date(),
        },
        create: {
          organisationId: dto.organisationId,
          sessionId,
          enrollmentId: mark.enrollmentId,
          status: mark.status,
          note: mark.note,
          markedByUserId,
        },
      });
      results.push({
        id: row.id,
        enrollmentId: row.enrollmentId,
        status: row.status,
        markedAt: row.markedAt.toISOString(),
      });
    }
    return { sessionId, marks: results };
  }

  private mapSession(s: {
    id: string;
    organisationId: string;
    batchId: string;
    title: string;
    startsAt: Date;
    endsAt: Date | null;
    notes: string | null;
    joinUrl?: string | null;
    recordingUrl?: string | null;
    createdAt: Date;
  }) {
    return {
      id: s.id,
      organisationId: s.organisationId,
      batchId: s.batchId,
      title: s.title,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt?.toISOString() ?? null,
      notes: s.notes,
      joinUrl: s.joinUrl ?? null,
      recordingUrl: s.recordingUrl ?? null,
      createdAt: s.createdAt.toISOString(),
    };
  }
}
