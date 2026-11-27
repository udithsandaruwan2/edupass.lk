import React, { useState } from 'react';
import {
  AlarmClock,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardList,
  ExternalLink,
  Lock,
  Trophy,
} from 'lucide-react';
import { ApiError } from '../../../api/client';
import {
  setMaterialCompleted,
  submitStudentAssignment,
  type ApiStudentAssignment,
  type ApiStudentCourse,
  type ApiStudentModule,
} from '../../../api/lms';
import { AnnouncementCard } from '../../../components/lms/AnnouncementCard';
import { dueLabel } from '../../../components/lms/lmsFormat';
import { RichText } from '../../../components/lms/RichText';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input, Textarea } from '../../../components/ui/Field';
import { Badge, type BadgeTone, EmptyState, Notice } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { formatDateTime } from '../../../utils/date';
import { MATERIAL_ICON, MATERIAL_LABEL } from './lmsMaterial';

type Material = ApiStudentModule['materials'][number];

function assignmentChip(a: ApiStudentAssignment): { tone: BadgeTone; text: string } {
  if (a.status === 'GRADED') return { tone: 'success', text: `Graded ${a.submission?.gradeScore ?? 0}/${a.maxScore}` };
  if (a.status === 'SUBMITTED') return { tone: a.submission?.late ? 'warning' : 'brand', text: a.submission?.late ? 'Submitted late' : 'Submitted' };
  if (a.overdue) return { tone: 'danger', text: 'Overdue' };
  return { tone: 'neutral', text: 'Not submitted' };
}

const LessonModal: React.FC<{
  material: Material | null;
  onClose: () => void;
  onToggle: (m: Material) => void;
}> = ({ material, onClose, onToggle }) => (
  <Modal
    open={material !== null}
    onClose={onClose}
    size="lg"
    title={material?.title ?? 'Lesson'}
    description={material ? MATERIAL_LABEL[material.kind] : undefined}
    footer={
      material && (
        <>
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button variant={material.completed ? 'secondary' : 'primary'} onClick={() => onToggle(material)}>
            {material.completed ? <CheckCircle2 className="size-4 text-success" aria-hidden="true" /> : <Circle className="size-4" aria-hidden="true" />}
            {material.completed ? 'Completed — undo' : 'Mark as complete'}
          </Button>
        </>
      )
    }
  >
    {material && (
      <div className="space-y-4">
        {material.body ? (
          <RichText text={material.body} />
        ) : (
          !material.url && <p className="text-sm text-muted">No content has been added to this lesson yet.</p>
        )}
        {material.url && (
          <Button href={material.url} target="_blank" rel="noopener noreferrer" variant="secondary">
            <ExternalLink className="size-4" aria-hidden="true" />
            {material.kind === 'RECORDING' ? 'Watch recording' : 'Open link'}
          </Button>
        )}
      </div>
    )}
  </Modal>
);

const SubmitModal: React.FC<{
  assignment: ApiStudentAssignment | null;
  token: string;
  onClose: () => void;
  onDone: () => void;
}> = ({ assignment, token, onClose, onDone }) => {
  const toast = useToast();
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [seen, setSeen] = useState<string | null>(null);

  if (assignment && seen !== assignment.id) {
    setSeen(assignment.id);
    setText(assignment.submission?.body ?? '');
    setLink('');
    setError('');
  }

  const submit = async () => {
    if (!assignment) return;
    const body = [text.trim(), link.trim() && `Link: ${link.trim()}`].filter(Boolean).join('\n\n');
    if (!body) {
      setError('Write an answer or add a link');
      return;
    }
    setBusy(true);
    try {
      const res = await submitStudentAssignment(token, { assignmentId: assignment.id, body });
      toast(res.late ? 'Submitted (late)' : 'Assignment submitted', { tone: res.late ? 'info' : 'success' });
      onDone();
      onClose();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not submit', { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const graded = assignment?.status === 'GRADED';
  return (
    <Modal
      open={assignment !== null}
      onClose={onClose}
      title={assignment?.title ?? 'Assignment'}
      description={assignment ? dueLabel(assignment.dueAt).text : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{graded ? 'Close' : 'Cancel'}</Button>
          {!graded && (
            <Button onClick={() => void submit()} disabled={busy}>
              {assignment?.submission ? 'Resubmit' : 'Submit'}
            </Button>
          )}
        </>
      }
    >
      {assignment && (
        <div className="grid gap-4">
          {assignment.description && <RichText text={assignment.description} />}
          <p className="text-xs font-semibold text-muted">Worth {assignment.maxScore} points</p>
          {graded && assignment.submission ? (
            <div className="space-y-3">
              <Notice tone="success" icon={<Lock className="size-4" aria-hidden="true" />}>
                Graded {assignment.submission.gradeScore}/{assignment.maxScore}. This submission is locked.
              </Notice>
              {assignment.submission.gradeFeedback && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-muted">Feedback</p>
                  <RichText text={assignment.submission.gradeFeedback} />
                </div>
              )}
              {assignment.submission.body && (
                <div>
                  <p className="mb-1 text-xs font-semibold text-muted">Your answer</p>
                  <RichText text={assignment.submission.body} />
                </div>
              )}
            </div>
          ) : (
            <>
              {assignment.submission && (
                <Notice>You submitted {formatDateTime(assignment.submission.submittedAt)}. You can resubmit until it is graded.</Notice>
              )}
              <Textarea label="Your answer" rows={7} value={text} onValueChange={setText} error={error} maxLength={20000} />
              <Input label="Link (optional)" type="url" placeholder="https://drive.google.com/…" value={link} onValueChange={setLink} />
            </>
          )}
        </div>
      )}
    </Modal>
  );
};

const ModuleCard: React.FC<{
  mod: ApiStudentModule;
  batchId: string;
  defaultOpen: boolean;
  onOpenMaterial: (m: Material) => void;
  onOpenAssignment: (a: ApiStudentAssignment) => void;
}> = ({ mod, batchId, defaultOpen, onOpenMaterial, onOpenAssignment }) => {
  const [open, setOpen] = useState(defaultOpen);
  const items = mod.materials.length + mod.assignments.length + mod.quizzes.length;
  const done =
    mod.materials.filter((m) => m.completed).length +
    mod.assignments.filter((a) => a.status !== 'NOT_SUBMITTED').length +
    mod.quizzes.filter((q) => q.attemptsUsed > 0).length;

  return (
    <section className="overflow-hidden rounded-lg border border-line bg-surface">
      <h3>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="flex w-full items-center gap-3 px-5 py-4 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-fg">{mod.title}</span>
            {mod.description && <span className="mt-0.5 line-clamp-1 block text-sm text-muted">{mod.description}</span>}
          </span>
          <span className="shrink-0 text-xs font-semibold tabular-nums text-muted">{done}/{items}</span>
          <ChevronDown className={`size-5 shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
      </h3>
      {open && (
        <div className="border-t border-line">
          {items === 0 && <p className="px-5 py-4 text-sm text-muted">Nothing here yet.</p>}
          <ul className="divide-y divide-line">
            {mod.materials.map((m) => {
              const Icon = MATERIAL_ICON[m.kind];
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    onClick={() => onOpenMaterial(m)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    {m.completed ? (
                      <CheckCircle2 className="size-5 shrink-0 text-success" aria-label="Completed" />
                    ) : (
                      <Circle className="size-5 shrink-0 text-muted" aria-label="Not completed" />
                    )}
                    <Icon className="size-4 shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{m.title}</span>
                    <Badge tone="neutral">{MATERIAL_LABEL[m.kind]}</Badge>
                  </button>
                </li>
              );
            })}
            {mod.assignments.map((a) => {
              const chip = assignmentChip(a);
              const due = dueLabel(a.dueAt);
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => onOpenAssignment(a)}
                    className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
                  >
                    <ClipboardList className="size-5 shrink-0 text-warning" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-fg">{a.title}</span>
                      <span className={`flex items-center gap-1 text-xs ${a.overdue ? 'text-danger' : 'text-muted'}`}>
                        <AlarmClock className="size-3" aria-hidden="true" />
                        {due.text}
                      </span>
                    </span>
                    <Badge tone={chip.tone}>{chip.text}</Badge>
                  </button>
                </li>
              );
            })}
            {mod.quizzes.map((q) => (
              <li key={q.id} className="flex items-center gap-3 px-5 py-3">
                <Trophy className="size-5 shrink-0 text-series-1" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-fg">{q.title}</span>
                  <span className="text-xs text-muted">
                    {q.bestScore != null ? `Best ${q.bestScore}/${q.maxScore} · ` : ''}
                    {q.attemptsLeft} of {q.maxAttempts} attempt{q.maxAttempts === 1 ? '' : 's'} left
                  </span>
                </span>
                {q.attemptsLeft > 0 ? (
                  <Button to={`/student/learning/${batchId}/quiz/${q.id}`} size="sm" variant={q.attemptsUsed ? 'secondary' : 'primary'}>
                    {q.attemptsUsed ? 'Retry' : 'Start quiz'}
                  </Button>
                ) : (
                  <Badge tone="success">Done</Badge>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
};

/** Modules with lessons, assignments and quizzes. Mutations refresh through `onChange`. */
export const ContentTab: React.FC<{
  course: ApiStudentCourse;
  token: string;
  onChange: (next: (c: ApiStudentCourse) => ApiStudentCourse) => void;
  onReload: () => void;
  onSeeAnnouncements: () => void;
}> = ({ course, token, onChange, onReload, onSeeAnnouncements }) => {
  const toast = useToast();
  const [lesson, setLesson] = useState<Material | null>(null);
  const [assignment, setAssignment] = useState<ApiStudentAssignment | null>(null);

  const toggle = (m: Material) => {
    const completed = !m.completed;
    const apply = (c: ApiStudentCourse, value: boolean): ApiStudentCourse => ({
      ...c,
      modules: c.modules.map((mod) => ({
        ...mod,
        materials: mod.materials.map((x) => (x.id === m.id ? { ...x, completed: value } : x)),
      })),
    });
    setLesson({ ...m, completed });
    onChange((c) => apply(c, completed));
    void setMaterialCompleted(token, m.id, completed)
      .then((res) => onChange((c) => ({ ...c, progress: res.progress })))
      .catch((err) => {
        onChange((c) => apply(c, !completed));
        setLesson({ ...m, completed: !completed });
        toast(err instanceof ApiError ? err.message : 'Could not save progress', { tone: 'error' });
      });
  };

  const openAssignment = (a: ApiStudentAssignment) => setAssignment(a);
  const pinned = course.announcements.slice(0, 2);

  return (
    <div className="space-y-6">
      {pinned.length > 0 && (
        <section aria-label="Announcements" className="space-y-3">
          {pinned.map((a) => (
            <AnnouncementCard key={a.id} item={a} />
          ))}
          {course.announcements.length > pinned.length && (
            <button type="button" onClick={onSeeAnnouncements} className="text-sm font-semibold text-brand hover:underline">
              See all {course.announcements.length} announcements
            </button>
          )}
        </section>
      )}

      {course.modules.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-5" aria-hidden="true" />}
          title="Content is on its way"
          description="Your lecturer hasn't published any modules yet. Check back soon or watch the announcements."
        />
      ) : (
        <div className="space-y-3">
          {course.modules.map((m, i) => (
            <ModuleCard
              key={m.id}
              mod={m}
              batchId={course.id}
              defaultOpen={i === 0}
              onOpenMaterial={setLesson}
              onOpenAssignment={openAssignment}
            />
          ))}
        </div>
      )}

      <LessonModal material={lesson} onClose={() => setLesson(null)} onToggle={toggle} />
      <SubmitModal assignment={assignment} token={token} onClose={() => setAssignment(null)} onDone={onReload} />
    </div>
  );
};
