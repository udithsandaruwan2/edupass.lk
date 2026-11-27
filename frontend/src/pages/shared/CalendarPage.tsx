import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { CalendarDays, ChevronLeft, ChevronRight, Copy, RefreshCw } from 'lucide-react';
import { ApiError } from '../../api/client';
import {
  calendarIcsUrl,
  createCalendarEvent,
  deleteCalendarEvent,
  getCalendarFeedToken,
  listCalendarEvents,
  rotateCalendarFeedToken,
  updateCalendarEvent,
  type ApiCalendarEvent,
} from '../../api/calendar';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Dialog';
import { Checkbox, Input, Textarea } from '../../components/ui/Field';
import { Card, Notice } from '../../components/ui/Primitives';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { PageHeader } from '../../layouts/DashboardLayout';
import { formatDateTime } from '../../utils/date';

type ViewMode = 'month' | 'week' | 'day';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function startOfWeek(d: Date) {
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return startOfDay(addDays(d, diff));
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function rangeForView(anchor: Date, mode: ViewMode): { from: Date; to: Date } {
  if (mode === 'day') {
    const from = startOfDay(anchor);
    const to = addDays(from, 1);
    to.setMilliseconds(-1);
    return { from, to };
  }
  if (mode === 'week') {
    const from = startOfWeek(anchor);
    const to = addDays(from, 7);
    to.setMilliseconds(-1);
    return { from, to };
  }
  const from = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const to = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0, 23, 59, 59);
  // Include leading/trailing week days for month grid
  const gridStart = startOfWeek(from);
  const gridEnd = addDays(startOfWeek(to), 6);
  gridEnd.setHours(23, 59, 59, 999);
  return { from: gridStart, to: gridEnd };
}

const SOURCE_LABEL: Record<string, string> = {
  PERSONAL: 'Personal',
  TICKET: 'Ticket',
  SEMINAR: 'Seminar',
  CLASS_SESSION: 'Class',
  ASSIGNMENT_DUE: 'Due',
};

export const CalendarPage: React.FC = () => {
  useDocumentTitle('Calendar');
  const { user, usingMocks } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [mode, setMode] = useState<ViewMode>('month');
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()));
  const [events, setEvents] = useState<ApiCalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [feedToken, setFeedToken] = useState<string | null>(null);
  const [editor, setEditor] = useState<null | {
    id?: string;
    title: string;
    description: string;
    startsAt: string;
    endsAt: string;
    allDay: boolean;
    color: string;
  }>(null);
  const [selected, setSelected] = useState<ApiCalendarEvent | null>(null);

  const range = useMemo(() => rangeForView(anchor, mode), [anchor, mode]);

  const refresh = () => {
    if (usingMocks || !user?.accessToken) return;
    setLoading(true);
    void listCalendarEvents(user.accessToken, range.from.toISOString(), range.to.toISOString())
      .then(setEvents)
      .catch(() => setEvents([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usingMocks, user?.accessToken, range.from.toISOString(), range.to.toISOString()]);

  useEffect(() => {
    if (usingMocks || !user?.accessToken) return;
    void getCalendarFeedToken(user.accessToken)
      .then((r) => setFeedToken(r.token))
      .catch(() => setFeedToken(null));
  }, [usingMocks, user?.accessToken]);

  const monthCells = useMemo(() => {
    const cells: Date[] = [];
    let cur = startOfWeek(new Date(anchor.getFullYear(), anchor.getMonth(), 1));
    for (let i = 0; i < 42; i++) {
      cells.push(new Date(cur));
      cur = addDays(cur, 1);
    }
    return cells;
  }, [anchor]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(anchor);
    return Array.from({ length: 7 }, (_, i) => addDays(start, i));
  }, [anchor]);

  const eventsOn = (day: Date) =>
    events.filter((e) => sameDay(new Date(e.startsAt), day));

  const openCreate = (day?: Date) => {
    const base = day ?? anchor;
    const start = new Date(base);
    if (!day) start.setHours(9, 0, 0, 0);
    else start.setHours(9, 0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    setEditor({
      title: '',
      description: '',
      startsAt: toLocalInput(start.toISOString()),
      endsAt: toLocalInput(end.toISOString()),
      allDay: false,
      color: '#FF7518',
    });
  };

  const openEdit = (ev: ApiCalendarEvent) => {
    if (ev.readOnly) {
      if (ev.href) navigate(ev.href);
      return;
    }
    setEditor({
      id: ev.id,
      title: ev.title,
      description: ev.description ?? '',
      startsAt: toLocalInput(ev.startsAt),
      endsAt: ev.endsAt ? toLocalInput(ev.endsAt) : '',
      allDay: ev.allDay,
      color: ev.color ?? '#FF7518',
    });
  };

  const saveEditor = async () => {
    if (!user?.accessToken || !editor || editor.title.trim().length < 1) return;
    try {
      const body = {
        title: editor.title.trim(),
        description: editor.description.trim() || undefined,
        startsAt: new Date(editor.startsAt).toISOString(),
        endsAt: editor.endsAt ? new Date(editor.endsAt).toISOString() : undefined,
        allDay: editor.allDay,
        color: editor.color,
      };
      if (editor.id) {
        await updateCalendarEvent(user.accessToken, editor.id, body);
        toast('Event updated', { tone: 'success' });
      } else {
        await createCalendarEvent(user.accessToken, body);
        toast('Event created', { tone: 'success' });
      }
      setEditor(null);
      refresh();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not save event', { tone: 'error' });
    }
  };

  const removeEvent = async (id: string) => {
    if (!user?.accessToken) return;
    try {
      await deleteCalendarEvent(user.accessToken, id);
      toast('Event deleted', { tone: 'info' });
      setSelected(null);
      setEditor(null);
      refresh();
    } catch (err) {
      toast(err instanceof ApiError ? err.message : 'Could not delete', { tone: 'error' });
    }
  };

  const titleLabel =
    mode === 'month'
      ? anchor.toLocaleString(undefined, { month: 'long', year: 'numeric' })
      : mode === 'week'
        ? `Week of ${startOfWeek(anchor).toLocaleDateString()}`
        : anchor.toLocaleDateString(undefined, {
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          });

  if (usingMocks) {
    return (
      <>
        <PageHeader title="Calendar" />
        <Notice>Sign in with API mode to use the EduPass calendar.</Notice>
      </>
    );
  }

  const icsUrl = feedToken ? calendarIcsUrl(feedToken) : null;

  return (
    <>
      <PageHeader
        title="Calendar"
        description="Your tickets, seminars, class sessions, and personal schedule — synced from EduPass."
        actions={
          <Button size="sm" onClick={() => openCreate()}>
            New event
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            setAnchor(
              mode === 'month'
                ? new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1)
                : addDays(anchor, mode === 'week' ? -7 : -1),
            )
          }
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
        <Button variant="secondary" size="sm" onClick={() => setAnchor(startOfDay(new Date()))}>
          Today
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() =>
            setAnchor(
              mode === 'month'
                ? new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1)
                : addDays(anchor, mode === 'week' ? 7 : 1),
            )
          }
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
        <p className="mx-2 font-semibold text-fg">{titleLabel}</p>
        <div className="ml-auto flex gap-1">
          {(['month', 'week', 'day'] as ViewMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded-md px-3 py-1.5 text-sm font-semibold capitalize ${
                mode === m ? 'bg-brand/10 text-brand-strong' : 'text-muted hover:bg-surface-2'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#FF7518]" /> Personal
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#3987e5]" /> Tickets
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#d95926]" /> Seminars
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-[#199e70]" /> Classes
        </span>
        {loading && <span>Loading…</span>}
      </div>

      {mode === 'month' && (
        <Card className="overflow-hidden">
          <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-xs font-semibold uppercase tracking-wider text-muted">
            {WEEKDAYS.map((d) => (
              <div key={d} className="px-1 py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthCells.map((day) => {
              const inMonth = day.getMonth() === anchor.getMonth();
              const isToday = sameDay(day, new Date());
              const dayEvents = eventsOn(day);
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  onClick={() => openCreate(day)}
                  className={`min-h-24 border-b border-r border-line p-1.5 text-left align-top transition-colors hover:bg-surface-2 ${
                    inMonth ? 'bg-surface' : 'bg-page/50'
                  }`}
                >
                  <span
                    className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday ? 'bg-brand-solid text-on-brand' : inMonth ? 'text-fg' : 'text-muted'
                    }`}
                  >
                    {day.getDate()}
                  </span>
                  <ul className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 3).map((e) => (
                      <li key={e.id}>
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setSelected(e);
                          }}
                          className="block w-full truncate rounded px-1 py-0.5 text-left text-[10px] font-semibold text-fg"
                          style={{ backgroundColor: `${e.color ?? '#FF7518'}33` }}
                        >
                          {e.title}
                        </button>
                      </li>
                    ))}
                    {dayEvents.length > 3 && (
                      <li className="px-1 text-[10px] text-muted">+{dayEvents.length - 3} more</li>
                    )}
                  </ul>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {(mode === 'week' || mode === 'day') && (
        <div className={`grid gap-3 ${mode === 'week' ? 'md:grid-cols-7' : ''}`}>
          {(mode === 'day' ? [anchor] : weekDays).map((day) => (
            <Card key={day.toISOString()} className="min-h-48 p-3">
              <button
                type="button"
                className="mb-2 w-full text-left"
                onClick={() => openCreate(day)}
              >
                <p className="text-xs font-semibold uppercase text-muted">
                  {day.toLocaleDateString(undefined, { weekday: 'short' })}
                </p>
                <p className={`text-lg font-bold ${sameDay(day, new Date()) ? 'text-brand' : 'text-fg'}`}>
                  {day.getDate()}
                </p>
              </button>
              <ul className="space-y-1.5">
                {eventsOn(day).map((e) => (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(e)}
                      className="w-full rounded-md border border-line px-2 py-1.5 text-left text-xs hover:border-brand/40"
                      style={{ borderLeftWidth: 3, borderLeftColor: e.color ?? '#FF7518' }}
                    >
                      <span className="font-semibold text-fg">{e.title}</span>
                      <span className="mt-0.5 block text-muted">
                        {e.allDay ? 'All day' : formatDateTime(e.startsAt)}
                      </span>
                    </button>
                  </li>
                ))}
                {eventsOn(day).length === 0 && (
                  <li className="text-xs text-muted">No events</li>
                )}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <Card className="mt-6 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold text-fg">Subscribe (ICS)</p>
            <p className="mt-1 text-sm text-muted">
              Add this secret URL in Apple Calendar, Outlook, or Google Calendar as a subscription — one-way sync from EduPass.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              if (!user?.accessToken) return;
              void rotateCalendarFeedToken(user.accessToken).then((r) => {
                setFeedToken(r.token);
                toast('Feed link rotated', { tone: 'info' });
              });
            }}
          >
            <RefreshCw className="size-4" aria-hidden="true" /> Rotate link
          </Button>
        </div>
        {icsUrl ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <code className="max-w-full flex-1 truncate rounded-md border border-line bg-page px-3 py-2 text-xs text-fg">
              {icsUrl}
            </code>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                void navigator.clipboard.writeText(icsUrl);
                toast('Copied subscribe URL', { tone: 'success' });
              }}
            >
              <Copy className="size-4" aria-hidden="true" /> Copy
            </Button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">Loading feed link…</p>
        )}
      </Card>

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? 'Event'}
        description={selected ? SOURCE_LABEL[selected.source] : undefined}
        footer={
          selected && !selected.readOnly ? (
            <>
              <Button variant="secondary" onClick={() => { if (selected) openEdit(selected); setSelected(null); }}>
                Edit
              </Button>
              <Button variant="danger" onClick={() => selected && void removeEvent(selected.id)}>
                Delete
              </Button>
            </>
          ) : selected?.href ? (
            <Button
              onClick={() => {
                if (selected.href) navigate(selected.href);
                setSelected(null);
              }}
            >
              Open
            </Button>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-2 text-sm">
            <p className="text-muted">
              <CalendarDays className="mr-1 inline size-4" aria-hidden="true" />
              {selected.allDay ? 'All day · ' : ''}
              {formatDateTime(selected.startsAt)}
              {selected.endsAt ? ` → ${formatDateTime(selected.endsAt)}` : ''}
            </p>
            {selected.description && <p className="whitespace-pre-wrap text-fg">{selected.description}</p>}
            {selected.readOnly && (
              <Notice>Synced from EduPass ({SOURCE_LABEL[selected.source]}). Manage the source to change this.</Notice>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(editor)}
        onClose={() => setEditor(null)}
        title={editor?.id ? 'Edit event' : 'New personal event'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditor(null)}>
              Cancel
            </Button>
            <Button onClick={() => void saveEditor()} disabled={!editor?.title.trim()}>
              Save
            </Button>
          </>
        }
      >
        {editor && (
          <div className="grid gap-3">
            <Input label="Title" value={editor.title} onValueChange={(v) => setEditor({ ...editor, title: v })} />
            <Textarea
              label="Notes"
              rows={3}
              value={editor.description}
              onValueChange={(v) => setEditor({ ...editor, description: v })}
            />
            <Checkbox
              label="All day"
              checked={editor.allDay}
              onChange={(allDay) => setEditor({ ...editor, allDay })}
            />
            <Input
              label="Starts"
              type="datetime-local"
              value={editor.startsAt}
              onValueChange={(v) => setEditor({ ...editor, startsAt: v })}
            />
            <Input
              label="Ends"
              type="datetime-local"
              value={editor.endsAt}
              onValueChange={(v) => setEditor({ ...editor, endsAt: v })}
            />
            <Input
              label="Colour"
              type="color"
              value={editor.color}
              onValueChange={(v) => setEditor({ ...editor, color: v })}
            />
            {editor.id && (
              <Button variant="danger" onClick={() => void removeEvent(editor.id!)}>
                Delete event
              </Button>
            )}
          </div>
        )}
      </Modal>
    </>
  );
};
