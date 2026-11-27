import React, { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import { BookOpen, CalendarDays, ClipboardList, Users } from 'lucide-react';
import { listBatches, type ApiBatch } from '../../api/institute';
import { ProfileShell } from '../../components/ProfileShell';
import { SettingsHub, type SettingsLink } from '../../components/SettingsHub';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, EmptyState, Notice } from '../../components/ui/Primitives';
import { useAuth, hasEntitlement } from '../../contexts/AuthContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { DashboardLayout, PageHeader } from '../../layouts/DashboardLayout';
import { NotFoundPage } from '../public/InfoPages';
import { CalendarPage } from '../shared/CalendarPage';
import { AccountSettingsPage } from '../student/StudentAccount';
import { StaffCoursesPage } from './StaffCourses';
import { StaffCourseWorkspacePage } from './StaffCourseWorkspace';
import {
  InstituteClassAttendancePage,
  InstituteRosterPage,
} from './InstitutePages';

const LECTURER_SETTINGS_LINKS: SettingsLink[] = [
  { to: '/lecturer/classes', title: 'Classes', description: 'Batches, modules, and materials', icon: BookOpen },
  { to: '/lecturer/calendar', title: 'Calendar', description: 'Sessions and personal events', icon: CalendarDays },
  { to: '/lecturer/roster', title: 'Roster', description: 'Students enrolled in your classes', icon: Users },
  { to: '/lecturer/class-attendance', title: 'Attendance', description: 'Mark class session rolls', icon: ClipboardList },
];

const LecturerOverview: React.FC = () => {
  useDocumentTitle('Lecturer workspace');
  const { user, usingMocks } = useAuth();
  const entitled = hasEntitlement(user, 'INSTITUTE');
  const orgId = user?.organisationId;
  const token = user?.accessToken;
  const apiReady = !usingMocks && Boolean(token && orgId && entitled);
  const [batches, setBatches] = useState<ApiBatch[]>([]);

  useEffect(() => {
    if (!apiReady || !token || !orgId) return;
    void listBatches(token, orgId)
      .then(setBatches)
      .catch(() => setBatches([]));
  }, [apiReady, token, orgId]);

  return (
    <>
      <PageHeader
        title={user?.name ? `Hi, ${user.name.split(' ')[0]}` : 'Lecturer workspace'}
        description="Manage class modules, materials, and attendance for your institute batches."
        actions={<Button to="/lecturer/classes">Open classes</Button>}
      />

      {usingMocks && (
        <Notice className="mb-6">Turn off mocks and sign in as institute staff to load live classes.</Notice>
      )}
      {!usingMocks && !entitled && (
        <Notice tone="warning" className="mb-6">This account does not have Institute entitlement.</Notice>
      )}

      <Card className="overflow-hidden">
        <div className="border-b border-line px-5 py-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Next up</p>
        </div>
        {batches.length > 0 ? (
          <div className="p-5">
            <p className="text-sm font-semibold text-brand">Your classes</p>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-fg">{batches[0]!.name}</h2>
            <p className="mt-1 text-sm text-muted">
              {batches.length} class{batches.length === 1 ? '' : 'es'} assigned · open a class to manage modules and sessions
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button to={`/lecturer/classes/${batches[0]!.id}`} size="sm">Open {batches[0]!.name}</Button>
              <Button to="/lecturer/calendar" variant="secondary" size="sm">
                <CalendarDays className="size-4" aria-hidden="true" /> Calendar
              </Button>
            </div>
          </div>
        ) : (
          <div className="p-5">
            <EmptyState
              icon={<BookOpen className="size-5" aria-hidden="true" />}
              title="No classes yet"
              description="When your institute assigns you to a batch, it appears here with modules and live sessions."
              action={<Button to="/lecturer/classes" size="sm">Browse classes</Button>}
              className="border-none py-8"
            />
          </div>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          to="/lecturer/classes"
          className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand/40"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
            <BookOpen className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-muted">Classes</span>
            <span className="mt-0.5 block text-lg font-bold tabular-nums text-fg">{batches.length || '—'}</span>
            <span className="text-xs text-muted">Batches &amp; modules</span>
          </span>
        </Link>
        <Link
          to="/lecturer/roster"
          className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand/40"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
            <Users className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-muted">Roster</span>
            <span className="mt-0.5 block text-lg font-bold text-fg">Students</span>
            <span className="text-xs text-muted">Enrolments by batch</span>
          </span>
        </Link>
        <Link
          to="/lecturer/class-attendance"
          className="flex items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand/40"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
            <ClipboardList className="size-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block text-sm font-semibold text-muted">Attendance</span>
            <span className="mt-0.5 block text-lg font-bold text-fg">Sessions</span>
            <span className="text-xs text-muted">Mark class rolls</span>
          </span>
        </Link>
      </div>

      {batches.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Your classes" actions={<Button to="/lecturer/classes" variant="ghost" size="sm">All</Button>} />
          <ul className="divide-y divide-line">
            {batches.slice(0, 6).map((b) => (
              <li key={b.id}>
                <Link
                  to={`/lecturer/classes/${b.id}`}
                  className="flex items-center justify-between gap-3 px-5 py-3 text-sm transition-colors hover:bg-surface-2"
                >
                  <span className="min-w-0 truncate font-semibold text-fg">{b.name}</span>
                  <span className="shrink-0 text-xs text-muted">Open</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
};

const LecturerSettingsPage: React.FC = () => {
  useDocumentTitle('Settings');
  const { user } = useAuth();
  return (
    <>
      <ProfileShell
        name={user?.name ?? 'Lecturer'}
        subtitle={user?.email}
        avatarName={user?.name ?? 'Lecturer'}
        meta={[
          { label: 'Role', value: 'Lecturer' },
          { label: 'Workspace', value: 'Institute classes' },
          { label: 'Access', value: 'Modules & attendance' },
          { label: 'Status', value: 'Active' },
        ]}
        actions={
          <>
            <Button to="/lecturer" variant="secondary" size="sm">Overview</Button>
            <Button to="/lecturer/classes" variant="secondary" size="sm">Classes</Button>
          </>
        }
      />
      <div className="mt-6">
        <SettingsHub
          links={LECTURER_SETTINGS_LINKS}
          title="Teaching tools"
          description="Day-to-day class work also lives in the sidebar."
        />
        <AccountSettingsPage role="organiser" embed />
      </div>
    </>
  );
};

const LecturerRoutes: React.FC = () => (
  <Routes>
    <Route element={<DashboardLayout role="lecturer" />}>
      <Route index element={<LecturerOverview />} />
      <Route path="calendar" element={<CalendarPage />} />
      <Route path="classes" element={<StaffCoursesPage />} />
      <Route path="classes/:batchId" element={<StaffCourseWorkspacePage />} />
      <Route path="roster" element={<InstituteRosterPage />} />
      <Route path="class-attendance" element={<InstituteClassAttendancePage />} />
      <Route path="lms" element={<Navigate to="classes" replace />} />
      <Route path="settings" element={<LecturerSettingsPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Route>
  </Routes>
);

export default LecturerRoutes;
