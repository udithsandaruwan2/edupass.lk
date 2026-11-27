import React, { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, Download } from 'lucide-react';
import { getCourseGradebook, type ApiGradebook } from '../../../api/lms';
import { Button } from '../../../components/ui/Button';
import { Badge, Card, EmptyState, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { downloadFile, toCsv } from '../../../utils/csv';
import { errorMessage, useCourse } from './CourseContext';
import { SubmissionsModal } from './SubmissionsModal';

const tone = (pct: number | null) =>
  pct == null ? 'text-muted' : pct >= 75 ? 'text-success' : pct >= 50 ? 'text-warning' : 'text-danger';

export const GradebookTab: React.FC = () => {
  const { token, orgId, course } = useCourse();
  const toast = useToast();
  const [data, setData] = useState<ApiGradebook | null>(null);
  const [grading, setGrading] = useState<string | null>(null);

  const load = useCallback(() => {
    void getCourseGradebook(token, orgId, course.id)
      .then(setData)
      .catch((e) => {
        setData({ columns: [], rows: [] });
        toast(errorMessage(e, 'Could not load gradebook'), { tone: 'error' });
      });
  }, [token, orgId, course.id, toast]);

  useEffect(load, [load]);

  if (!data) return <Skeleton className="h-72 w-full" />;
  if (data.columns.length === 0 || data.rows.length === 0) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="size-5" aria-hidden="true" />}
        title="Gradebook is empty"
        description={data.columns.length === 0 ? 'Publish a module with assignments or quizzes to see grades here.' : 'Enrol students to see their grades here.'}
      />
    );
  }

  const exportCsv = () => {
    const headers = ['Student', ...data.columns.map((c) => `${c.title} (/${c.maxScore})`), 'Total', 'Max', 'Percent'];
    const body = data.rows.map((r) => [
      r.displayName,
      ...r.cells.map((c) => (c.status === 'GRADED' ? c.score : c.status === 'SUBMITTED' ? 'Submitted' : '')),
      r.totalScore,
      r.totalMax,
      r.percent == null ? '' : `${r.percent}%`,
    ]);
    downloadFile(`${course.name}-gradebook.csv`, toCsv(headers, body));
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Totals count graded work and best quiz scores only. Click “Submitted” to grade.</p>
        <Button variant="secondary" size="sm" onClick={exportCsv}><Download className="size-4" aria-hidden="true" />Export CSV</Button>
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-sm">
          <caption className="sr-only">Gradebook</caption>
          <thead>
            <tr className="border-b border-line text-left">
              <th scope="col" className="sticky left-0 z-10 bg-surface px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted">Student</th>
              {data.columns.map((c) => (
                <th key={c.key} scope="col" className="min-w-32 px-3 py-3 text-xs font-semibold text-muted">
                  <span className="block max-w-40 truncate text-fg" title={c.title}>{c.title}</span>
                  <span className="font-normal">{c.kind === 'QUIZ' ? 'Quiz' : 'Assignment'} · /{c.maxScore}</span>
                </th>
              ))}
              <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.enrollmentId} className="border-b border-line last:border-0 hover:bg-surface-2/50">
                <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-2.5 text-left font-semibold text-fg">{r.displayName}</th>
                {data.columns.map((c, i) => {
                  const cell = r.cells[i]!;
                  return (
                    <td key={c.key} className="px-3 py-2.5">
                      {cell.status === 'GRADED' ? (
                        <span className="font-semibold tabular-nums text-fg">{cell.score}</span>
                      ) : cell.status === 'SUBMITTED' ? (
                        <button type="button" onClick={() => setGrading(c.id)} className="rounded-sm focus-visible:outline-2 focus-visible:outline-brand">
                          <Badge tone="brand">Submitted</Badge>
                        </button>
                      ) : (
                        <span className="text-muted" aria-label="Missing">—</span>
                      )}
                    </td>
                  );
                })}
                <td className={`px-4 py-2.5 text-right font-bold tabular-nums ${tone(r.percent)}`}>
                  {r.percent == null ? '—' : `${r.totalScore}/${r.totalMax} · ${r.percent}%`}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <SubmissionsModal assignmentId={grading} onClose={() => setGrading(null)} onGraded={load} />
    </>
  );
};
