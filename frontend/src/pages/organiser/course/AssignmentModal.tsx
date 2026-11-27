import React, { useEffect, useState } from 'react';
import { createLmsAssignment, updateLmsAssignment, type ApiLmsAssignment } from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input, Textarea } from '../../../components/ui/Field';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, fromLocalInput, toLocalInput, useCourse } from './CourseContext';

export const AssignmentModal: React.FC<{
  target: { moduleId: string } | ApiLmsAssignment | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ target, onClose, onSaved }) => {
  const { token, orgId } = useCourse();
  const toast = useToast();
  const editing = target && 'id' in target ? target : null;
  const [v, setV] = useState({ title: '', description: '', dueAt: '', maxScore: '100' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErrors({});
    setV(
      editing
        ? { title: editing.title, description: editing.description ?? '', dueAt: toLocalInput(editing.dueAt), maxScore: String(editing.maxScore) }
        : { title: '', description: '', dueAt: '', maxScore: '100' },
    );
  }, [target, editing]);

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!v.title.trim()) errs.title = 'Required';
    const max = Number(v.maxScore);
    if (!Number.isInteger(max) || max < 1) errs.maxScore = 'Whole number, at least 1';
    setErrors(errs);
    if (Object.keys(errs).length || !target) return;
    setBusy(true);
    try {
      const body = { title: v.title.trim(), description: v.description.trim() || undefined, dueAt: fromLocalInput(v.dueAt), maxScore: max };
      if (editing) await updateLmsAssignment(token, editing.id, { organisationId: orgId, ...body });
      else await createLmsAssignment(token, { organisationId: orgId, moduleId: (target as { moduleId: string }).moduleId, ...body });
      toast(editing ? 'Assignment updated' : 'Assignment added');
      onSaved();
      onClose();
    } catch (e) {
      toast(errorMessage(e, 'Could not save assignment'), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={editing ? 'Edit assignment' : 'Add assignment'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void save()} disabled={busy}>Save</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Input className="sm:col-span-2" label="Title" required value={v.title} onValueChange={(x) => setV({ ...v, title: x })} error={errors.title} />
        <Textarea className="sm:col-span-2" label="Instructions" rows={4} value={v.description} onValueChange={(x) => setV({ ...v, description: x })} />
        <Input label="Due" type="datetime-local" value={v.dueAt} onValueChange={(x) => setV({ ...v, dueAt: x })} hint="Optional. Late work is flagged, not blocked." />
        <Input label="Max score" type="number" min={1} value={v.maxScore} onValueChange={(x) => setV({ ...v, maxScore: x })} error={errors.maxScore} />
      </div>
    </Modal>
  );
};
