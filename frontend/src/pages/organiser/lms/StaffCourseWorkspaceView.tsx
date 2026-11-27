import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ArrowLeft, Archive } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { getStaffCourse, type ApiStaffCourse, type BatchRole } from '../../../api/lms';
import { CourseCover } from '../../../components/lms/CourseCover';
import { Button } from '../../../components/ui/Button';
import { Tabs } from '../../../components/ui/Tabs';
import { Badge, EmptyState, Notice, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { AnnouncementsTab } from '../course/AnnouncementsTab';
import { ContentTab } from '../course/ContentTab';
import { CourseContext, type CourseCtx } from '../course/CourseContext';
import { DiscussionsTab } from '../course/DiscussionsTab';
import { GradebookTab } from '../course/GradebookTab';
import { SessionsTab } from '../course/SessionsTab';
import { SettingsTab } from '../course/SettingsTab';
import { StudentsTab } from '../course/StudentsTab';
import { BATCH_ROLE_LABEL } from './roleLabels';
import { useStaffLms } from './useStaffLms';

const CORE_TABS = [
  'content',
  'students',
  'gradebook',
  'discussions',
  'announcements',
  'live',
] as const;
type CoreTabId = (typeof CORE_TABS)[number];
type TabId = CoreTabId | 'settings';

const TAB_LABEL: Record<TabId, string> = {
  content: 'Content',
  students: 'Students',
  gradebook: 'Gradebook',
  discussions: 'Discussions',
  announcements: 'Announcements',
  live: 'Live',
  settings: 'Settings',
};

function courseCtx(
  token: string,
  orgId: string,
  base: string,
  course: ApiStaffCourse,
  reload: () => void,
): CourseCtx {
  const role: BatchRole = course.myRole;
  return {
    token,
    orgId,
    base,
    course,
    role,
    canAuthor: role !== 'MODERATOR',
    isCoordinator: role === 'COORDINATOR',
    reload,
  };
}

export const StaffCourseWorkspaceView: React.FC = () => {
  const { batchId = '' } = useParams();
  const { usingMocks, entitled, token, orgId, base } = useStaffLms();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [course, setCourse] = useState<ApiStaffCourse | null>(null);
  const [failed, setFailed] = useState(false);

  const tabIds = useMemo<TabId[]>(
    () => (course?.myRole === 'COORDINATOR' ? [...CORE_TABS, 'settings'] : [...CORE_TABS]),
    [course?.myRole],
  );

  const tabParam = params.get('tab');
  const tab: TabId = tabIds.find((t) => t === tabParam) ?? 'content';
  const setTab = (t: TabId) => setParams(t === 'content' ? {} : { tab: t }, { replace: true });

  const load = useCallback(() => {
    if (!token || !orgId || !batchId) return;
    void getStaffCourse(token, orgId, batchId)
      .then((c) => {
        setCourse(c);
        setFailed(false);
      })
      .catch((err) => {
        setFailed(true);
        toast(err instanceof ApiError ? err.message : 'Could not open this course', { tone: 'error' });
      });
  }, [token, orgId, batchId, toast]);

  useEffect(load, [load]);
  useDocumentTitle(course?.name ?? 'Course');

  if (usingMocks) return <Notice>Sign in with API mode to open course workspaces.</Notice>;
  if (!entitled) return <Notice tone="warning">Institute entitlement required.</Notice>;

  if (failed) {
    return (
      <EmptyState
        icon={<ArrowLeft className="size-5" aria-hidden="true" />}
        title="Course not available"
        description="You may lack access, or the course was removed."
        action={
          <Button to={`${base}/classes`} size="sm">
            Back to courses
          </Button>
        }
      />
    );
  }

  if (!course || !token || !orgId) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading course">
        <Skeleton className="h-44 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  const ctx = courseCtx(token, orgId, base, course, () => {
    load();
  });

  return (
    <CourseContext.Provider value={ctx}>
      <Link
        to={`${base}/classes`}
        className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All courses
      </Link>

      <CourseCover name={course.name} subtitle={course.programme} className="mb-6 min-h-40 rounded-lg">
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{course.name}</h1>
              {course.archived && (
                <Badge tone="warning">
                  <Archive className="size-3" aria-hidden="true" /> Archived
                </Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-white/85">
              {BATCH_ROLE_LABEL[course.myRole]} ·{' '}
              {`${course.studentCount} student${course.studentCount === 1 ? '' : 's'}`}
              {course.staff.length > 0 && ` · Team: ${course.staff.map((s) => s.name).join(', ')}`}
            </p>
          </div>
        </div>
      </CourseCover>

      <Tabs
        label="Course workspace"
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={tabIds.map((id) => ({ id, label: TAB_LABEL[id] }))}
      />

      {tab === 'content' && <ContentTab />}
      {tab === 'students' && <StudentsTab />}
      {tab === 'gradebook' && <GradebookTab />}
      {tab === 'discussions' && <DiscussionsTab />}
      {tab === 'announcements' && <AnnouncementsTab />}
      {tab === 'live' && <SessionsTab />}
      {tab === 'settings' && course.myRole === 'COORDINATOR' && <SettingsTab />}
    </CourseContext.Provider>
  );
};