import { apiRequest, getApiBaseUrl } from './client';

export type ApiCounterStudentHit = {
  userId: string;
  name: string;
  email: string | null;
  phone?: string | null;
  enrollmentId: string | null;
  batchId: string | null;
  batchName: string | null;
  linked: boolean;
};

export type ApiCounterFeePlan = {
  id: string;
  name: string;
  amountLkr: number;
};

export type ApiCounterBatch = {
  id: string;
  name: string;
  programme: string | null;
  joinCode: string | null;
};

export type ApiCounterTicketType = {
  id: string;
  name: string;
  priceLkr: number;
  capacity: number;
  sold: number;
  available: number;
};

export type ApiCounterSeminar = {
  id: string;
  title: string;
  subject: string;
  venue: string;
  startsAt: string;
  ticketTypes: ApiCounterTicketType[];
};

export type ApiCounterSaleLine = {
  id: string;
  kind: string;
  refId: string | null;
  description: string;
  qty: number;
  unitPriceLkr: number;
  amountLkr: number;
};

export type ApiCounterSale = {
  id: string;
  organisationId: string;
  receiptNumber: string;
  studentUserId: string;
  cashierUserId: string;
  status: string;
  tender: string;
  totalLkr: number;
  paidLkr: number;
  clientSaleId: string;
  slipReference: string | null;
  note: string | null;
  createdAt: string;
  voidedAt: string | null;
  voidReason: string | null;
  lines: ApiCounterSaleLine[];
  studentName?: string;
  studentEmail?: string | null;
  cashierName?: string;
  organisationName?: string;
};

export type ApiCounterDailyReport = {
  day: string;
  organisationId: string;
  counts: { completed: number; pending: number; voided: number; total: number };
  totalsLkr: {
    completed: number;
    pending: number;
    voided: number;
    cashCompleted: number;
    slipPending: number;
  };
  sales: ApiCounterSale[];
};

export function searchCounterStudents(token: string, organisationId: string, q: string) {
  const qs = new URLSearchParams({ organisationId, q });
  return apiRequest<ApiCounterStudentHit[]>(`/counter/students?${qs}`, { token });
}

export function createCounterStudent(
  token: string,
  body: {
    organisationId: string;
    email: string;
    name: string;
    phone?: string;
    school?: string;
    stream?: string;
    examYear?: number;
  },
) {
  return apiRequest<{
    userId: string;
    name: string;
    email: string;
    phone: string | null;
    created: boolean;
    temporaryPassword: string | null;
  }>('/counter/students', { method: 'POST', token, body });
}

export function enrolCounterStudent(
  token: string,
  userId: string,
  body: { organisationId: string; batchId: string },
) {
  return apiRequest<{
    enrollmentId: string;
    batchId: string;
    alreadyEnrolled: boolean;
  }>(`/counter/students/${userId}/enrolments`, { method: 'POST', token, body });
}

export function getCounterCatalog(token: string, organisationId: string) {
  const qs = new URLSearchParams({ organisationId });
  return apiRequest<{
    feePlans: ApiCounterFeePlan[];
    batches: ApiCounterBatch[];
    seminars: ApiCounterSeminar[];
  }>(`/counter/catalog?${qs}`, { token });
}

export function createCounterSale(
  token: string,
  body: {
    organisationId: string;
    studentUserId: string;
    clientSaleId: string;
    tender: 'CASH' | 'BANK_SLIP';
    slipReference?: string;
    note?: string;
    smsTo?: string;
    tuition?: { feePlanId: string; enrollmentId: string; amountLkr?: number };
    seminars?: { ticketTypeId: string; qty: number }[];
  },
) {
  return apiRequest<ApiCounterSale>('/counter/sales', { method: 'POST', token, body });
}

export function listCounterSales(
  token: string,
  organisationId: string,
  opts: { mine?: boolean } = {},
) {
  const qs = new URLSearchParams({ organisationId });
  if (opts.mine) qs.set('mine', '1');
  return apiRequest<ApiCounterSale[]>(`/counter/sales?${qs}`, { token });
}

export function getCounterSale(token: string, organisationId: string, id: string) {
  const qs = new URLSearchParams({ organisationId });
  return apiRequest<ApiCounterSale>(`/counter/sales/${id}?${qs}`, { token });
}

/** Download counter receipt PDF (staff). */
export async function downloadCounterReceiptPdf(
  token: string,
  organisationId: string,
  saleId: string,
  filenameHint?: string,
) {
  const qs = new URLSearchParams({ organisationId });
  const res = await fetch(
    `${getApiBaseUrl()}/counter/sales/${saleId}/receipt.pdf?${qs}`,
    { headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' } },
  );
  if (!res.ok) throw new Error('PDF download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filenameHint ? `${filenameHint}.pdf` : `receipt-${saleId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

/** Download counter receipt PDF (student). */
export async function downloadStudentReceiptPdf(
  token: string,
  saleId: string,
  filenameHint?: string,
) {
  const res = await fetch(`${getApiBaseUrl()}/student/receipts/${saleId}/pdf`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/pdf' },
  });
  if (!res.ok) throw new Error('PDF download failed');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filenameHint ? `${filenameHint}.pdf` : `receipt-${saleId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
}

export function getCounterDailyReport(
  token: string,
  organisationId: string,
  day?: string,
) {
  const qs = new URLSearchParams({ organisationId });
  if (day) qs.set('day', day);
  return apiRequest<ApiCounterDailyReport>(`/counter/reports/daily?${qs}`, { token });
}

export type ApiStudentReceipt = ApiCounterSale & {
  organisationName?: string;
  displayStatus?: string;
};

export function listStudentReceipts(token: string) {
  return apiRequest<ApiStudentReceipt[]>('/student/receipts', { token });
}

export function getStudentReceipt(token: string, id: string) {
  return apiRequest<ApiStudentReceipt>(`/student/receipts/${id}`, { token });
}
