import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PlanLimitService } from '../billing/plan-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateSubmissionDto,
  JoinBatchDto,
  QuizAttemptDto,
} from './dto/lms.dto';
import { LmsAccessService } from '../common/lms-access.service';
import { LmsProgressService } from './lms-progress.service';
import {
  iso,
  mapAssignment,
  mapMaterial,
  mapModule,
  mapQuizForStudent,
} from './lms.mappers';
import { StorageService } from './storage.service';

const DAY_MS = 86_400_000;

/** Student-facing LMS reads and writes. Everything is gated on an active enrolment. */
@Injectable()
export class LmsStudentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly access: LmsAccessService,
    private readonly progress: LmsProgressService,
    private readonly limits: PlanLimitService,
  ) {}

  private async activeBatches(studentUserId: string) {
    const rows = await this.prisma.instituteEnrollment.findMany({
      where: {
        studentUserId,
        status: 'active',
        batch: { archivedAt: null },
      },
      include: {
        batch: {
          include: {
            organisation: {
              select: {
                id: true,
                name: true,
                blockLmsWhenTuitionOverdue: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });
    const batches = rows.flatMap((r) => (r.batch ? [r.batch] : []));
    const blockedOrgIds = await this.orgsWithOverdueTuition(studentUserId);
    return batches.filter(
      (b) =>
        !b.organisation.blockLmsWhenTuitionOverdue ||
        !blockedOrgIds.has(b.organisationId),
    );
  }

  /** Orgs where this student has an OPEN tuition invoice (FR-L02). */
  private async orgsWithOverdueTuition(
    studentUserId: string,
  ): Promise<Set<string>> {
    const invoices = await this.prisma.tuitionInvoice.findMany({
      where: {
        status: 'OPEN',
        enrollment: { studentUserId, status: 'active' },
      },
      select: { organisationId: true },
    });
    return new Set(invoices.map((i) => i.organisationId));
  }

  private async assertTuitionAllowsLms(
    studentUserId: string,
    organisationId: string,
  ) {
    const org = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
      select: { blockLmsWhenTuitionOverdue: true, name: true },
    });
    if (!org?.blockLmsWhenTuitionOverdue) return;
    const blocked = await this.orgsWithOverdueTuition(studentUserId);
    if (blocked.has(organisationId)) {
      throw new ForbiddenException(
        `Class fees are overdue at ${org.name}. Pay under Payments to reopen Learning.`,
      );
    }
  }

  private async lecturersOf(batchIds: string[]) {
    const staff = await this.prisma.batchStaff.findMany({
      where: { batchId: { in: batchIds } },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(staff.map((s) => s.userId))] } },
      select: { id: true, name: true },
    });
    const names = new Map(users.map((u) => [u.id, u.name]));
    const byBatch = new Map<
      string,
      { userId: string; name: string; role: string }[]
    >();
    for (const s of staff) {
      const list = byBatch.get(s.batchId) ?? [];
      list.push({
        userId: s.userId,
        name: names.get(s.userId) ?? 'Staff',
        role: s.role,
      });
      byBatch.set(s.batchId, list);
    }
    return byBatch;
  }

  // ---------- Learning plan ----------

  async listBatchesForStudent(studentUserId: string) {
    const batches = await this.activeBatches(studentUserId);
    const lecturers = await this.lecturersOf(batches.map((b) => b.id));
    return Promise.all(
      batches.map(async (b) => {
        const [prog, next, moduleCount] = await Promise.all([
          this.progress.forStudents(b.id, [studentUserId]),
          this.prisma.classSession.findFirst({
            where: {
              batchId: b.id,
              startsAt: { gte: new Date(Date.now() - 3600_000) },
            },
            orderBy: { startsAt: 'asc' },
          }),
          this.prisma.courseModule.count({
            where: { batchId: b.id, published: true },
          }),
        ]);
        const p = prog.get(studentUserId)!;
        return {
          id: b.id,
          name: b.name,
          programme: b.programme,
          description: b.description,
          organisationName: b.organisation.name,
          moduleCount,
          progress: { total: p.total, done: p.done, percent: p.percent },
          lecturers: lecturers.get(b.id) ?? [],
          nextSession: next
            ? {
                id: next.id,
                title: next.title,
                startsAt: next.startsAt.toISOString(),
                joinUrl: next.joinUrl,
              }
            : null,
        };
      }),
    );
  }

  async dashboard(studentUserId: string) {
    const courses = await this.listBatchesForStudent(studentUserId);
    const batchIds = courses.map((c) => c.id);
    const now = new Date();
    const horizon = new Date(now.getTime() + 14 * DAY_MS);

    const [sessions, assignments, announcements] = await Promise.all([
      this.prisma.classSession.findMany({
        where: {
          batchId: { in: batchIds },
          startsAt: { gte: new Date(now.getTime() - 3600_000), lte: horizon },
        },
        orderBy: { startsAt: 'asc' },
        take: 12,
      }),
      this.prisma.assignment.findMany({
        where: {
          module: { batchId: { in: batchIds }, published: true },
          dueAt: { not: null },
          submissions: { none: { studentUserId } },
        },
        include: { module: { select: { batchId: true } } },
        orderBy: { dueAt: 'asc' },
        take: 12,
      }),
      this.prisma.batchAnnouncement.findMany({
        where: { batchId: { in: batchIds } },
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
        take: 5,
      }),
    ]);
    const names = new Map(courses.map((c) => [c.id, c.name]));
    const authors = await this.prisma.user.findMany({
      where: {
        id: { in: [...new Set(announcements.map((a) => a.authorUserId))] },
      },
      select: { id: true, name: true },
    });
    const authorName = new Map(authors.map((u) => [u.id, u.name]));

    const total = courses.reduce((n, c) => n + c.progress.total, 0);
    const done = courses.reduce((n, c) => n + c.progress.done, 0);
    return {
      totals: {
        total,
        completed: done,
        pending: total - done,
        courses: courses.length,
      },
      courses,
      upcoming: [
        ...sessions.map((s) => ({
          kind: 'SESSION' as const,
          id: s.id,
          batchId: s.batchId,
          batchName: names.get(s.batchId) ?? '',
          title: s.title,
          at: s.startsAt.toISOString(),
          joinUrl: s.joinUrl,
          overdue: false,
        })),
        ...assignments.map((a) => ({
          kind: 'ASSIGNMENT' as const,
          id: a.id,
          batchId: a.module.batchId,
          batchName: names.get(a.module.batchId) ?? '',
          title: a.title,
          at: a.dueAt!.toISOString(),
          joinUrl: null,
          overdue: a.dueAt! < now,
        })),
      ].sort((x, y) => x.at.localeCompare(y.at)),
      announcements: announcements.map((a) => ({
        id: a.id,
        batchId: a.batchId,
        batchName: names.get(a.batchId) ?? '',
        title: a.title,
        body: a.body,
        pinned: a.pinned,
        authorName: authorName.get(a.authorUserId) ?? 'Staff',
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }

  // ---------- Course ----------

  async getCourse(studentUserId: string, batchId: string) {
    const enrolment = await this.access.assertEnrolled(studentUserId, batchId);
    await this.assertTuitionAllowsLms(
      studentUserId,
      enrolment.organisationId,
    );
    const batch = enrolment.batch!;
    const [modules, sessions, announcements, lecturers, prog] =
      await Promise.all([
        this.prisma.courseModule.findMany({
          where: { batchId, published: true },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
          include: {
            materials: {
              orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
            },
            assignments: { orderBy: { createdAt: 'asc' } },
            quizzes: {
              where: { published: true },
              orderBy: { createdAt: 'asc' },
              include: { questions: { select: { points: true } } },
            },
          },
        }),
        this.prisma.classSession.findMany({
          where: { batchId },
          orderBy: { startsAt: 'asc' },
        }),
        this.prisma.batchAnnouncement.findMany({
          where: { batchId },
          orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }],
          take: 20,
        }),
        this.lecturersOf([batchId]),
        this.progress.forStudents(batchId, [studentUserId]),
      ]);

    const materialIds = modules.flatMap((m) => m.materials.map((x) => x.id));
    const assignmentIds = modules.flatMap((m) =>
      m.assignments.map((x) => x.id),
    );
    const quizIds = modules.flatMap((m) => m.quizzes.map((x) => x.id));
    const [done, subs, attempts] = await Promise.all([
      this.prisma.materialProgress.findMany({
        where: { studentUserId, materialId: { in: materialIds } },
        select: { materialId: true },
      }),
      this.prisma.submission.findMany({
        where: { studentUserId, assignmentId: { in: assignmentIds } },
      }),
      this.prisma.quizAttempt.findMany({
        where: { studentUserId, quizId: { in: quizIds } },
        orderBy: { submittedAt: 'asc' },
      }),
    ]);
    const doneSet = new Set(done.map((d) => d.materialId));
    const subBy = new Map(subs.map((s) => [s.assignmentId, s]));
    const authors = await this.prisma.user.findMany({
      where: {
        id: { in: [...new Set(announcements.map((a) => a.authorUserId))] },
      },
      select: { id: true, name: true },
    });
    const authorName = new Map(authors.map((u) => [u.id, u.name]));

    return {
      id: batch.id,
      name: batch.name,
      programme: batch.programme,
      description: batch.description,
      lecturers: lecturers.get(batchId) ?? [],
      progress: prog.get(studentUserId)!,
      modules: modules.map((m) => ({
        ...mapModule(m),
        materials: m.materials.map((mat) => ({
          ...mapMaterial(mat),
          completed: doneSet.has(mat.id),
        })),
        assignments: m.assignments.map((a) => {
          const s = subBy.get(a.id);
          const now = new Date();
          return {
            ...mapAssignment(a),
            status: s ? (s.gradedAt ? 'GRADED' : 'SUBMITTED') : 'NOT_SUBMITTED',
            overdue: !s && a.dueAt != null && a.dueAt < now,
            submission: s
              ? {
                  body: s.body,
                  submittedAt: s.submittedAt.toISOString(),
                  late: a.dueAt != null && s.submittedAt > a.dueAt,
                  gradeScore: s.gradeScore,
                  gradeFeedback: s.gradeFeedback,
                  gradedAt: iso(s.gradedAt),
                }
              : null,
          };
        }),
        quizzes: m.quizzes.map((q) => {
          const mine = attempts.filter((a) => a.quizId === q.id);
          const best = mine.reduce<number | null>(
            (b, a) => (b == null || a.score > b ? a.score : b),
            null,
          );
          return {
            id: q.id,
            moduleId: q.moduleId,
            title: q.title,
            description: q.description,
            timeLimitMin: q.timeLimitMin,
            maxAttempts: q.maxAttempts,
            maxScore: q.questions.reduce((n, x) => n + x.points, 0),
            attemptsUsed: mine.length,
            attemptsLeft: Math.max(0, q.maxAttempts - mine.length),
            bestScore: best,
          };
        }),
      })),
      sessions: sessions.map((s) => ({
        id: s.id,
        title: s.title,
        startsAt: s.startsAt.toISOString(),
        endsAt: iso(s.endsAt),
        notes: s.notes,
        joinUrl: s.joinUrl,
        recordingUrl: s.recordingUrl,
      })),
      announcements: announcements.map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        pinned: a.pinned,
        authorName: authorName.get(a.authorUserId) ?? 'Staff',
        createdAt: a.createdAt.toISOString(),
      })),
    };
  }

  /** Legacy flat listing (kept for the mobile client). */
  async listModulesForStudent(studentUserId: string, batchId?: string) {
    const batches = await this.activeBatches(studentUserId);
    const ids = batches
      .map((b) => b.id)
      .filter((id) => !batchId || id === batchId);
    if (!ids.length) return [];
    const rows = await this.prisma.courseModule.findMany({
      where: { batchId: { in: ids }, published: true },
      orderBy: [{ batchId: 'asc' }, { sortOrder: 'asc' }],
      include: {
        materials: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        assignments: true,
        batch: { select: { name: true } },
      },
    });
    return rows.map((m) => ({
      ...mapModule(m),
      batchName: m.batch.name,
      materials: m.materials.map(mapMaterial),
      assignments: m.assignments.map(mapAssignment),
    }));
  }

  async listSessionsForStudent(studentUserId: string, batchId: string) {
    await this.access.assertEnrolled(studentUserId, batchId);
    const rows = await this.prisma.classSession.findMany({
      where: { batchId },
      orderBy: { startsAt: 'asc' },
    });
    return rows.map((s) => ({
      id: s.id,
      batchId: s.batchId,
      title: s.title,
      startsAt: s.startsAt.toISOString(),
      endsAt: iso(s.endsAt),
      notes: s.notes,
      joinUrl: s.joinUrl,
      recordingUrl: s.recordingUrl,
    }));
  }

  // ---------- Progress ----------

  async setMaterialProgress(
    studentUserId: string,
    materialId: string,
    completed: boolean,
  ) {
    const material = await this.prisma.material.findUnique({
      where: { id: materialId },
      include: { module: true },
    });
    if (!material || !material.module.published) {
      throw new NotFoundException('Material not found');
    }
    await this.access.assertEnrolled(studentUserId, material.module.batchId);
    if (completed) {
      await this.prisma.materialProgress.upsert({
        where: { materialId_studentUserId: { materialId, studentUserId } },
        update: {},
        create: { materialId, studentUserId },
      });
    } else {
      await this.prisma.materialProgress.deleteMany({
        where: { materialId, studentUserId },
      });
    }
    const prog = await this.progress.forStudents(material.module.batchId, [
      studentUserId,
    ]);
    return { materialId, completed, progress: prog.get(studentUserId)! };
  }

  // ---------- Assignments ----------

  async submitAssignment(studentUserId: string, dto: CreateSubmissionDto) {
    const assignment = await this.prisma.assignment.findUnique({
      where: { id: dto.assignmentId },
      include: { module: { include: { batch: true } } },
    });
    if (!assignment || !assignment.module.published) {
      throw new NotFoundException('Assignment not found');
    }
    await this.access.assertEnrolled(studentUserId, assignment.module.batchId);
    await this.assertTuitionAllowsLms(
      studentUserId,
      assignment.module.batch.organisationId,
    );
    if (!dto.body?.trim() && !dto.filePath) {
      throw new BadRequestException('Write an answer or attach a link');
    }

    const existing = await this.prisma.submission.findUnique({
      where: {
        assignmentId_studentUserId: {
          assignmentId: dto.assignmentId,
          studentUserId,
        },
      },
    });
    if (existing?.gradedAt) {
      throw new ConflictException(
        'This submission was already graded and is locked',
      );
    }

    let filePath = dto.filePath;
    if (dto.body && !filePath) {
      filePath = await this.storage.saveFromString(dto.body, 'txt');
    }
    const row = await this.prisma.submission.upsert({
      where: {
        assignmentId_studentUserId: {
          assignmentId: dto.assignmentId,
          studentUserId,
        },
      },
      update: {
        body: dto.body,
        filePath: filePath ?? null,
        submittedAt: new Date(),
      },
      create: {
        assignmentId: dto.assignmentId,
        studentUserId,
        body: dto.body,
        filePath: filePath ?? null,
      },
    });
    return {
      id: row.id,
      assignmentId: row.assignmentId,
      submittedAt: row.submittedAt.toISOString(),
      late: assignment.dueAt != null && row.submittedAt > assignment.dueAt,
    };
  }

  async listGradesForStudent(studentUserId: string) {
    const [subs, attempts] = await Promise.all([
      this.prisma.submission.findMany({
        where: { studentUserId },
        include: {
          assignment: { include: { module: { include: { batch: true } } } },
        },
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.quizAttempt.findMany({
        where: { studentUserId },
        include: {
          quiz: { include: { module: { include: { batch: true } } } },
        },
        orderBy: { submittedAt: 'desc' },
      }),
    ]);
    const quizBest = new Map<string, (typeof attempts)[number]>();
    for (const a of attempts) {
      const cur = quizBest.get(a.quizId);
      if (!cur || a.score > cur.score) quizBest.set(a.quizId, a);
    }
    return [
      ...subs.map((s) => ({
        id: s.id,
        kind: 'ASSIGNMENT' as const,
        assignmentId: s.assignmentId,
        assignmentTitle: s.assignment.title,
        batchId: s.assignment.module.batchId,
        batchName: s.assignment.module.batch.name,
        maxScore: s.assignment.maxScore,
        gradeScore: s.gradeScore,
        gradeFeedback: s.gradeFeedback,
        submittedAt: s.submittedAt.toISOString(),
        gradedAt: iso(s.gradedAt),
      })),
      ...[...quizBest.values()].map((a) => ({
        id: a.id,
        kind: 'QUIZ' as const,
        assignmentId: a.quizId,
        assignmentTitle: a.quiz.title,
        batchId: a.quiz.module.batchId,
        batchName: a.quiz.module.batch.name,
        maxScore: a.maxScore,
        gradeScore: a.score,
        gradeFeedback: null,
        submittedAt: a.submittedAt.toISOString(),
        gradedAt: a.submittedAt.toISOString(),
      })),
    ].sort((x, y) => y.submittedAt.localeCompare(x.submittedAt));
  }

  // ---------- Quizzes ----------

  async getQuiz(studentUserId: string, quizId: string) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true, module: true },
    });
    if (!quiz || !quiz.published || !quiz.module.published) {
      throw new NotFoundException('Quiz not found');
    }
    await this.access.assertEnrolled(studentUserId, quiz.module.batchId);
    const used = await this.prisma.quizAttempt.count({
      where: { quizId, studentUserId },
    });
    return {
      ...mapQuizForStudent(quiz),
      attemptsUsed: used,
      attemptsLeft: Math.max(0, quiz.maxAttempts - used),
    };
  }

  async attemptQuiz(
    studentUserId: string,
    quizId: string,
    dto: QuizAttemptDto,
  ) {
    const quiz = await this.prisma.quiz.findUnique({
      where: { id: quizId },
      include: { questions: true, module: true },
    });
    if (!quiz || !quiz.published || !quiz.module.published) {
      throw new NotFoundException('Quiz not found');
    }
    await this.access.assertEnrolled(studentUserId, quiz.module.batchId);
    const used = await this.prisma.quizAttempt.count({
      where: { quizId, studentUserId },
    });
    if (used >= quiz.maxAttempts) {
      throw new ForbiddenException('No attempts left for this quiz');
    }

    let score = 0;
    const review = quiz.questions
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((q) => {
        const selected = dto.answers[q.id];
        const correct =
          Number.isInteger(selected) && selected === q.correctIndex;
        if (correct) score += q.points;
        return {
          questionId: q.id,
          selected: Number.isInteger(selected) ? selected : null,
          correctIndex: q.correctIndex,
          correct,
          points: q.points,
        };
      });
    const maxScore = quiz.questions.reduce((n, q) => n + q.points, 0);
    const attempt = await this.prisma.quizAttempt.create({
      data: { quizId, studentUserId, answers: dto.answers, score, maxScore },
    });
    return {
      id: attempt.id,
      score,
      maxScore,
      attemptsLeft: Math.max(0, quiz.maxAttempts - used - 1),
      review,
    };
  }

  // ---------- Join with code ----------

  async joinWithCode(studentUserId: string, dto: JoinBatchDto) {
    const code = dto.code.trim().toUpperCase();
    const batch = await this.prisma.batch.findUnique({
      where: { joinCode: code },
    });
    if (!batch || batch.archivedAt) {
      throw new NotFoundException('That join code is not valid');
    }
    const existing = await this.prisma.instituteEnrollment.findFirst({
      where: { studentUserId, batchId: batch.id },
    });
    if (existing?.status === 'active') {
      throw new ConflictException('You are already enrolled in this course');
    }
    if (existing) {
      throw new ForbiddenException(
        'Your enrolment was removed; contact the institute',
      );
    }
    await this.limits.assertCanEnrollStudent(batch.organisationId);
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: studentUserId },
      select: { name: true },
    });
    await this.prisma.instituteEnrollment.create({
      data: {
        organisationId: batch.organisationId,
        batchId: batch.id,
        studentUserId,
        displayName: user.name,
      },
    });
    return { batchId: batch.id, name: batch.name };
  }
}
