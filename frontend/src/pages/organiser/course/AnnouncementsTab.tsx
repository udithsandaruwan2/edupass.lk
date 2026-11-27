import React, { useCallback, useEffect, useState } from 'react';
import { Megaphone, Pencil, Pin, PinOff, Send, Trash2 } from 'lucide-react';
import {
  createAnnouncement,
  deleteAnnouncement,
  listStaffAnnouncements,
  updateAnnouncement,
  type ApiAnnouncement,
} from '../../../api/lms';
import { AnnouncementCard } from '../../../components/lms/AnnouncementCard';
import { Button, IconButton } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { Input, Switch, Textarea } from '../../../components/ui/Field';
import { Card, CardHeader, EmptyState, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';

const BLANK = { title: '', body: '', pinned: false };

export const AnnouncementsTab: React.FC = () => {
  const { token, orgId, course } = useCourse();
  const toast = useToast();
  const [items, setItems] = useState<ApiAnnouncement[] | null>(null);
  const [v, setV] = useState(BLANK);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [deleting, setDeleting] = useState<ApiAnnouncement | null>(null);

  const load = useCallback(() => {
    void listStaffAnnouncements(token, orgId, course.id)
      .then(setItems)
      .catch((e) => {
        setItems([]);
        toast(errorMessage(e, 'Could not load announcements'), { tone: 'error' });
      });
  }, [token, orgId, course.id, toast]);

  useEffect(load, [load]);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (!v.title.trim()) errs.title = 'Required';
    if (!v.body.trim()) errs.body = 'Write your message';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      const body = { organisationId: orgId, title: v.title.trim(), body: v.body.trim(), pinned: v.pinned };
      if (editingId) await updateAnnouncement(token, editingId, body);
      else await createAnnouncement(token, course.id, body);
      toast(editingId ? 'Announcement updated' : 'Announcement posted to all students');
      setV(BLANK);
      setEditingId(null);
      load();
    } catch (e) {
      toast(errorMessage(e, 'Could not post announcement'), { tone: 'error' });
    }
  };

  const togglePin = (a: ApiAnnouncement) =>
    void updateAnnouncement(token, a.id, { organisationId: orgId, pinned: !a.pinned })
      .then(load)
      .catch((e) => toast(errorMessage(e, 'Could not update'), { tone: 'error' }));

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
      <Card className="self-start">
        <CardHeader title={editingId ? 'Edit announcement' : 'New announcement'} description="Appears on every student's dashboard for this course." />
        <form
          className="grid gap-4 p-5"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Input label="Title" required value={v.title} onValueChange={(x) => setV({ ...v, title: x })} error={errors.title} maxLength={160} />
          <Textarea label="Message" required rows={5} value={v.body} onValueChange={(x) => setV({ ...v, body: x })} error={errors.body} maxLength={5000} />
          <Switch label="Pin to top" checked={v.pinned} onChange={(x) => setV({ ...v, pinned: x })} />
          <div className="flex gap-2">
            <Button type="submit"><Send className="size-4" aria-hidden="true" />{editingId ? 'Save' : 'Post'}</Button>
            {editingId && <Button variant="secondary" onClick={() => { setEditingId(null); setV(BLANK); }}>Cancel</Button>}
          </div>
        </form>
      </Card>

      <div>
        {items === null ? (
          <Skeleton className="h-32 w-full" />
        ) : items.length === 0 ? (
          <EmptyState icon={<Megaphone className="size-5" aria-hidden="true" />} title="No announcements yet" description="Post exam dates, schedule changes or study tips." />
        ) : (
          <ul className="space-y-3">
            {items.map((a) => (
              <li key={a.id}>
                <AnnouncementCard
                  item={a}
                  actions={
                    <>
                      <IconButton label={a.pinned ? 'Unpin' : 'Pin'} onClick={() => togglePin(a)}>
                        {a.pinned ? <PinOff className="size-4" aria-hidden="true" /> : <Pin className="size-4" aria-hidden="true" />}
                      </IconButton>
                      <IconButton label="Edit announcement" onClick={() => { setEditingId(a.id); setV({ title: a.title, body: a.body, pinned: a.pinned }); }}>
                        <Pencil className="size-4" aria-hidden="true" />
                      </IconButton>
                      <IconButton label="Delete announcement" onClick={() => setDeleting(a)}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </IconButton>
                    </>
                  }
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={deleting !== null}
        title="Delete announcement?"
        description={`"${deleting?.title ?? ''}" disappears for everyone.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          const a = deleting;
          setDeleting(null);
          if (a) void deleteAnnouncement(token, orgId, a.id).then(load).catch((e) => toast(errorMessage(e, 'Could not delete'), { tone: 'error' }));
        }}
      />
    </div>
  );
};
