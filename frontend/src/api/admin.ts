import { apiRequest } from './client';

export type ApiAdminUser = {
  id: string;
  email: string;
  name: string;
  globalRole: string;
  isPlatformAdmin: boolean;
  suspended?: boolean;
  createdAt: string;
  kind?: 'ADMIN' | 'STAFF' | 'STUDENT' | 'USER';
  student?: {
    school?: string | null;
    district?: string | null;
    stream?: string | null;
    examYear?: number | null;
  } | null;
  memberships?: {
    role: string;
    organisationId: string;
    organisationName: string;
    organisationSlug: string;
  }[];
  orderCount?: number;
  ticketCount?: number;
};

export type ApiAdminUserDetail = ApiAdminUser & {
  orders: {
    id: string;
    status: string;
    totalLkr: number;
    source: string;
    organisationName: string;
    createdAt: string;
  }[];
  tickets: {
    id: string;
    code: string;
    status: string;
    holderName: string;
    seminarId: string;
    seminarTitle: string;
    seminarSlug: string;
    source: string;
    createdAt: string;
  }[];
  memberships: {
    role: string;
    organisationId: string;
    organisationName: string;
    organisationSlug: string;
    organisationType: string;
    organisationStatus: string;
  }[];
};

export type ApiAdminOrg = {
  id: string;
  name: string;
  slug: string;
  type: string;
  status: string;
  createdAt: string;
  ownerEmail?: string | null;
  ownerName?: string | null;
  planCode?: string | null;
  planName?: string | null;
  seminarCount?: number;
  orderCount?: number;
};

export type ApiAdminOrgDetail = ApiAdminOrg & {
  entitlements: { code: string; status: string }[];
  staff: { userId: string; name: string; email: string; role: string }[];
  bankAccount: {
    bankName: string;
    accountName: string;
    accountNumber: string;
    branch: string;
  } | null;
  plan: { id: string; code: string; name: string; status: string } | null;
  seminars: {
    id: string;
    slug: string;
    title: string;
    status: string;
    featured: boolean;
    startsAt: string;
  }[];
  orders: {
    id: string;
    status: string;
    totalLkr: number;
    source: string;
    buyerName: string;
    createdAt: string;
  }[];
};

export type ApiAdminSeminar = {
  id: string;
  organisationId: string;
  organisationName?: string;
  organisationSlug?: string;
  slug: string;
  title: string;
  status: string;
  featured?: boolean;
  startsAt: string;
  createdAt: string;
  ticketTypes?: {
    id: string;
    name: string;
    capacity: number;
    sold: number;
    priceLkr: number;
  }[];
};

export type ApiAdminOrder = {
  id: string;
  studentUserId: string;
  organisationId: string;
  organisationName?: string;
  status: string;
  totalLkr: number;
  source?: string;
  buyerName?: string;
  buyerEmail?: string;
  createdAt: string;
};

export type ApiAdminTicket = {
  id: string;
  code: string;
  orderId: string;
  seminarId: string;
  seminarTitle?: string;
  seminarSlug?: string;
  studentUserId?: string;
  holderName?: string;
  status: string;
  source?: string;
  buyerEmail?: string;
  checkedInAt?: string | null;
  createdAt: string;
};

export type ApiAdminTicketDetail = ApiAdminTicket & {
  orderStatus: string;
  orderTotalLkr: number;
  adminNote: string | null;
  buyerName: string;
  buyerEmail: string;
  checkIns: { result: string; message: string; createdAt: string }[];
};

export type ApiAdminRefund = {
  id: string;
  orderId: string;
  studentUserId: string;
  amountLkr: number;
  status: string;
  createdAt: string;
};

export type ApiAdminBanner = {
  id: string;
  title: string;
  body?: string | null;
  href?: string | null;
  imageUrl?: string | null;
  active: boolean;
  sortOrder: number;
  createdAt: string;
};

export type ApiAdminFaq = {
  id: string;
  question: string;
  answer?: string;
  category?: string | null;
  active: boolean;
  sortOrder?: number;
  createdAt: string;
};

export type ApiAdminAnnouncement = {
  id: string;
  title: string;
  audience: string;
  active: boolean;
  createdAt: string;
};

export type ApiAdminCategory = {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  createdAt: string;
};

function adminGet<T>(token: string, path: string) {
  return apiRequest<T>(path, { method: 'GET', token });
}

export const listAdminUsers = (token: string) => adminGet<ApiAdminUser[]>(token, '/admin/users');
export const getAdminUser = (token: string, id: string) =>
  adminGet<ApiAdminUserDetail>(token, `/admin/users/${encodeURIComponent(id)}`);
export function patchAdminUser(token: string, id: string, body: { suspended: boolean }) {
  return apiRequest<ApiAdminUserDetail>(`/admin/users/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export const listAdminOrganisations = (token: string) =>
  adminGet<ApiAdminOrg[]>(token, '/admin/organisations');
export const getAdminOrganisation = (token: string, id: string) =>
  adminGet<ApiAdminOrgDetail>(token, `/admin/organisations/${encodeURIComponent(id)}`);
export function patchAdminOrganisation(
  token: string,
  id: string,
  body: { status?: string },
) {
  return apiRequest(`/admin/organisations/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export const listAdminSeminars = (token: string) =>
  adminGet<ApiAdminSeminar[]>(token, '/admin/seminars');
export function patchAdminSeminar(
  token: string,
  id: string,
  body: { status?: string; featured?: boolean },
) {
  return apiRequest(`/admin/seminars/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export const listAdminOrders = (token: string) => adminGet<ApiAdminOrder[]>(token, '/admin/orders');
export const listAdminTickets = (token: string) =>
  adminGet<ApiAdminTicket[]>(token, '/admin/tickets');
export const getAdminTicket = (token: string, id: string) =>
  adminGet<ApiAdminTicketDetail>(token, `/admin/tickets/${encodeURIComponent(id)}`);
export function issueAdminCompTicket(
  token: string,
  body: {
    studentUserId: string;
    seminarId: string;
    ticketTypeId: string;
    holderName?: string;
    note?: string;
  },
) {
  return apiRequest<{
    orderId: string;
    ticketId: string;
    code: string;
    source: string;
    holderName: string;
    seminarId: string;
    capacityRemainingPaid: number;
    warning?: string;
  }>('/admin/tickets/comp', { method: 'POST', token, body });
}
export const listAdminRefunds = (token: string) =>
  adminGet<ApiAdminRefund[]>(token, '/admin/refunds');

export function reviewAdminRefund(
  token: string,
  id: string,
  action: 'approve' | 'reject',
) {
  return apiRequest(`/admin/refunds/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body: { action },
  });
}

export const listAdminBanners = (token: string) =>
  adminGet<ApiAdminBanner[]>(token, '/admin/banners');
export function createAdminBanner(
  token: string,
  body: { title: string; body?: string; active?: boolean; sortOrder?: number },
) {
  return apiRequest('/admin/banners', { method: 'POST', token, body });
}
export function updateAdminBanner(
  token: string,
  id: string,
  body: { title?: string; body?: string; active?: boolean; sortOrder?: number },
) {
  return apiRequest(`/admin/banners/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export function deleteAdminBanner(token: string, id: string) {
  return apiRequest(`/admin/banners/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export const listAdminFaqs = (token: string) => adminGet<ApiAdminFaq[]>(token, '/admin/faqs');
export function createAdminFaq(
  token: string,
  body: { question: string; answer: string; category?: string; active?: boolean },
) {
  return apiRequest('/admin/faqs', { method: 'POST', token, body });
}
export function updateAdminFaq(
  token: string,
  id: string,
  body: { question?: string; answer?: string; category?: string; active?: boolean },
) {
  return apiRequest(`/admin/faqs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export function deleteAdminFaq(token: string, id: string) {
  return apiRequest(`/admin/faqs/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export const listAdminAnnouncements = (token: string) =>
  adminGet<ApiAdminAnnouncement[]>(token, '/admin/announcements');
export function createAdminAnnouncement(
  token: string,
  body: { title: string; body: string; audience?: string; active?: boolean },
) {
  return apiRequest('/admin/announcements', { method: 'POST', token, body });
}
export function updateAdminAnnouncement(
  token: string,
  id: string,
  body: { title?: string; body?: string; audience?: string; active?: boolean },
) {
  return apiRequest(`/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export function deleteAdminAnnouncement(token: string, id: string) {
  return apiRequest(`/admin/announcements/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export const listAdminCategories = (token: string) =>
  adminGet<ApiAdminCategory[]>(token, '/admin/categories');
export function createAdminCategory(
  token: string,
  body: { slug: string; name: string; description?: string; icon?: string },
) {
  return apiRequest('/admin/categories', { method: 'POST', token, body });
}
export function updateAdminCategory(
  token: string,
  id: string,
  body: { slug?: string; name?: string; description?: string; icon?: string },
) {
  return apiRequest(`/admin/categories/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}
export function deleteAdminCategory(token: string, id: string) {
  return apiRequest(`/admin/categories/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}
