/** Small presentational pieces shared by the Reef model tab. */
import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { ParamStatus } from '../../../models/reef';
import { formatNumber } from '../../lib/format';
import type { RunMode, RunStatus } from './runners';
import { sideOf, SIDE_TEXT } from './units';

const STATUS_TEXT: Record<ParamStatus, string> = { WS: 'WS', SS: 'SS', MA: 'MISSING' };
const STATUS_TITLE: Record<ParamStatus, string> = {
  WS: 'Well supported: two or more independent sources, or a direct measurement with stated uncertainty',
  SS: 'Single study, secondary or analogue source',
  MA: 'MISSING in the literature corpus: an explicit, user-set assumption',
};

export function StatusBadge({ status }: { status: ParamStatus }) {
  return (
    <span className={`rf-status rf-status--${status.toLowerCase()}`} title={STATUS_TITLE[status]}>
      {STATUS_TEXT[status]}
    </span>
  );
}

export function MissingFlag({ children }: { children: ReactNode }) {
  return (
    <span className="rf-flag" role="listitem">
      <span className="rf-flag__mark" aria-hidden="true">
        !
      </span>
      {children}
    </span>
  );
}

/** Direction word for an atmospheric value (+ = removal); neutral styling for both directions. */
export function SideNote({ value }: { value: number }) {
  const side = sideOf(value);
  return <span className={`rf-side rf-side--${side}`}>{SIDE_TEXT[side]}</span>;
}

export function Card({
  title,
  lede,
  tools,
  children,
  className,
  id,
}: {
  title: ReactNode;
  lede?: ReactNode;
  tools?: ReactNode;
  children?: ReactNode;
  className?: string;
  id?: string;
}) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section className={`rf-card${className ? ` ${className}` : ''}`} aria-labelledby={headingId} id={id}>
      <div className="rf-card__head">
        <h3 className="rf-card__title" id={headingId}>
          {title}
        </h3>
        {tools ? <div className="rf-card__tools">{tools}</div> : null}
      </div>
      {lede ? <p className="rf-card__lede">{lede}</p> : null}
      {children}
    </section>
  );
}

export interface TabDef<T extends string> {
  id: T;
  label: ReactNode;
}

/** Accessible tab list (arrow keys, Home/End); the caller renders the panels with ids `${idPrefix}-panel-${id}`. */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  idPrefix,
  label,
}: {
  tabs: TabDef<T>[];
  active: T;
  onChange: (id: T) => void;
  idPrefix: string;
  label: string;
}) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = tabs.findIndex((t) => t.id === active);
    let n = -1;
    if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = tabs.length - 1;
    if (n < 0) return;
    e.preventDefault();
    onChange(tabs[n].id);
    refs.current[tabs[n].id]?.focus();
  };
  return (
    <div className="rf-tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[t.id] = el;
          }}
          type="button"
          role="tab"
          id={`${idPrefix}-tab-${t.id}`}
          aria-selected={active === t.id}
          aria-controls={`${idPrefix}-panel-${t.id}`}
          tabIndex={active === t.id ? 0 : -1}
          className="rf-tab"
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel<T extends string>({ id, active, idPrefix, children }: { id: T; active: T; idPrefix: string; children: ReactNode }) {
  return (
    <div role="tabpanel" id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} hidden={active !== id} className="rf-panel">
      {active === id ? children : null}
    </div>
  );
}

/** Running / finished line for a background job. */
export function JobStatus({
  status,
  elapsedMs,
  mode,
  what,
  done,
  total,
  finishing,
}: {
  status: RunStatus;
  elapsedMs: number;
  mode: RunMode;
  what: string;
  done?: number;
  total?: number;
  /** text shown when every step is done but the job is still finishing */
  finishing?: string;
}) {
  const seconds = `${formatNumber(elapsedMs / 1000, { decimals: elapsedMs < 10000 ? 2 : 1 })} s`;
  if (status === 'running') {
    const determinate = done !== undefined && total !== undefined && total > 0;
    const last = determinate && finishing && done >= total;
    return (
      <span className="rf-job">
        {determinate && !last ? (
          <progress className="rf-progress" value={done} max={total} aria-label={`${what} progress`} />
        ) : (
          <progress className="rf-progress" aria-label={`${what} running`} />
        )}
        <span>
          {what}
          {last ? `: ${finishing}` : determinate ? `: ${done} of ${total}` : ': running'}
          {mode === 'main thread' ? ' (main thread: no worker available)' : ''}
        </span>
        <span aria-hidden="true">· {seconds}</span>
      </span>
    );
  }
  if (status === 'done') {
    return (
      <span className="rf-job">
        {what} finished in {seconds}
        {mode ? ` (${mode === 'worker' ? 'background worker' : 'main thread'})` : ''}.
      </span>
    );
  }
  if (status === 'cancelled') return <span className="rf-job">{what} cancelled.</span>;
  return null;
}

/** Definition-list style key–value grid. */
export function KeyValues({ items }: { items: { k: ReactNode; v: ReactNode; title?: string }[] }) {
  return (
    <dl className="rf-kv">
      {items.map((it, i) => (
        <div key={i} className="rf-kv__row" title={it.title}>
          <dt>{it.k}</dt>
          <dd>{it.v}</dd>
        </div>
      ))}
    </dl>
  );
}
