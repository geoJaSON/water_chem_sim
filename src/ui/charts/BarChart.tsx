/**
 * Bar chart with optional error bars / interval whiskers (e.g. yearly totals with 5–95 % ranges, or uncertainty
 * components). Bars grow from zero in either direction; whiskers span [lower, upper] supplied by the caller.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import type { Cell } from '../lib/csv';
import { formatNumber, formatTick } from '../lib/format';
import { AxisBottom, AxisVertical, GridLines } from './Axes';
import { ChartFrame } from './ChartFrame';
import { seriesColor } from './colors';
import type { ChartExportSpec, ExportLegendItem } from './export';
import { barPath, textWidth } from './marks';
import { Tooltip, TooltipRow } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface BarDatum {
  id?: string;
  label: string;
  value: number;
  /** interval lower bound (same units as value) */
  lower?: number;
  /** interval upper bound */
  upper?: number;
  color?: string;
  /** extra line in the tooltip */
  note?: string;
}

export interface BarChartProps {
  title: string;
  subtitle?: string;
  data: BarDatum[];
  orientation?: 'horizontal' | 'vertical';
  /** axis title for the value axis */
  valueLabel: string;
  unit?: string;
  domain?: [number, number];
  /** print the value at the bar end (default true) */
  showValues?: boolean;
  /** name of the interval shown by the whiskers, e.g. "5–95 % range" */
  intervalLabel?: string;
  /** default bar colour (one series: one colour) */
  color?: string;
  height?: number;
  exportName?: string;
  formatValue?: (v: number) => string;
  footnote?: ReactNode;
}

export function BarChart({
  title,
  subtitle,
  data,
  orientation = 'horizontal',
  valueLabel,
  unit,
  domain,
  showValues = true,
  intervalLabel,
  color = seriesColor(1),
  height,
  exportName,
  formatValue = (v) => formatNumber(v, { sig: 4 }),
  footnote,
}: BarChartProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = useElementWidth(bodyRef, 640);
  const [hover, setHover] = useState<number | null>(null);
  const horizontal = orientation === 'horizontal';

  const longest = Math.max(0, ...data.map((d) => textWidth(d.label)));
  const M = horizontal
    ? { top: 8, right: 64, bottom: 46, left: Math.min(Math.max(80, longest + 18), width * 0.45) }
    : { top: 22, right: 16, bottom: 58, left: 64 };
  const h = height ?? (horizontal ? Math.max(120, data.length * 32 + M.top + M.bottom) : 320);
  const plotW = Math.max(60, width - M.left - M.right);
  const plotH = Math.max(40, h - M.top - M.bottom);

  const allValues = data.flatMap((d) => [d.value, d.lower, d.upper]).filter((v): v is number => v != null && Number.isFinite(v));
  const lo = domain ? domain[0] : Math.min(0, ...allValues);
  const hi = domain ? domain[1] : Math.max(0, ...allValues);
  const valueScale = useMemo(
    () => scaleLinear().domain([lo, hi === lo ? lo + 1 : hi]).range(horizontal ? [0, plotW] : [plotH, 0]).nice(),
    [lo, hi, horizontal, plotW, plotH],
  );
  const band = useMemo(
    () =>
      scaleBand<number>()
        .domain(data.map((_, i) => i))
        .range(horizontal ? [0, plotH] : [0, plotW])
        .paddingInner(0.25)
        .paddingOuter(0.15),
    [data, horizontal, plotW, plotH],
  );
  const thickness = Math.min(24, band.bandwidth());
  const zero = valueScale(0);
  const ticks = valueScale.ticks(Math.max(3, Math.round((horizontal ? plotW : plotH) / 80)));

  const getCsv = (): Cell[][] => [
    ['label', 'value', 'lower', 'upper', 'unit'],
    ...data.map((d) => [d.label, d.value, d.lower ?? null, d.upper ?? null, unit ?? ''] as Cell[]),
  ];
  const legend: ExportLegendItem[] = intervalLabel ? [{ label: `Whiskers: ${intervalLabel}`, color: 'var(--chart-ink-2)', kind: 'line' }] : [];
  const getExportSpec = (): ChartExportSpec | null => (svgRef.current ? { svg: svgRef.current, title, subtitle, legend } : null);
  const valueAxisLabel = unit ? `${valueLabel} (${unit})` : valueLabel;

  const hovered = hover != null ? data[hover] : null;
  const hoverPos = (() => {
    if (hover == null || !hovered) return null;
    const b = band(hover) ?? 0;
    return horizontal
      ? { x: M.left + valueScale(Math.max(hovered.value, hovered.upper ?? -Infinity)), y: M.top + b }
      : { x: M.left + b + band.bandwidth() / 2, y: M.top + valueScale(Math.max(hovered.value, hovered.upper ?? -Infinity)) };
  })();

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      exportName={exportName}
      getExportSpec={getExportSpec}
      getCsv={getCsv}
      legend={
        intervalLabel ? (
          <div className="legend">
            <span className="legend__item">
              <svg width="22" height="12" aria-hidden="true" className="legend__key">
                <path d="M3 3v6M3 6h16M19 3v6" style={{ stroke: 'var(--chart-ink-2)', strokeWidth: 1.5, fill: 'none' }} />
              </svg>
              <span>Whiskers: {intervalLabel}</span>
            </span>
          </div>
        ) : null
      }
      footnote={footnote}
    >
      <div ref={bodyRef} className="chart__body">
        <svg ref={svgRef} className="chart__svg" width={width} height={h} role="img" aria-label={`${title}${subtitle ? `. ${subtitle}` : ''}`}>
          <g transform={`translate(${M.left},${M.top})`}>
            {horizontal ? (
              <GridLines x={valueScale} xTicks={ticks} width={plotW} height={plotH} />
            ) : (
              <GridLines y={valueScale} yTicks={ticks} width={plotW} height={plotH} />
            )}
            {data.map((d, i) => {
              const b = band(i) ?? 0;
              const c = d.color ?? color;
              const v = valueScale(d.value);
              const has = Number.isFinite(d.value);
              const pos = d.value >= 0;
              const whisker = d.lower != null && d.upper != null && Number.isFinite(d.lower) && Number.isFinite(d.upper);
              const valueText = has ? formatValue(d.value) : '—';
              if (horizontal) {
                const cy = b + band.bandwidth() / 2;
                const x0 = Math.min(zero, v);
                const w = Math.abs(v - zero);
                const tipX = Math.max(pos ? v : zero, whisker ? valueScale(d.upper!) : -Infinity);
                return (
                  <g key={d.id ?? i} opacity={hover == null || hover === i ? 1 : 0.6}>
                    {has && w > 0 ? <path d={barPath(x0, cy - thickness / 2, w, thickness, pos ? 'right' : 'left')} style={{ fill: c }} /> : null}
                    {whisker ? (
                      <g className="chart__whisker">
                        <line x1={valueScale(d.lower!)} x2={valueScale(d.upper!)} y1={cy} y2={cy} />
                        <line x1={valueScale(d.lower!)} x2={valueScale(d.lower!)} y1={cy - 5} y2={cy + 5} />
                        <line x1={valueScale(d.upper!)} x2={valueScale(d.upper!)} y1={cy - 5} y2={cy + 5} />
                      </g>
                    ) : null}
                    <text className="chart__catlabel" x={-8} y={cy} dy="0.34em" textAnchor="end">
                      {d.label}
                    </text>
                    {showValues ? (
                      <text className="chart__valuelabel" x={tipX + 6} y={cy} dy="0.34em">
                        {valueText}
                      </text>
                    ) : null}
                    <rect
                      className="chart__hit"
                      data-export="exclude"
                      x={-M.left}
                      y={b - (band.step() - band.bandwidth()) / 2}
                      width={plotW + M.left}
                      height={band.step()}
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                    />
                  </g>
                );
              }
              const cx = b + band.bandwidth() / 2;
              const y0 = Math.min(zero, v);
              const hgt = Math.abs(v - zero);
              const tipY = Math.min(pos ? v : zero, whisker ? valueScale(d.upper!) : Infinity);
              return (
                <g key={d.id ?? i} opacity={hover == null || hover === i ? 1 : 0.6}>
                  {has && hgt > 0 ? <path d={barPath(cx - thickness / 2, y0, thickness, hgt, pos ? 'top' : 'bottom')} style={{ fill: c }} /> : null}
                  {whisker ? (
                    <g className="chart__whisker">
                      <line x1={cx} x2={cx} y1={valueScale(d.lower!)} y2={valueScale(d.upper!)} />
                      <line x1={cx - 5} x2={cx + 5} y1={valueScale(d.lower!)} y2={valueScale(d.lower!)} />
                      <line x1={cx - 5} x2={cx + 5} y1={valueScale(d.upper!)} y2={valueScale(d.upper!)} />
                    </g>
                  ) : null}
                  <text className="chart__catlabel" x={cx} y={plotH + 16} textAnchor="middle">
                    {d.label.length > 18 ? `${d.label.slice(0, 17)}…` : d.label}
                    <title>{d.label}</title>
                  </text>
                  {showValues ? (
                    <text className="chart__valuelabel" x={cx} y={tipY - 6} textAnchor="middle">
                      {valueText}
                    </text>
                  ) : null}
                  <rect
                    className="chart__hit"
                    data-export="exclude"
                    x={b - (band.step() - band.bandwidth()) / 2}
                    y={0}
                    width={band.step()}
                    height={plotH}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              );
            })}
            {horizontal ? (
              <>
                <line className="chart__zero" x1={zero} x2={zero} y1={0} y2={plotH} />
                <AxisBottom scale={valueScale} ticks={ticks} height={plotH} label={valueAxisLabel} format={formatTick} />
              </>
            ) : (
              <>
                <line className="chart__zero" x1={0} x2={plotW} y1={zero} y2={zero} />
                <AxisVertical scale={valueScale} ticks={ticks} label={valueAxisLabel} format={formatTick} labelOffset={50} />
              </>
            )}
          </g>
        </svg>
        {hovered && hoverPos ? (
          <Tooltip x={hoverPos.x} y={hoverPos.y} containerWidth={width}>
            <div className="chart-tooltip__head">{hovered.label}</div>
            <TooltipRow kind="rect" color={hovered.color ?? color} value={`${formatValue(hovered.value)}${unit ? ` ${unit}` : ''}`} label={valueLabel} />
            {hovered.lower != null && hovered.upper != null ? (
              <div className="chart-tooltip__note">
                {intervalLabel ?? 'Interval'}: {formatValue(hovered.lower)} to {formatValue(hovered.upper)}
                {unit ? ` ${unit}` : ''}
              </div>
            ) : null}
            {hovered.note ? <div className="chart-tooltip__note">{hovered.note}</div> : null}
          </Tooltip>
        ) : null}
      </div>
    </ChartFrame>
  );
}
