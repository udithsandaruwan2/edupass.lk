import React, { useCallback, useEffect, useState } from 'react';
import { CalendarClock, ClipboardList, ExternalLink, Pencil, Plus, Trash2, Video } from 'lucide-react';
import { createSession, deleteSession, listSessions, updateSession, type ApiSession } from '../../../api/institute';
import { Button, IconButton } from '../../../components/ui/Button';
import { ConfirmDialog, Modal } from '../../../components/ui/Dialog';
import { Input, Textarea } from '../../../components/ui/Field';
import { Badge, Card, EmptyState, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { formatDateTime } from '../../../utils/date';
import { errorMessage, fromLocalInput, toLocalInput, useCourse } from './CourseContext';

const BLANK = { title: '', startsAt: '', endsAt: '', joinUrl: '', recordingUrl: '', notes: '' };

export const SessionsTab: React.FC = () => {
  const { token, orgId, course, base, canAuthor } = useCourse();
  const toast = useToast();
  const [sessions, setSessions] = useState<ApiSession[] | null>(null);
  const [editing, setEditing] = useState<ApiSession | 'new' | null>(null);
  const [v, setV] = useState(BLANK);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<ApiSession | null>(null);

  const load = useCallback(() => {
    void listSessions(token, orgId, course.id)
      .then((rows) => setSessions([...rows].sort((a, b) => a.startsAt.localeCompare(b.startsAt))))
      .catch((e) => {
        setSessions([]);
        toast(errorMessage(e, 'Could not load live classes'), { tone: 'error' });
      });
  }, [token, orgId, course.id, toast]);

  useEffect(load, [load]);

  const open = (s: ApiSession | 'new') => {
    setErrors({});
    setEditing(s);
    setV(
      s === 'new'
        ? BLANK
        : { title: s.title, startsAt: toLocalInput(s.startsAt), endsAt: toLocalInput(s.endsAt), joinUrl: s.joinUrl ?? '', recordingUrl: s.recordingUrl ?? '', notes: s.notes ?? '' },
    );
  };

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!v.title.trim()) errs.title = 'Required';
    if (!v.startsAt) errs.startsAt = 'Pick a start time';
    if (v.endsAt && v.startsAt && v.endsAt <= v.startsAt) errs.endsAt = 'Must be after the start';
    for (const k of ['joinUrl', 'recordingUrl'] as const) {
      if (v[k].trim() && !/^https?:\/\//i.test(v[k].trim())) errs[k] = 'Must start with http:// or https://';
    }
    setErrors(errs);
    if (Object.keys(errs).length || !editing) return;
    try {
      if (editing === 'new') {
        await createSession(token, {
          organisationId: orgId,
          batchId: course.id,
          title: v.title.trim(),
          startsAt: fromLocalInput(v.startsAt)!,
          notes: v.notes.trim() || undefined,
          joinUrl: v.joinUrl.trim() || undefined,
          recordingUrl: v.recordingUrl.trim() || undefined,
        });
      } else {
        await updateSession(token, editing.id, {
          organisationId: orgId,
          title: v.title.trim(),
          startsAt: fromLocalInput(v.startsAt),
          endsAt: fromLocalInput(v.endsAt) ?? '',
          notes: v.notes.trim(),
          joinUrl: v.joinUrl.trim(),
          recordingUrl: v.recordingUrl.trim(),
        });
      }
      toast(editing === 'new' ? 'Live class scheduled' : 'Live class updated');
      setEditing(null);
      load();
    } catch (e) {
      toast(errorMessage(e, 'Could not save live class'), { tone: 'error' });
    }
  };

  if (sessions === null) return <Skeleton className="h-48 w-full" />;
  const now = Date.now();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Schedule live sessions with a join link, then add the recording afterwards.</p>
        <div className="flex gap-2">
          <Button to={`${base}/class-attendance`} variant="secondary" size="sm"><ClipboardList className="size-4" aria-hidden="true" />Take attendance</Button>
          {canAuthor && <Button size="sm" onClick={() => open('new')}><Plus className="size-4" aria-hidden="true" />Schedule class</Button>}
        </div>
      </div>

      {sessions.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="size-5" aria-hidden="true" />}
          title="No live classes yet"
          description={canAuthor ? 'Schedule the first session so students see it on their calendar.' : 'No sessions are scheduled for this course.'}
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {sessions.map((s) => {
              const past = new Date(s.endsAt ?? s.startsAt).getTime() < now;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-md ${past ? 'bg-surface-2 text-muted' : 'bg-brand/10 text-brand'}`}>
                    <Video className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                      {s.title}
                      <Badge tone={past ? 'neutral' : 'success'}>{past ? 'Past' : 'Upcoming'}</Badge>
                      {past && s.recordingUrl && <Badge tone="brand">Recording</Badge>}
                    </p>
                    <p className="text-xs text-muted">{formatDateTime(s.startsAt)}{s.notes ? ` · ${s.notes}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {s.joinUrl && <Button href={s.joinUrl} target="_blank" rel="noopener noreferrer" variant="secondary" size="sm"><ExternalLink className="size-4" aria-hidden="true" />Join link</Button>}
                    {canAuthor && (
                      <>
                        <IconButton label={`Edit ${s.title}`} onClick={() => open(s)}><Pencil className="size-4" aria-hidden="true" /></IconButton>
                        <IconButton label={`Delete ${s.title}`} onClick={() => setDeleting(s)}><Trash2 className="size-4" aria-hidden="true" /></IconButton>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Schedule a live class' : 'Edit live class'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={() => void save()}>Save</Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Input className="sm:col-span-2" label="Title" required value={v.title} onValueChange={(x) => setV({ ...v, title: x })} error={errors.title} />
          <Input label="Starts" type="datetime-local" required value={v.startsAt} onValueChange={(x) => setV({ ...v, startsAt: x })} error={errors.startsAt} />
          <Input label="Ends" type="datetime-local" value={v.endsAt} onValueChange={(x) => setV({ ...v, endsAt: x })} error={errors.endsAt} />
          <Input className="sm:col-span-2" label="Join link" type="url" placeholder="https://meet.google.com/…" value={v.joinUrl} onValueChange={(x) => setV({ ...v, joinUrl: x })} error={errors.joinUrl} />
          <Input className="sm:col-span-2" label="Recording link" type="url" value={v.recordingUrl} onValueChange={(x) => setV({ ...v, recordingUrl: x })} error={errors.recordingUrl} hint="Add this after the class so students can catch up." />
          <Textarea className="sm:col-span-2" label="Notes" rows={2} value={v.notes} onValueChange={(x) => setV({ ...v, notes: x })} />
        </div>
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Delete live class?"
        description={`"${deleting?.title ?? ''}" and its attendance roll are removed.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const s = deleting;
          setDeleting(null);
          if (s) void deleteSession(token, orgId, s.id).then(() => { toast('Live class deleted', { tone: 'info' }); load(); }).catch((e) => toast(errorMessage(e, 'Could not delete'), { tone: 'error' }));
        }}
      />
    </>
  );
};
