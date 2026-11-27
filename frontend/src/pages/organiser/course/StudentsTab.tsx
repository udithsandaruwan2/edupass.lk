import React, { useCallback, useEffect, useState } from 'react';
import { UserMinus, UserPlus } from 'lucide-react';
import { enrolStudentByEmail, listCourseRoster, removeCourseStudent, type ApiRosterRow } from '../../../api/lms';
import { relativeTime } from '../../../components/lms/lmsFormat';
import { Button } from '../../../components/ui/Button';
import { DataTable, type Column } from '../../../components/ui/DataTable';
import { ConfirmDialog, Modal } from '../../../components/ui/Dialog';
import { Input } from '../../../components/ui/Field';
import { Avatar, Badge, Card, ProgressBar, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';

export const StudentsTab: React.FC = () => {
  const { token, orgId, course, isCoordinator, reload } = useCourse();
  const toast = useToast();
  const [rows, setRows] = useState<ApiRosterRow[] | null>(null);
  const [enrolOpen, setEnrolOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [removing, setRemoving] = useState<ApiRosterRow | null>(null);

  const load = useCallback(() => {
    void listCourseRoster(token, orgId, course.id)
      .then(setRows)
      .catch((e) => {
        setRows([]);
        toast(errorMessage(e, 'Could not load students'), { tone: 'error' });
      });
  }, [token, orgId, course.id, toast]);

  useEffect(load, [load]);

  const enrol = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setEmailError('Enter a valid email address');
      return;
    }
    try {
      await enrolStudentByEmail(token, course.id, { organisationId: orgId, email: email.trim() });
      toast('Student enrolled');
      setEnrolOpen(false);
      setEmail('');
      setEmailError('');
      load();
      reload();
    } catch (e) {
      setEmailError(errorMessage(e, 'Could not enrol student'));
    }
  };

  if (rows === null) return <Skeleton className="h-72 w-full" />;

  const columns: Column<ApiRosterRow>[] = [
    {
      key: 'name',
      header: 'Student',
      sortValue: (r) => r.displayName,
      exportValue: (r) => r.displayName,
      render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.displayName} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-fg">
              {r.displayName}
              {r.status !== 'active' && <Badge tone="neutral" className="ml-2">{r.status}</Badge>}
            </p>
            <p className="truncate text-xs text-muted">{r.email ?? (r.linked ? '' : 'No EduPass account linked')}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'progress',
      header: 'Progress',
      sortValue: (r) => r.progressPercent,
      exportValue: (r) => `${r.progressPercent}%`,
      render: (r) => (
        <div className="flex min-w-32 items-center gap-2">
          <ProgressBar value={r.progressPercent} max={100} label={`${r.displayName} progress`} className="flex-1" />
          <span className="w-9 text-right text-xs tabular-nums text-muted">{r.progressPercent}%</span>
        </div>
      ),
    },
    { key: 'done', header: 'Items', align: 'right', hideBelow: 'md', sortValue: (r) => r.itemsDone, exportValue: (r) => `${r.itemsDone}/${r.itemsTotal}`, render: (r) => `${r.itemsDone}/${r.itemsTotal}` },
    { key: 'last', header: 'Last active', hideBelow: 'lg', sortValue: (r) => r.lastActiveAt ?? '', exportValue: (r) => r.lastActiveAt ?? '', render: (r) => (r.lastActiveAt ? relativeTime(r.lastActiveAt) : '—') },
    { key: 'att', header: 'Attendance', align: 'right', hideBelow: 'sm', sortValue: (r) => r.attendancePercent ?? -1, exportValue: (r) => (r.attendancePercent == null ? '' : `${r.attendancePercent}%`), render: (r) => (r.attendancePercent == null ? '—' : `${r.attendancePercent}%`) },
  ];
  if (isCoordinator) {
    columns.push({
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (r) =>
        r.status === 'active' ? (
          <Button variant="ghost" size="sm" aria-label={`Remove ${r.displayName}`} onClick={() => setRemoving(r)}>
            <UserMinus className="size-4" aria-hidden="true" />
          </Button>
        ) : null,
    });
  }

  return (
    <>
      <Card>
        <DataTable
          rows={rows}
          columns={columns}
          rowKey={(r) => r.enrollmentId}
          caption="Enrolled students"
          searchText={(r) => `${r.displayName} ${r.email ?? ''}`}
          searchPlaceholder="Name or email"
          exportName={`${course.name}-students`}
          emptyTitle="No students yet"
          emptyDescription={isCoordinator ? 'Enrol students by email, or share the join code from Settings.' : 'Students appear here once they are enrolled.'}
          toolbar={
            isCoordinator ? (
              <Button size="sm" onClick={() => setEnrolOpen(true)}>
                <UserPlus className="size-4" aria-hidden="true" />
                Enrol student
              </Button>
            ) : undefined
          }
        />
      </Card>

      <Modal
        open={enrolOpen}
        onClose={() => setEnrolOpen(false)}
        title="Enrol a student"
        description="They need an EduPass student account. Plan student limits apply."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setEnrolOpen(false)}>Cancel</Button>
            <Button onClick={() => void enrol()}>Enrol</Button>
          </>
        }
      >
        <Input label="Student email" type="email" value={email} onValueChange={(x) => { setEmail(x); setEmailError(''); }} error={emailError} />
      </Modal>
      <ConfirmDialog
        open={removing !== null}
        title="Remove student from course?"
        description={`${removing?.displayName ?? ''} loses access to this course. Their grades and attendance history are kept, and you can enrol them again later.`}
        confirmLabel="Remove"
        onCancel={() => setRemoving(null)}
        onConfirm={() => {
          const r = removing;
          setRemoving(null);
          if (!r) return;
          void removeCourseStudent(token, orgId, course.id, r.enrollmentId)
            .then(() => {
              toast('Student removed', { tone: 'info' });
              load();
              reload();
            })
            .catch((e) => toast(errorMessage(e, 'Could not remove student'), { tone: 'error' }));
        }}
      />
    </>
  );
};
