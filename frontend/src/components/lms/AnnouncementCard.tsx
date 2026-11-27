import React from 'react';
import { Megaphone, Pin } from 'lucide-react';
import type { ApiAnnouncement } from '../../api/lms';
import { Badge } from '../ui/Primitives';
import { relativeTime } from './lmsFormat';
import { RichText } from './RichText';

export const AnnouncementCard: React.FC<{
  item: ApiAnnouncement;
  context?: string;
  actions?: React.ReactNode;
}> = ({ item, context, actions }) => (
  <article className="rounded-lg border border-line bg-surface p-4">
    <div className="flex items-start gap-3">
      <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
        <Megaphone className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold text-fg">{item.title}</h3>
          {item.pinned && (
            <Badge tone="brand">
              <Pin className="size-3" aria-hidden="true" />
              Pinned
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs text-muted">
          {item.authorName} · {relativeTime(item.createdAt)}
          {context ? ` · ${context}` : ''}
        </p>
        <RichText text={item.body} className="mt-2" />
      </div>
      {actions && <div className="flex shrink-0 gap-1">{actions}</div>}
    </div>
  </article>
);
