import React from 'react';
import { GraduationCap } from 'lucide-react';
import { initials } from '../../utils/format';

const PALETTE: [string, string][] = [
  ['#FF7518', '#E11D74'],
  ['#7C3AED', '#4F46E5'],
  ['#0EA5A4', '#16A34A'],
  ['#F59E0B', '#EF4444'],
  ['#0284C7', '#6366F1'],
  ['#DB2777', '#9333EA'],
];

/** Stable colour pair per course name so a course keeps its look everywhere. */
export function courseColors(name: string): [string, string] {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length]!;
}

export const CourseCover: React.FC<{
  name: string;
  subtitle?: string | null;
  className?: string;
  children?: React.ReactNode;
}> = ({ name, subtitle, className = '', children }) => {
  const [a, b] = courseColors(name);
  return (
    <div
      className={`relative isolate overflow-hidden text-white ${className}`}
      style={{ backgroundImage: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-6 -top-8 size-40 rounded-full bg-white/10"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 left-10 size-32 rounded-full bg-black/10"
      />
      <GraduationCap
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 right-4 size-14 text-white/20"
      />
      <div className="relative flex h-full flex-col justify-between p-4">
        <span className="flex size-9 items-center justify-center rounded-md bg-white/20 text-sm font-bold backdrop-blur-sm">
          {initials(name)}
        </span>
        <div className="min-w-0">
          {subtitle && <p className="truncate text-xs font-semibold uppercase tracking-wider text-white/80">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
};
