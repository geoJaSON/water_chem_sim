/** Small building blocks shared by the Science tab sections. */
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { Explain, NumberField, parseInputNumber } from '../../components';
import type { GlossaryEntry } from '../../glossary';
import { formatNumber } from '../../lib/format';

/** Fixed-decimal display; '—' for missing values. */
export const fx = (v: number | null | undefined, decimals: number): string => formatNumber(v, { decimals });

/** Scroll to a section of this tab and move focus to its heading, without touching the URL hash (the app uses it). */
export function goToSection(id: string): void {
  const el = document.getElementById(id);
  if (!el) return;
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  const target = el.querySelector<HTMLElement>('[data-section-heading]') ?? (el.tabIndex >= -1 && el.hasAttribute('tabindex') ? el : null);
  target?.focus({ preventScroll: true });
}

/**
 * Link to another tab ("#reef" — the app shell switches tabs on hash change) or to a section of this tab ("sci-…").
 */
export function SmartLink({ href, children }: { href: string; children: ReactNode }) {
  if (href.startsWith('#')) {
    // the app shell switches tabs on the hash change; bring the new tab into view from its top
    const toTop = () => window.requestAnimationFrame(() => window.scrollTo({ top: 0 }));
    return (
      <a href={href} className="sci-link" onClick={toTop}>
        {children}
      </a>
    );
  }
  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    goToSection(href);
  };
  return (
    <a href={`#${href}`} className="sci-link" onClick={onClick}>
      {children}
    </a>
  );
}

export function Section({
  id,
  number,
  title,
  lede,
  children,
  tools,
}: {
  id: string;
  number?: string;
  title: string;
  lede?: ReactNode;
  children: ReactNode;
  tools?: ReactNode;
}) {
  return (
    <section id={id} className="sci-section" aria-labelledby={`${id}-h`}>
      <div className="sci-section__head">
        <div>
          <h3 id={`${id}-h`} className="sci-section__title" tabIndex={-1} data-section-heading>
            {number ? <span className="sci-section__num">{number}</span> : null}
            {title}
          </h3>
          {lede ? <p className="sci-section__lede">{lede}</p> : null}
        </div>
        {tools ? <div className="sci-section__tools">{tools}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function SubHead({ id, children, explain }: { id?: string; children: ReactNode; explain?: GlossaryEntry }) {
  return (
    <h4 id={id} className="sci-subhead">
      {children}
      {explain ? <Explain entry={explain} /> : null}
    </h4>
  );
}

/** Display equation (plain Unicode). */
export function Eq({ children, note }: { children: ReactNode; note?: ReactNode }) {
  return (
    <div className="sci-eq">
      <div className="sci-eq__body">{children}</div>
      {note ? <div className="sci-eq__note">{note}</div> : null}
    </div>
  );
}

export function Src({ children }: { children: ReactNode }) {
  return <p className="sci-src">{children}</p>;
}

/** Visible flag for an input the literature does not give. */
export function MissingFlag({ children }: { children: ReactNode }) {
  return (
    <li className="sci-missing">
      <span className="sci-flag sci-flag--missing">MISSING</span>
      <span>{children}</span>
    </li>
  );
}

/** Marks numbers computed now from the code. */
export function LiveTag({ title = 'Computed now by the engine, the process registry or the models' }: { title?: string }) {
  return (
    <span className="sci-flag sci-flag--live" title={title}>
      live
    </span>
  );
}

export function Readout({ label, value, unit, explain, sub }: { label: ReactNode; value: string; unit?: string; explain?: GlossaryEntry; sub?: ReactNode }) {
  return (
    <div className="sci-readout">
      <div className="sci-readout__value">{value}</div>
      <div className="sci-readout__label">
        {label}
        {unit ? <span className="sci-readout__unit"> {unit}</span> : null}
        {explain ? <Explain entry={explain} /> : null}
      </div>
      {sub ? <div className="sci-readout__sub">{sub}</div> : null}
    </div>
  );
}

/**
 * Numeric input that keeps the typed text (so "2." is not lost), validates it, and commits only valid values.
 * Re-syncs when the committed value changes from outside (reset, scenario import).
 */
export function NumInput({
  label,
  value,
  onCommit,
  unit,
  min,
  max,
  exclusiveMin = false,
  step,
  hint,
}: {
  label: ReactNode;
  value: number;
  onCommit: (v: number) => void;
  unit?: ReactNode;
  min: number;
  max: number;
  exclusiveMin?: boolean;
  step?: number;
  hint?: ReactNode;
}) {
  const [text, setText] = useState(String(value));
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const parsed = parseInputNumber(text);
    if (parsed !== value) {
      setText(String(value));
      setError(null);
    }
    // only external changes of `value` re-sync the text (typing commits through onChange)
  }, [value]);
  const onChange = (t: string) => {
    setText(t);
    const v = parseInputNumber(t);
    if (!Number.isFinite(v)) {
      setError('Enter a number.');
      return;
    }
    const low = exclusiveMin ? v <= min : v < min;
    if (low || v > max) {
      setError(`Allowed: ${exclusiveMin ? 'more than' : 'from'} ${min} ${exclusiveMin ? 'and up to' : 'to'} ${max}.`);
      return;
    }
    setError(null);
    onCommit(v);
  };
  return <NumberField label={label} value={text} onChange={onChange} unit={unit} error={error} step={step} hint={hint} />;
}
