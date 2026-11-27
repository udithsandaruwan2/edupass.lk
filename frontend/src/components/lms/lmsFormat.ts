import { formatDate, formatDateTime } from '../../utils/date';

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
];
const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "in 3 days", "2 hours ago", "yesterday". Falls back to a date beyond a week. */
export function relativeTime(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  if (Math.abs(diff) > 7 * 86_400_000) return formatDate(iso);
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms) return rtf.format(Math.round(diff / ms), unit);
  }
  return 'just now';
}

/** Deadline copy for an assignment due date. */
export function dueLabel(iso: string | null, now = Date.now()): { text: string; overdue: boolean } {
  if (!iso) return { text: 'No deadline', overdue: false };
  const overdue = new Date(iso).getTime() < now;
  return { text: `${overdue ? 'Was due' : 'Due'} ${formatDateTime(iso)}`, overdue };
}

export const percentOf = (score: number | null, max: number) =>
  score == null || max === 0 ? null : Math.round((score / max) * 100);
