import { useId, type KeyboardEvent, type ReactNode } from 'react';

export interface NumberFieldProps {
  label: ReactNode;
  /** Text value (kept as text so partially typed numbers such as "8." or "-" are not lost). */
  value: string;
  onChange: (value: string) => void;
  unit?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  /** Arrow-key step (Shift multiplies by 10). */
  step?: number;
  disabled?: boolean;
  placeholder?: string;
  id?: string;
  className?: string;
  /** Accessible name when the visible label is not plain text. */
  ariaLabel?: string;
}

/** Parse a user-typed number: accepts the Unicode minus sign; returns NaN for anything else that is not a number. */
export function parseInputNumber(text: string): number {
  const s = text.trim().replace(/−/g, '-');
  if (s === '') return Number.NaN;
  const v = Number(s);
  return Number.isFinite(v) ? v : Number.NaN;
}

function decimalsOf(n: number): number {
  const s = String(n);
  const i = s.indexOf('.');
  return i < 0 ? 0 : s.length - i - 1;
}

/** Text input for numbers with a unit suffix. Uses inputMode="decimal" rather than type=number (no scroll-wheel
 * changes, no locale surprises). ArrowUp/ArrowDown step the value. */
export function NumberField({
  label,
  value,
  onChange,
  unit,
  hint,
  error,
  step,
  disabled,
  placeholder,
  id,
  className,
  ariaLabel,
}: NumberFieldProps) {
  const autoId = useId();
  const inputId = id ?? `nf-${autoId.replace(/[^\w-]/g, '')}`;
  const hintId = `${inputId}-hint`;
  const errId = `${inputId}-err`;
  const describedBy = [hint ? hintId : null, error ? errId : null].filter(Boolean).join(' ') || undefined;

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!step || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    const current = parseInputNumber(value);
    if (!Number.isFinite(current)) return;
    e.preventDefault();
    const delta = (e.key === 'ArrowUp' ? 1 : -1) * step * (e.shiftKey ? 10 : 1);
    const dec = Math.max(decimalsOf(step), decimalsOf(current));
    onChange((current + delta).toFixed(Math.min(dec, 10)));
  };

  return (
    <div className={`field${className ? ` ${className}` : ''}`}>
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <div className="field__row">
        <input
          id={inputId}
          className="field__input"
          type="text"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          value={value}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          style={unit ? undefined : { borderRadius: 'var(--radius)' }}
        />
        {unit ? <span className="field__unit">{unit}</span> : null}
      </div>
      {hint ? (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      ) : null}
      {error ? (
        <span id={errId} className="field__error" role="alert">
          {error}
        </span>
      ) : null}
    </div>
  );
}
