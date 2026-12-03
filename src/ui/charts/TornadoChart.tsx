/**
 * Tornado chart for one-at-a-time sensitivity: for each parameter, the model output with the parameter at the low
 * and at the high end of its range, drawn as two bars from the base-case output. Rows are sorted by swing
 * |high − low| (largest first). Low and high are separate bars, so same-side responses stay readable.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { scaleBand, scaleLinear } from 'd3-scale';
import type { Cell } from '../lib/csv';
import { formatNumber, formatTick } from '../lib/format';
import { AxisBottom, GridLines } from './Axes';
import { ChartFrame, LegendItem } from './ChartFrame';
import { seriesColor } from './colors';
import type { ChartExportSpec, ExportLegendItem } from './export';
import { barPath, textWidth } from './marks';
import { Tooltip, TooltipRow } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface TornadoDatum {
  label: string;
  /** output with the parameter at its low value */
  low: number;
  /** output with the parameter at its high value */
  high: number;
  /** the parameter values used, for the tooltip/table (e.g. "0.2 g/m²") */
  lowInput?: string;
  highInput?: string;
}

export interface TornadoChartProps {
  title: string;
  subtitle?: string;
  data: TornadoDatum[];
  /** base-case output */
  base: number;
  /** output name for the axis */
  xLabel: string;
  unit?: string;
  lowLabel?: string;
  highLabel?: string;
  /** show at most this many rows (default 15) */
  maxRows?: number;
  exportName?: string;
  formatValue?: (v: number) => string;
  footnote?: ReactNode;
}

const LOW_COLOR = seriesColor(1);
const HIGH_COLOR = seriesColor(2);

export function TornadoChart({
  title,
  subtitle,
  data,
  base,
  xLabel,
  unit,
  lowLabel = 'Parameter at low value',
  highLabel = 'Parameter at high value',
  maxRows = 15,
  exportName,
  formatValue = (v) => formatNumber(v, { sig: 4 }),
  footnote,
}: TornadoChartProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = useElementWidth(bodyRef, 640);
  const [hover, setHover] = useState<number | null>(null);

  const rows = useMemo(
    () =>
      [...data]
        .filter((d) => Number.isFinite(d.low) && Number.isFinite(d.high))
        .sort((a, b) => Math.abs(b.high - b.low) - Math.abs(a.high - a.low))
        .slice(0, maxRows),
    [data, maxRows],
  );
  const longest = Math.max(0, ...rows.map((d) => textWidth(d.label)));
  const M = { top: 8, right: 60, bottom: 46, left: Math.min(Math.max(90, longest + 18), width * 0.42) };
  const height = Math.max(140, rows.length * 34 + M.top + M.bottom);
  const plotW = Math.max(60, width - M.left - M.right);
  const plotH = height - M.top - M.bottom;

  const values = rows.flatMap((d) => [d.low, d.high]).concat(base);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const x = useMemo(() => scaleLinear().domain([lo, hi === lo ? lo + 1 : hi]).range([0, plotW]).nice(), [lo, hi, plotW]);
  const band = useMemo(
    () =>
      scaleBand<number>()
        .domain(rows.map((_, i) => i))
        .range([0, plotH])
        .paddingInner(0.3)
        .paddingOuter(0.15),
    [rows, plotH],
  );
  const barH = Math.min(11, (band.bandwidth() - 2) / 2);
  const ticks = x.ticks(Math.max(3, Math.round(plotW / 80)));
  const bx = x(base);

  const getCsv = (): Cell[][] => [
    ['parameter', 'output_low', 'output_high', 'swing', 'input_low', 'input_high', 'base_output', 'unit'],
    ...rows.map((d) => [d.label, d.low, d.high, Math.abs(d.high - d.low), d.lowInput ?? '', d.highInput ?? '', base, unit ?? ''] as Cell[]),
  ];
  const legendItems: ExportLegendItem[] = [
    { label: lowLabel, color: LOW_COLOR, kind: 'rect' },
    { label: highLabel, color: HIGH_COLOR, kind: 'rect' },
    { label: 'Base case', color: 'var(--chart-ink)', kind: 'line' },
  ];
  const getExportSpec = (): ChartExportSpec | null =>
    svgRef.current ? { svg: svgRef.current, title, subtitle, legend: legendItems } : null;

  const bar = (value: number, yTop: number, fill: string) => {
    const v = x(value);
    const w = Math.abs(v - bx);
    if (!(w > 0.5)) return <line x1={bx} x2={bx} y1={yTop} y2={yTop + barH} style={{ stroke: fill, strokeWidth: 2 }} />;
    return <path d={barPath(Math.min(v, bx), yTop, w, barH, v >= bx ? 'right' : 'left')} style={{ fill }} />;
  };

  const hovered = hover != null ? rows[hover] : null;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      exportName={exportName}
      getExportSpec={getExportSpec}
      getCsv={getCsv}
      legend={
        <div className="legend">
          <LegendItem kind="rect" label={lowLabel} color={LOW_COLOR} />
          <LegendItem kind="rect" label={highLabel} color={HIGH_COLOR} />
          <LegendItem label={`Base case (${formatValue(base)}${unit ? ` ${unit}` : ''})`} color="var(--chart-ink)" />
        </div>
      }
      footnote={footnote}
    >
      <div ref={bodyRef} className="chart__body">
        <svg ref={svgRef} className="chart__svg" width={width} height={height} role="img" aria-label={`${title}${subtitle ? `. ${subtitle}` : ''}`}>
          <g transform={`translate(${M.left},${M.top})`}>
            <GridLines x={x} xTicks={ticks} width={plotW} height={plotH} />
            {rows.map((d, i) => {
              const b = band(i) ?? 0;
              const mid = b + band.bandwidth() / 2;
              return (
                <g key={`${d.label}-${i}`} opacity={hover == null || hover === i ? 1 : 0.6}>
                  {bar(d.low, mid - barH - 1, LOW_COLOR)}
                  {bar(d.high, mid + 1, HIGH_COLOR)}
                  <text className="chart__catlabel" x={-8} y={mid} dy="0.34em" textAnchor="end">
                    {d.label}
                  </text>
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
            })}
            <line className="chart__base" x1={bx} x2={bx} y1={-4} y2={plotH} />
            <AxisBottom scale={x} ticks={ticks} height={plotH} label={unit ? `${xLabel} (${unit})` : xLabel} format={formatTick} />
          </g>
        </svg>
        {hovered && hover != null ? (
          <Tooltip x={M.left + Math.max(x(hovered.low), x(hovered.high))} y={M.top + (band(hover) ?? 0)} containerWidth={width}>
            <div className="chart-tooltip__head">{hovered.label}</div>
            <TooltipRow
              kind="rect"
              color={LOW_COLOR}
              value={`${formatValue(hovered.low)}${unit ? ` ${unit}` : ''}`}
              label={hovered.lowInput ? `${lowLabel} (${hovered.lowInput})` : lowLabel}
            />
            <TooltipRow
              kind="rect"
              color={HIGH_COLOR}
              value={`${formatValue(hovered.high)}${unit ? ` ${unit}` : ''}`}
              label={hovered.highInput ? `${highLabel} (${hovered.highInput})` : highLabel}
            />
            <div className="chart-tooltip__note">
              Swing {formatValue(Math.abs(hovered.high - hovered.low))}
              {unit ? ` ${unit}` : ''}
            </div>
          </Tooltip>
        ) : null}
      </div>
    </ChartFrame>
  );
}
