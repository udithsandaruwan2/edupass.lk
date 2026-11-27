import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookText,
  ClipboardList,
  FileText,
  HelpCircle,
  Link2,
  Pencil,
  Plus,
  Trash2,
  Video,
} from 'lucide-react';
import {
  deleteLmsAssignment,
  deleteLmsMaterial,
  deleteLmsModule,
  deleteLmsQuiz,
  updateLmsModule,
  type ApiLmsAssignment,
  type ApiLmsMaterial,
  type ApiStaffModule,
  type ApiStaffQuiz,
  type MaterialKind,
} from '../../../api/lms';
import { Button, IconButton } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { Input, Switch, Textarea } from '../../../components/ui/Field';
import { Badge, Card } from '../../../components/ui/Primitives';
import { dueLabel } from '../../../components/lms/lmsFormat';
import { useToast } from '../../../contexts/ToastContext';
import { AssignmentModal } from './AssignmentModal';
import { errorMessage, useCourse } from './CourseContext';
import { MaterialModal } from './MaterialModal';
import { QuizBuilderModal } from './QuizBuilderModal';
import { SubmissionsModal } from './SubmissionsModal';

const KIND_ICON: Record<MaterialKind, React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>> = {
  LINK: Link2,
  DOCUMENT: FileText,
  RECORDING: Video,
};

type Doomed = { label: string; run: () => Promise<unknown> };

export const ModuleCard: React.FC<{
  module: ApiStaffModule;
  index: number;
  count: number;
  onMove: (dir: -1 | 1) => void;
  onChanged: () => void;
}> = ({ module: m, index, count, onMove, onChanged }) => {
  const { token, orgId, canAuthor } = useCourse();
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: m.title, description: m.description ?? '' });
  const [material, setMaterial] = useState<{ moduleId: string } | ApiLmsMaterial | null>(null);
  const [assignment, setAssignment] = useState<{ moduleId: string } | ApiLmsAssignment | null>(null);
  const [quiz, setQuiz] = useState<{ moduleId: string } | ApiStaffQuiz | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [doomed, setDoomed] = useState<Doomed | null>(null);

  const run = (p: Promise<unknown>, ok: string, fallback: string) =>
    p.then(() => {
      toast(ok, { tone: 'info' });
      onChanged();
    }).catch((e) => toast(errorMessage(e, fallback), { tone: 'error' }));

  const saveHeader = () => {
    if (!draft.title.trim()) return;
    void run(updateLmsModule(token, m.id, { organisationId: orgId, title: draft.title.trim(), description: draft.description.trim() }), 'Module updated', 'Could not update module').then(() => setEditing(false));
  };

  const empty = !m.materials.length && !m.assignments.length && !m.quizzes.length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start gap-3 border-b border-line px-5 py-4">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-brand/10 text-sm font-bold tabular-nums text-brand">{index + 1}</span>
        <div className="min-w-0 flex-1">
          {editing ? (
            <div className="grid gap-3">
              <Input label="Module title" value={draft.title} onValueChange={(x) => setDraft({ ...draft, title: x })} />
              <Textarea label="Description" rows={2} value={draft.description} onValueChange={(x) => setDraft({ ...draft, description: x })} />
              <div className="flex gap-2">
                <Button size="sm" onClick={saveHeader}>Save</Button>
                <Button size="sm" variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-fg">{m.title}</h3>
                {m.published ? <Badge tone="success">Published</Badge> : <Badge tone="warning">Draft · hidden from students</Badge>}
              </div>
              {m.description && <p className="mt-1 text-sm text-muted">{m.description}</p>}
            </>
          )}
        </div>
        {canAuthor && !editing && (
          <div className="flex flex-wrap items-center gap-1">
            <Switch label="Published" checked={m.published} onChange={(x) => void run(updateLmsModule(token, m.id, { organisationId: orgId, published: x }), x ? 'Module published' : 'Module hidden', 'Could not change visibility')} />
            <IconButton label="Move module up" onClick={() => onMove(-1)} disabled={index === 0}><ArrowUp className="size-4" aria-hidden="true" /></IconButton>
            <IconButton label="Move module down" onClick={() => onMove(1)} disabled={index === count - 1}><ArrowDown className="size-4" aria-hidden="true" /></IconButton>
            <IconButton label="Edit module" onClick={() => { setDraft({ title: m.title, description: m.description ?? '' }); setEditing(true); }}><Pencil className="size-4" aria-hidden="true" /></IconButton>
            <IconButton label="Delete module" onClick={() => setDoomed({ label: `module "${m.title}" with all its content`, run: () => deleteLmsModule(token, orgId, m.id) })}><Trash2 className="size-4" aria-hidden="true" /></IconButton>
          </div>
        )}
      </div>

      <div className="divide-y divide-line">
        {m.materials.length > 0 && (
          <Section title="Materials">
            {m.materials.map((x) => {
              const Icon = KIND_ICON[x.kind];
              return (
                <Row key={x.id} icon={<Icon className="size-4" aria-hidden={true} />} title={x.title} meta={x.url ? new URL(x.url, 'https://x').hostname : x.body ? 'Written notes' : ''}
                  actions={canAuthor && (<><IconButton label={`Edit ${x.title}`} onClick={() => setMaterial(x)}><Pencil className="size-4" aria-hidden="true" /></IconButton><IconButton label={`Delete ${x.title}`} onClick={() => setDoomed({ label: `material "${x.title}"`, run: () => deleteLmsMaterial(token, orgId, x.id) })}><Trash2 className="size-4" aria-hidden="true" /></IconButton></>)} />
              );
            })}
          </Section>
        )}
        {m.assignments.length > 0 && (
          <Section title="Assignments">
            {m.assignments.map((a) => {
              const due = dueLabel(a.dueAt);
              return (
                <Row key={a.id} icon={<ClipboardList className="size-4" aria-hidden={true} />} title={a.title}
                  meta={`${due.text} · ${a.maxScore} pts`}
                  badges={<>
                    <Badge tone="neutral">{a.submissionCount} submitted</Badge>
                    {a.pendingCount > 0 && <Badge tone="brand">{a.pendingCount} to grade</Badge>}
                  </>}
                  actions={<>
                    <Button variant="secondary" size="sm" onClick={() => setReviewing(a.id)}>Review</Button>
                    {canAuthor && (<><IconButton label={`Edit ${a.title}`} onClick={() => setAssignment(a)}><Pencil className="size-4" aria-hidden="true" /></IconButton><IconButton label={`Delete ${a.title}`} onClick={() => setDoomed({ label: `assignment "${a.title}" and its submissions`, run: () => deleteLmsAssignment(token, orgId, a.id) })}><Trash2 className="size-4" aria-hidden="true" /></IconButton></>)}
                  </>} />
              );
            })}
          </Section>
        )}
        {m.quizzes.length > 0 && (
          <Section title="Quizzes">
            {m.quizzes.map((q) => (
              <Row key={q.id} icon={<HelpCircle className="size-4" aria-hidden={true} />} title={q.title}
                meta={`${q.questions.length} questions · ${q.maxScore} pts · ${q.maxAttempts} attempt${q.maxAttempts === 1 ? '' : 's'}`}
                badges={<>{!q.published && <Badge tone="warning">Draft</Badge>}<Badge tone="neutral">{q.attemptCount} attempts</Badge></>}
                actions={canAuthor && (<><IconButton label={`Edit ${q.title}`} onClick={() => setQuiz(q)}><Pencil className="size-4" aria-hidden="true" /></IconButton><IconButton label={`Delete ${q.title}`} onClick={() => setDoomed({ label: `quiz "${q.title}" and its attempts`, run: () => deleteLmsQuiz(token, orgId, q.id) })}><Trash2 className="size-4" aria-hidden="true" /></IconButton></>)} />
            ))}
          </Section>
        )}
        {empty && (
          <p className="flex items-center gap-2 px-5 py-6 text-sm text-muted">
            <BookText className="size-4" aria-hidden="true" />
            {canAuthor ? 'Nothing here yet — add the first lesson material, assignment or quiz.' : 'No content in this module yet.'}
          </p>
        )}
      </div>

      {canAuthor && (
        <div className="flex flex-wrap gap-2 border-t border-line bg-surface-2/40 px-5 py-3">
          <Button variant="secondary" size="sm" onClick={() => setMaterial({ moduleId: m.id })}><Plus className="size-4" aria-hidden="true" />Material</Button>
          <Button variant="secondary" size="sm" onClick={() => setAssignment({ moduleId: m.id })}><Plus className="size-4" aria-hidden="true" />Assignment</Button>
          <Button variant="secondary" size="sm" onClick={() => setQuiz({ moduleId: m.id })}><Plus className="size-4" aria-hidden="true" />Quiz</Button>
        </div>
      )}

      <MaterialModal target={material} onClose={() => setMaterial(null)} onSaved={onChanged} />
      <AssignmentModal target={assignment} onClose={() => setAssignment(null)} onSaved={onChanged} />
      <QuizBuilderModal target={quiz} onClose={() => setQuiz(null)} onSaved={onChanged} />
      <SubmissionsModal assignmentId={reviewing} onClose={() => setReviewing(null)} onGraded={onChanged} />
      <ConfirmDialog
        open={doomed !== null}
        title="Delete permanently?"
        description={`This removes ${doomed?.label ?? ''}. This can't be undone.`}
        confirmLabel="Delete"
        onCancel={() => setDoomed(null)}
        onConfirm={() => {
          const d = doomed;
          setDoomed(null);
          if (d) void run(d.run(), 'Deleted', 'Could not delete');
        }}
      />
    </Card>
  );
};

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="px-5 py-3">
    <h4 className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h4>
    <ul>{children}</ul>
  </div>
);

const Row: React.FC<{ icon: React.ReactNode; title: string; meta?: string; badges?: React.ReactNode; actions?: React.ReactNode }> = ({ icon, title, meta, badges, actions }) => (
  <li className="flex flex-wrap items-center gap-3 py-2">
    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-surface-2 text-muted">{icon}</span>
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-semibold text-fg">{title}</p>
      {meta && <p className="truncate text-xs text-muted">{meta}</p>}
    </div>
    {badges && <div className="flex flex-wrap gap-1.5">{badges}</div>}
    {actions && <div className="flex items-center gap-1">{actions}</div>}
  </li>
);
