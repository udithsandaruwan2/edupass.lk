import { apiRequest } from './client';

export type ApiBatch = {
  id: string;
  organisationId: string;
  name: string;
  programme?: string | null;
  description?: string | null;
  createdAt?: string;
};

export type ApiEnrollment = {
  id: string;
  batchId: string | null;
  displayName: string;
  studentUserId: string | null;
  status: string;
  createdAt: string;
};

export type ApiSession = {
  id: string;
  organisationId: string;
  batchId: string;
  title: string;
  startsAt: string;
  endsAt: string | null;
  notes: string | null;
  joinUrl?: string | null;
  recordingUrl?: string | null;
};

export type ApiRollRow = {
  enrollmentId: string;
  displayName: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | null;
  markedAt: string | null;
  note: string | null;
};

export function listBatches(token: string, organisationId: string) {
  return apiRequest<ApiBatch[]>(
    `/institute/batches?organisationId=${encodeURIComponent(organisationId)}`,
    { method: 'GET', token },
  );
}

export function createBatch(
  token: string,
  body: { organisationId: string; name: string; programme?: string; description?: string },
) {
  return apiRequest<ApiBatch>('/institute/batches', { method: 'POST', token, body });
}

export function listEnrollments(
  token: string,
  organisationId: string,
  batchId?: string,
) {
  const qs = new URLSearchParams({ organisationId });
  if (batchId) qs.set('batchId', batchId);
  return apiRequest<ApiEnrollment[]>(`/institute/enrollments?${qs}`, {
    method: 'GET',
    token,
  });
}

export function createEnrollment(
  token: string,
  body: { organisationId: string; displayName: string; batchId?: string },
) {
  return apiRequest('/institute/enrollments', { method: 'POST', token, body });
}

export function listSessions(
  token: string,
  organisationId: string,
  batchId?: string,
) {
  const qs = new URLSearchParams({ organisationId });
  if (batchId) qs.set('batchId', batchId);
  return apiRequest<ApiSession[]>(`/institute/sessions?${qs}`, {
    method: 'GET',
    token,
  });
}

export function createSession(
  token: string,
  body: {
    organisationId: string;
    batchId: string;
    title: string;
    startsAt: string;
    notes?: string;
    joinUrl?: string;
    recordingUrl?: string;
  },
) {
  return apiRequest<ApiSession>('/institute/sessions', {
    method: 'POST',
    token,
    body,
  });
}

export function updateSession(
  token: string,
  sessionId: string,
  body: {
    organisationId: string;
    title?: string;
    startsAt?: string;
    endsAt?: string;
    notes?: string;
    joinUrl?: string;
    recordingUrl?: string;
  },
) {
  return apiRequest<ApiSession>(`/institute/sessions/${sessionId}`, {
    method: 'PATCH',
    token,
    body,
  });
}

export function deleteSession(token: string, organisationId: string, sessionId: string) {
  return apiRequest<{ ok: true }>(
    `/institute/sessions/${sessionId}?organisationId=${encodeURIComponent(organisationId)}`,
    { method: 'DELETE', token },
  );
}

export function getSessionAttendance(
  token: string,
  sessionId: string,
  organisationId: string,
) {
  return apiRequest<{ session: ApiSession; roll: ApiRollRow[] }>(
    `/institute/sessions/${sessionId}/attendance?organisationId=${encodeURIComponent(organisationId)}`,
    { method: 'GET', token },
  );
}

export function markAttendance(
  token: string,
  sessionId: string,
  body: {
    organisationId: string;
    marks: { enrollmentId: string; status: 'PRESENT' | 'ABSENT' | 'LATE' }[];
  },
) {
  return apiRequest(`/institute/sessions/${sessionId}/attendance`, {
    method: 'POST',
    token,
    body,
  });
}

export type ApiStaffMember = {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
};

export function listStaff(token: string, organisationId: string) {
  return apiRequest<ApiStaffMember[]>(
    `/institute/staff?organisationId=${encodeURIComponent(organisationId)}`,
    { method: 'GET', token },
  );
}

export function inviteStaff(
  token: string,
  body: { organisationId: string; email: string; role?: string },
) {
  return apiRequest('/institute/staff', { method: 'POST', token, body });
}

export type ApiInstituteSettings = {
  id: string;
  name: string;
  blockLmsWhenTuitionOverdue: boolean;
};

export function getInstituteSettings(token: string, organisationId: string) {
  return apiRequest<ApiInstituteSettings>(
    `/institute/settings?organisationId=${encodeURIComponent(organisationId)}`,
    { method: 'GET', token },
  );
}

export function updateInstituteSettings(
  token: string,
  body: { organisationId: string; blockLmsWhenTuitionOverdue?: boolean },
) {
  return apiRequest<ApiInstituteSettings>('/institute/settings', {
    method: 'PATCH',
    token,
    body,
  });
}
