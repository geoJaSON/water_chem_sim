import { useState, type ReactNode } from 'react';
import type { Cell } from '../lib/csv';
import { formatNumber } from '../lib/format';
import type { ChartExportSpec } from './export';
import { ExportMenu } from './ExportMenu';

const TABLE_LIMIT = 500;

/** Accessible table twin of a chart: the same rows as the CSV export. */
export function ChartTable({ rows, caption }: { rows: Cell[][]; caption: string }) {
  if (rows.length === 0) return <p className="chart__empty">No data.</p>;
  const [header, ...body] = rows;
  const shown = body.slice(0, TABLE_LIMIT);
  return (
    <div className="chart__table">
      <div className="table-scroll" style={{ maxHeight: 320 }}>
        <table className="data-table">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {header.map((h, i) => (
                <th key={i} scope="col">
                  {String(h ?? '')}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  typeof c === 'number' ? (
                    <td key={j} className="n">
                      {formatNumber(c, { sig: 6 })}
                    </td>
                  ) : (
                    <td key={j}>{c == null ? '' : String(c)}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {body.length > TABLE_LIMIT ? (
        <p className="chart__note">
          Showing the first {TABLE_LIMIT} of {body.length} rows. The CSV export contains every row at full precision.
        </p>
      ) : null}
    </div>
  );
}

export interface ChartFrameProps {
  title: string;
  /** Plain-text subtitle (also printed on exported images) */
  subtitle?: string;
  exportName?: string;
  getExportSpec: () => ChartExportSpec | null;
  getCsv: () => Cell[][];
  legend?: ReactNode;
  /** extra controls placed before Table / Export */
  tools?: ReactNode;
  /** content between the header and the plot (e.g. zoom presets) */
  toolbar?: ReactNode;
  footnote?: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Common chart chrome: title, subtitle, tools, table view toggle and export menu. */
export function ChartFrame({
  title,
  subtitle,
  exportName,
  getExportSpec,
  getCsv,
  legend,
  tools,
  toolbar,
  footnote,
  className,
  children,
}: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false);
  return (
    <figure className={`chart${className ? ` ${className}` : ''}`}>
      <figcaption className="chart__head">
        <div className="chart__titles">
          <span className="chart__title">{title}</span>
          {subtitle ? <span className="chart__subtitle">{subtitle}</span> : null}
        </div>
        <div className="chart__tools">
          {tools}
          <button
            type="button"
            className="btn btn--small"
            aria-pressed={showTable}
            onClick={() => setShowTable((v) => !v)}
            title="Show the chart's data as a table"
          >
            Table
          </button>
          <ExportMenu name={exportName ?? title} getSpec={getExportSpec} getCsv={getCsv} />
        </div>
      </figcaption>
      {toolbar ? <div className="chart__toolbar">{toolbar}</div> : null}
      {children}
      {legend}
      {showTable ? <ChartTable rows={getCsv()} caption={`Data for ${title}`} /> : null}
      {footnote ? <div className="chart__note">{footnote}</div> : null}
    </figure>
  );
}

/** Legend entry with a mark key that mirrors the mark (line / rect / point). Optional toggle behaviour. */
export function LegendItem({
  label,
  color,
  dash,
  kind = 'line',
  active,
  onToggle,
  width = 2,
}: {
  label: ReactNode;
  color: string;
  dash?: string;
  kind?: 'line' | 'rect' | 'point';
  active?: boolean;
  onToggle?: () => void;
  width?: number;
}) {
  const key = (
    <svg width="22" height="12" aria-hidden="true" className="legend__key">
      {kind === 'rect' ? (
        <rect x="4" y="1" width="14" height="10" rx="2" style={{ fill: color }} />
      ) : kind === 'point' ? (
        <circle cx="11" cy="6" r="4.5" style={{ fill: color }} />
      ) : (
        <line
          x1="1"
          x2="21"
          y1="6"
          y2="6"
          style={{ stroke: color, strokeWidth: width, strokeDasharray: dash || undefined, strokeLinecap: 'round' }}
        />
      )}
    </svg>
  );
  if (onToggle) {
    return (
      <button type="button" className="legend__item legend__item--toggle" aria-pressed={active !== false} onClick={onToggle}>
        {key}
        <span>{label}</span>
      </button>
    );
  }
  return (
    <span className="legend__item">
      {key}
      <span>{label}</span>
    </span>
  );
}
