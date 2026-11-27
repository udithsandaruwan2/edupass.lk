import { apiRequest } from './client';

export type CalendarSource = 'PERSONAL' | 'TICKET' | 'SEMINAR' | 'CLASS_SESSION' | 'ASSIGNMENT_DUE';

export type ApiCalendarEvent = {
  id: string;
  title: string;
  description: string | null;
  startsAt: string;
  endsAt: string | null;
  allDay: boolean;
  color: string | null;
  source: CalendarSource;
  sourceId: string;
  href: string | null;
  readOnly: boolean;
};

export function listCalendarEvents(token: string, from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return apiRequest<ApiCalendarEvent[]>(`/calendar/events?${qs}`, {
    method: 'GET',
    token,
  });
}

export function createCalendarEvent(
  token: string,
  body: {
    title: string;
    description?: string;
    startsAt: string;
    endsAt?: string;
    allDay?: boolean;
    color?: string;
  },
) {
  return apiRequest<ApiCalendarEvent>('/calendar/events', {
    method: 'POST',
    token,
    body,
  });
}

export function updateCalendarEvent(
  token: string,
  id: string,
  body: {
    title?: string;
    description?: string;
    startsAt?: string;
    endsAt?: string | null;
    allDay?: boolean;
    color?: string | null;
  },
) {
  return apiRequest<ApiCalendarEvent>(`/calendar/events/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    token,
    body,
  });
}

export function deleteCalendarEvent(token: string, id: string) {
  return apiRequest(`/calendar/events/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

export function getCalendarFeedToken(token: string) {
  return apiRequest<{ token: string; createdAt: string }>('/calendar/feed-token', {
    method: 'GET',
    token,
  });
}

export function rotateCalendarFeedToken(token: string) {
  return apiRequest<{ token: string; createdAt: string }>('/calendar/feed-token/rotate', {
    method: 'POST',
    token,
  });
}

export function calendarIcsUrl(feedToken: string, apiBase?: string) {
  const base = (apiBase ?? import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001/api').replace(
    /\/$/,
    '',
  );
  return `${base}/calendar/ics/${encodeURIComponent(feedToken)}`;
}
