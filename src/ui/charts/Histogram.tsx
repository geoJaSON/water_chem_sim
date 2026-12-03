/**
 * Histogram for Monte Carlo distributions and similar samples. Bins come from d3-array `bin` (nice thresholds).
 * Optional vertical markers (e.g. zero, median, 5th and 95th percentiles) are drawn as labelled reference lines;
 * the caller computes them so the chart never invents statistics.
 */
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { bin, extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import type { Cell } from '../lib/csv';
import { formatNumber, formatTick } from '../lib/format';
import { AxisBottom, AxisVertical, GridLines } from './Axes';
import { ChartFrame } from './ChartFrame';
import { seriesColor } from './colors';
import type { ChartExportSpec, ExportLegendItem } from './export';
import { barPath } from './marks';
import { Tooltip, TooltipRow } from './Tooltip';
import { useElementWidth } from './useElementWidth';

export interface HistogramMarker {
  value: number;
  label: string;
  dash?: string;
}

export interface HistogramProps {
  title: string;
  subtitle?: string;
  values: ArrayLike<number>;
  /** approximate number of bins (default 30) */
  bins?: number;
  /** explicit bin edges (overrides `bins`) */
  thresholds?: number[];
  domain?: [number, number];
  xLabel: string;
  unit?: string;
  color?: string;
  yMode?: 'count' | 'percent';
  markers?: HistogramMarker[];
  height?: number;
  exportName?: string;
  formatX?: (v: number) => string;
  footnote?: ReactNode;
}

const M = { top: 22, right: 18, bottom: 46, left: 58 };

export function Histogram({
  title,
  subtitle,
  values,
  bins: binCount = 30,
  thresholds,
  domain,
  xLabel,
  unit,
  color = seriesColor(1),
  yMode = 'count',
  markers = [],
  height = 300,
  exportName,
  formatX = formatTick,
  footnote,
}: HistogramProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = useElementWidth(bodyRef, 640);
  const [hover, setHover] = useState<number | null>(null);
  const plotW = Math.max(60, width - M.left - M.right);
  const plotH = Math.max(60, height - M.top - M.bottom);

  const finite = useMemo(() => Array.from(values).filter(Number.isFinite), [values]);
  const ext = extent(finite) as [number, number] | [undefined, undefined];
  const dom: [number, number] = domain ?? (ext[0] === undefined ? [0, 1] : ext[0] === ext[1] ? [ext[0] - 0.5, ext[0] + 0.5] : [ext[0], ext[1]]);

  const x = useMemo(() => scaleLinear().domain(dom).range([0, plotW]).nice(), [dom[0], dom[1], plotW]); // keyed by values
  const binsData = useMemo(() => {
    const gen = bin<number, number>().domain(x.domain() as [number, number]);
    return thresholds ? gen.thresholds(thresholds)(finite) : gen.thresholds(binCount)(finite);
  }, [finite, x, thresholds, binCount]);
  const n = finite.length;
  const yValue = (count: number) => (yMode === 'percent' ? (n ? (100 * count) / n : 0) : count);
  const yMax = Math.max(1e-12, ...binsData.map((b) => yValue(b.length)));
  const y = useMemo(() => scaleLinear().domain([0, yMax]).range([plotH, 0]).nice(), [yMax, plotH]);
  const xTicks = x.ticks(Math.max(3, Math.round(plotW / 90)));
  const yTicks = y.ticks(Math.max(3, Math.round(plotH / 50)));
  const [binLo, binHi] = x.domain();
  const outside = finite.filter((v) => v < binLo || v > binHi).length;
  const nonFinite = values.length - finite.length;

  const getCsv = (): Cell[][] => [
    ['bin_start', 'bin_end', 'count', 'fraction'],
    ...binsData.map((b) => [b.x0 ?? null, b.x1 ?? null, b.length, n ? b.length / n : null] as Cell[]),
  ];
  const legend: ExportLegendItem[] = markers.map((m) => ({ label: m.label, color: 'var(--chart-ink-2)', dash: m.dash, kind: 'line' }));
  const getExportSpec = (): ChartExportSpec | null => (svgRef.current ? { svg: svgRef.current, title, subtitle, legend } : null);

  // Stagger marker labels that would overlap.
  const markerRows: number[] = [];
  const sortedMarkers = [...markers].sort((a, b) => a.value - b.value);
  let lastX = -Infinity;
  let row = 0;
  for (const m of sortedMarkers) {
    const px = x(m.value);
    row = px - lastX < 70 ? (row + 1) % 2 : 0;
    markerRows.push(row);
    lastX = px;
  }

  const hovered = hover != null ? binsData[hover] : null;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitle}
      exportName={exportName}
      getExportSpec={getExportSpec}
      getCsv={getCsv}
      footnote={
        <>
          {`${n} values`}
          {nonFinite ? `; ${nonFinite} non-finite values omitted` : ''}
          {outside ? `; ${outside} outside the plotted range` : ''}.{footnote ? <> {footnote}</> : null}
        </>
      }
    >
      <div ref={bodyRef} className="chart__body">
        <svg ref={svgRef} className="chart__svg" width={width} height={height} role="img" aria-label={`${title}${subtitle ? `. ${subtitle}` : ''}`}>
          <g transform={`translate(${M.left},${M.top})`}>
            <GridLines y={y} yTicks={yTicks} width={plotW} height={plotH} />
            {binsData.map((b, i) => {
              if (b.x0 == null || b.x1 == null) return null;
              const x0 = x(b.x0) + 1;
              const w = Math.max(0, x(b.x1) - x(b.x0) - 2);
              const top = y(yValue(b.length));
              const h = plotH - top;
              return (
                <g key={i}>
                  {h > 0 ? (
                    <path
                      d={barPath(x0, top, w, h, 'top')}
                      style={{ fill: color, opacity: hover == null || hover === i ? 1 : 0.55 }}
                    />
                  ) : null}
                  <rect
                    className="chart__hit"
                    data-export="exclude"
                    x={x(b.x0)}
                    y={0}
                    width={Math.max(1, x(b.x1) - x(b.x0))}
                    height={plotH}
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                  />
                </g>
              );
            })}
            {sortedMarkers.map((m, i) => {
              const px = x(m.value);
              if (!Number.isFinite(px) || px < 0 || px > plotW) return null;
              return (
                <g key={`m${i}`} className="chart__ref chart__ref--strong">
                  <line x1={px} x2={px} y1={-4} y2={plotH} style={{ strokeDasharray: m.dash || undefined }} />
                  <text x={px} y={-8 - markerRows[i] * 12} textAnchor="middle" className="chart__halo chart__smalltext">
                    {m.label}
                  </text>
                </g>
              );
            })}
            <AxisBottom scale={x} ticks={xTicks} height={plotH} label={unit ? `${xLabel} (${unit})` : xLabel} format={formatX} />
            <AxisVertical scale={y} ticks={yTicks} label={yMode === 'percent' ? 'Share of values (%)' : 'Count'} labelOffset={44} />
          </g>
        </svg>
        {hovered && hover != null && hovered.x0 != null && hovered.x1 != null ? (
          <Tooltip x={M.left + x((hovered.x0 + hovered.x1) / 2)} y={M.top + 20} containerWidth={width}>
            <div className="chart-tooltip__head">
              {formatNumber(hovered.x0, { sig: 5 })} to {formatNumber(hovered.x1, { sig: 5 })}
              {unit ? ` ${unit}` : ''}
            </div>
            <TooltipRow
              kind="rect"
              color={color}
              value={`${hovered.length}`}
              label={n ? `values (${formatNumber((100 * hovered.length) / n, { decimals: 1 })}%)` : 'values'}
            />
          </Tooltip>
        ) : null}
      </div>
    </ChartFrame>
  );
}
