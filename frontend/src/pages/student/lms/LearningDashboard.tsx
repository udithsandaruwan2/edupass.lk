import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  AlarmClock,
  BookOpen,
  CheckCircle2,
  Clock3,
  GraduationCap,
  KeyRound,
  Layers,
  Video,
} from 'lucide-react';
import { ApiError } from '../../../api/client';
import {
  getStudentDashboard,
  joinCourseWithCode,
  type ApiDashboardItem,
  type ApiStudentDashboard,
} from '../../../api/lms';
import { AnnouncementCard } from '../../../components/lms/AnnouncementCard';
import { CourseCover } from '../../../components/lms/CourseCover';
import { relativeTime } from '../../../components/lms/lmsFormat';
import { ProgressRing } from '../../../components/lms/ProgressRing';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Field';
import { Badge, Card, CardHeader, EmptyState, Notice, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { PageHeader } from '../../../layouts/DashboardLayout';
import { formatDateTime } from '../../../utils/date';
import { CourseStatus } from './lmsStatus';
import { useStudentToken } from './useStudentToken';

const Stat: React.FC<{ icon: React.ReactNode; label: string; value: number; tone: string }> = ({
  icon,
  label,
  value,
  tone,
}) => (
  <div className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4">
    <span className={`flex size-11 shrink-0 items-center justify-center rounded-md ${tone}`}>{icon}</span>
    <div>
      <p className="text-2xl font-bold tabular-nums text-fg">{value}</p>
      <p className="text-xs font-semibold text-muted">{label}</p>
    </div>
  </div>
);

const JoinForm: React.FC<{ token: string; onJoined: () => void }> = ({ token, onJoined }) => {
  const toast = useToast();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 4) return;
    setBusy(true);
    try {
      const res = await joinCourseWithCode(token, code.trim());
      toast(`Joined ${res.name}`, { description: 'Your course is ready below.' });
      setCode('');
      onJoined();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not join course', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void join(e)} className="flex w-full max-w-md items-end gap-2" aria-label="Join a course with a code">
      <Input
        label="Join with code"
        leading={<KeyRound className="size-4" aria-hidden="true" />}
        placeholder="e.g. HORIZON1"
        value={code}
        onValueChange={(v) => setCode(v.toUpperCase())}
        maxLength={24}
        autoComplete="off"
        className="flex-1"
      />
      <Button type="submit" disabled={busy || code.trim().length < 4}>
        Join
      </Button>
    </form>
  );
};

const UpcomingRow: React.FC<{ item: ApiDashboardItem }> = ({ item }) => {
  const isSession = item.kind === 'SESSION';
  return (
    <li className="flex items-start gap-3 px-5 py-3">
      <span
        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md ${
          isSession ? 'bg-series-1/15 text-series-1' : item.overdue ? 'bg-danger/12 text-danger' : 'bg-warning/15 text-warning'
        }`}
      >
        {isSession ? <Video className="size-4" aria-hidden="true" /> : <AlarmClock className="size-4" aria-hidden="true" />}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-fg">{item.title}</p>
        <p className="truncate text-xs text-muted">
          {item.batchName} · {isSession ? 'Live class' : 'Due'} {formatDateTime(item.at)}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{relativeTime(item.at)}</span>
          {item.overdue && <Badge tone="danger">Overdue</Badge>}
          {item.joinUrl && (
            <a
              href={item.joinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-semibold text-brand hover:underline"
            >
              Join class
            </a>
          )}
        </div>
      </div>
    </li>
  );
};

const Loading: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading your learning">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-20" />
      ))}
    </div>
    <div className="grid gap-4 sm:grid-cols-2">
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
    </div>
  </div>
);

/** Student learning home: courses, plan, deadlines and announcements. */
export const LearningDashboard: React.FC = () => {
  useDocumentTitle('Learning');
  const { token, usingMocks, user } = useStudentToken();
  const toast = useToast();
  const [data, setData] = useState<ApiStudentDashboard | null>(null);

  const load = useCallback(() => {
    if (!token) return;
    void getStudentDashboard(token)
      .then(setData)
      .catch((err) => {
        toast(err instanceof ApiError ? err.message : 'Could not load your courses', { tone: 'error' });
        setData({ totals: { total: 0, completed: 0, pending: 0, courses: 0 }, courses: [], upcoming: [], announcements: [] });
      });
  }, [token, toast]);

  useEffect(load, [load]);

  // FR-S03: pick up counter enrolments without a hard refresh when returning to the tab.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    const onFocus = () => load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Learning" />
        <Notice>Sign in with API mode to view your courses.</Notice>
      </>
    );
  }

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <>
      <PageHeader
        title={`Hi ${firstName}, ready to learn?`}
        description="Pick up where you left off, see what's due and join live classes."
        actions={token ? <JoinForm token={token} onJoined={load} /> : undefined}
      />
      {!data ? (
        <Loading />
      ) : data.courses.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="size-5" aria-hidden="true" />}
          title="No courses yet"
          description="Ask your institute for a join code, or get enrolled at the counter — new classes appear here when you return to this page. Seminar tickets stay under My tickets."
          action={<Button to="/seminars" size="sm">Browse seminars</Button>}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0 space-y-8">
            <section aria-label="Progress summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat icon={<Layers className="size-5" aria-hidden="true" />} label="Total items" value={data.totals.total} tone="bg-series-1/15 text-series-1" />
              <Stat icon={<CheckCircle2 className="size-5" aria-hidden="true" />} label="Completed" value={data.totals.completed} tone="bg-success/12 text-success" />
              <Stat icon={<Clock3 className="size-5" aria-hidden="true" />} label="Pending" value={data.totals.pending} tone="bg-warning/15 text-warning" />
              <Stat icon={<BookOpen className="size-5" aria-hidden="true" />} label="Courses" value={data.totals.courses} tone="bg-brand/12 text-brand" />
            </section>

            <section aria-labelledby="my-courses">
              <h2 id="my-courses" className="mb-3 text-lg font-bold text-fg">My courses</h2>
              <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                {data.courses.map((c) => (
                  <li key={c.id}>
                    <Link
                      to={`/student/learning/${c.id}`}
                      className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand"
                    >
                      <CourseCover name={c.name} subtitle={c.programme ?? c.organisationName} className="h-32">
                        <p className="mt-2 line-clamp-2 text-base font-bold leading-tight">{c.name}</p>
                      </CourseCover>
                      <div className="flex flex-1 flex-col gap-3 p-4">
                        <div className="flex items-center gap-3">
                          <ProgressRing percent={c.progress.percent} label={`${c.name} progress`} />
                          <div className="min-w-0">
                            <CourseStatus done={c.progress.done} total={c.progress.total} />
                            <p className="mt-1 text-xs text-muted">
                              {`${c.progress.done}/${c.progress.total} items · ${c.moduleCount} module${c.moduleCount === 1 ? '' : 's'}`}
                            </p>
                          </div>
                        </div>
                        <p className="truncate text-xs text-muted">
                          {c.lecturers.length ? `With ${c.lecturers.map((l) => l.name).join(', ')}` : c.organisationName}
                        </p>
                        {c.nextSession && (
                          <p className="mt-auto flex items-center gap-1.5 truncate text-xs font-semibold text-brand">
                            <Video className="size-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{c.nextSession.title} · {relativeTime(c.nextSession.startsAt)}</span>
                          </p>
                        )}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="learning-plan">
              <h2 id="learning-plan" className="mb-3 text-lg font-bold text-fg">My learning plan</h2>
              <Card>
                <ul className="divide-y divide-line">
                  {data.courses.map((c) => (
                    <li key={c.id}>
                      <Link
                        to={`/student/learning/${c.id}`}
                        className="flex items-center gap-4 px-5 py-4 transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-fg">{c.name}</p>
                          <div
                            className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-2"
                            role="progressbar"
                            aria-label={`${c.name} progress`}
                            aria-valuenow={c.progress.percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div className="h-full rounded-full bg-brand-solid" style={{ width: `${c.progress.percent}%` }} />
                          </div>
                        </div>
                        <span className="hidden text-sm font-semibold tabular-nums text-muted sm:block">{c.progress.percent}%</span>
                        <CourseStatus done={c.progress.done} total={c.progress.total} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          </div>

          <aside className="min-w-0 space-y-6" aria-label="Schedule and news">
            <Card>
              <CardHeader title="Up next" description="Next 14 days" />
              {data.upcoming.length === 0 ? (
                <p className="px-5 py-6 text-sm text-muted">Nothing due — enjoy the breathing room.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {data.upcoming.map((u) => (
                    <UpcomingRow key={`${u.kind}-${u.id}`} item={u} />
                  ))}
                </ul>
              )}
            </Card>
            <section aria-labelledby="dash-announcements">
              <h2 id="dash-announcements" className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">Announcements</h2>
              {data.announcements.length === 0 ? (
                <p className="text-sm text-muted">No announcements yet.</p>
              ) : (
                <ul className="space-y-3">
                  {data.announcements.map((a) => (
                    <li key={a.id}>
                      <AnnouncementCard item={a} context={a.batchName} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </aside>
        </div>
      )}
    </>
  );
};
