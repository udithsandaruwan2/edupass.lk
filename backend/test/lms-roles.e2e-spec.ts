/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unnecessary-type-assertion */
import { ValidationPipe } from '@nestjs/common';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test, TestingModule } from '@nestjs/testing';
import { OrgStatus, OrgType, StaffRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

/** FEAT-029 acceptance: roles, drafts, progress, quizzes, discussions, gradebook, join code. */
describe('Campus LMS roles & flows (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const stamp = Date.now();
  const pass = 'Password123!';
  const tokens: Record<string, string> = {};
  const ids: Record<string, string> = {};
  let organisationId = '';
  let batchId = '';
  let otherBatchId = '';

  const call = (
    who: string,
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    url: string,
    payload?: object,
  ) =>
    app.inject({
      method,
      url: `/api${url}`,
      headers: { authorization: `Bearer ${tokens[who]}` },
      payload,
    });
  const json = <T = any>(res: { payload: string }) =>
    JSON.parse(res.payload) as T;
  const q = (extra = '') => `?organisationId=${organisationId}${extra}`;

  async function makeUser(key: string) {
    const user = await prisma.user.create({
      data: {
        email: `${key}-${stamp}@lms.test`,
        passwordHash: await bcrypt.hash(pass, 10),
        name: `${key} user`,
      },
    });
    ids[key] = user.id;
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: user.email, password: pass },
    });
    tokens[key] = json<{ accessToken: string }>(res).accessToken;
    return user;
  }

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    prisma = app.get(PrismaService);

    const org = await prisma.organisation.create({
      data: {
        name: `LMS Roles ${stamp}`,
        slug: `lms-roles-${stamp}`,
        type: OrgType.INSTITUTE,
        status: OrgStatus.ACTIVE,
      },
    });
    organisationId = org.id;
    const roles: [string, StaffRole | null][] = [
      ['owner', StaffRole.OWNER],
      ['teacher', StaffRole.TEACHER],
      ['teacher2', StaffRole.TEACHER],
      ['moderator', StaffRole.MODERATOR],
      ['student', null],
      ['student2', null],
    ];
    for (const [key, role] of roles) {
      const u = await makeUser(key);
      if (role) {
        await prisma.staffMembership.create({
          data: { userId: u.id, organisationId, role },
        });
      }
    }
    const batch = await prisma.batch.create({
      data: { organisationId, name: 'Economics 2027' },
    });
    const other = await prisma.batch.create({
      data: { organisationId, name: 'Accounting 2027' },
    });
    batchId = batch.id;
    otherBatchId = other.id;
    await prisma.batchStaff.createMany({
      data: [
        { organisationId, batchId, userId: ids.teacher, role: 'LECTURER' },
        { organisationId, batchId, userId: ids.moderator, role: 'MODERATOR' },
        {
          organisationId,
          batchId: otherBatchId,
          userId: ids.teacher2,
          role: 'LECTURER',
        },
      ],
    });
    await prisma.instituteEnrollment.create({
      data: {
        organisationId,
        batchId,
        studentUserId: ids.student,
        displayName: 'Student One',
      },
    });
  });

  afterAll(async () => {
    await prisma.organisation.delete({ where: { id: organisationId } });
    await prisma.user.deleteMany({
      where: { email: { endsWith: `-${stamp}@lms.test` } },
    });
    await app.close();
  });

  let moduleId = '';
  let materialId = '';
  let assignmentId = '';
  let quizId = '';
  let questionIds: string[] = [];

  it('lecturer authors content; unassigned teacher is refused; moderator cannot author', async () => {
    const created = await call('teacher', 'POST', '/institute/lms/modules', {
      organisationId,
      batchId,
      title: 'Week 1',
    });
    expect(created.statusCode).toBe(201);
    moduleId = json(created).id;
    expect(json(created).published).toBe(false);

    const refused = await call('teacher2', 'POST', '/institute/lms/modules', {
      organisationId,
      batchId,
      title: 'Nope',
    });
    expect(refused.statusCode).toBe(403);
    expect(
      (
        await call(
          'teacher2',
          'GET',
          `/institute/lms/modules${q(`&batchId=${batchId}`)}`,
        )
      ).statusCode,
    ).toBe(403);

    const mod = await call('moderator', 'POST', '/institute/lms/modules', {
      organisationId,
      batchId,
      title: 'Nope',
    });
    expect(mod.statusCode).toBe(403);
    expect(
      (
        await call(
          'moderator',
          'GET',
          `/institute/lms/modules${q(`&batchId=${batchId}`)}`,
        )
      ).statusCode,
    ).toBe(200);

    const mat = await call('teacher', 'POST', '/institute/lms/materials', {
      organisationId,
      moduleId,
      title: 'Reading',
      kind: 'LINK',
      url: 'https://example.com/reading',
    });
    expect(mat.statusCode).toBe(201);
    materialId = json(mat).id;
    const asg = await call('teacher', 'POST', '/institute/lms/assignments', {
      organisationId,
      moduleId,
      title: 'Essay',
      maxScore: 20,
      dueAt: new Date(Date.now() - 86_400_000).toISOString(),
    });
    expect(asg.statusCode).toBe(201);
    assignmentId = json(asg).id;

    const quiz = await call('teacher', 'POST', '/institute/lms/quizzes', {
      organisationId,
      moduleId,
      title: 'Quick quiz',
      maxAttempts: 2,
      questions: [
        { prompt: '2+2?', options: ['3', '4'], correctIndex: 1, points: 2 },
        {
          prompt: 'Capital of Sri Lanka?',
          options: ['Colombo', 'Kandy', 'Galle'],
          correctIndex: 0,
        },
      ],
    });
    expect(quiz.statusCode).toBe(201);
    quizId = json(quiz).id;
    questionIds = json(quiz).questions.map((x: { id: string }) => x.id);
  });

  it('draft modules are hidden from students until published', async () => {
    const before = await call(
      'student',
      'GET',
      `/student/lms/batches/${batchId}`,
    );
    expect(before.statusCode).toBe(200);
    expect(json(before).modules).toHaveLength(0);

    const pub = await call(
      'teacher',
      'PATCH',
      `/institute/lms/modules/${moduleId}`,
      {
        organisationId,
        published: true,
      },
    );
    expect(pub.statusCode).toBe(200);

    const after = json(
      await call('student', 'GET', `/student/lms/batches/${batchId}`),
    );
    expect(after.modules).toHaveLength(1);
    expect(after.modules[0].quizzes[0]).not.toHaveProperty('questions');
    expect(after.progress).toMatchObject({ total: 3, done: 0, percent: 0 });
  });

  it('students outside the batch cannot read it', async () => {
    expect(
      (await call('student2', 'GET', `/student/lms/batches/${batchId}`))
        .statusCode,
    ).toBe(403);
  });

  it('tracks material progress idempotently', async () => {
    const first = await call(
      'student',
      'PATCH',
      `/student/lms/materials/${materialId}/progress`,
      {
        completed: true,
      },
    );
    const again = await call(
      'student',
      'PATCH',
      `/student/lms/materials/${materialId}/progress`,
      {
        completed: true,
      },
    );
    expect(json(first).progress.done).toBe(1);
    expect(json(again).progress.done).toBe(1);
    expect(json(again).progress.percent).toBe(33);
  });

  it('quiz hides answers, scores server-side and caps attempts', async () => {
    const view = json(
      await call('student', 'GET', `/student/lms/quizzes/${quizId}`),
    );
    expect(JSON.stringify(view)).not.toContain('correctIndex');
    expect(view.attemptsLeft).toBe(2);

    const [a, b] = questionIds;
    const r1 = await call(
      'student',
      'POST',
      `/student/lms/quizzes/${quizId}/attempts`,
      {
        answers: { [a!]: 1, [b!]: 2 },
      },
    );
    expect(r1.statusCode).toBe(201);
    expect(json(r1)).toMatchObject({ score: 2, maxScore: 3, attemptsLeft: 1 });
    const r2 = await call(
      'student',
      'POST',
      `/student/lms/quizzes/${quizId}/attempts`,
      {
        answers: { [a!]: 1, [b!]: 0 },
      },
    );
    expect(json(r2).score).toBe(3);
    const r3 = await call(
      'student',
      'POST',
      `/student/lms/quizzes/${quizId}/attempts`,
      {
        answers: {},
      },
    );
    expect(r3.statusCode).toBe(403);

    const locked = await call(
      'teacher',
      'PATCH',
      `/institute/lms/quizzes/${quizId}`,
      {
        organisationId,
        questions: [{ prompt: 'x', options: ['a', 'b'], correctIndex: 0 }],
      },
    );
    expect(locked.statusCode).toBe(409);
  });

  let submissionId = '';
  it('flags late submissions, moderator can grade, graded work is locked', async () => {
    const sub = await call('student', 'POST', '/student/lms/submissions', {
      assignmentId,
      body: 'My essay',
    });
    expect(sub.statusCode).toBe(201);
    expect(json(sub).late).toBe(true);

    const list = json(
      await call(
        'moderator',
        'GET',
        `/institute/lms/assignments/${assignmentId}/submissions${q()}`,
      ),
    );
    expect(list.submissions[0].late).toBe(true);
    submissionId = list.submissions[0].id;

    const tooHigh = await call(
      'moderator',
      'PATCH',
      `/institute/lms/submissions/${submissionId}/grade`,
      {
        organisationId,
        gradeScore: 99,
      },
    );
    expect(tooHigh.statusCode).toBe(400);
    const graded = await call(
      'moderator',
      'PATCH',
      `/institute/lms/submissions/${submissionId}/grade`,
      {
        organisationId,
        gradeScore: 15,
        gradeFeedback: 'Good',
      },
    );
    expect(graded.statusCode).toBe(200);

    const resubmit = await call('student', 'POST', '/student/lms/submissions', {
      assignmentId,
      body: 'Edited',
    });
    expect(resubmit.statusCode).toBe(409);
    expect(
      (
        await call(
          'teacher2',
          'PATCH',
          `/institute/lms/submissions/${submissionId}/grade`,
          {
            organisationId,
            gradeScore: 1,
          },
        )
      ).statusCode,
    ).toBe(403);
  });

  it('gradebook totals graded assignment + best quiz score', async () => {
    const gb = json(
      await call(
        'teacher',
        'GET',
        `/institute/lms/batches/${batchId}/gradebook${q()}`,
      ),
    );
    expect(gb.columns).toHaveLength(2);
    expect(gb.rows).toHaveLength(1);
    expect(gb.rows[0]).toMatchObject({
      totalScore: 18,
      totalMax: 23,
      percent: 78,
    });

    const roster = json(
      await call(
        'moderator',
        'GET',
        `/institute/lms/batches/${batchId}/roster${q()}`,
      ),
    );
    expect(roster[0]).toMatchObject({
      progressPercent: 100,
      email: `student-${stamp}@lms.test`,
    });
  });

  it('discussions: lock, hide, student visibility', async () => {
    const thread = await call(
      'student',
      'POST',
      `/student/lms/batches/${batchId}/threads`,
      {
        title: 'Question on supply',
        body: 'What shifts the curve?',
      },
    );
    expect(thread.statusCode).toBe(201);
    const threadId = json(thread).id;

    const reply = await call(
      'moderator',
      'POST',
      `/institute/lms/threads/${threadId}/posts${q()}`,
      {
        body: 'Think about costs',
      },
    );
    expect(reply.statusCode).toBe(201);
    const postId = json(reply).posts[0].id;
    expect(json(reply).posts[0].authorIsStaff).toBe(true);

    await call('moderator', 'PATCH', `/institute/lms/threads/${threadId}`, {
      organisationId,
      locked: true,
    });
    expect(
      (
        await call(
          'student',
          'POST',
          `/student/lms/threads/${threadId}/posts`,
          { body: 'hi' },
        )
      ).statusCode,
    ).toBe(403);

    await call('moderator', 'PATCH', `/institute/lms/posts/${postId}`, {
      organisationId,
      hidden: true,
    });
    expect(
      json(await call('student', 'GET', `/student/lms/threads/${threadId}`))
        .posts,
    ).toHaveLength(0);
    expect(
      json(
        await call(
          'moderator',
          'GET',
          `/institute/lms/threads/${threadId}${q()}`,
        ),
      ).posts,
    ).toHaveLength(1);

    await call('moderator', 'PATCH', `/institute/lms/threads/${threadId}`, {
      organisationId,
      hidden: true,
    });
    expect(
      json(
        await call('student', 'GET', `/student/lms/batches/${batchId}/threads`),
      ),
    ).toHaveLength(0);
    expect(
      (await call('student', 'GET', `/student/lms/threads/${threadId}`))
        .statusCode,
    ).toBe(404);
  });

  it('announcements reach the student dashboard', async () => {
    const res = await call(
      'moderator',
      'POST',
      `/institute/lms/batches/${batchId}/announcements`,
      {
        organisationId,
        title: 'Mock exam Friday',
        body: 'Bring a calculator',
        pinned: true,
      },
    );
    expect(res.statusCode).toBe(201);
    const dash = json(await call('student', 'GET', '/student/lms/dashboard'));
    expect(dash.announcements[0]).toMatchObject({
      title: 'Mock exam Friday',
      pinned: true,
    });
    expect(dash.totals.courses).toBe(1);
  });

  it('only coordinators manage staff, join codes and enrolment', async () => {
    expect(
      (
        await call('teacher', 'PATCH', `/institute/lms/batches/${batchId}`, {
          organisationId,
          name: 'X',
        })
      ).statusCode,
    ).toBe(403);

    const updated = await call(
      'owner',
      'PATCH',
      `/institute/lms/batches/${batchId}`,
      {
        organisationId,
        joinEnabled: true,
        description: 'Macro + micro',
      },
    );
    expect(updated.statusCode).toBe(200);
    const code = json(updated).joinCode as string;
    expect(code).toHaveLength(8);
    expect(
      json(
        await call(
          'moderator',
          'GET',
          `/institute/lms/batches/${batchId}${q()}`,
        ),
      ).joinCode,
    ).toBeNull();

    const join = await call('student2', 'POST', '/student/lms/join', {
      code: code.toLowerCase(),
    });
    expect(join.statusCode).toBe(201);
    expect(
      (await call('student2', 'POST', '/student/lms/join', { code }))
        .statusCode,
    ).toBe(409);
    expect(
      (
        await call('student2', 'POST', '/student/lms/join', {
          code: 'NOPE1234',
        })
      ).statusCode,
    ).toBe(404);

    const badStaff = await call(
      'owner',
      'PUT',
      `/institute/lms/batches/${batchId}/staff`,
      {
        organisationId,
        staff: [{ userId: ids.moderator, role: 'LECTURER' }],
      },
    );
    expect(badStaff.statusCode).toBe(400);
    const staff = await call(
      'owner',
      'PUT',
      `/institute/lms/batches/${batchId}/staff`,
      {
        organisationId,
        staff: [
          { userId: ids.teacher, role: 'LECTURER' },
          { userId: ids.teacher2, role: 'LECTURER' },
        ],
      },
    );
    expect(staff.statusCode).toBe(200);
    expect(
      (
        await call(
          'moderator',
          'GET',
          `/institute/lms/batches/${batchId}${q()}`,
        )
      ).statusCode,
    ).toBe(403);

    const removed = await call(
      'owner',
      'DELETE',
      `/institute/lms/batches/${batchId}/students/${(await prisma.instituteEnrollment.findFirstOrThrow({ where: { batchId, studentUserId: ids.student2 } })).id}${q()}`,
    );
    expect(removed.statusCode).toBe(200);
    expect(
      (await call('student2', 'GET', `/student/lms/batches/${batchId}`))
        .statusCode,
    ).toBe(403);

    const archived = await call(
      'owner',
      'PATCH',
      `/institute/lms/batches/${batchId}`,
      {
        organisationId,
        archived: true,
        joinEnabled: false,
      },
    );
    expect(json(archived).archived).toBe(true);
    expect(
      (await call('student', 'GET', `/student/lms/batches/${batchId}`))
        .statusCode,
    ).toBe(403);
  });

  it('course list shows each staff member only their courses', async () => {
    const owner = json<unknown[]>(
      await call('owner', 'GET', `/institute/lms/courses${q()}`),
    );
    expect(owner).toHaveLength(2);
    const t2 = json<{ id: string }[]>(
      await call('teacher2', 'GET', `/institute/lms/courses${q()}`),
    );
    expect(t2.map((c) => c.id).sort()).toEqual([batchId, otherBatchId].sort());
    const mod = json<unknown[]>(
      await call('moderator', 'GET', `/institute/lms/courses${q()}`),
    );
    expect(mod).toHaveLength(0);
  });
});
