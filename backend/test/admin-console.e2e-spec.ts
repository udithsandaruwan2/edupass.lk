import { Test, TestingModule } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import {
  CheckInMode,
  ExamLevel,
  GlobalRole,
  OrgStatus,
  OrgType,
  SeminarMode,
  SeminarStatus,
  StaffRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Admin console depth (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;
  const pass = 'Password123!';
  const stamp = Date.now();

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

    const hash = await bcrypt.hash(pass, 10);
    await prisma.user.upsert({
      where: { email: `admin-console-${stamp}@edupass.lk` },
      update: {
        passwordHash: hash,
        isPlatformAdmin: true,
        globalRole: GlobalRole.ADMIN,
      },
      create: {
        email: `admin-console-${stamp}@edupass.lk`,
        passwordHash: hash,
        name: 'Console Admin',
        isPlatformAdmin: true,
        globalRole: GlobalRole.ADMIN,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function adminToken() {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: `admin-console-${stamp}@edupass.lk`,
        password: pass,
      },
    });
    expect(res.statusCode).toBe(201);
    return (JSON.parse(res.payload) as { accessToken: string }).accessToken;
  }

  it('lists enriched users and returns user detail', async () => {
    const token = await adminToken();
    const list = await app.inject({
      method: 'GET',
      url: '/api/admin/users',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(list.statusCode).toBe(200);
    const users = JSON.parse(list.payload) as { id: string; kind?: string }[];
    expect(Array.isArray(users)).toBe(true);
    expect(users.length).toBeGreaterThan(0);

    const detail = await app.inject({
      method: 'GET',
      url: `/api/admin/users/${users[0]!.id}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(detail.statusCode).toBe(200);
    const body = JSON.parse(detail.payload) as { id: string; orders: unknown[] };
    expect(body.id).toBe(users[0]!.id);
    expect(Array.isArray(body.orders)).toBe(true);
  });

  it('issues complimentary ticket without sold++ or platform fee', async () => {
    const token = await adminToken();
    const hash = await bcrypt.hash(pass, 10);

    const student = await prisma.user.upsert({
      where: { email: `comp-stu-${stamp}@edupass.test` },
      update: { passwordHash: hash, name: 'Comp Student' },
      create: {
        email: `comp-stu-${stamp}@edupass.test`,
        passwordHash: hash,
        name: 'Comp Student',
        student: { create: { district: 'Colombo', school: 'Comp HS' } },
      },
    });

    const owner = await prisma.user.upsert({
      where: { email: `comp-owner-${stamp}@edupass.test` },
      update: { passwordHash: hash },
      create: {
        email: `comp-owner-${stamp}@edupass.test`,
        passwordHash: hash,
        name: 'Comp Owner',
      },
    });

    const org = await prisma.organisation.create({
      data: {
        name: `Comp Org ${stamp}`,
        slug: `comp-org-${stamp}`,
        type: OrgType.INSTITUTE,
        status: OrgStatus.ACTIVE,
        memberships: {
          create: { userId: owner.id, role: StaffRole.OWNER },
        },
      },
    });

    const seminar = await prisma.seminar.create({
      data: {
        organisationId: org.id,
        slug: `comp-sem-${stamp}`,
        title: 'Comp Seminar',
        subject: 'Economics',
        level: ExamLevel.AL,
        mode: SeminarMode.PHYSICAL,
        venue: 'Hall',
        district: 'Colombo',
        startsAt: new Date(Date.now() + 14 * 86400000),
        durationHours: 2,
        summary: 'Summary long enough for seminar create validation path.',
        description: 'Desc',
        highlights: ['Comp'],
        agenda: [{ time: '09:00', title: 'Start' }],
        status: SeminarStatus.PUBLISHED,
        checkInMode: CheckInMode.QR_GATE,
        ticketTypes: {
          create: {
            name: 'Standard',
            description: 'Seat',
            priceLkr: 1500,
            capacity: 10,
            sold: 3,
          },
        },
      },
      include: { ticketTypes: true },
    });
    const ticketType = seminar.ticketTypes[0]!;
    const soldBefore = ticketType.sold;

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/tickets/comp',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        studentUserId: student.id,
        seminarId: seminar.id,
        ticketTypeId: ticketType.id,
        note: 'VIP guest',
      },
    });
    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.payload) as {
      code: string;
      source: string;
      orderId: string;
    };
    expect(body.source).toBe('ADMIN_COMP');
    expect(body.code).toMatch(/^EDP-/);

    const refreshed = await prisma.ticketType.findUniqueOrThrow({
      where: { id: ticketType.id },
    });
    expect(refreshed.sold).toBe(soldBefore);

    const fees = await prisma.platformFeeLine.count({
      where: { orderId: body.orderId },
    });
    expect(fees).toBe(0);

    const ticket = await prisma.ticket.findFirstOrThrow({
      where: { code: body.code },
    });
    expect(ticket.status).toBe('VALID');
  });
  it('creates, partially patches, rejects duplicate code and deletes a plan', async () => {
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };
    const code = `e2e-plan-${stamp}`;

    const created = await app.inject({
      method: 'POST',
      url: '/api/admin/plans',
      headers,
      payload: { code, name: 'E2E Plan', priceLkr: 1200, maxBatches: 5 },
    });
    expect(created.statusCode).toBe(201);
    const plan = JSON.parse(created.payload) as { id: string };

    const dup = await app.inject({
      method: 'POST',
      url: '/api/admin/plans',
      headers,
      payload: { code, name: 'Dup', priceLkr: 1 },
    });
    expect(dup.statusCode).toBe(409);

    const patched = await app.inject({
      method: 'PATCH',
      url: `/api/admin/plans/${plan.id}`,
      headers,
      payload: { priceLkr: 1500, active: false, ticketCommissionPercent: 2.5 },
    });
    expect(patched.statusCode).toBe(200);
    expect(JSON.parse(patched.payload)).toMatchObject({
      name: 'E2E Plan',
      priceLkr: 1500,
      active: false,
      ticketCommissionPercent: 2.5,
    });

    const del = await app.inject({
      method: 'DELETE',
      url: `/api/admin/plans/${plan.id}`,
      headers,
    });
    expect(del.statusCode).toBe(200);
  });

  it('persists platform settings and exposes public ones', async () => {
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };
    const before = JSON.parse(
      (await app.inject({ method: 'GET', url: '/api/admin/settings', headers }))
        .payload,
    ) as { maxTicketsPerOrder: number; platformName: string };

    const put = await app.inject({
      method: 'PUT',
      url: '/api/admin/settings',
      headers,
      payload: { platformName: 'EduPass E2E', maxTicketsPerOrder: 3 },
    });
    expect(put.statusCode).toBe(200);

    const pub = await app.inject({ method: 'GET', url: '/api/cms/settings' });
    expect(JSON.parse(pub.payload)).toMatchObject({
      platformName: 'EduPass E2E',
      maxTicketsPerOrder: 3,
      maintenanceMode: false,
    });

    await app.inject({
      method: 'PUT',
      url: '/api/admin/settings',
      headers,
      payload: {
        platformName: before.platformName,
        maxTicketsPerOrder: before.maxTicketsPerOrder,
      },
    });
  });
  it('suspends a user, blocks login and existing tokens, then reactivates', async () => {
    const token = await adminToken();
    const headers = { authorization: `Bearer ${token}` };
    const hash = await bcrypt.hash(pass, 10);
    const email = `suspend-${stamp}@edupass.test`;
    const target = await prisma.user.create({
      data: { email, passwordHash: hash, name: 'Suspend Me' },
    });
    const login = () =>
      app.inject({ method: 'POST', url: '/api/auth/login', payload: { email, password: pass } });
    const userToken = (JSON.parse((await login()).payload) as { accessToken: string }).accessToken;

    const sus = await app.inject({
      method: 'PATCH',
      url: `/api/admin/users/${target.id}`,
      headers,
      payload: { suspended: true },
    });
    expect(sus.statusCode).toBe(200);
    expect(JSON.parse(sus.payload)).toMatchObject({ suspended: true });
    expect((await login()).statusCode).toBe(401);
    const me = await app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${userToken}` },
    });
    expect(me.statusCode).toBe(401);

    await app.inject({
      method: 'PATCH',
      url: `/api/admin/users/${target.id}`,
      headers,
      payload: { suspended: false },
    });
    expect((await login()).statusCode).toBe(201);
  });
});
