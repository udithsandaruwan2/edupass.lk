import React, { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, Copy, KeyRound, RefreshCw } from 'lucide-react';
import { listStaff, type ApiStaffMember } from '../../../api/institute';
import { setCourseStaff, updateStaffCourse } from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { Input, Textarea } from '../../../components/ui/Field';
import { Avatar, Badge, Card, CardHeader, Notice } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';

type Assign = Record<string, 'LECTURER' | 'MODERATOR' | ''>;

export const SettingsTab: React.FC = () => {
  const { token, orgId, course, reload } = useCourse();
  const toast = useToast();
  const [v, setV] = useState({ name: course.name, programme: course.programme ?? '', description: course.description ?? '' });
  const [nameError, setNameError] = useState('');
  const [people, setPeople] = useState<ApiStaffMember[]>([]);
  const [assign, setAssign] = useState<Assign>({});
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => {
    void listStaff(token, orgId)
      .then((rows) => setPeople(rows.filter((r) => r.role === 'TEACHER' || r.role === 'MODERATOR')))
      .catch((e) => toast(errorMessage(e, 'Could not load staff'), { tone: 'error' }));
  }, [token, orgId, toast]);

  useEffect(() => {
    setAssign(Object.fromEntries(course.staff.map((s) => [s.userId, s.role])));
  }, [course.staff]);

  const run = (p: Promise<unknown>, ok: string, fallback: string) =>
    p.then(() => {
      toast(ok);
      reload();
    }).catch((e) => toast(errorMessage(e, fallback), { tone: 'error' }));

  const saveDetails = () => {
    if (v.name.trim().length < 2) {
      setNameError('At least 2 characters');
      return;
    }
    setNameError('');
    void run(updateStaffCourse(token, course.id, { organisationId: orgId, name: v.name.trim(), programme: v.programme.trim(), description: v.description.trim() }), 'Course details saved', 'Could not save');
  };

  const saveStaff = () =>
    void run(
      setCourseStaff(token, course.id, {
        organisationId: orgId,
        staff: Object.entries(assign).flatMap(([userId, role]) => (role ? [{ userId, role }] : [])),
      }),
      'Teaching team updated',
      'Could not update team',
    );

  const copy = (text: string) =>
    void navigator.clipboard.writeText(text).then(() => toast('Join code copied', { tone: 'info' }), () => toast('Copy failed', { tone: 'error' }));

  const toggle = (u: string, role: 'LECTURER' | 'MODERATOR') =>
    setAssign((a) => ({ ...a, [u]: a[u] === role ? '' : role }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="self-start">
        <CardHeader title="Course details" />
        <form className="grid gap-4 p-5" onSubmit={(e) => { e.preventDefault(); saveDetails(); }}>
          <Input label="Name" required value={v.name} onValueChange={(x) => setV({ ...v, name: x })} error={nameError} />
          <Input label="Programme" value={v.programme} onValueChange={(x) => setV({ ...v, programme: x })} />
          <Textarea label="Description" rows={4} value={v.description} onValueChange={(x) => setV({ ...v, description: x })} hint="Shown to students on the course page." />
          <div><Button type="submit">Save details</Button></div>
        </form>
      </Card>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Student join code" description="Students enter this code under Learning → Join a course." />
          <div className="space-y-4 p-5">
            {course.joinCode ? (
              <div className="flex flex-wrap items-center gap-3">
                <code className="rounded-md border border-line bg-surface-2 px-4 py-2 font-mono text-lg font-bold tracking-widest text-fg">{course.joinCode}</code>
                <Button variant="secondary" size="sm" onClick={() => copy(course.joinCode!)}><Copy className="size-4" aria-hidden="true" />Copy</Button>
                <Button variant="secondary" size="sm" onClick={() => void run(updateStaffCourse(token, course.id, { organisationId: orgId, joinEnabled: true }), 'New code generated — the old one no longer works', 'Could not regenerate')}><RefreshCw className="size-4" aria-hidden="true" />New code</Button>
                <Button variant="ghost" size="sm" onClick={() => void run(updateStaffCourse(token, course.id, { organisationId: orgId, joinEnabled: false }), 'Self-enrolment turned off', 'Could not turn off')}>Turn off</Button>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted">Self-enrolment is off. Turn it on to let students join with a code. Plan student limits still apply.</p>
                <Button size="sm" onClick={() => void run(updateStaffCourse(token, course.id, { organisationId: orgId, joinEnabled: true }), 'Join code created', 'Could not create code')}><KeyRound className="size-4" aria-hidden="true" />Enable join code</Button>
              </>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Teaching team" description="Lecturers author content. Moderators (TAs) grade and moderate discussions." />
          <div className="p-5">
            <Notice className="mb-4">Institute owners and admins already see every course — assign teachers and moderators here.</Notice>
            {people.length === 0 ? (
              <p className="text-sm text-muted">No teachers or moderators yet. Invite them under Settings → Staff.</p>
            ) : (
              <ul className="divide-y divide-line">
                {people.map((p) => (
                  <li key={p.userId} className="flex flex-wrap items-center gap-3 py-3">
                    <Avatar name={p.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-fg">{p.name}</p>
                      <p className="truncate text-xs text-muted">{p.email} · {p.role === 'TEACHER' ? 'Teacher' : 'Moderator'}</p>
                    </div>
                    {p.role === 'TEACHER' ? (
                      <Chip active={assign[p.userId] === 'LECTURER'} onClick={() => toggle(p.userId, 'LECTURER')}>Lecturer</Chip>
                    ) : (
                      <Chip active={assign[p.userId] === 'MODERATOR'} onClick={() => toggle(p.userId, 'MODERATOR')}>Moderator</Chip>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4"><Button size="sm" onClick={saveStaff}>Save team</Button></div>
          </div>
        </Card>

        <Card>
          <CardHeader title={course.archived ? 'Archived course' : 'Archive course'} />
          <div className="space-y-3 p-5">
            <p className="text-sm text-muted">
              {course.archived
                ? 'Students cannot open this course while it is archived. Restore it to reopen access.'
                : 'Archiving hides the course from students and disables its join code. Nothing is deleted.'}
            </p>
            {course.archived && <Badge tone="warning">Archived</Badge>}
            <Button variant={course.archived ? 'secondary' : 'danger'} size="sm" onClick={() => (course.archived ? void run(updateStaffCourse(token, course.id, { organisationId: orgId, archived: false }), 'Course restored', 'Could not restore') : setConfirmArchive(true))}>
              {course.archived ? <ArchiveRestore className="size-4" aria-hidden="true" /> : <Archive className="size-4" aria-hidden="true" />}
              {course.archived ? 'Restore course' : 'Archive course'}
            </Button>
          </div>
        </Card>
      </div>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive this course?"
        description="Students lose access immediately and the join code stops working. You can restore it any time."
        confirmLabel="Archive"
        onCancel={() => setConfirmArchive(false)}
        onConfirm={() => {
          setConfirmArchive(false);
          void run(updateStaffCourse(token, course.id, { organisationId: orgId, archived: true, joinEnabled: false }), 'Course archived', 'Could not archive');
        }}
      />
    </div>
  );
};

const Chip: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => (
  <button
    type="button"
    aria-pressed={active}
    onClick={onClick}
    className={`h-9 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand ${
      active ? 'border-brand bg-brand/10 text-brand-strong' : 'border-line text-muted hover:text-fg'
    }`}
  >
    {active ? '✓ ' : ''}{children}
  </button>
);
