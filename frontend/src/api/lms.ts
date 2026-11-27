import { apiRequest } from './client';

export type MaterialKind = 'LINK' | 'DOCUMENT' | 'RECORDING';
/** Per-batch role: COORDINATOR = institute owner/admin, LECTURER = teacher, MODERATOR = TA. */
export type BatchRole = 'COORDINATOR' | 'LECTURER' | 'MODERATOR';

// ---------- Shared shapes ----------

export type ApiCourseModule = {
  id: string;
  organisationId: string;
  batchId: string;
  title: string;
  description: string | null;
  sortOrder: number;
  published: boolean;
  createdAt: string;
};

export type ApiLmsMaterial = {
  id: string;
  moduleId: string;
  title: string;
  kind: MaterialKind;
  url: string | null;
  body: string | null;
  filePath: string | null;
  sortOrder: number;
  createdAt: string;
};

export type ApiLmsAssignment = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  maxScore: number;
  createdAt: string;
};

export type ApiAnnouncement = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  authorName: string;
  createdAt: string;
};

export type ApiThreadSummary = {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  locked: boolean;
  hidden: boolean;
  authorName: string;
  authorIsStaff: boolean;
  replyCount: number;
  answered: boolean;
  createdAt: string;
  lastActivityAt: string;
};

export type ApiPost = {
  id: string;
  body: string;
  hidden: boolean;
  isAnswer: boolean;
  authorName: string;
  authorIsStaff: boolean;
  createdAt: string;
};

export type ApiThread = Omit<ApiThreadSummary, 'replyCount' | 'answered' | 'lastActivityAt'> & {
  batchId: string;
  posts: ApiPost[];
};

export type ApiBatchStaff = { userId: string; name: string; role: 'LECTURER' | 'MODERATOR' };

export type ApiProgress = { total: number; done: number; percent: number };

// ---------- Student ----------

export type ApiStudentBatch = {
  id: string;
  name: string;
  programme: string | null;
  description: string | null;
  organisationName: string;
  moduleCount: number;
  progress: ApiProgress;
  lecturers: ApiBatchStaff[];
  nextSession: { id: string; title: string; startsAt: string; joinUrl: string | null } | null;
};

export type ApiDashboardItem = {
  kind: 'SESSION' | 'ASSIGNMENT';
  id: string;
  batchId: string;
  batchName: string;
  title: string;
  at: string;
  joinUrl: string | null;
  overdue: boolean;
};

export type ApiStudentDashboard = {
  totals: { total: number; completed: number; pending: number; courses: number };
  courses: ApiStudentBatch[];
  upcoming: ApiDashboardItem[];
  announcements: (ApiAnnouncement & { batchId: string; batchName: string })[];
};

export type ApiStudentAssignment = ApiLmsAssignment & {
  status: 'NOT_SUBMITTED' | 'SUBMITTED' | 'GRADED';
  overdue: boolean;
  submission: {
    body: string | null;
    submittedAt: string;
    late: boolean;
    gradeScore: number | null;
    gradeFeedback: string | null;
    gradedAt: string | null;
  } | null;
};

export type ApiStudentQuizCard = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  timeLimitMin: number | null;
  maxAttempts: number;
  maxScore: number;
  attemptsUsed: number;
  attemptsLeft: number;
  bestScore: number | null;
};

export type ApiStudentModule = ApiCourseModule & {
  materials: (ApiLmsMaterial & { completed: boolean })[];
  assignments: ApiStudentAssignment[];
  quizzes: ApiStudentQuizCard[];
};

export type ApiStudentSession = {
  id: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  notes: string | null;
  joinUrl: string | null;
  recordingUrl: string | null;
};

export type ApiStudentCourse = {
  id: string;
  name: string;
  programme: string | null;
  description: string | null;
  lecturers: ApiBatchStaff[];
  progress: ApiProgress & { lastActiveAt: string | null };
  modules: ApiStudentModule[];
  sessions: ApiStudentSession[];
  announcements: ApiAnnouncement[];
};

export type ApiGrade = {
  id: string;
  kind: 'ASSIGNMENT' | 'QUIZ';
  assignmentId: string;
  assignmentTitle: string;
  batchId: string;
  batchName: string;
  maxScore: number;
  gradeScore: number | null;
  gradeFeedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
};

export type ApiQuizQuestionStudent = { id: string; prompt: string; options: string[]; points: number };

export type ApiStudentQuiz = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  timeLimitMin: number | null;
  maxAttempts: number;
  maxScore: number;
  attemptsUsed: number;
  attemptsLeft: number;
  questions: ApiQuizQuestionStudent[];
};

export type ApiQuizResult = {
  id: string;
  score: number;
  maxScore: number;
  attemptsLeft: number;
  review: {
    questionId: string;
    selected: number | null;
    correctIndex: number;
    correct: boolean;
    points: number;
  }[];
};

// ---------- Staff ----------

export type ApiQuizQuestionStaff = ApiQuizQuestionStudent & { correctIndex: number };

export type ApiStaffQuiz = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  timeLimitMin: number | null;
  maxAttempts: number;
  published: boolean;
  attemptCount: number;
  maxScore: number;
  questions: ApiQuizQuestionStaff[];
};

export type ApiStaffAssignment = ApiLmsAssignment & { submissionCount: number; pendingCount: number };

export type ApiStaffModule = ApiCourseModule & {
  materials: ApiLmsMaterial[];
  assignments: ApiStaffAssignment[];
  quizzes: ApiStaffQuiz[];
  batchName?: string;
};

export type ApiStaffCourseCard = {
  id: string;
  name: string;
  programme: string | null;
  description: string | null;
  archived: boolean;
  myRole: BatchRole | null;
  studentCount: number;
  moduleCount: number;
  pendingGrading: number;
  staff: ApiBatchStaff[];
  nextSession: { id: string; title: string; startsAt: string } | null;
};

export type ApiStaffCourse = {
  id: string;
  name: string;
  programme: string | null;
  description: string | null;
  archived: boolean;
  myRole: BatchRole;
  /** null for moderators */
  joinCode: string | null;
  studentCount: number;
  staff: ApiBatchStaff[];
};

export type ApiRosterRow = {
  enrollmentId: string;
  studentUserId: string | null;
  displayName: string;
  email: string | null;
  status: string;
  progressPercent: number;
  itemsDone: number;
  itemsTotal: number;
  lastActiveAt: string | null;
  attendancePercent: number | null;
  linked: boolean;
};

export type ApiGradebook = {
  columns: {
    key: string;
    kind: 'ASSIGNMENT' | 'QUIZ';
    id: string;
    title: string;
    moduleTitle: string;
    maxScore: number;
    dueAt: string | null;
  }[];
  rows: {
    enrollmentId: string;
    studentUserId: string;
    displayName: string;
    cells: { key: string; status: 'MISSING' | 'SUBMITTED' | 'GRADED'; score: number | null; submissionId?: string }[];
    totalScore: number;
    totalMax: number;
    percent: number | null;
  }[];
};

export type ApiSubmissionRow = {
  id: string;
  studentUserId: string;
  studentName: string;
  studentEmail: string | null;
  body: string | null;
  filePath: string | null;
  submittedAt: string;
  late: boolean;
  gradeScore: number | null;
  gradeFeedback: string | null;
  gradedAt: string | null;
};

// ---------- Helpers ----------

const q = (params: Record<string, string | undefined>) => {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) qs.set(k, v);
  return qs.toString();
};
const enc = encodeURIComponent;
const staff = <T>(token: string, path: string, method: string, body?: unknown) =>
  apiRequest<T>(`/institute/lms${path}`, { method, token, body });
const student = <T>(token: string, path: string, method = 'GET', body?: unknown) =>
  apiRequest<T>(`/student/lms${path}`, { method, token, body });

// ---------- Staff: courses ----------

export const listStaffCourses = (token: string, organisationId: string) =>
  staff<ApiStaffCourseCard[]>(token, `/courses?${q({ organisationId })}`, 'GET');

export const getStaffCourse = (token: string, organisationId: string, batchId: string) =>
  staff<ApiStaffCourse>(token, `/batches/${enc(batchId)}?${q({ organisationId })}`, 'GET');

export const updateStaffCourse = (
  token: string,
  batchId: string,
  body: {
    organisationId: string;
    name?: string;
    programme?: string;
    description?: string;
    archived?: boolean;
    joinEnabled?: boolean;
  },
) => staff<ApiStaffCourse>(token, `/batches/${enc(batchId)}`, 'PATCH', body);

export const setCourseStaff = (
  token: string,
  batchId: string,
  body: { organisationId: string; staff: { userId: string; role: 'LECTURER' | 'MODERATOR' }[] },
) => staff<ApiStaffCourse>(token, `/batches/${enc(batchId)}/staff`, 'PUT', body);

export const listCourseRoster = (token: string, organisationId: string, batchId: string) =>
  staff<ApiRosterRow[]>(token, `/batches/${enc(batchId)}/roster?${q({ organisationId })}`, 'GET');

export const enrolStudentByEmail = (
  token: string,
  batchId: string,
  body: { organisationId: string; email: string },
) => staff<{ enrollmentId: string }>(token, `/batches/${enc(batchId)}/students`, 'POST', body);

export const removeCourseStudent = (
  token: string,
  organisationId: string,
  batchId: string,
  enrollmentId: string,
) =>
  staff<{ ok: true }>(
    token,
    `/batches/${enc(batchId)}/students/${enc(enrollmentId)}?${q({ organisationId })}`,
    'DELETE',
  );

export const getCourseGradebook = (token: string, organisationId: string, batchId: string) =>
  staff<ApiGradebook>(token, `/batches/${enc(batchId)}/gradebook?${q({ organisationId })}`, 'GET');

// ---------- Staff: content ----------

export const listStaffLmsModules = (token: string, organisationId: string, batchId: string) =>
  staff<ApiStaffModule[]>(token, `/modules?${q({ organisationId, batchId })}`, 'GET');

export const getStaffLmsModule = (token: string, organisationId: string, moduleId: string) =>
  staff<ApiStaffModule>(token, `/modules/${enc(moduleId)}?${q({ organisationId })}`, 'GET');

export const createLmsModule = (
  token: string,
  body: { organisationId: string; batchId: string; title: string; description?: string; published?: boolean },
) => staff<ApiCourseModule>(token, '/modules', 'POST', body);

export const updateLmsModule = (
  token: string,
  moduleId: string,
  body: {
    organisationId: string;
    title?: string;
    description?: string;
    sortOrder?: number;
    published?: boolean;
  },
) => staff<ApiCourseModule>(token, `/modules/${enc(moduleId)}`, 'PATCH', body);

export const deleteLmsModule = (token: string, organisationId: string, moduleId: string) =>
  staff<{ ok: true }>(token, `/modules/${enc(moduleId)}?${q({ organisationId })}`, 'DELETE');

export const createLmsMaterial = (
  token: string,
  body: {
    organisationId: string;
    moduleId: string;
    title: string;
    kind?: MaterialKind;
    url?: string;
    body?: string;
    filePath?: string;
  },
) => staff<ApiLmsMaterial>(token, '/materials', 'POST', body);

/** Multipart upload (max 10MB). Returns storage path for material.filePath. */
export async function uploadLmsFile(
  token: string,
  organisationId: string,
  file: File,
): Promise<{ filePath: string; publicUrl: string; bytes: number }> {
  const form = new FormData();
  form.append('file', file);
  const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || 'http://localhost:3000/api';
  const res = await fetch(
    `${base}/institute/lms/uploads?organisationId=${encodeURIComponent(organisationId)}`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      body: form,
    },
  );
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data === 'object' && data && 'message' in data
        ? String((data as { message: unknown }).message)
        : res.statusText;
    throw new Error(message || 'Upload failed');
  }
  return data as { filePath: string; publicUrl: string; bytes: number };
}

export const updateLmsMaterial = (
  token: string,
  materialId: string,
  body: {
    organisationId: string;
    title?: string;
    kind?: MaterialKind;
    url?: string;
    body?: string;
    filePath?: string;
  },
) => staff<ApiLmsMaterial>(token, `/materials/${enc(materialId)}`, 'PATCH', body);

export const deleteLmsMaterial = (token: string, organisationId: string, materialId: string) =>
  staff<{ ok: true }>(token, `/materials/${enc(materialId)}?${q({ organisationId })}`, 'DELETE');

export const createLmsAssignment = (
  token: string,
  body: {
    organisationId: string;
    moduleId: string;
    title: string;
    description?: string;
    dueAt?: string;
    maxScore?: number;
  },
) => staff<ApiLmsAssignment>(token, '/assignments', 'POST', body);

export const updateLmsAssignment = (
  token: string,
  assignmentId: string,
  body: {
    organisationId: string;
    title?: string;
    description?: string;
    dueAt?: string;
    maxScore?: number;
  },
) => staff<ApiLmsAssignment>(token, `/assignments/${enc(assignmentId)}`, 'PATCH', body);

export const deleteLmsAssignment = (token: string, organisationId: string, assignmentId: string) =>
  staff<{ ok: true }>(token, `/assignments/${enc(assignmentId)}?${q({ organisationId })}`, 'DELETE');

export const listLmsSubmissions = (token: string, organisationId: string, assignmentId: string) =>
  staff<{ assignment: ApiLmsAssignment; submissions: ApiSubmissionRow[] }>(
    token,
    `/assignments/${enc(assignmentId)}/submissions?${q({ organisationId })}`,
    'GET',
  );

export const gradeLmsSubmission = (
  token: string,
  submissionId: string,
  body: { organisationId: string; gradeScore: number; gradeFeedback?: string },
) =>
  staff<{ id: string; gradeScore: number | null; gradeFeedback: string | null; gradedAt: string | null }>(
    token,
    `/submissions/${enc(submissionId)}/grade`,
    'PATCH',
    body,
  );

export type QuizQuestionInput = { prompt: string; options: string[]; correctIndex: number; points?: number };

export const createLmsQuiz = (
  token: string,
  body: {
    organisationId: string;
    moduleId: string;
    title: string;
    description?: string;
    timeLimitMin?: number | null;
    maxAttempts?: number;
    published?: boolean;
    questions: QuizQuestionInput[];
  },
) => staff<ApiStaffQuiz>(token, '/quizzes', 'POST', body);

export const updateLmsQuiz = (
  token: string,
  quizId: string,
  body: {
    organisationId: string;
    title?: string;
    description?: string;
    timeLimitMin?: number | null;
    maxAttempts?: number;
    published?: boolean;
    questions?: QuizQuestionInput[];
  },
) => staff<ApiStaffQuiz>(token, `/quizzes/${enc(quizId)}`, 'PATCH', body);

export const deleteLmsQuiz = (token: string, organisationId: string, quizId: string) =>
  staff<{ ok: true }>(token, `/quizzes/${enc(quizId)}?${q({ organisationId })}`, 'DELETE');

// ---------- Staff: community ----------

export const listStaffAnnouncements = (token: string, organisationId: string, batchId: string) =>
  staff<ApiAnnouncement[]>(token, `/batches/${enc(batchId)}/announcements?${q({ organisationId })}`, 'GET');

export const createAnnouncement = (
  token: string,
  batchId: string,
  body: { organisationId: string; title: string; body: string; pinned?: boolean },
) => staff<ApiAnnouncement>(token, `/batches/${enc(batchId)}/announcements`, 'POST', body);

export const updateAnnouncement = (
  token: string,
  id: string,
  body: { organisationId: string; title?: string; body?: string; pinned?: boolean },
) => staff<ApiAnnouncement>(token, `/announcements/${enc(id)}`, 'PATCH', body);

export const deleteAnnouncement = (token: string, organisationId: string, id: string) =>
  staff<{ ok: true }>(token, `/announcements/${enc(id)}?${q({ organisationId })}`, 'DELETE');

export const listStaffThreads = (token: string, organisationId: string, batchId: string) =>
  staff<ApiThreadSummary[]>(token, `/batches/${enc(batchId)}/threads?${q({ organisationId })}`, 'GET');

export const createStaffThread = (
  token: string,
  organisationId: string,
  batchId: string,
  body: { title: string; body: string },
) => staff<ApiThread>(token, `/batches/${enc(batchId)}/threads?${q({ organisationId })}`, 'POST', body);

export const getStaffThread = (token: string, organisationId: string, threadId: string) =>
  staff<ApiThread>(token, `/threads/${enc(threadId)}?${q({ organisationId })}`, 'GET');

export const replyStaffThread = (
  token: string,
  organisationId: string,
  threadId: string,
  body: { body: string },
) => staff<ApiThread>(token, `/threads/${enc(threadId)}/posts?${q({ organisationId })}`, 'POST', body);

export const moderateThread = (
  token: string,
  threadId: string,
  body: { organisationId: string; pinned?: boolean; locked?: boolean; hidden?: boolean },
) => staff<ApiThread>(token, `/threads/${enc(threadId)}`, 'PATCH', body);

export const moderatePost = (
  token: string,
  postId: string,
  body: { organisationId: string; hidden?: boolean; isAnswer?: boolean },
) => staff<ApiThread>(token, `/posts/${enc(postId)}`, 'PATCH', body);

// ---------- Student ----------

export const getStudentDashboard = (token: string) => student<ApiStudentDashboard>(token, '/dashboard');
export const listStudentLmsBatches = (token: string) => student<ApiStudentBatch[]>(token, '/batches');
export const getStudentCourse = (token: string, batchId: string) =>
  student<ApiStudentCourse>(token, `/batches/${enc(batchId)}`);
export const joinCourseWithCode = (token: string, code: string) =>
  student<{ batchId: string; name: string }>(token, '/join', 'POST', { code });
export const setMaterialCompleted = (token: string, materialId: string, completed: boolean) =>
  student<{ materialId: string; completed: boolean; progress: ApiProgress & { lastActiveAt: string | null } }>(
    token,
    `/materials/${enc(materialId)}/progress`,
    'PATCH',
    { completed },
  );
export const submitStudentAssignment = (
  token: string,
  body: { assignmentId: string; body?: string; filePath?: string },
) =>
  student<{ id: string; assignmentId: string; submittedAt: string; late: boolean }>(
    token,
    '/submissions',
    'POST',
    body,
  );
export const listStudentGrades = (token: string) => student<ApiGrade[]>(token, '/grades');
export const getStudentQuiz = (token: string, quizId: string) =>
  student<ApiStudentQuiz>(token, `/quizzes/${enc(quizId)}`);
export const attemptStudentQuiz = (token: string, quizId: string, answers: Record<string, number>) =>
  student<ApiQuizResult>(token, `/quizzes/${enc(quizId)}/attempts`, 'POST', { answers });

export const listStudentThreads = (token: string, batchId: string) =>
  student<ApiThreadSummary[]>(token, `/batches/${enc(batchId)}/threads`);
export const createStudentThread = (token: string, batchId: string, body: { title: string; body: string }) =>
  student<ApiThread>(token, `/batches/${enc(batchId)}/threads`, 'POST', body);
export const getStudentThread = (token: string, threadId: string) =>
  student<ApiThread>(token, `/threads/${enc(threadId)}`);
export const replyStudentThread = (token: string, threadId: string, body: { body: string }) =>
  student<ApiThread>(token, `/threads/${enc(threadId)}/posts`, 'POST', body);
