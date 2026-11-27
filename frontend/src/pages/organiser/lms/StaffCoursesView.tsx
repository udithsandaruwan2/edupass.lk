import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router';
import { AlertCircle, BookOpen, ClipboardCheck, GraduationCap, Plus, Users, Video } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { createBatch } from '../../../api/institute';
import { listStaffCourses, type ApiStaffCourseCard } from '../../../api/lms';
import { CourseCover } from '../../../components/lms/CourseCover';
import { relativeTime } from '../../../components/lms/lmsFormat';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input, Textarea } from '../../../components/ui/Field';
import { Badge, EmptyState, Notice, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { PageHeader } from '../../../layouts/DashboardLayout';
import { formatDateTime } from '../../../utils/date';
import { BATCH_ROLE_LABEL } from './roleLabels';
import { useStaffLms } from './useStaffLms';

const BLANK = { name: '', programme: '', description: '' };

export const StaffCoursesView: React.FC = () => {
  useDocumentTitle('Courses');
  const { user, usingMocks, entitled, token, orgId, apiReady, base, canCreateCourse } = useStaffLms();
  const toast = useToast();
  const [courses, setCourses] = useState<ApiStaffCourseCard[] | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    if (!token || !orgId) return;
    void listStaffCourses(token, orgId)
      .then(setCourses)
      .catch((err) => {
        setCourses([]);
        toast(err instanceof ApiError ? err.message : 'Could not load courses', { tone: 'error' });
      });
  }, [token, orgId, toast]);

  useEffect(load, [load]);

  const create = async () => {
    if (!token || !orgId) return;
    const errs: Record<string, string> = {};
    if (form.name.trim().length < 2) errs.name = 'At least 2 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setCreating(true);
    try {
      const batch = await createBatch(token, {
        organisationId: orgId,
        name: form.name.trim(),
        programme: form.programme.trim() || undefined,
        description: form.description.trim() || undefined,
      });
      toast(`Created ${batch.name}`, { description: 'Add modules and content in the workspace.' });
      setCreateOpen(false);
      setForm(BLANK);
      load();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not create course', { tone: 'error' });
    } finally {
      setCreating(false);
    }
  };

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Courses" />
        <Notice>Sign in with API mode to manage campus courses.</Notice>
      </>
    );
  }

  if (!entitled) {
    return (
      <>
        <PageHeader title="Courses" />
        <Notice tone="warning">Institute entitlement required to access campus LMS.</Notice>
      </>
    );
  }

  const firstName = user?.name.split(' ')[0] ?? 'there';

  return (
    <>
      <PageHeader
        title={`Hi ${firstName}, your courses`}
        description="Open a course to manage content, students, grades and live classes."
        actions={
          canCreateCourse ? (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="size-4" aria-hidden="true" />
              Create course
            </Button>
          ) : undefined
        }
      />

      {!apiReady || courses === null ? (
        <CoursesGridSkeleton />
      ) : courses.length === 0 ? (
        <EmptyState
          icon={<GraduationCap className="size-5" aria-hidden="true" />}
          title="No courses yet"
          description={
            canCreateCourse
              ? 'Create your first batch — students can join with a code once you enable it in Settings.'
              : 'You are not assigned to any courses yet. Ask your institute admin to add you to a teaching team.'
          }
          action={
            canCreateCourse ? (
              <Button size="sm" onClick={() => setCreateOpen(true)}>
                Create course
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
          {courses.map((c) => (
            <li key={c.id}>
              <Link
                to={`${base}/classes/${c.id}`}
                className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors hover:border-brand/40 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <CourseCover name={c.name} subtitle={c.programme ?? undefined} className="h-32">
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <p className="line-clamp-2 text-base font-bold leading-tight">{c.name}</p>
                    {c.archived && <Badge tone="warning">Archived</Badge>}
                  </div>
                </CourseCover>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  {c.myRole && (
                    <Badge tone="neutral" className="w-fit">
                      {BATCH_ROLE_LABEL[c.myRole]}
                    </Badge>
                  )}
                  <dl className="grid grid-cols-2 gap-2 text-xs text-muted">
                    <div className="flex items-center gap-1.5">
                      <Users className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <span className="font-semibold tabular-nums text-fg">{c.studentCount}</span> students
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="size-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        <span className="font-semibold tabular-nums text-fg">{c.moduleCount}</span> modules
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center gap-1.5">
                      <ClipboardCheck className="size-3.5 shrink-0" aria-hidden="true" />
                      {c.pendingGrading > 0 ? (
                        <span className="font-semibold text-brand">
                          {c.pendingGrading} submission{c.pendingGrading === 1 ? '' : 's'} to grade
                        </span>
                      ) : (
                        <span>Grading up to date</span>
                      )}
                    </div>
                  </dl>
                  {c.nextSession ? (
                    <p className="mt-auto flex items-center gap-1.5 truncate text-xs font-semibold text-brand">
                      <Video className="size-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate" title={formatDateTime(c.nextSession.startsAt)}>
                        {c.nextSession.title} · {relativeTime(c.nextSession.startsAt)}
                      </span>
                    </p>
                  ) : (
                    <p className="mt-auto flex items-center gap-1.5 text-xs text-muted">
                      <AlertCircle className="size-3.5 shrink-0" aria-hidden="true" />
                      No live class scheduled
                    </p>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setForm(BLANK);
          setErrors({});
        }}
        title="Create course"
        description="A new batch students can enrol in. You can rename it and add a join code later."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => void create()} disabled={creating}>
              Create
            </Button>
          </>
        }
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            void create();
          }}
        >
          <Input label="Course name" required value={form.name} onValueChange={(v) => setForm({ ...form, name: v })} error={errors.name} />
          <Input label="Programme" value={form.programme} onValueChange={(v) => setForm({ ...form, programme: v })} hint="Optional — shown on the student card." />
          <Textarea label="Description" rows={3} value={form.description} onValueChange={(v) => setForm({ ...form, description: v })} />
        </form>
      </Modal>
    </>
  );
};

const CoursesGridSkeleton: React.FC = () => (
  <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3" aria-busy="true" aria-label="Loading courses">
    {[0, 1, 2].map((i) => (
      <Skeleton key={i} className="h-64 w-full" />
    ))}
  </div>
);