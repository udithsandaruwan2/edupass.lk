import React, { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { createLmsQuiz, updateLmsQuiz, type ApiStaffQuiz } from '../../../api/lms';
import { Button, IconButton } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input, Switch, Textarea } from '../../../components/ui/Field';
import { Notice } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';

type Q = { prompt: string; options: string[]; correctIndex: number; points: string };
const blankQ = (): Q => ({ prompt: '', options: ['', ''], correctIndex: 0, points: '1' });

export const QuizBuilderModal: React.FC<{
  target: { moduleId: string } | ApiStaffQuiz | null;
  onClose: () => void;
  onSaved: () => void;
}> = ({ target, onClose, onSaved }) => {
  const { token, orgId } = useCourse();
  const toast = useToast();
  const editing = target && 'id' in target ? target : null;
  const locked = Boolean(editing && editing.attemptCount > 0);
  const [meta, setMeta] = useState({ title: '', description: '', timeLimitMin: '', maxAttempts: '1', published: true });
  const [qs, setQs] = useState<Q[]>([blankQ()]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setErrors({});
    if (editing) {
      setMeta({
        title: editing.title,
        description: editing.description ?? '',
        timeLimitMin: editing.timeLimitMin ? String(editing.timeLimitMin) : '',
        maxAttempts: String(editing.maxAttempts),
        published: editing.published,
      });
      setQs(editing.questions.map((q) => ({ prompt: q.prompt, options: [...q.options], correctIndex: q.correctIndex, points: String(q.points) })));
    } else {
      setMeta({ title: '', description: '', timeLimitMin: '', maxAttempts: '1', published: true });
      setQs([blankQ()]);
    }
  }, [target, editing]);

  const patchQ = (i: number, fn: (q: Q) => Q) => setQs((list) => list.map((q, j) => (j === i ? fn(q) : q)));

  const save = async () => {
    const errs: Record<string, string> = {};
    if (!meta.title.trim()) errs.title = 'Required';
    const attempts = Number(meta.maxAttempts);
    if (!Number.isInteger(attempts) || attempts < 1 || attempts > 20) errs.maxAttempts = '1 to 20';
    if (meta.timeLimitMin && !(Number(meta.timeLimitMin) >= 1 && Number(meta.timeLimitMin) <= 300)) errs.timeLimitMin = '1 to 300 minutes';
    qs.forEach((q, i) => {
      if (!q.prompt.trim()) errs[`q${i}`] = 'Write the question';
      else if (q.options.some((o) => !o.trim())) errs[`q${i}`] = 'Fill every option or remove the empty ones';
      else if (!(Number.isInteger(Number(q.points)) && Number(q.points) >= 1)) errs[`q${i}`] = 'Points must be a whole number, at least 1';
    });
    setErrors(errs);
    if (Object.keys(errs).length || !target) return;
    setBusy(true);
    try {
      const questions = qs.map((q) => ({ prompt: q.prompt.trim(), options: q.options.map((o) => o.trim()), correctIndex: q.correctIndex, points: Number(q.points) }));
      const common = {
        organisationId: orgId,
        title: meta.title.trim(),
        description: meta.description.trim() || undefined,
        timeLimitMin: meta.timeLimitMin ? Number(meta.timeLimitMin) : null,
        maxAttempts: attempts,
        published: meta.published,
      };
      if (editing) await updateLmsQuiz(token, editing.id, locked ? common : { ...common, questions });
      else await createLmsQuiz(token, { ...common, moduleId: (target as { moduleId: string }).moduleId, questions });
      toast(editing ? 'Quiz updated' : 'Quiz created');
      onSaved();
      onClose();
    } catch (e) {
      toast(errorMessage(e, 'Could not save quiz'), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={target !== null}
      onClose={onClose}
      title={editing ? 'Edit quiz' : 'New quiz'}
      description="Multiple choice, scored automatically. Students see correct answers after each attempt."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void save()} disabled={busy}>Save quiz</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Input className="sm:col-span-3" label="Title" required value={meta.title} onValueChange={(x) => setMeta({ ...meta, title: x })} error={errors.title} />
        <Textarea className="sm:col-span-3" label="Description" rows={2} value={meta.description} onValueChange={(x) => setMeta({ ...meta, description: x })} />
        <Input label="Attempts allowed" type="number" min={1} max={20} value={meta.maxAttempts} onValueChange={(x) => setMeta({ ...meta, maxAttempts: x })} error={errors.maxAttempts} />
        <Input label="Time limit (min)" type="number" min={1} value={meta.timeLimitMin} onValueChange={(x) => setMeta({ ...meta, timeLimitMin: x })} error={errors.timeLimitMin} hint="Blank = untimed" />
        <div className="self-end sm:-mb-3"><Switch label="Published" checked={meta.published} onChange={(x) => setMeta({ ...meta, published: x })} /></div>
      </div>

      <h3 className="mb-3 mt-6 text-sm font-semibold uppercase tracking-wider text-muted">Questions</h3>
      {locked && <Notice tone="warning" className="mb-4">Students have already attempted this quiz, so the questions are locked. You can still change the settings above.</Notice>}
      <ol className="space-y-4">
        {qs.map((q, i) => (
          <li key={i} className="rounded-lg border border-line bg-surface-2/40 p-4">
            <fieldset disabled={locked} className="grid gap-3">
              <legend className="sr-only">Question {i + 1}</legend>
              <div className="flex items-start gap-2">
                <Textarea className="flex-1" label={`Question ${i + 1}`} rows={2} value={q.prompt} onValueChange={(x) => patchQ(i, (p) => ({ ...p, prompt: x }))} error={errors[`q${i}`]} />
                {!locked && qs.length > 1 && (
                  <IconButton label={`Remove question ${i + 1}`} className="mt-7" onClick={() => setQs((l) => l.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" aria-hidden="true" />
                  </IconButton>
                )}
              </div>
              <div role="radiogroup" aria-label={`Correct answer for question ${i + 1}`} className="grid gap-2">
                {q.options.map((o, k) => (
                  <div key={k} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${i}`}
                      checked={q.correctIndex === k}
                      onChange={() => patchQ(i, (p) => ({ ...p, correctIndex: k }))}
                      aria-label={`Option ${k + 1} is correct`}
                      className="size-4 accent-[var(--brand)]"
                    />
                    <Input className="flex-1" hideLabel label={`Option ${k + 1}`} placeholder={`Option ${k + 1}`} value={o} onValueChange={(x) => patchQ(i, (p) => ({ ...p, options: p.options.map((z, m) => (m === k ? x : z)) }))} />
                    {!locked && q.options.length > 2 && (
                      <IconButton
                        label={`Remove option ${k + 1}`}
                        onClick={() => patchQ(i, (p) => ({ ...p, options: p.options.filter((_, m) => m !== k), correctIndex: p.correctIndex > k ? p.correctIndex - 1 : p.correctIndex === k ? 0 : p.correctIndex }))}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </IconButton>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                {!locked && q.options.length < 8 ? (
                  <Button variant="ghost" size="sm" onClick={() => patchQ(i, (p) => ({ ...p, options: [...p.options, ''] }))}>
                    <Plus className="size-4" aria-hidden="true" />Add option
                  </Button>
                ) : <span />}
                <Input className="w-28" label="Points" type="number" min={1} value={q.points} onValueChange={(x) => patchQ(i, (p) => ({ ...p, points: x }))} />
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      {!locked && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={() => setQs((l) => [...l, blankQ()])}>
          <Plus className="size-4" aria-hidden="true" />Add question
        </Button>
      )}
    </Modal>
  );
};
