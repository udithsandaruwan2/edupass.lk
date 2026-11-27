import { expect, test } from '@playwright/test';

/**
 * Playwright API path: counter J1 → student receipts hub (FEAT-039 / T-075).
 * Requires Nest at API_BASE_URL (see playwright.config).
 */
test.describe('Counter student receipt path', () => {
  test('desk sale appears under student receipts with matching number', async ({
    request,
  }) => {
    const stamp = Date.now();

    const inst = await request.post('/api/auth/register/institution', {
      data: {
        email: `pw-ctr-${stamp}@test.lk`,
        password: 'Password123!',
        name: 'Owner',
        organisationName: `PW Counter ${stamp}`,
      },
    });
    expect(inst.ok()).toBeTruthy();
    const instBody = (await inst.json()) as {
      accessToken: string;
      user: { memberships: { organisationId: string }[] };
    };
    const organisationId = instBody.user.memberships[0].organisationId;
    const ownerToken = instBody.accessToken;

    const batch = await request.post('/api/institute/batches', {
      headers: { Authorization: `Bearer ${ownerToken}` },
      data: { organisationId, name: 'PW Batch' },
    });
    expect(batch.ok()).toBeTruthy();
    const batchId = ((await batch.json()) as { id: string }).id;

    const plan = await request.post('/api/institute/tuition/fee-plans', {
      headers: { Authorization: `Bearer ${ownerToken}` },
      data: { organisationId, name: 'PW Monthly', amountLkr: 3000 },
    });
    expect(plan.ok()).toBeTruthy();
    const feePlanId = ((await plan.json()) as { id: string }).id;

    const cashierEmail = `pw-cashier-${stamp}@test.lk`;
    await request.post('/api/auth/register/student', {
      data: {
        email: cashierEmail,
        password: 'Password123!',
        name: 'PW Cashier',
      },
    });
    await request.post('/api/institute/staff', {
      headers: { Authorization: `Bearer ${ownerToken}` },
      data: { organisationId, email: cashierEmail, role: 'CASHIER' },
    });
    const cashierLogin = await request.post('/api/auth/login', {
      data: { email: cashierEmail, password: 'Password123!' },
    });
    expect(cashierLogin.ok()).toBeTruthy();
    const cashierToken = ((await cashierLogin.json()) as { accessToken: string })
      .accessToken;

    const created = await request.post('/api/counter/students', {
      headers: { Authorization: `Bearer ${cashierToken}` },
      data: {
        organisationId,
        email: `pw-stu-${stamp}@test.lk`,
        name: 'PW Student',
      },
    });
    expect(created.ok()).toBeTruthy();
    const student = (await created.json()) as {
      userId: string;
      temporaryPassword: string;
    };

    const enrol = await request.post(
      `/api/counter/students/${student.userId}/enrolments`,
      {
        headers: { Authorization: `Bearer ${cashierToken}` },
        data: { organisationId, batchId },
      },
    );
    expect(enrol.ok()).toBeTruthy();
    const enrollmentId = ((await enrol.json()) as { enrollmentId: string })
      .enrollmentId;

    const saleRes = await request.post('/api/counter/sales', {
      headers: { Authorization: `Bearer ${cashierToken}` },
      data: {
        organisationId,
        studentUserId: student.userId,
        clientSaleId: `pw-cs-${stamp}-abcdef`,
        tender: 'CASH',
        tuition: { feePlanId, enrollmentId },
      },
    });
    expect(saleRes.ok()).toBeTruthy();
    const sale = (await saleRes.json()) as {
      id: string;
      receiptNumber: string;
    };

    const stuLogin = await request.post('/api/auth/login', {
      data: {
        email: `pw-stu-${stamp}@test.lk`,
        password: student.temporaryPassword,
      },
    });
    expect(stuLogin.ok()).toBeTruthy();
    const stuToken = ((await stuLogin.json()) as { accessToken: string })
      .accessToken;

    const receipts = await request.get('/api/student/receipts', {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    expect(receipts.ok()).toBeTruthy();
    const list = (await receipts.json()) as {
      id: string;
      receiptNumber: string;
    }[];
    expect(list.some((r) => r.receiptNumber === sale.receiptNumber)).toBeTruthy();

    const detail = await request.get(`/api/student/receipts/${sale.id}`, {
      headers: { Authorization: `Bearer ${stuToken}` },
    });
    expect(detail.ok()).toBeTruthy();
    expect(((await detail.json()) as { receiptNumber: string }).receiptNumber).toBe(
      sale.receiptNumber,
    );
  });
});
