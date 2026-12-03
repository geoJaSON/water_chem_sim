/**
 * Number formatting for display. Display rounding never feeds back into calculations: exports (CSV/TSV) always use
 * the full-precision values.
 */

/** How a quantity is displayed: fixed decimals, significant digits, or scientific notation. */
export type NumberStyle = { decimals: number } | { sig: number } | { sci: number };

const MINUS = '−';

function withMinus(s: string): string {
  return s.startsWith('-') ? MINUS + s.slice(1) : s;
}

/** Shortest round-trip representation (all the precision a double carries). */
export function fullPrecision(v: number): string {
  return withMinus(String(v));
}

export function formatNumber(v: number | null | undefined, style: NumberStyle = { sig: 6 }, full = false): string {
  if (v == null || Number.isNaN(v)) return '—';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : `${MINUS}∞`;
  if (full) return fullPrecision(v);
  if ('decimals' in style) {
    // Avoid "-0.000" for tiny negative values.
    const s = v.toFixed(style.decimals);
    return withMinus(/^-0\.?0*$/.test(s) ? s.slice(1) : s);
  }
  if ('sig' in style) {
    if (v === 0) return '0';
    const abs = Math.abs(v);
    if (abs >= 1e6 || abs < 1e-4) return formatSci(v, style.sig);
    return withMinus(Number(v.toPrecision(style.sig)).toString());
  }
  return formatSci(v, style.sci);
}

/** Scientific notation with a proper minus sign, e.g. 1.3966e−6. */
export function formatSci(v: number, sig = 5): string {
  if (!Number.isFinite(v)) return formatNumber(v);
  const [mant, exp] = v.toExponential(Math.max(0, sig - 1)).split('e');
  const e = Number(exp);
  return `${withMinus(mant)}e${e < 0 ? MINUS + String(-e) : String(e)}`;
}

/** Compact tick formatting for chart axes. */
export function formatTick(v: number): string {
  if (!Number.isFinite(v)) return '';
  const abs = Math.abs(v);
  if (abs === 0) return '0';
  if (abs >= 1e5 || abs < 1e-3) return formatSci(v, 2);
  // Strip floating noise such as 0.30000000000000004.
  return withMinus(String(Number(v.toPrecision(10))));
}

/** -log10(K) */
export function pK(k: number): number {
  return k > 0 ? -Math.log10(k) : Number.NaN;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
