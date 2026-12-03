import type { ScaleLinear } from 'd3-scale';
import { formatTick } from '../lib/format';

type Linear = ScaleLinear<number, number>;

interface AxisProps {
  scale: Linear;
  /** explicit tick values (default: scale.ticks(tickCount)) */
  ticks?: number[];
  tickCount?: number;
  format?: (v: number) => string;
  label?: string;
}

/** Horizontal axis drawn at y = height (bottom of the plot). */
export function AxisBottom({ scale, ticks, tickCount = 6, format = formatTick, label, height }: AxisProps & { height: number }) {
  const values = ticks ?? scale.ticks(tickCount);
  const [r0, r1] = scale.range();
  return (
    <g className="axis axis--x" transform={`translate(0,${height})`}>
      <line className="axis__domain" x1={Math.min(r0, r1)} x2={Math.max(r0, r1)} y1={0.5} y2={0.5} />
      {values.map((v) => {
        const x = scale(v);
        return (
          <g key={v} transform={`translate(${x},0)`}>
            <line className="axis__tick" y1={0} y2={5} />
            <text className="axis__label" y={17} textAnchor="middle">
              {format(v)}
            </text>
          </g>
        );
      })}
      {label ? (
        <text className="axis__title" x={(r0 + r1) / 2} y={36} textAnchor="middle">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** Vertical axis on the left (x = 0) or right (x = width) of the plot. */
export function AxisVertical({
  scale,
  ticks,
  tickCount = 6,
  format = formatTick,
  label,
  side = 'left',
  width = 0,
  labelOffset = 46,
}: AxisProps & { side?: 'left' | 'right'; width?: number; labelOffset?: number }) {
  const values = ticks ?? scale.ticks(tickCount);
  const [r0, r1] = scale.range();
  const x = side === 'left' ? 0 : width;
  const dir = side === 'left' ? -1 : 1;
  const mid = (r0 + r1) / 2;
  return (
    <g className="axis axis--y" transform={`translate(${x},0)`}>
      <line className="axis__domain" x1={-0.5 * dir} x2={-0.5 * dir} y1={Math.min(r0, r1)} y2={Math.max(r0, r1)} />
      {values.map((v) => {
        const y = scale(v);
        return (
          <g key={v} transform={`translate(0,${y})`}>
            <line className="axis__tick" x1={0} x2={5 * dir} />
            <text className="axis__label" x={8 * dir} dy="0.32em" textAnchor={side === 'left' ? 'end' : 'start'}>
              {format(v)}
            </text>
          </g>
        );
      })}
      {label ? (
        <text
          className="axis__title"
          transform={`translate(${labelOffset * dir},${mid}) rotate(${side === 'left' ? -90 : 90})`}
          textAnchor="middle"
        >
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** Solid hairline gridlines (never dashed). */
export function GridLines({
  x,
  y,
  xTicks,
  yTicks,
  width,
  height,
}: {
  x?: Linear;
  y?: Linear;
  xTicks?: number[];
  yTicks?: number[];
  width: number;
  height: number;
}) {
  return (
    <g className="gridlines" aria-hidden="true">
      {x && xTicks
        ? xTicks.map((v) => <line key={`x${v}`} x1={x(v)} x2={x(v)} y1={0} y2={height} />)
        : null}
      {y && yTicks
        ? yTicks.map((v) => <line key={`y${v}`} x1={0} x2={width} y1={y(v)} y2={y(v)} />)
        : null}
    </g>
  );
}
