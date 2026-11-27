import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MaterialKind, Prisma } from '@prisma/client';
import type { AuthUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { LmsAccessService } from '../common/lms-access.service';
import {
  CreateAssignmentDto,
  CreateMaterialDto,
  CreateModuleDto,
  CreateQuizDto,
  GradeSubmissionDto,
  UpdateAssignmentDto,
  UpdateMaterialDto,
  UpdateModuleDto,
  UpdateQuizDto,
} from './dto/lms.dto';
import {
  iso,
  mapAssignment,
  mapMaterial,
  mapModule,
  mapQuizForStaff,
} from './lms.mappers';
import { StorageService } from './storage.service';

const moduleInclude = {
  materials: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
  assignments: {
    orderBy: { createdAt: 'asc' },
    include: { submissions: { select: { gradedAt: true } } },
  },
  quizzes: {
    orderBy: { createdAt: 'asc' },
    include: { questions: true, _count: { select: { attempts: true } } },
  },
} satisfies Prisma.CourseModuleInclude;

type StaffModuleRow = Prisma.CourseModuleGetPayload<{
  include: typeof moduleInclude;
}>;

/** Staff-side authoring + grading. Every call is checked against the actor's batch role. */
@Injectable()
export class LmsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly access: LmsAccessService,
  ) {}

  // ---------- Modules ----------

  async createModule(user: AuthUser, dto: CreateModuleDto) {
    await this.access.assertBatch(
      user,
      dto.organisationId,
      dto.batchId,
      'author',
    );
    const last = await this.prisma.courseModule.aggregate({
      where: { batchId: dto.batchId },
      _max: { sortOrder: true },
    });
    const row = await this.prisma.courseModule.create({
      data: {
        organisationId: dto.organisationId,
        batchId: dto.batchId,
        title: dto.title,
        description: dto.description,
        sortOrder: dto.sortOrder ?? (last._max.sortOrder ?? -1) + 1,
        published: dto.published ?? false,
      },
    });
    return mapModule(row);
  }

  async listModulesForStaff(
    user: AuthUser,
    organisationId: string,
    batchId: string,
  ) {
    await this.access.assertBatch(user, organisationId, batchId, 'view');
    const rows = await this.prisma.courseModule.findMany({
      where: { organisationId, batchId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: moduleInclude,
    });
    return rows.map((m) => this.mapStaffModule(m));
  }

  async getModuleForStaff(
    user: AuthUser,
    organisationId: string,
    moduleId: string,
  ) {
    await this.access.assertModule(user, organisationId, moduleId, 'view');
    const m = await this.prisma.courseModule.findUniqueOrThrow({
      where: { id: moduleId },
      include: { ...moduleInclude, batch: { select: { name: true } } },
    });
    return { ...this.mapStaffModule(m), batchName: m.batch.name };
  }

  async updateModule(user: AuthUser, moduleId: string, dto: UpdateModuleDto) {
    await this.access.assertModule(
      user,
      dto.organisationId,
      moduleId,
      'author',
    );
    const row = await this.prisma.courseModule.update({
      where: { id: moduleId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
        ...(dto.published !== undefined ? { published: dto.published } : {}),
      },
    });
    return mapModule(row);
  }

  async deleteModule(user: AuthUser, organisationId: string, moduleId: string) {
    await this.access.assertModule(user, organisationId, moduleId, 'author');
    await this.prisma.courseModule.delete({ where: { id: moduleId } });
    return { ok: true };
  }

  // ---------- Materials ----------

  async createMaterial(user: AuthUser, dto: CreateMaterialDto) {
    await this.access.assertModule(
      user,
      dto.organisationId,
      dto.moduleId,
      'author',
    );
    let filePath = dto.filePath;
    if (dto.body && !filePath) {
      filePath = await this.storage.saveFromString(dto.body, 'md');
    }
    const last = await this.prisma.material.aggregate({
      where: { moduleId: dto.moduleId },
      _max: { sortOrder: true },
    });
    const row = await this.prisma.material.create({
      data: {
        moduleId: dto.moduleId,
        title: dto.title,
        kind: dto.kind ?? MaterialKind.LINK,
        url: dto.url,
        body: dto.body,
        filePath: filePath ?? null,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
    });
    return mapMaterial(row);
  }

  async updateMaterial(
    user: AuthUser,
    materialId: string,
    dto: UpdateMaterialDto,
  ) {
    await this.access.assertMaterial(
      user,
      dto.organisationId,
      materialId,
      'author',
    );
    const row = await this.prisma.material.update({
      where: { id: materialId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.kind !== undefined ? { kind: dto.kind } : {}),
        ...(dto.url !== undefined ? { url: dto.url } : {}),
        ...(dto.body !== undefined ? { body: dto.body } : {}),
        ...(dto.filePath !== undefined ? { filePath: dto.filePath } : {}),
      },
    });
    return mapMaterial(row);
  }

  async deleteMaterial(
    user: AuthUser,
    organisationId: string,
    materialId: string,
  ) {
    await this.access.assertMaterial(
      user,
      organisationId,
      materialId,
      'author',
    );
    await this.prisma.material.delete({ where: { id: materialId } });
    return { ok: true };
  }

  // ---------- Assignments ----------

  async createAssignment(user: AuthUser, dto: CreateAssignmentDto) {
    await this.access.assertModule(
      user,
      dto.organisationId,
      dto.moduleId,
      'author',
    );
    const row = await this.prisma.assignment.create({
      data: {
        moduleId: dto.moduleId,
        title: dto.title,
        description: dto.description,
        dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
        maxScore: dto.maxScore ?? 100,
      },
    });
    return mapAssignment(row);
  }

  async updateAssignment(
    user: AuthUser,
    assignmentId: string,
    dto: UpdateAssignmentDto,
  ) {
    await this.access.assertAssignment(
      user,
      dto.organisationId,
      assignmentId,
      'author',
    );
    const row = await this.prisma.assignment.update({
      where: { id: assignmentId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.description !== undefined
          ? { description: dto.description }
          : {}),
        ...(dto.dueAt !== undefined
          ? { dueAt: dto.dueAt ? new Date(dto.dueAt) : null }
          : {}),
        ...(dto.maxScore !== undefined ? { maxScore: dto.maxScore } : {}),
      },
    });
    return mapAssignment(row);
  }

  async deleteAssignment(
    user: AuthUser,
    organisationId: string,
    assignmentId: string,
  ) {
    await this.access.assertAssignment(
      user,
      organisationId,
      assignmentId,
      'author',
    );
    await this.prisma.assignment.delete({ where: { id: assignmentId } });
    return { ok: true };
  }

  async listSubmissions(
    user: AuthUser,
    organisationId: string,
    assignmentId: string,
  ) {
    const a = await this.access.assertAssignment(
      user,
      organisationId,
      assignmentId,
      'view',
    );
    const rows = await this.prisma.submission.findMany({
      where: { assignmentId },
      orderBy: { submittedAt: 'desc' },
    });
    const users = await this.prisma.user.findMany({
      where: { id: { in: [...new Set(rows.map((r) => r.studentUserId))] } },
      select: { id: true, name: true, email: true },
    });
    const byId = new Map(users.map((u) => [u.id, u]));
    return {
      assignment: mapAssignment(a),
      submissions: rows.map((s) => ({
        id: s.id,
        studentUserId: s.studentUserId,
        studentName: byId.get(s.studentUserId)?.name ?? 'Student',
        studentEmail: byId.get(s.studentUserId)?.email ?? null,
        body: s.body,
        filePath: s.filePath,
        submittedAt: s.submittedAt.toISOString(),
        late: a.dueAt != null && s.submittedAt > a.dueAt,
        gradeScore: s.gradeScore,
        gradeFeedback: s.gradeFeedback,
        gradedAt: iso(s.gradedAt),
      })),
    };
  }

  async gradeSubmission(
    user: AuthUser,
    submissionId: string,
    dto: GradeSubmissionDto,
  ) {
    const submission = await this.prisma.submission.findUnique({
      where: { id: submissionId },
      include: { assignment: { include: { module: true } } },
    });
    if (!submission) throw new NotFoundException('Submission not found');
    await this.access.assertBatch(
      user,
      dto.organisationId,
      submission.assignment.module.batchId,
      'moderate',
    );
    if (submission.assignment.module.organisationId !== dto.organisationId) {
      throw new NotFoundException('Submission not found');
    }
    if (dto.gradeScore > submission.assignment.maxScore) {
      throw new BadRequestException(
        `Score cannot exceed ${submission.assignment.maxScore}`,
      );
    }
    const row = await this.prisma.submission.update({
      where: { id: submissionId },
      data: {
        gradeScore: dto.gradeScore,
        gradeFeedback: dto.gradeFeedback,
        gradedAt: new Date(),
        gradedByUserId: user.userId,
      },
    });
    return {
      id: row.id,
      gradeScore: row.gradeScore,
      gradeFeedback: row.gradeFeedback,
      gradedAt: iso(row.gradedAt),
    };
  }

  // ---------- Quizzes ----------

  async createQuiz(user: AuthUser, dto: CreateQuizDto) {
    await this.access.assertModule(
      user,
      dto.organisationId,
      dto.moduleId,
      'author',
    );
    this.assertQuestions(dto.questions);
    const row = await this.prisma.quiz.create({
      data: {
        moduleId: dto.moduleId,
        title: dto.title,
        description: dto.description,
        timeLimitMin: dto.timeLimitMin ?? null,
        maxAttempts: dto.maxAttempts ?? 1,
        published: dto.published ?? true,
        questions: {
          create: dto.questions.map((q, i) => ({
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            points: q.points ?? 1,
            sortOrder: i,
          })),
        },
      },
      include: { questions: true },
    });
    return mapQuizForStaff(row);
  }

  async updateQuiz(user: AuthUser, quizId: string, dto: UpdateQuizDto) {
    await this.access.assertQuiz(user, dto.organisationId, quizId, 'author');
    if (dto.questions) {
      this.assertQuestions(dto.questions);
      const attempts = await this.prisma.quizAttempt.count({
        where: { quizId },
      });
      if (attempts > 0) {
        throw new ConflictException(
          'Questions cannot change once students have attempted the quiz',
        );
      }
    }
    const row = await this.prisma.$transaction(async (tx) => {
      if (dto.questions) {
        await tx.quizQuestion.deleteMany({ where: { quizId } });
        await tx.quizQuestion.createMany({
          data: dto.questions.map((q, i) => ({
            quizId,
            prompt: q.prompt,
            options: q.options,
            correctIndex: q.correctIndex,
            points: q.points ?? 1,
            sortOrder: i,
          })),
        });
      }
      return tx.quiz.update({
        where: { id: quizId },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description }
            : {}),
          ...(dto.timeLimitMin !== undefined
            ? { timeLimitMin: dto.timeLimitMin }
            : {}),
          ...(dto.maxAttempts !== undefined
            ? { maxAttempts: dto.maxAttempts }
            : {}),
          ...(dto.published !== undefined ? { published: dto.published } : {}),
        },
        include: { questions: true, _count: { select: { attempts: true } } },
      });
    });
    return mapQuizForStaff(row, row._count.attempts);
  }

  async deleteQuiz(user: AuthUser, organisationId: string, quizId: string) {
    await this.access.assertQuiz(user, organisationId, quizId, 'author');
    await this.prisma.quiz.delete({ where: { id: quizId } });
    return { ok: true };
  }

  private assertQuestions(
    questions: { options: string[]; correctIndex: number }[],
  ) {
    for (const [i, q] of questions.entries()) {
      if (q.correctIndex >= q.options.length) {
        throw new BadRequestException(
          `Question ${i + 1}: correct answer must be one of the options`,
        );
      }
    }
  }

  private mapStaffModule(m: StaffModuleRow) {
    return {
      ...mapModule(m),
      materials: m.materials.map(mapMaterial),
      assignments: m.assignments.map((a) => ({
        ...mapAssignment(a),
        submissionCount: a.submissions.length,
        pendingCount: a.submissions.filter((s) => !s.gradedAt).length,
      })),
      quizzes: m.quizzes.map((q) => mapQuizForStaff(q, q._count.attempts)),
    };
  }
}
