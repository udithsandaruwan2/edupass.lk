import { ValidationPipe } from '@nestjs/common';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('LMS campus hub (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  let teacherToken = '';
  let studentToken = '';
  let organisationId = '';
  let batchId = '';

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

    const teacher = await prisma.user.findUnique({
      where: { email: 'teacher@edupass.lk' },
      include: { memberships: true },
    });
    const student = await prisma.user.findUnique({
      where: { email: 'student@edupass.lk' },
    });
    const batch = await prisma.batch.findFirst({
      where: { name: 'A/L Commerce 2027' },
    });
    if (!teacher?.memberships[0] || !student || !batch) {
      throw new Error('Seed QA accounts/batch required (run prisma db seed)');
    }
    organisationId = teacher.memberships[0].organisationId;
    batchId = batch.id;

    const teacherLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'teacher@edupass.lk', password: 'Password123!' },
    });
    expect(teacherLogin.statusCode).toBe(201);
    teacherToken = (JSON.parse(teacherLogin.payload) as { accessToken: string })
      .accessToken;

    const studentLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'student@edupass.lk', password: 'Password123!' },
    });
    expect(studentLogin.statusCode).toBe(201);
    studentToken = (JSON.parse(studentLogin.payload) as { accessToken: string })
      .accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('staff lists modules for a batch and student lists class cards', async () => {
    const modules = await app.inject({
      method: 'GET',
      url: `/api/institute/lms/modules?organisationId=${organisationId}&batchId=${batchId}`,
      headers: { authorization: `Bearer ${teacherToken}` },
    });
    expect(modules.statusCode).toBe(200);
    const moduleBody = JSON.parse(modules.payload) as unknown[];
    expect(Array.isArray(moduleBody)).toBe(true);
    expect(moduleBody.length).toBeGreaterThan(0);

    const studentBatches = await app.inject({
      method: 'GET',
      url: '/api/student/lms/batches',
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(studentBatches.statusCode).toBe(200);
    const batches = JSON.parse(studentBatches.payload) as { id: string }[];
    expect(batches.some((b) => b.id === batchId)).toBe(true);
  });
});
