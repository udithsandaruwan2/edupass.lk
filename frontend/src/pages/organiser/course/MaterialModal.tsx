import React, { useEffect, useState } from 'react';
import {
  createLmsMaterial,
  updateLmsMaterial,
  uploadLmsFile,
  type ApiLmsMaterial,
  type MaterialKind,
} from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input, Select, Textarea } from '../../../components/ui/Field';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';

const KINDS: { value: MaterialKind; label: string }[] = [
  { value: 'LINK', label: 'Link' },
  { value: 'DOCUMENT', label: 'Reading / notes' },
  { value: 'RECORDING', label: 'Recording' },
];

/** Create or edit a material. `target` = module id (new) or the material (edit). */
export const MaterialModal: React.FC<{
  target: { moduleId: string } | ApiLmsMaterial | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ target, onClose, onSaved }) => {
  const { token, orgId } = useCourse();
  const toast = useToast();
  const editing = target && 'id' in target ? target : null;
  const [v, setV] = useState({ title: '', kind: 'LINK' as MaterialKind, url: '', body: '' });
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErrors({});
    setFile(null);
    setV(
      editing
        ? { title: editing.title, kind: editing.kind, url: editing.url ?? '', body: editing.body ?? '' }
        : { title: '', kind: 'LINK', url: '', body: '' },
    );
  }, [target, editing]);

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!v.title.trim()) errs.title = 'Required';
    if (v.url.trim() && !/^https?:\/\//i.test(v.url.trim())) errs.url = 'Must start with http:// or https://';
    if (!v.url.trim() && !v.body.trim() && !file && !editing?.filePath) {
      errs.url = 'Add a link, notes, or upload a file (max 10MB)';
    }
    setErrors(errs);
    if (Object.keys(errs).length || !target) return;
    setBusy(true);
    try {
      let filePath: string | undefined;
      if (file) {
        const uploaded = await uploadLmsFile(token, orgId, file);
        filePath = uploaded.filePath;
      }
      const body = {
        title: v.title.trim(),
        kind: file ? ('DOCUMENT' as MaterialKind) : v.kind,
        url: v.url.trim() || undefined,
        body: v.body.trim() || undefined,
        filePath,
      };
      if (editing) await updateLmsMaterial(token, editing.id, { organisationId: orgId, ...body });
      else {
        await createLmsMaterial(token, {
          organisationId: orgId,
          moduleId: (target as { moduleId: string }).moduleId,
          ...body,
        });
      }
      toast(editing ? 'Material updated' : 'Material added');
      onSaved();
      onClose();
    } catch (e) {
      toast(errorMessage(e, 'Could not save material'), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={editing ? 'Edit material' : 'Add material'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void save()} disabled={busy}>Save</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Input label="Title" required value={v.title} onValueChange={(x) => setV({ ...v, title: x })} error={errors.title} />
        <Select label="Type" value={v.kind} onValueChange={(x) => setV({ ...v, kind: x as MaterialKind })} options={KINDS} />
        <Input label="Link" type="url" placeholder="https://…" value={v.url} onValueChange={(x) => setV({ ...v, url: x })} error={errors.url} hint="Slides, a video, a shared drive file…" />
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium text-fg">Upload file (optional, max 10MB)</span>
          <input
            type="file"
            className="block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-surface-2 file:px-3 file:py-2 file:text-sm file:font-medium file:text-fg"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          {file && <span className="mt-1 block text-xs text-muted">{file.name}</span>}
        </label>
        <Textarea label="Notes / reading text" rows={5} value={v.body} onValueChange={(x) => setV({ ...v, body: x })} hint="Optional. Shown to students inside the lesson." />
      </div>
    </Modal>
  );
};
