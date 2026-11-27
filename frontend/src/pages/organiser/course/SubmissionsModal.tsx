import React, { useCallback, useEffect, useState } from 'react';
import { listLmsSubmissions, gradeLmsSubmission, type ApiLmsAssignment, type ApiSubmissionRow } from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Dialog';
import { Input } from '../../../components/ui/Field';
import { Badge, EmptyState, Skeleton } from '../../../components/ui/Primitives';
import { RichText } from '../../../components/lms/RichText';
import { relativeTime } from '../../../components/lms/lmsFormat';
import { useToast } from '../../../contexts/ToastContext';
import { errorMessage, useCourse } from './CourseContext';
import { Inbox } from 'lucide-react';

/** Review + grade submissions for one assignment. Open for every staff role (moderators grade). */
export const SubmissionsModal: React.FC<{
  assignmentId: string | null;
  onClose: () => void;
  /** Called after a grade is saved so lists can refresh counts. */
  onGraded?: () => void;
}> = ({ assignmentId, onClose, onGraded }) => {
  const { token, orgId } = useCourse();
  const toast = useToast();
  const [data, setData] = useState<{ assignment: ApiLmsAssignment; submissions: ApiSubmissionRow[] } | null>(null);
  const [draft, setDraft] = useState<Record<string, { score: string; feedback: string }>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(() => {
    if (!assignmentId) return;
    void listLmsSubmissions(token, orgId, assignmentId)
      .then((res) => {
        setData(res);
        setDraft(
          Object.fromEntries(
            res.submissions.map((s) => [s.id, { score: s.gradeScore == null ? '' : String(s.gradeScore), feedback: s.gradeFeedback ?? '' }]),
          ),
        );
      })
      .catch((e) => {
        toast(errorMessage(e, 'Could not load submissions'), { tone: 'error' });
        onClose();
      });
  }, [assignmentId, token, orgId, toast, onClose]);

  useEffect(() => {
    setData(null);
    setErrors({});
    load();
  }, [load]);

  const save = async (s: ApiSubmissionRow) => {
    const d = draft[s.id];
    const max = data?.assignment.maxScore ?? 0;
    const score = Number(d?.score);
    if (d?.score === '' || !Number.isInteger(score) || score < 0 || score > max) {
      setErrors((e) => ({ ...e, [s.id]: `Whole number from 0 to ${max}` }));
      return;
    }
    setErrors((e) => ({ ...e, [s.id]: '' }));
    setSaving(s.id);
    try {
      await gradeLmsSubmission(token, s.id, { organisationId: orgId, gradeScore: score, gradeFeedback: d?.feedback.trim() || undefined });
      toast('Grade saved');
      onGraded?.();
      load();
    } catch (e) {
      toast(errorMessage(e, 'Could not save grade'), { tone: 'error' });
    } finally {
      setSaving(null);
    }
  };

  return (
    <Modal
      open={assignmentId !== null}
      onClose={onClose}
      title={data ? `Submissions · ${data.assignment.title}` : 'Submissions'}
      description={data ? `Out of ${data.assignment.maxScore}` : undefined}
      size="lg"
    >
      {!data ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : data.submissions.length === 0 ? (
        <EmptyState icon={<Inbox className="size-5" aria-hidden="true" />} title="No submissions yet" description="Students' work appears here as soon as they submit." />
      ) : (
        <ul className="space-y-4">
          {data.submissions.map((s) => (
            <li key={s.id} className="rounded-lg border border-line bg-surface-2/40 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-semibold text-fg">{s.studentName}</p>
                {s.late && <Badge tone="warning">Late</Badge>}
                {s.gradedAt ? <Badge tone="success">Graded</Badge> : <Badge tone="brand">Needs grading</Badge>}
                <span className="text-xs text-muted">{relativeTime(s.submittedAt)}</span>
              </div>
              {s.body ? <RichText text={s.body} className="mt-3 rounded-md bg-surface p-3" /> : <p className="mt-3 text-sm text-muted">No written answer.</p>}
              <div className="mt-4 grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-start">
                <Input
                  label={`Score / ${data.assignment.maxScore}`}
                  type="number"
                  min={0}
                  max={data.assignment.maxScore}
                  value={draft[s.id]?.score ?? ''}
                  error={errors[s.id]}
                  onValueChange={(v) => setDraft((d) => ({ ...d, [s.id]: { score: v, feedback: d[s.id]?.feedback ?? '' } }))}
                />
                <Input
                  label="Feedback"
                  value={draft[s.id]?.feedback ?? ''}
                  onValueChange={(v) => setDraft((d) => ({ ...d, [s.id]: { score: d[s.id]?.score ?? '', feedback: v } }))}
                />
                <Button className="sm:mt-7" size="sm" disabled={saving === s.id} onClick={() => void save(s)}>
                  {s.gradedAt ? 'Update grade' : 'Save grade'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
};
