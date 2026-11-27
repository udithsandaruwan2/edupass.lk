import { Test, TestingModule } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import {
  CheckInMode,
  ExamLevel,
  SeminarMode,
  StaffRole,
  TicketLifecycle,
} from '@prisma/client';
import { AppModule } from './../src/app.module';
import { PrismaService } from './../src/prisma/prisma.service';

describe('Counter POS (e2e)', () => {
  let app: NestFastifyApplication;
  let prisma: PrismaService;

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

    await prisma.subscriptionPlan.upsert({
      where: { code: 'free' },
      update: {},
      create: {
        code: 'free',
        name: 'Free',
        priceLkr: 0,
        maxBatches: 2,
        maxStudents: 50,
        maxStaff: 5,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  async function registerInstitute(stamp: number) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/register/institution',
      payload: {
        email: `inst-ctr-${stamp}@test.lk`,
        password: 'Password123!',
        name: 'Owner',
        organisationName: `Counter Inst ${stamp}`,
      },
    });
    expect(res.statusCode).toBe(201);
    const body = JSON.parse(res.payload) as {
      accessToken: string;
      user: { id: string; memberships: { organisationId: string }[] };
    };
    return {
      ownerToken: body.accessToken,
      ownerId: body.user.id,
      organisationId: body.user.memberships[0].organisationId,
    };
  }

  async function login(email: string) {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email, password: 'Password123!' },
    });
    expect(res.statusCode).toBe(201);
    return (JSON.parse(res.payload) as { accessToken: string }).accessToken;
  }

  it('J1: cashier creates student, enrols, posts cash sale; idempotent clientSaleId; teacher 403', async () => {
    const stamp = Date.now();
    const { ownerToken, organisationId } = await registerInstitute(stamp);

    const batch = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: '/api/institute/batches',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: { organisationId, name: 'A/L Commerce 2027' },
        })
      ).payload,
    ) as { id: string };

    const plan = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: '/api/institute/tuition/fee-plans',
          headers: { authorization: `Bearer ${ownerToken}` },
          payload: {
            organisationId,
            name: 'Monthly Commerce',
            amountLkr: 4500,
          },
        })
      ).payload,
    ) as { id: string };

    const cashierEmail = `cashier-ctr-${stamp}@test.lk`;
    await app.inject({
      method: 'POST',
      url: '/api/auth/register/student',
      payload: {
        email: cashierEmail,
        password: 'Password123!',
        name: 'Counter Cashier',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/institute/staff',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        organisationId,
        email: cashierEmail,
        role: StaffRole.CASHIER,
      },
    });
    const cashierToken = await login(cashierEmail);

    const teacherEmail = `teacher-ctr-${stamp}@test.lk`;
    await app.inject({
      method: 'POST',
      url: '/api/auth/register/student',
      payload: {
        email: teacherEmail,
        password: 'Password123!',
        name: 'Teacher Blocked',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/institute/staff',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        organisationId,
        email: teacherEmail,
        role: StaffRole.TEACHER,
      },
    });
    const teacherToken = await login(teacherEmail);

    const denied = await app.inject({
      method: 'POST',
      url: '/api/counter/sales',
      headers: { authorization: `Bearer ${teacherToken}` },
      payload: {
        organisationId,
        studentUserId: 'x',
        clientSaleId: 'abcdefgh',
        tender: 'CASH',
        tuition: { feePlanId: plan.id, enrollmentId: 'y' },
      },
    });
    expect(denied.statusCode).toBe(403);

    const other = await registerInstitute(stamp + 1);
    const cross = await app.inject({
      method: 'GET',
      url: `/api/counter/catalog?organisationId=${other.organisationId}`,
      headers: { authorization: `Bearer ${cashierToken}` },
    });
    expect(cross.statusCode).toBe(403);

    const created = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: '/api/counter/students',
          headers: { authorization: `Bearer ${cashierToken}` },
          payload: {
            organisationId,
            email: `walkup-${stamp}@test.lk`,
            name: 'Walk Up Student',
          },
        })
      ).payload,
    ) as {
      userId: string;
      created: boolean;
      temporaryPassword: string | null;
    };
    expect(created.created).toBe(true);
    expect(created.temporaryPassword).toBeTruthy();

    const enrol = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: `/api/counter/students/${created.userId}/enrolments`,
          headers: { authorization: `Bearer ${cashierToken}` },
          payload: { organisationId, batchId: batch.id },
        })
      ).payload,
    ) as { enrollmentId: string; alreadyEnrolled: boolean };
    expect(enrol.alreadyEnrolled).toBe(false);

    const clientSaleId = `cs-j1-${stamp}-abcdef`;
    const saleRes = await app.inject({
      method: 'POST',
      url: '/api/counter/sales',
      headers: { authorization: `Bearer ${cashierToken}` },
      payload: {
        organisationId,
        studentUserId: created.userId,
        clientSaleId,
        tender: 'CASH',
        tuition: {
          feePlanId: plan.id,
          enrollmentId: enrol.enrollmentId,
        },
      },
    });
    expect(saleRes.statusCode).toBe(201);
    const sale = JSON.parse(saleRes.payload) as {
      id: string;
      receiptNumber: string;
      status: string;
      totalLkr: number;
      clientSaleId: string;
    };
    expect(sale.receiptNumber).toMatch(/^C-\d{8}-\d{4}$/);
    expect(sale.status).toBe('COMPLETED');
    expect(sale.totalLkr).toBe(4500);

    const retry = await app.inject({
      method: 'POST',
      url: '/api/counter/sales',
      headers: { authorization: `Bearer ${cashierToken}` },
      payload: {
        organisationId,
        studentUserId: created.userId,
        clientSaleId,
        tender: 'CASH',
        tuition: {
          feePlanId: plan.id,
          enrollmentId: enrol.enrollmentId,
        },
      },
    });
    expect(retry.statusCode).toBe(201);
    const retryBody = JSON.parse(retry.payload) as { id: string };
    expect(retryBody.id).toBe(sale.id);

    const saleCount = await prisma.counterSale.count({
      where: { organisationId, clientSaleId },
    });
    expect(saleCount).toBe(1);

    const payments = await prisma.tuitionPayment.count({
      where: {
        invoice: { organisationId, enrollmentId: enrol.enrollmentId },
        status: 'APPROVED',
      },
    });
    expect(payments).toBe(1);

    // Student portal lists matching receipt (FEAT-039 / T-073).
    const studentLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: `walkup-${stamp}@test.lk`,
        password: created.temporaryPassword!,
      },
    });
    expect(studentLogin.statusCode).toBe(201);
    const studentToken = (
      JSON.parse(studentLogin.payload) as { accessToken: string }
    ).accessToken;

    const receiptsRes = await app.inject({
      method: 'GET',
      url: '/api/student/receipts',
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(receiptsRes.statusCode).toBe(200);
    const receipts = JSON.parse(receiptsRes.payload) as {
      id: string;
      receiptNumber: string;
      displayStatus: string;
    }[];
    expect(receipts.some((r) => r.id === sale.id)).toBe(true);
    expect(receipts.find((r) => r.id === sale.id)?.receiptNumber).toBe(
      sale.receiptNumber,
    );

    const detail = await app.inject({
      method: 'GET',
      url: `/api/student/receipts/${sale.id}`,
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(detail.statusCode).toBe(200);
    expect(
      (JSON.parse(detail.payload) as { receiptNumber: string }).receiptNumber,
    ).toBe(sale.receiptNumber);

    // Learning lists the newly enrolled batch.
    const learning = await app.inject({
      method: 'GET',
      url: '/api/student/lms/batches',
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(learning.statusCode).toBe(200);
    const batches = JSON.parse(learning.payload) as { id: string }[];
    expect(batches.some((b) => b.id === batch.id)).toBe(true);
  });

  it('J3: walk-up seminar cash → VALID ticket + fee line; owner can void header', async () => {
    const stamp = Date.now();
    const { ownerToken, organisationId } = await registerInstitute(stamp);

    await prisma.platformSettings.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default', ticketCommissionPercent: 5 },
    });

    const starts = new Date();
    starts.setDate(starts.getDate() + 5);
    const createSeminar = await app.inject({
      method: 'POST',
      url: '/api/organiser/seminars',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        organisationId,
        title: 'Counter Walkup Seminar Title',
        subject: 'Commerce',
        level: ExamLevel.AL,
        mode: SeminarMode.PHYSICAL,
        venue: 'Desk Hall',
        district: 'Colombo',
        startsAt: starts.toISOString(),
        durationHours: 2,
        summary: 'Summary long enough for counter walk-up seminar e2e.',
        description: 'Desc',
        ticketTypes: [
          { name: 'Walk-up', description: '', priceLkr: 1500, capacity: 20 },
        ],
      },
    });
    expect(createSeminar.statusCode).toBe(201);
    const seminar = JSON.parse(createSeminar.payload) as {
      id: string;
      ticketTypes: { id: string }[];
    };
    await app.inject({
      method: 'POST',
      url: `/api/organiser/seminars/${seminar.id}/publish?organisationId=${organisationId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { checkInMode: CheckInMode.QR_GATE },
    });

    const cashierEmail = `cashier-j3-${stamp}@test.lk`;
    await app.inject({
      method: 'POST',
      url: '/api/auth/register/student',
      payload: {
        email: cashierEmail,
        password: 'Password123!',
        name: 'J3 Cashier',
      },
    });
    await app.inject({
      method: 'POST',
      url: '/api/institute/staff',
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: {
        organisationId,
        email: cashierEmail,
        role: StaffRole.CASHIER,
      },
    });
    const cashierToken = await login(cashierEmail);

    const student = JSON.parse(
      (
        await app.inject({
          method: 'POST',
          url: '/api/counter/students',
          headers: { authorization: `Bearer ${cashierToken}` },
          payload: {
            organisationId,
            email: `walkup-j3-${stamp}@test.lk`,
            name: 'Walkup Buyer',
          },
        })
      ).payload,
    ) as { userId: string; temporaryPassword: string | null };

    const catalog = JSON.parse(
      (
        await app.inject({
          method: 'GET',
          url: `/api/counter/catalog?organisationId=${organisationId}`,
          headers: { authorization: `Bearer ${cashierToken}` },
        })
      ).payload,
    ) as {
      seminars: { id: string; ticketTypes: { id: string; available: number }[] }[];
    };
    expect(catalog.seminars.some((s) => s.id === seminar.id)).toBe(true);

    const saleRes = await app.inject({
      method: 'POST',
      url: '/api/counter/sales',
      headers: { authorization: `Bearer ${cashierToken}` },
      payload: {
        organisationId,
        studentUserId: student.userId,
        clientSaleId: `cs-j3-${stamp}-seminars`,
        tender: 'CASH',
        seminars: [{ ticketTypeId: seminar.ticketTypes[0].id, qty: 1 }],
      },
    });
    expect(saleRes.statusCode).toBe(201);
    const sale = JSON.parse(saleRes.payload) as {
      id: string;
      totalLkr: number;
      status: string;
      lines: { kind: string }[];
    };
    expect(sale.totalLkr).toBe(1500);
    expect(sale.status).toBe('COMPLETED');
    expect(sale.lines.some((l) => l.kind === 'SEMINAR_TICKET')).toBe(true);

    const tickets = await prisma.ticket.findMany({
      where: { studentUserId: student.userId, seminarId: seminar.id },
    });
    expect(tickets).toHaveLength(1);
    expect(tickets[0].status).toBe(TicketLifecycle.VALID);

    const feeLines = await prisma.platformFeeLine.count({
      where: { organisationId, status: 'ACTIVE' },
    });
    expect(feeLines).toBeGreaterThanOrEqual(1);

    const voidRes = await app.inject({
      method: 'POST',
      url: `/api/counter/sales/${sale.id}/void`,
      headers: { authorization: `Bearer ${ownerToken}` },
      payload: { organisationId, reason: 'Test void same day' },
    });
    expect(voidRes.statusCode).toBe(201);
    const voided = JSON.parse(voidRes.payload) as { status: string };
    expect(voided.status).toBe('VOID');

    // Header void does not revoke ticket ledger in M2 Should scope.
    const stillValid = await prisma.ticket.count({
      where: {
        studentUserId: student.userId,
        seminarId: seminar.id,
        status: TicketLifecycle.VALID,
      },
    });
    expect(stillValid).toBe(1);

    // Voided sale hidden from student receipts list.
    const studentLogin = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: {
        email: `walkup-j3-${stamp}@test.lk`,
        password: student.temporaryPassword!,
      },
    });
    expect(studentLogin.statusCode).toBe(201);
    const studentToken = (
      JSON.parse(studentLogin.payload) as { accessToken: string }
    ).accessToken;
    const afterVoid = await app.inject({
      method: 'GET',
      url: '/api/student/receipts',
      headers: { authorization: `Bearer ${studentToken}` },
    });
    expect(afterVoid.statusCode).toBe(200);
    const listed = JSON.parse(afterVoid.payload) as { id: string }[];
    expect(listed.some((r) => r.id === sale.id)).toBe(false);

    const report = await app.inject({
      method: 'GET',
      url: `/api/counter/reports/daily?organisationId=${organisationId}`,
      headers: { authorization: `Bearer ${ownerToken}` },
    });
    expect(report.statusCode).toBe(200);
  });
});
