import React from 'react';
import { Link } from 'react-router';
import { ChevronRight, type LucideIcon } from 'lucide-react';

export type SettingsLink = {
  to: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

/** Compact link grid for secondary dashboard destinations. */
export const SettingsHub: React.FC<{ links: SettingsLink[]; title?: string; description?: string }> = ({
  links,
  title = 'More tools',
  description,
}) => (
  <section className="mb-6">
    {(title || description) && (
      <div className="mb-3">
        {title && <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{title}</h2>}
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
    )}
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {links.map(({ to, title: label, description: blurb, icon: Icon }) => (
        <li key={to}>
          <Link
            to={to}
            className="flex h-full items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-brand/40 hover:bg-surface-2"
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-brand/10 text-brand">
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 font-semibold text-fg">
                {label}
                <ChevronRight className="size-4 text-muted" aria-hidden="true" />
              </span>
              <span className="mt-0.5 block text-sm text-muted">{blurb}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);