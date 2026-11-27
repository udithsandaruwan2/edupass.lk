import { createContext, useContext } from 'react';
import type { ApiStaffCourse, BatchRole } from '../../../api/lms';
import { ApiError } from '../../../api/client';

export type CourseCtx = {
  token: string;
  orgId: string;
  /** `/organiser` or `/lecturer` */
  base: string;
  course: ApiStaffCourse;
  role: BatchRole;
  /** Coordinators and lecturers may create/edit content and sessions. */
  canAuthor: boolean;
  isCoordinator: boolean;
  reload: () => void;
};

export const CourseContext = createContext<CourseCtx | null>(null);

export function useCourse(): CourseCtx {
  const ctx = useContext(CourseContext);
  if (!ctx) throw new Error('useCourse must be used inside the course workspace');
  return ctx;
}

export const errorMessage = (e: unknown, fallback: string) =>
  e instanceof ApiError ? e.message : fallback;

/** ISO -> value for <input type="datetime-local"> in local time. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fromLocalInput = (v: string): string | undefined => (v ? new Date(v).toISOString() : undefined);
