/**
 * Multi-series line chart for time series (box-model output, Monte Carlo traces …).
 *
 * - Optional second y axis (series with axis: 'right'). Use it sparingly: two scales on one plot invite reading a
 *   correlation into an arbitrary alignment. The legend and tooltip name the axis of every right-axis series.
 * - Shaded bands (e.g. uncertainty envelopes), reference lines, hover crosshair that snaps to the nearest x and lists
 *   every visible series, legend toggles, keyboard crosshair (focus the plot, ←/→).
 * x values of each series must be sorted ascending.
 */
import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { scaleLinear } from 'd3-scale';
import type { Cell } from '../lib/csv';
import { formatNumber, formatTick } from '../lib/format';
import { AxisBottom, AxisVertical, GridLines } from './Axes';
import { ChartFrame, LegendItem } from './ChartFrame';
import { MUTED, seriesColor } from './colors';
import type { ChartExportSpec, ExportLegendItem } from './export';
import { Tooltip, TooltipRow } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface LineSeries {
  id: string;
  label: string;
  x: ArrayLike<number>;
  y: ArrayLike<number>;
  /** CSS colour; default: categorical slot by series order */
  color?: string;
  dash?: string;
  axis?: 'left' | 'right';
  /** stroke width (default 2) */
  width?: number;
  unit?: string;
  /** draw markers at the data points */
  markers?: boolean;
}

export interface LineBand {
  id: string;
  label: string;
  x: ArrayLike<number>;
  lower: ArrayLike<number>;
  upper: ArrayLike<number>;
  color?: string;
  axis?: 'left' | 'right';
  /** hide the band together with this series */
  seriesId?: string;
}

export interface ReferenceLine {
  orientation: 'x' | 'y';
  value: number;
  label?: string;
  axis?: 'left' | 'right';
}

export interface LineChartProps {
  title: string;
  subtitle?: string;
  series: LineSeries[];
  bands?: LineBand[];
  references?: ReferenceLine[];
  xLabel: string;
  yLabel: string;
  y2Label?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  y2Domain?: [number, number];
  /** include zero in the y domain(s) */
  includeZero?: boolean;
  height?: number;
  exportName?: string;
  formatX?: (v: number) => string;
  formatY?: (v: number) => string;
  formatY2?: (v: number) => string;
  footnote?: ReactNode;
}

const M = { top: 12, right: 18, bottom: 46, left: 64 };

function extentOf(arrays: ArrayLike<number>[], includeZero: boolean): [number, number] | null {
  let lo = Infinity;
  let hi = -Infinity;
  for (const a of arrays) {
    for (let i = 0; i < a.length; i++) {
      const v = a[i];
      if (Number.isFinite(v)) {
        if (v < lo) lo = v;
        if (v > hi) hi = v;
      }
    }
  }
  if (!Number.isFinite(lo)) return null;
  if (includeZero) {
    lo = Math.min(lo, 0);
    hi = Math.max(hi, 0);
  }
  if (lo === hi) {
    const d = Math.abs(lo) * 0.05 || 1;
    lo -= d;
    hi += d;
  }
  return [lo, hi];
}

/** Index of the x value nearest to `x` in an ascending array (binary search, no allocation). */
export function nearestIndex(xs: ArrayLike<number>, x: number): number {
  const n = xs.length;
  if (n === 0 || !Number.isFinite(x)) return -1;
  if (x <= xs[0]) return 0;
  if (x >= xs[n - 1]) return n - 1;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (xs[mid] <= x) lo = mid;
    else hi = mid;
  }
  return x - xs[lo] <= xs[hi] - x ? lo : hi;
}

export function LineChart({
  title,
  subtitle,
  series,
  bands = [],
  references = [],
  xLabel,
  yLabel,
  y2Label,
  xDomain,
  yDomain,
  y2Domain,
  includeZero = false,
  height = 340,
  exportName,
  formatX = formatTick,
  formatY = formatTick,
  formatY2 = formatTick,
  footnote,
}: LineChartProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = useElementWidth(bodyRef, 720);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState(0);

  const colorOf = (s: LineSeries, i: number) => s.color ?? seriesColor(i + 1);
  const visibleSeries = series.filter((s) => !hidden.has(s.id));
  const visibleBands = bands.filter((b) => !(b.seriesId && hidden.has(b.seriesId)) && !hidden.has(b.id));
  const hasRight = series.some((s) => s.axis === 'right') || bands.some((b) => b.axis === 'right');
  const margin = { ...M, right: hasRight ? 64 : M.right };
  const plotW = Math.max(60, width - margin.left - margin.right);
  const plotH = Math.max(60, height - margin.top - margin.bottom);

  const xExt = xDomain ?? extentOf([...visibleSeries.map((s) => s.x), ...visibleBands.map((b) => b.x)], false) ?? [0, 1];
  const leftArrays = [
    ...visibleSeries.filter((s) => s.axis !== 'right').map((s) => s.y),
    ...visibleBands.filter((b) => b.axis !== 'right').flatMap((b) => [b.lower, b.upper]),
  ];
  const rightArrays = [
    ...visibleSeries.filter((s) => s.axis === 'right').map((s) => s.y),
    ...visibleBands.filter((b) => b.axis === 'right').flatMap((b) => [b.lower, b.upper]),
  ];
  const yExt = yDomain ?? extentOf(leftArrays, includeZero) ?? [0, 1];
  const y2Ext = y2Domain ?? extentOf(rightArrays, includeZero) ?? [0, 1];

  const x = useMemo(() => scaleLinear().domain(xExt).range([0, plotW]), [xExt[0], xExt[1], plotW]); // deps by value: the extent array is rebuilt each render
  const y = useMemo(() => scaleLinear().domain(yExt).range([plotH, 0]).nice(), [yExt[0], yExt[1], plotH]);
  const y2 = useMemo(() => scaleLinear().domain(y2Ext).range([plotH, 0]).nice(), [y2Ext[0], y2Ext[1], plotH]);
  const xTicks = x.ticks(Math.max(3, Math.round(plotW / 90)));
  const yTicks = y.ticks(Math.max(3, Math.round(plotH / 55)));
  const y2Ticks = y2.ticks(Math.max(3, Math.round(plotH / 55)));

  const scaleFor = (axis?: 'left' | 'right') => (axis === 'right' ? y2 : y);

  const linePath = (xs: ArrayLike<number>, ys: ArrayLike<number>, axis?: 'left' | 'right') => {
    const sy = scaleFor(axis);
    let d = '';
    let pen = false;
    const n = Math.min(xs.length, ys.length);
    for (let i = 0; i < n; i++) {
      const xv = xs[i];
      const yv = ys[i];
      if (!Number.isFinite(xv) || !Number.isFinite(yv)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${x(xv).toFixed(1)},${sy(yv).toFixed(1)}`;
      pen = true;
    }
    return d;
  };

  const bandPath = (b: LineBand) => {
    const sy = scaleFor(b.axis);
    const n = Math.min(b.x.length, b.lower.length, b.upper.length);
    const top: string[] = [];
    const bottom: string[] = [];
    for (let i = 0; i < n; i++) {
      if (![b.x[i], b.lower[i], b.upper[i]].every(Number.isFinite)) continue;
      top.push(`${x(b.x[i]).toFixed(1)},${sy(b.upper[i]).toFixed(1)}`);
      bottom.push(`${x(b.x[i]).toFixed(1)},${sy(b.lower[i]).toFixed(1)}`);
    }
    if (top.length < 2) return '';
    return `M${top.join('L')}L${bottom.reverse().join('L')}Z`;
  };

  // Hover: snap to the nearest x of the first visible series.
  const anchor = visibleSeries[0];
  const hoverIdx = hoverX != null && anchor ? nearestIndex(anchor.x, hoverX) : -1;
  const snapX = hoverIdx >= 0 && anchor ? anchor.x[hoverIdx] : null;

  const onMove = (e: MouseEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setHoverX(x.invert(Math.max(0, Math.min(plotW, e.clientX - r.left))));
    setHoverY(e.clientY - r.top);
  };

  const onKeyDown = (e: KeyboardEvent<SVGRectElement>) => {
    if (!anchor || anchor.x.length === 0) return;
    const n = anchor.x.length;
    let idx = hoverIdx;
    if (e.key === 'ArrowRight') idx = idx < 0 ? 0 : Math.min(n - 1, idx + (e.shiftKey ? 10 : 1));
    else if (e.key === 'ArrowLeft') idx = idx < 0 ? n - 1 : Math.max(0, idx - (e.shiftKey ? 10 : 1));
    else if (e.key === 'Home') idx = 0;
    else if (e.key === 'End') idx = n - 1;
    else if (e.key === 'Escape') {
      setHoverX(null);
      return;
    } else return;
    e.preventDefault();
    setHoverX(anchor.x[idx]);
    setHoverY(plotH / 3);
  };

  const legendItems: ExportLegendItem[] = visibleSeries.map((s) => ({
    label: s.axis === 'right' ? `${s.label} (right axis)` : s.label,
    color: colorOf(s, series.indexOf(s)),
    dash: s.dash,
    kind: 'line',
  }));

  for (const b of visibleBands) {
    if (!b.seriesId) legendItems.push({ label: b.label, color: b.color ?? MUTED, kind: 'rect' });
  }

  const getExportSpec = (): ChartExportSpec | null =>
    svgRef.current ? { svg: svgRef.current, title, subtitle, legend: legendItems } : null;

  const getCsv = (): Cell[][] => {
    // Long format: one row per series point, so series with different x grids export cleanly.
    const rows: Cell[][] = [['series', 'axis', 'unit', 'x', 'y']];
    for (const s of series) {
      const n = Math.min(s.x.length, s.y.length);
      for (let i = 0; i < n; i++) rows.push([s.label, s.axis ?? 'left', s.unit ?? '', s.x[i], s.y[i]]);
    }
    for (const b of bands) {
      const n = Math.min(b.x.length, b.lower.length, b.upper.length);
      for (let i = 0; i < n; i++) {
        rows.push([`${b.label} (lower)`, b.axis ?? 'left', '', b.x[i], b.lower[i]]);
        rows.push([`${b.label} (upper)`, b.axis ?? 'left', '', b.x[i], b.upper[i]]);
      }
    }
    return rows;
  };

  const legend =
    series.length > 1 || bands.length > 0 ? (
      <div className="legend">
        {series.map((s, i) => (
          <LegendItem
            key={s.id}
            label={s.axis === 'right' ? `${s.label} (right axis)` : s.label}
            color={colorOf(s, i)}
            dash={s.dash}
            active={!hidden.has(s.id)}
            onToggle={() =>
              setHidden((prev) => {
                const next = new Set(prev);
                if (next.has(s.id)) next.delete(s.id);
                else next.add(s.id);
                return next;
              })
            }
          />
        ))}
        {bands
          .filter((b) => !b.seriesId)
          .map((b) => (
            <LegendItem
              key={b.id}
              kind="rect"
              label={b.label}
              color={b.color ?? MUTED}
              active={!hidden.has(b.id)}
              onToggle={() =>
                setHidden((prev) => {
                  const next = new Set(prev);
                  if (next.has(b.id)) next.delete(b.id);
                  else next.add(b.id);
                  return next;
                })
              }
            />
          ))}
      </div>
    ) : null;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      exportName={exportName}
      getExportSpec={getExportSpec}
      getCsv={getCsv}
      legend={legend}
      footnote={footnote}
    >
      <div ref={bodyRef} className="chart__body">
        <svg ref={svgRef} className="chart__svg" width={width} height={height} role="img" aria-label={`${title}${subtitle ? `. ${subtitle}` : ''}`}>
          <g transform={`translate(${margin.left},${margin.top})`}>
            <GridLines x={x} y={y} xTicks={xTicks} yTicks={yTicks} width={plotW} height={plotH} />
            {visibleBands.map((b) => {
              const d = bandPath(b);
              const parent = b.seriesId ? series.find((s) => s.id === b.seriesId) : undefined;
              const color = b.color ?? (parent ? colorOf(parent, series.indexOf(parent)) : MUTED);
              return d ? <path key={b.id} d={d} className="chart__band" style={{ fill: color }} /> : null;
            })}
            {references.map((r, i) => {
              if (r.orientation === 'x') {
                const px = x(r.value);
                if (!Number.isFinite(px) || px < 0 || px > plotW) return null;
                return (
                  <g key={`ref${i}`} className="chart__ref">
                    <line x1={px} x2={px} y1={0} y2={plotH} />
                    {r.label ? (
                      <text x={px + 4} y={10} className="chart__halo chart__mutedtext">
                        {r.label}
                      </text>
                    ) : null}
                  </g>
                );
              }
              const py = scaleFor(r.axis)(r.value);
              if (!Number.isFinite(py) || py < 0 || py > plotH) return null;
              return (
                <g key={`ref${i}`} className="chart__ref">
                  <line x1={0} x2={plotW} y1={py} y2={py} />
                  {r.label ? (
                    <text x={plotW - 4} y={py - 5} textAnchor="end" className="chart__halo chart__mutedtext">
                      {r.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
            {series.map((s, i) =>
              hidden.has(s.id) ? null : (
                <g key={s.id}>
                  <path
                    d={linePath(s.x, s.y, s.axis)}
                    style={{
                      fill: 'none',
                      stroke: colorOf(s, i),
                      strokeWidth: s.width ?? 2,
                      strokeDasharray: s.dash || undefined,
                    }}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                  {s.markers
                    ? Array.from({ length: Math.min(s.x.length, s.y.length) }, (_, k) =>
                        Number.isFinite(s.x[k]) && Number.isFinite(s.y[k]) ? (
                          <circle
                            key={k}
                            cx={x(s.x[k])}
                            cy={scaleFor(s.axis)(s.y[k])}
                            r={4}
                            style={{ fill: colorOf(s, i), stroke: 'var(--chart-surface)', strokeWidth: 2 }}
                          />
                        ) : null,
                      )
                    : null}
                </g>
              ),
            )}
            <AxisBottom scale={x} ticks={xTicks} height={plotH} label={xLabel} format={formatX} />
            <AxisVertical scale={y} ticks={yTicks} label={yLabel} format={formatY} labelOffset={50} />
            {hasRight ? (
              <AxisVertical scale={y2} ticks={y2Ticks} label={y2Label} format={formatY2} side="right" width={plotW} labelOffset={50} />
            ) : null}
            {snapX != null ? (
              <g className="chart__crosshair" data-export="exclude" aria-hidden="true">
                <line x1={x(snapX)} x2={x(snapX)} y1={0} y2={plotH} />
                {visibleSeries.map((s) => {
                  const k = nearestIndex(s.x, snapX);
                  const yv = k >= 0 ? s.y[k] : Number.NaN;
                  if (!Number.isFinite(yv)) return null;
                  return (
                    <circle
                      key={s.id}
                      cx={x(s.x[k])}
                      cy={scaleFor(s.axis)(yv)}
                      r={4}
                      style={{ fill: colorOf(s, series.indexOf(s)), stroke: 'var(--chart-surface)', strokeWidth: 2 }}
                    />
                  );
                })}
              </g>
            ) : null}
            <rect
              className="chart__hit"
              data-export="exclude"
              x={0}
              y={0}
              width={plotW}
              height={plotH}
              tabIndex={0}
              role="button"
              aria-label={`${title}: focus and use the left and right arrow keys to read values`}
              onMouseMove={onMove}
              onMouseLeave={() => setHoverX(null)}
              onKeyDown={onKeyDown}
              onBlur={() => setHoverX(null)}
            />
          </g>
        </svg>
        {snapX != null ? (
          <Tooltip x={margin.left + x(snapX)} y={margin.top + hoverY} containerWidth={width}>
            <div className="chart-tooltip__head">
              {xLabel}: {formatNumber(snapX, { sig: 6 })}
            </div>
            {visibleSeries.map((s) => {
              const k = nearestIndex(s.x, snapX);
              const yv = k >= 0 ? s.y[k] : Number.NaN;
              return (
                <TooltipRow
                  key={s.id}
                  color={colorOf(s, series.indexOf(s))}
                  dash={s.dash}
                  value={`${formatNumber(yv, { sig: 5 })}${s.unit ? ` ${s.unit}` : ''}`}
                  label={s.axis === 'right' ? `${s.label} (right axis)` : s.label}
                />
              );
            })}
          </Tooltip>
        ) : null}
      </div>
    </ChartFrame>
  );
}
