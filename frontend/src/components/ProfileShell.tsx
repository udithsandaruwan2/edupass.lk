import React from 'react';
import { Avatar } from './ui/Primitives';

export type ProfileMetaItem = { label: string; value: React.ReactNode };

/** Shared “proper profile” chrome matching admin detail drawers: identity, meta grid, actions, sections. */
export const ProfileShell: React.FC<{
  name: string;
  subtitle?: string;
  avatarName?: string;
  badge?: React.ReactNode;
  meta: ProfileMetaItem[];
  actions?: React.ReactNode;
  children?: React.ReactNode;
}> = ({ name, subtitle, avatarName, badge, meta, actions, children }) => (
  <div className="space-y-6">
    <div className="flex flex-wrap items-start gap-4">
      <Avatar name={avatarName ?? name} size="xl" className="shrink-0" />
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold tracking-tight text-fg">{name}</h1>
        {subtitle && <p className="mt-0.5 truncate text-sm text-muted">{subtitle}</p>}
        {badge && <div className="mt-2">{badge}</div>}
      </div>
    </div>

    {meta.length > 0 && (
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {meta.map(({ label, value }) => (
          <div key={label} className="rounded-lg border border-line bg-surface px-4 py-3">
            <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</dt>
            <dd className="mt-1 font-semibold text-fg">{value || '—'}</dd>
          </div>
        ))}
      </dl>
    )}

    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}

    {children}
  </div>
);

export const ProfileSection: React.FC<{
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}> = ({ title, description, children, className = '' }) => (
  <section className={`rounded-lg border border-line bg-surface ${className}`}>
    <div className="border-b border-line px-5 py-4">
      <h2 className="font-semibold text-fg">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
    </div>
    <div className="p-5">{children}</div>
  </section>
);
