import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, ListChecks, Repeat, XCircle } from 'lucide-react';
import { ApiError } from '../../../api/client';
import {
  attemptStudentQuiz,
  getStudentQuiz,
  type ApiQuizResult,
  type ApiStudentQuiz,
} from '../../../api/lms';
import { ProgressRing } from '../../../components/lms/ProgressRing';
import { Button } from '../../../components/ui/Button';
import { ConfirmDialog } from '../../../components/ui/Dialog';
import { Badge, Card, EmptyState, Notice, Skeleton } from '../../../components/ui/Primitives';
import { useToast } from '../../../contexts/ToastContext';
import { useDocumentTitle } from '../../../hooks/useDocumentTitle';
import { useStudentToken } from './useStudentToken';

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

const Countdown: React.FC<{ minutes: number; onExpire: () => void }> = ({ minutes, onExpire }) => {
  const [left, setLeft] = useState(minutes * 60);
  const expire = useRef(onExpire);
  useEffect(() => {
    expire.current = onExpire;
  });

  useEffect(() => {
    const id = window.setInterval(() => setLeft((s) => s - 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    if (left <= 0) expire.current();
  }, [left]);

  return (
    <span
      role="timer"
      aria-label="Time remaining"
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold tabular-nums ${left <= 60 ? 'bg-danger/12 text-danger' : 'bg-surface-2 text-fg'}`}
    >
      <Clock3 className="size-4" aria-hidden="true" />
      {clock(Math.max(0, left))}
    </span>
  );
};

const Intro: React.FC<{ quiz: ApiStudentQuiz; backTo: string; onStart: () => void }> = ({ quiz, backTo, onStart }) => (
  <Card className="mx-auto max-w-2xl p-6">
    <Badge tone="brand"><ListChecks className="size-3" aria-hidden="true" />Quiz</Badge>
    <h1 className="mt-3 text-2xl font-bold text-fg">{quiz.title}</h1>
    {quiz.description && <p className="mt-2 text-sm text-muted">{quiz.description}</p>}
    <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
      {[
        ['Questions', quiz.questions.length],
        ['Max score', quiz.maxScore],
        ['Time limit', quiz.timeLimitMin ? `${quiz.timeLimitMin} min` : 'None'],
        ['Attempts left', `${quiz.attemptsLeft}/${quiz.maxAttempts}`],
      ].map(([k, v]) => (
        <div key={k} className="rounded-md bg-surface-2 p-3">
          <dt className="text-xs font-semibold text-muted">{k}</dt>
          <dd className="mt-0.5 text-lg font-bold text-fg">{v}</dd>
        </div>
      ))}
    </dl>
    {quiz.attemptsLeft === 0 ? (
      <Notice tone="warning" className="mt-5">You have used all attempts for this quiz.</Notice>
    ) : (
      <Notice className="mt-5">Your best score counts. {quiz.timeLimitMin ? 'The quiz submits automatically when time runs out.' : 'Take your time.'}</Notice>
    )}
    <div className="mt-6 flex flex-wrap justify-end gap-2">
      <Button to={backTo} variant="secondary">Back to course</Button>
      <Button onClick={onStart} disabled={quiz.attemptsLeft === 0}>Start quiz</Button>
    </div>
  </Card>
);

const Result: React.FC<{
  quiz: ApiStudentQuiz;
  result: ApiQuizResult;
  backTo: string;
  onRetry: () => void;
}> = ({ quiz, result, backTo, onRetry }) => {
  const pct = result.maxScore ? Math.round((result.score / result.maxScore) * 100) : 0;
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Card className="flex flex-col items-center gap-3 p-6 text-center">
        <ProgressRing percent={pct} size={96} stroke={8} label="Quiz score" />
        <h1 className="text-2xl font-bold text-fg">
          {result.score} / {result.maxScore} points
        </h1>
        <p className="text-sm text-muted">
          {quiz.title} · {result.attemptsLeft} attempt{result.attemptsLeft === 1 ? '' : 's'} left
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          {result.attemptsLeft > 0 && (
            <Button variant="secondary" onClick={onRetry}>
              <Repeat className="size-4" aria-hidden="true" />
              Try again
            </Button>
          )}
          <Button to={backTo}>Back to course</Button>
        </div>
      </Card>
      <section aria-labelledby="quiz-review">
        <h2 id="quiz-review" className="mb-3 text-base font-bold text-fg">Review</h2>
        <ol className="space-y-3">
          {quiz.questions.map((q, i) => {
            const r = result.review.find((x) => x.questionId === q.id);
            return (
              <li key={q.id} className={`rounded-lg border p-4 ${r?.correct ? 'border-success/40 bg-success/5' : 'border-danger/40 bg-danger/5'}`}>
                <p className="flex items-start gap-2 font-semibold text-fg">
                  {r?.correct ? (
                    <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-label="Correct" />
                  ) : (
                    <XCircle className="mt-0.5 size-5 shrink-0 text-danger" aria-label="Incorrect" />
                  )}
                  <span>{i + 1}. {q.prompt}</span>
                </p>
                <ul className="mt-2 space-y-1 pl-7 text-sm">
                  {q.options.map((o, idx) => (
                    <li
                      key={idx}
                      className={
                        idx === r?.correctIndex
                          ? 'font-semibold text-success'
                          : idx === r?.selected
                            ? 'text-danger line-through'
                            : 'text-muted'
                      }
                    >
                      {o}
                      {idx === r?.correctIndex && ' ✓ correct answer'}
                      {idx === r?.selected && idx !== r?.correctIndex && ' — your answer'}
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
};

/** Auto-graded quiz: intro, one question at a time, result with answer review. */
export const QuizPage: React.FC = () => {
  const { batchId = '', quizId = '' } = useParams();
  const { token, usingMocks } = useStudentToken();
  const toast = useToast();
  const [quiz, setQuiz] = useState<ApiStudentQuiz | null>(null);
  const [failed, setFailed] = useState(false);
  const [phase, setPhase] = useState<'intro' | 'taking' | 'result'>('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<ApiQuizResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  useDocumentTitle(quiz?.title ?? 'Quiz');
  const backTo = `/student/learning/${batchId}`;

  const load = useCallback(() => {
    if (!token) return;
    void getStudentQuiz(token, quizId)
      .then(setQuiz)
      .catch((err) => {
        setFailed(true);
        toast(err instanceof ApiError ? err.message : 'Could not load quiz', { tone: 'error' });
      });
  }, [token, quizId, toast]);

  useEffect(load, [load]);

  const submit = useCallback(async () => {
    if (!token || busy) return;
    setBusy(true);
    setConfirming(false);
    try {
      setResult(await attemptStudentQuiz(token, quizId, answers));
      setPhase('result');
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not submit quiz', { tone: 'error' });
      if (err instanceof ApiError && err.status === 403) {
        setPhase('intro');
        load();
      }
    } finally {
      setBusy(false);
    }
  }, [token, busy, quizId, answers, toast, load]);

  if (usingMocks) return <Notice>API mode required to take quizzes.</Notice>;
  if (failed) {
    return (
      <EmptyState
        icon={<ListChecks className="size-5" aria-hidden="true" />}
        title="Quiz not available"
        description="It may be unpublished or you may not be enrolled."
        action={<Button to={backTo} size="sm">Back to course</Button>}
      />
    );
  }
  if (!quiz) return <Skeleton className="mx-auto h-72 max-w-2xl" />;

  const start = () => {
    setAnswers({});
    setIndex(0);
    setResult(null);
    setPhase('taking');
  };
  const retry = () => {
    load();
    setPhase('intro');
  };

  if (phase === 'intro') return <Intro quiz={quiz} backTo={backTo} onStart={start} />;
  if (phase === 'result' && result) return <Result quiz={quiz} result={result} backTo={backTo} onRetry={retry} />;

  const q = quiz.questions[index]!;
  const last = index === quiz.questions.length - 1;
  const unanswered = quiz.questions.filter((x) => answers[x.id] === undefined).length;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link to={backTo} className="text-sm font-semibold text-muted hover:text-fg">Exit quiz</Link>
        {quiz.timeLimitMin ? <Countdown minutes={quiz.timeLimitMin} onExpire={() => void submit()} /> : null}
      </div>
      <Card className="p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">
          Question {index + 1} of {quiz.questions.length} · {q.points} pt{q.points === 1 ? '' : 's'}
        </p>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2"
          role="progressbar"
          aria-label="Quiz progress"
          aria-valuenow={index + 1}
          aria-valuemin={1}
          aria-valuemax={quiz.questions.length}
        >
          <div className="h-full bg-brand-solid transition-[width]" style={{ width: `${((index + 1) / quiz.questions.length) * 100}%` }} />
        </div>
        <fieldset className="mt-5">
          <legend className="text-lg font-bold text-fg">{q.prompt}</legend>
          <div className="mt-4 space-y-2">
            {q.options.map((o, idx) => {
              const checked = answers[q.id] === idx;
              return (
                <label
                  key={idx}
                  className={`flex cursor-pointer items-center gap-3 rounded-md border p-3.5 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${
                    checked ? 'border-brand bg-brand/10 font-semibold text-fg' : 'border-line bg-surface text-fg hover:bg-surface-2'
                  }`}
                >
                  <input
                    type="radio"
                    name={`q-${q.id}`}
                    checked={checked}
                    onChange={() => setAnswers({ ...answers, [q.id]: idx })}
                    className="size-4 accent-[var(--brand)]"
                  />
                  {o}
                </label>
              );
            })}
          </div>
        </fieldset>
        <div className="mt-6 flex items-center justify-between gap-2">
          <Button variant="secondary" onClick={() => setIndex(index - 1)} disabled={index === 0}>
            <ArrowLeft className="size-4" aria-hidden="true" />
            Previous
          </Button>
          {last ? (
            <Button onClick={() => (unanswered ? setConfirming(true) : void submit())} disabled={busy}>Submit quiz</Button>
          ) : (
            <Button onClick={() => setIndex(index + 1)}>
              Next
              <ArrowRight className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </Card>
      <ConfirmDialog
        open={confirming}
        tone="primary"
        title="Submit with unanswered questions?"
        description={`${unanswered} question${unanswered === 1 ? ' is' : 's are'} unanswered and will score zero.`}
        confirmLabel="Submit anyway"
        onCancel={() => setConfirming(false)}
        onConfirm={() => void submit()}
      />
    </div>
  );
};
