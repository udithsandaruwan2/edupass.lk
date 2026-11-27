import React from 'react';

/** Circular progress with the percentage centred. Accessible as a progressbar. */
export const ProgressRing: React.FC<{
  percent: number;
  size?: number;
  stroke?: number;
  label: string;
  className?: string;
}> = ({ percent, size = 56, stroke = 6, label, className = '' }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, percent));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} className="stroke-surface-2" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (c * pct) / 100}
          className={`transition-[stroke-dashoffset] duration-500 ${pct >= 100 ? 'stroke-success' : 'stroke-brand'}`}
        />
      </svg>
      <span className="absolute text-xs font-bold tabular-nums text-fg">{Math.round(pct)}%</span>
    </div>
  );
};
