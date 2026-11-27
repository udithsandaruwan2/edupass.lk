import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { ApiError } from '../../../api/client';
import {
  createStudentThread,
  getStudentCourse,
  getStudentThread,
  listStudentGrades,
  listStudentThreads,
  replyStudentThread,
  type ApiGrade,
  type ApiStudentCourse,
} from '../../../api/lms';
import { CourseCover } from '../../../components/lms/CourseCover';
import { DiscussionBoard, type DiscussionAdapter } from '../../../components/lms/DiscussionBoard';
import { ProgressRing } from '../../../components/lms/ProgressRing';
import { Tabs } from '../../../components/ui/Tabs';
import { EmptyState, Notice, Skeleton } from '../../../components/ui/Primitives';
import { Button } from '../../../components/ui/Button';
import { useToast } from '../../../contexts/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { AboutTab, GradesTab, LiveTab } from './CourseTabs';
import { ContentTab } from './ContentTab';
import { useStudentToken } from './useStudentToken';

const TABS = ['content', 'live', 'discussions', 'grades', 'about'] as const;
type TabId = (typeof TABS)[number];
const TAB_LABEL: Record<TabId, string> = {
  content: 'Content',
  live: 'Live classes',
  discussions: 'Discussions',
  grades: 'Grades',
  about: 'About',
};

export const CoursePage: React.FC = () => {
  const { batchId = '' } = useParams();
  const { token, usingMocks } = useStudentToken();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [course, setCourse] = useState<ApiStudentCourse | null>(null);
  const [failed, setFailed] = useState(false);
  const [grades, setGrades] = useState<ApiGrade[] | null>(null);
  useDocumentTitle(course?.name ?? 'Course');

  const tabParam = params.get('tab');
  const tab: TabId = TABS.find((t) => t === tabParam) ?? 'content';
  const setTab = (t: TabId) => setParams(t === 'content' ? {} : { tab: t }, { replace: true });

  const load = useCallback(() => {
    if (!token || !batchId) return;
    void getStudentCourse(token, batchId)
      .then((c) => {
        setCourse(c);
        setFailed(false);
      })
      .catch((err) => {
        setFailed(true);
        toast(err instanceof ApiError ? err.message : 'Could not open this course', { tone: 'error' });
      });
    void listStudentGrades(token)
      .then((rows) => setGrades(rows.filter((g) => g.batchId === batchId)))
      .catch(() => setGrades([]));
  }, [token, batchId, toast]);

  useEffect(load, [load]);

  const adapter = useMemo<DiscussionAdapter | null>(
    () =>
      token
        ? {
            list: () => listStudentThreads(token, batchId),
            create: (b) => createStudentThread(token, batchId, b),
            get: (id) => getStudentThread(token, id),
            reply: (id, body) => replyStudentThread(token, id, { body }),
          }
        : null,
    [token, batchId],
  );

  if (usingMocks) return <Notice>API mode required to open courses.</Notice>;

  if (failed) {
    return (
      <EmptyState
        icon={<ArrowLeft className="size-5" aria-hidden="true" />}
        title="Course not available"
        description="You may not be enrolled, or the course was archived."
        action={<Button to="/student/learning" size="sm">Back to learning</Button>}
      />
    );
  }
  if (!course || !token) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading course">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  return (
    <>
      <Link to="/student/learning" className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden="true" />
        All courses
      </Link>
      <CourseCover name={course.name} subtitle={course.programme} className="mb-6 min-h-44 rounded-lg">
        <div className="mt-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{course.name}</h1>
            <p className="mt-1 truncate text-sm text-white/85">
              {course.lecturers.length ? `With ${course.lecturers.map((l) => l.name).join(', ')}` : 'Self-paced'}
              {' · '}
              {course.progress.done}/{course.progress.total} items done
            </p>
          </div>
          <span className="rounded-full bg-surface p-1 shadow-card">
            <ProgressRing percent={course.progress.percent} size={64} label="Course progress" />
          </span>
        </div>
      </CourseCover>

      <Tabs
        label="Course sections"
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={TABS.map((id) => ({ id, label: TAB_LABEL[id] }))}
      />

      {tab === 'content' && (
        <ContentTab
          course={course}
          token={token}
          onChange={(fn) => setCourse((c) => (c ? fn(c) : c))}
          onReload={load}
          onSeeAnnouncements={() => setTab('about')}
        />
      )}
      {tab === 'live' && <LiveTab sessions={course.sessions} />}
      {tab === 'discussions' && adapter && <DiscussionBoard adapter={adapter} />}
      {tab === 'grades' && <GradesTab grades={grades} />}
      {tab === 'about' && <AboutTab course={course} />}
    </>
  );
};
