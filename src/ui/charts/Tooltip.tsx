import type { ReactNode } from 'react';

/**
 * Tooltip positioned inside a chart body (the parent must be position: relative). Flips to the left of the pointer
 * near the right edge. Content is rendered as text nodes by React (never innerHTML), so CSV-derived labels are safe.
 */
export function Tooltip({
  x,
  y,
  containerWidth,
  children,
}: {
  x: number;
  y: number;
  containerWidth: number;
  children: ReactNode;
}) {
  const flip = x > containerWidth * 0.6;
  return (
    <div
      className="chart-tooltip"
      role="status"
      style={{
        left: flip ? undefined : x + 14,
        right: flip ? containerWidth - x + 14 : undefined,
        top: Math.max(0, y - 10),
      }}
    >
      {children}
    </div>
  );
}

/** One tooltip row: line key, value (strong), series name (secondary). */
export function TooltipRow({
  color,
  dash,
  value,
  label,
  kind = 'line',
}: {
  color: string;
  dash?: string;
  value: ReactNode;
  label: ReactNode;
  kind?: 'line' | 'rect';
}) {
  return (
    <div className="chart-tooltip__row">
      <svg width="16" height="10" aria-hidden="true" className="chart-tooltip__key">
        {kind === 'rect' ? (
          <rect x="3" y="1" width="10" height="8" rx="2" style={{ fill: color }} />
        ) : (
          <line x1="1" x2="15" y1="5" y2="5" style={{ stroke: color, strokeWidth: 2, strokeDasharray: dash || undefined }} />
        )}
      </svg>
      <span className="chart-tooltip__value">{value}</span>
      <span className="chart-tooltip__label">{label}</span>
    </div>
  );
}
