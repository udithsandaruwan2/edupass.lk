import React, { useMemo, useState } from 'react';
import { CalendarClock, ExternalLink, PlayCircle, Video } from 'lucide-react';
import type { ApiGrade, ApiStudentCourse, ApiStudentSession } from '../../../api/lms';
import { AnnouncementCard } from '../../../components/lms/AnnouncementCard';
import { percentOf, relativeTime } from '../../../components/lms/lmsFormat';
import { RichText } from '../../../components/lms/RichText';
import { Button } from '../../../components/ui/Button';
import { Avatar, Badge, Card, CardHeader, EmptyState } from '../../../components/ui/Primitives';
import { formatDateTime } from '../../../utils/date';

const SessionRow: React.FC<{ s: ApiStudentSession; past: boolean }> = ({ s, past }) => (
  <li className="flex flex-wrap items-center gap-3 px-5 py-4">
    <span className={`flex size-10 shrink-0 items-center justify-center rounded-md ${past ? 'bg-surface-2 text-muted' : 'bg-series-1/15 text-series-1'}`}>
      <Video className="size-5" aria-hidden="true" />
    </span>
    <div className="min-w-0 flex-1">
      <p className="font-semibold text-fg">{s.title}</p>
      <p className="text-xs text-muted">
        {formatDateTime(s.startsAt)} · {relativeTime(s.startsAt)}
      </p>
      {s.notes && <p className="mt-1 text-sm text-muted">{s.notes}</p>}
    </div>
    <div className="flex gap-2">
      {s.joinUrl && !past && (
        <Button href={s.joinUrl} target="_blank" rel="noopener noreferrer" size="sm">
          <ExternalLink className="size-4" aria-hidden="true" />
          Join class
        </Button>
      )}
      {s.recordingUrl && (
        <Button href={s.recordingUrl} target="_blank" rel="noopener noreferrer" size="sm" variant="secondary">
          <PlayCircle className="size-4" aria-hidden="true" />
          Recording
        </Button>
      )}
    </div>
  </li>
);

export const LiveTab: React.FC<{ sessions: ApiStudentSession[] }> = ({ sessions }) => {
  const [now] = useState(() => Date.now());
  const { upcoming, past } = useMemo(() => {
    const isPast = (s: ApiStudentSession) =>
      (s.endsAt ? new Date(s.endsAt).getTime() : new Date(s.startsAt).getTime() + 3_600_000) < now;
    return {
      upcoming: sessions.filter((s) => !isPast(s)),
      past: sessions.filter(isPast).reverse(),
    };
  }, [sessions, now]);

  if (sessions.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock className="size-5" aria-hidden="true" />}
        title="No live classes scheduled"
        description="When your lecturer schedules a live class it appears here with a join link."
      />
    );
  }
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Upcoming" />
        {upcoming.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">No upcoming classes.</p>
        ) : (
          <ul className="divide-y divide-line">{upcoming.map((s) => <SessionRow key={s.id} s={s} past={false} />)}</ul>
        )}
      </Card>
      {past.length > 0 && (
        <Card>
          <CardHeader title="Past classes" description="Recordings appear when your lecturer adds them." />
          <ul className="divide-y divide-line">{past.map((s) => <SessionRow key={s.id} s={s} past />)}</ul>
        </Card>
      )}
    </div>
  );
};

export const GradesTab: React.FC<{ grades: ApiGrade[] | null }> = ({ grades }) => {
  if (!grades) return <p className="text-sm text-muted">Loading grades…</p>;
  if (grades.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock className="size-5" aria-hidden="true" />}
        title="No grades yet"
        description="Scores from assignments and quizzes show up here once they are marked."
      />
    );
  }
  const graded = grades.filter((g) => g.gradeScore != null);
  const max = graded.reduce((n, g) => n + g.maxScore, 0);
  const got = graded.reduce((n, g) => n + (g.gradeScore ?? 0), 0);
  const avg = max ? Math.round((got / max) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4 rounded-lg border border-line bg-surface p-4">
        <p className="text-3xl font-bold tabular-nums text-fg">{avg == null ? '—' : `${avg}%`}</p>
        <p className="text-sm text-muted">
          Running average · {got}/{max} points across {graded.length} graded item{graded.length === 1 ? '' : 's'}
        </p>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <caption className="sr-only">Grades for this course</caption>
          <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">Item</th>
              <th scope="col" className="px-3 py-3 font-semibold">Type</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">Score</th>
              <th scope="col" className="px-3 py-3 text-right font-semibold">%</th>
              <th scope="col" className="px-5 py-3 font-semibold">Feedback</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {grades.map((g) => {
              const pct = percentOf(g.gradeScore, g.maxScore);
              return (
                <tr key={`${g.kind}-${g.id}`}>
                  <th scope="row" className="px-5 py-3 font-semibold text-fg">{g.assignmentTitle}</th>
                  <td className="px-3 py-3"><Badge tone="neutral">{g.kind === 'QUIZ' ? 'Quiz' : 'Assignment'}</Badge></td>
                  <td className="px-3 py-3 text-right tabular-nums text-fg">
                    {g.gradeScore == null ? <Badge tone="warning">Awaiting grade</Badge> : `${g.gradeScore}/${g.maxScore}`}
                  </td>
                  <td className="px-3 py-3 text-right tabular-nums text-muted">{pct == null ? '—' : `${pct}%`}</td>
                  <td className="px-5 py-3 text-muted">{g.gradeFeedback ?? '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
    </div>
  );
};

export const AboutTab: React.FC<{ course: ApiStudentCourse }> = ({ course }) => (
  <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
    <div className="space-y-6">
      <Card className="p-5">
        <h2 className="mb-2 text-base font-bold text-fg">About this course</h2>
        {course.description ? <RichText text={course.description} /> : <p className="text-sm text-muted">No description yet.</p>}
      </Card>
      <section aria-labelledby="about-announcements">
        <h2 id="about-announcements" className="mb-3 text-base font-bold text-fg">Announcements</h2>
        {course.announcements.length === 0 ? (
          <p className="text-sm text-muted">No announcements yet.</p>
        ) : (
          <ul className="space-y-3">
            {course.announcements.map((a) => (
              <li key={a.id}><AnnouncementCard item={a} /></li>
            ))}
          </ul>
        )}
      </section>
    </div>
    <Card>
      <CardHeader title="Teaching team" />
      {course.lecturers.length === 0 ? (
        <p className="px-5 py-4 text-sm text-muted">No lecturers assigned yet.</p>
      ) : (
        <ul className="divide-y divide-line">
          {course.lecturers.map((l) => (
            <li key={l.userId} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={l.name} size="sm" />
              <div>
                <p className="text-sm font-semibold text-fg">{l.name}</p>
                <p className="text-xs text-muted">{l.role === 'LECTURER' ? 'Lecturer' : 'Moderator'}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  </div>
);
