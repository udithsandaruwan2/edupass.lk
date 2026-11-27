import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LockOpen,
  MessageSquarePlus,
  MessagesSquare,
  Pin,
  PinOff,
  Send,
} from 'lucide-react';
import type { ApiThread, ApiThreadSummary } from '../../api/lms';
import { ApiError } from '../../api/client';
import { useToast } from '../../contexts/ToastContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Dialog';
import { Input, Textarea } from '../ui/Field';
import { Avatar, Badge, Card, EmptyState, Notice, Skeleton } from '../ui/Primitives';
import { relativeTime } from './lmsFormat';
import { RichText } from './RichText';

export type DiscussionAdapter = {
  list: () => Promise<ApiThreadSummary[]>;
  create: (body: { title: string; body: string }) => Promise<ApiThread>;
  get: (threadId: string) => Promise<ApiThread>;
  reply: (threadId: string, body: string) => Promise<ApiThread>;
  /** Present for lecturers / moderators / coordinators only. */
  moderation?: {
    thread: (threadId: string, patch: { pinned?: boolean; locked?: boolean; hidden?: boolean }) => Promise<ApiThread>;
    post: (postId: string, patch: { hidden?: boolean; isAnswer?: boolean }) => Promise<ApiThread>;
  };
};

const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

/** Course discussion forum shared by students (post/reply) and staff (plus moderation). */
export const DiscussionBoard: React.FC<{ adapter: DiscussionAdapter }> = ({ adapter }) => {
  const toast = useToast();
  const [threads, setThreads] = useState<ApiThreadSummary[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [composing, setComposing] = useState(false);

  const load = useCallback(() => {
    void adapter
      .list()
      .then(setThreads)
      .catch((e) => {
        setThreads([]);
        toast(errMsg(e, 'Could not load discussions'), { tone: 'error' });
      });
  }, [adapter, toast]);

  useEffect(load, [load]);

  if (openId) {
    return (
      <ThreadView
        adapter={adapter}
        threadId={openId}
        onBack={() => {
          setOpenId(null);
          load();
        }}
      />
    );
  }

  return (
    <section aria-label="Discussions">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">Ask questions, share tips and help each other. Lecturers reply here too.</p>
        <Button size="sm" onClick={() => setComposing(true)}>
          <MessageSquarePlus className="size-4" aria-hidden="true" />
          New discussion
        </Button>
      </div>

      {threads === null ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : threads.length === 0 ? (
        <EmptyState
          icon={<MessagesSquare className="size-5" aria-hidden="true" />}
          title="No discussions yet"
          description="Start the first one — a question about a lesson is a great start."
          action={<Button size="sm" onClick={() => setComposing(true)}>Start a discussion</Button>}
        />
      ) : (
        <ul className="space-y-2">
          {threads.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => setOpenId(t.id)}
                className="flex w-full items-start gap-3 rounded-lg border border-line bg-surface p-4 text-left transition-colors hover:border-brand/40 hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-brand"
              >
                <Avatar name={t.authorName} size="md" />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{t.title}</span>
                    {t.pinned && <Badge tone="brand"><Pin className="size-3" aria-hidden="true" />Pinned</Badge>}
                    {t.answered && <Badge tone="success"><CheckCircle2 className="size-3" aria-hidden="true" />Answered</Badge>}
                    {t.locked && <Badge tone="neutral"><Lock className="size-3" aria-hidden="true" />Locked</Badge>}
                    {t.hidden && <Badge tone="warning"><EyeOff className="size-3" aria-hidden="true" />Hidden</Badge>}
                  </span>
                  <span className="mt-1 line-clamp-1 block text-sm text-muted">{t.body}</span>
                  <span className="mt-1 block text-xs text-muted">
                    {t.authorName}
                    {t.authorIsStaff ? ' · Staff' : ''} · {t.replyCount} {t.replyCount === 1 ? 'reply' : 'replies'} · active{' '}
                    {relativeTime(t.lastActivityAt)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <NewThreadModal
        open={composing}
        onClose={() => setComposing(false)}
        onCreate={async (v) => {
          try {
            const t = await adapter.create(v);
            setComposing(false);
            setOpenId(t.id);
          } catch (e) {
            toast(errMsg(e, 'Could not post'), { tone: 'error' });
          }
        }}
      />
    </section>
  );
};

const NewThreadModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onCreate: (v: { title: string; body: string }) => Promise<void>;
}> = ({ open, onClose, onCreate }) => {
  const [v, setV] = useState({ title: '', body: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    const errs: Record<string, string> = {};
    if (v.title.trim().length < 3) errs.title = 'At least 3 characters';
    if (!v.body.trim()) errs.body = 'Write your question or idea';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    await onCreate({ title: v.title.trim(), body: v.body.trim() });
    setBusy(false);
    setV({ title: '', body: '' });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="New discussion"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={() => void submit()} disabled={busy}>Post</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Input label="Title" required value={v.title} onValueChange={(x) => setV({ ...v, title: x })} error={errors.title} maxLength={160} />
        <Textarea label="Details" required rows={5} value={v.body} onValueChange={(x) => setV({ ...v, body: x })} error={errors.body} maxLength={5000} />
      </div>
    </Modal>
  );
};

const ThreadView: React.FC<{ adapter: DiscussionAdapter; threadId: string; onBack: () => void }> = ({
  adapter,
  threadId,
  onBack,
}) => {
  const toast = useToast();
  const [thread, setThread] = useState<ApiThread | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const mod = adapter.moderation;

  useEffect(() => {
    void adapter.get(threadId).then(setThread).catch((e) => {
      toast(errMsg(e, 'Could not open thread'), { tone: 'error' });
      onBack();
    });
  }, [adapter, threadId, toast, onBack]);

  const run = (p: Promise<ApiThread>) =>
    p.then(setThread).catch((e) => toast(errMsg(e, 'Action failed'), { tone: 'error' }));

  if (!thread) return <Skeleton className="h-64 w-full" />;
  const canReply = !thread.locked || Boolean(mod);

  const send = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      setThread(await adapter.reply(threadId, text.trim()));
      setText('');
    } catch (e) {
      toast(errMsg(e, 'Could not send reply'), { tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={thread.title}>
      <button
        type="button"
        onClick={onBack}
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        All discussions
      </button>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-fg">{thread.title}</h2>
              {thread.pinned && <Badge tone="brand"><Pin className="size-3" aria-hidden="true" />Pinned</Badge>}
              {thread.locked && <Badge tone="neutral"><Lock className="size-3" aria-hidden="true" />Locked</Badge>}
              {thread.hidden && <Badge tone="warning"><EyeOff className="size-3" aria-hidden="true" />Hidden from students</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-muted">
              {thread.authorName}
              {thread.authorIsStaff ? ' · Staff' : ''} · {relativeTime(thread.createdAt)}
            </p>
          </div>
          {mod && (
            <div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" onClick={() => void run(mod.thread(thread.id, { pinned: !thread.pinned }))}>
                {thread.pinned ? <PinOff className="size-4" aria-hidden="true" /> : <Pin className="size-4" aria-hidden="true" />}
                {thread.pinned ? 'Unpin' : 'Pin'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void run(mod.thread(thread.id, { locked: !thread.locked }))}>
                {thread.locked ? <LockOpen className="size-4" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                {thread.locked ? 'Unlock' : 'Lock'}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void run(mod.thread(thread.id, { hidden: !thread.hidden }))}>
                {thread.hidden ? <Eye className="size-4" aria-hidden="true" /> : <EyeOff className="size-4" aria-hidden="true" />}
                {thread.hidden ? 'Show' : 'Hide'}
              </Button>
            </div>
          )}
        </div>
        <RichText text={thread.body} className="mt-4" />
      </Card>

      <h3 className="mb-3 mt-6 text-sm font-semibold text-muted">
        {thread.posts.length} {thread.posts.length === 1 ? 'reply' : 'replies'}
      </h3>
      <ul className="space-y-3">
        {thread.posts.map((p) => (
          <li
            key={p.id}
            className={`rounded-lg border p-4 ${p.isAnswer ? 'border-success/50 bg-success/5' : 'border-line bg-surface'} ${p.hidden ? 'opacity-60' : ''}`}
          >
            <div className="flex items-start gap-3">
              <Avatar name={p.authorName} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="font-semibold text-fg">{p.authorName}</span>
                  {p.authorIsStaff && <Badge tone="brand">Staff</Badge>}
                  {p.isAnswer && <Badge tone="success"><CheckCircle2 className="size-3" aria-hidden="true" />Accepted answer</Badge>}
                  {p.hidden && <Badge tone="warning">Hidden</Badge>}
                  <span>{relativeTime(p.createdAt)}</span>
                </p>
                <RichText text={p.body} className="mt-1.5" />
              </div>
              {mod && (
                <div className="flex shrink-0 gap-1">
                  <Button variant="ghost" size="sm" onClick={() => void run(mod.post(p.id, { isAnswer: !p.isAnswer }))}>
                    {p.isAnswer ? 'Unmark' : 'Mark answer'}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => void run(mod.post(p.id, { hidden: !p.hidden }))}>
                    {p.hidden ? 'Show' : 'Hide'}
                  </Button>
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        {canReply ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
            className="grid gap-3"
          >
            <Textarea label="Your reply" rows={3} value={text} onValueChange={setText} maxLength={5000} />
            <div className="flex justify-end">
              <Button type="submit" disabled={busy || !text.trim()}>
                <Send className="size-4" aria-hidden="true" />
                Reply
              </Button>
            </div>
          </form>
        ) : (
          <Notice>This discussion is locked. Staff can still reply.</Notice>
        )}
      </div>
    </section>
  );
};
