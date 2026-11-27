import type {
  Assignment,
  CourseModule,
  Material,
  Quiz,
  QuizQuestion,
} from '@prisma/client';

export const iso = (d: Date | null | undefined) => d?.toISOString() ?? null;

export function mapModule(
  m: Pick<
    CourseModule,
    | 'id'
    | 'organisationId'
    | 'batchId'
    | 'title'
    | 'description'
    | 'sortOrder'
    | 'published'
    | 'createdAt'
  >,
) {
  return {
    id: m.id,
    organisationId: m.organisationId,
    batchId: m.batchId,
    title: m.title,
    description: m.description,
    sortOrder: m.sortOrder,
    published: m.published,
    createdAt: m.createdAt.toISOString(),
  };
}

export function mapMaterial(m: Material) {
  return {
    id: m.id,
    moduleId: m.moduleId,
    title: m.title,
    kind: m.kind,
    url: m.url,
    body: m.body,
    filePath: m.filePath,
    sortOrder: m.sortOrder,
    createdAt: m.createdAt.toISOString(),
  };
}

export function mapAssignment(a: Assignment) {
  return {
    id: a.id,
    moduleId: a.moduleId,
    title: a.title,
    description: a.description,
    dueAt: iso(a.dueAt),
    maxScore: a.maxScore,
    createdAt: a.createdAt.toISOString(),
  };
}

type QuizWith = Quiz & { questions: QuizQuestion[] };

/** Staff view: includes correct answers. */
export function mapQuizForStaff(q: QuizWith, attemptCount = 0) {
  return {
    id: q.id,
    moduleId: q.moduleId,
    title: q.title,
    description: q.description,
    timeLimitMin: q.timeLimitMin,
    maxAttempts: q.maxAttempts,
    published: q.published,
    attemptCount,
    maxScore: q.questions.reduce((n, x) => n + x.points, 0),
    questions: [...q.questions]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((x) => ({
        id: x.id,
        prompt: x.prompt,
        options: x.options,
        correctIndex: x.correctIndex,
        points: x.points,
      })),
  };
}

/** Student view: never exposes correctIndex. */
export function mapQuizForStudent(q: QuizWith) {
  return {
    id: q.id,
    moduleId: q.moduleId,
    title: q.title,
    description: q.description,
    timeLimitMin: q.timeLimitMin,
    maxAttempts: q.maxAttempts,
    maxScore: q.questions.reduce((n, x) => n + x.points, 0),
    questions: [...q.questions]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((x) => ({
        id: x.id,
        prompt: x.prompt,
        options: x.options,
        points: x.points,
      })),
  };
}
