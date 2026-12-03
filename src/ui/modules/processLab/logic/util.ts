/** Small pure helpers shared by the process-lab logic (no DOM, no React). */

/** Parse a user-typed number: accepts the Unicode minus sign and surrounding spaces; NaN for anything else. */
export function parseNum(text: string): number {
  const s = text.trim().replace(/−/g, '-');
  if (s === '') return Number.NaN;
  const v = Number(s);
  return Number.isFinite(v) ? v : Number.NaN;
}

/** Shortest text that round-trips a number to 10 significant digits (for filling form fields). */
export function numText(v: number): string {
  return String(Number(v.toPrecision(10)));
}

export function sum(values: number[]): number {
  let s = 0;
  for (const v of values) s += v;
  return s;
}

export function mean(values: number[]): number {
  return values.length ? sum(values) / values.length : Number.NaN;
}

/** Sample standard deviation (n − 1); NaN for fewer than two values. */
export function sd(values: number[]): number {
  if (values.length < 2) return Number.NaN;
  const m = mean(values);
  let s = 0;
  for (const v of values) s += (v - m) * (v - m);
  return Math.sqrt(s / (values.length - 1));
}

export function median(values: number[]): number {
  if (values.length === 0) return Number.NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * Root of a continuous function on [a, b] with f(a)·f(b) ≤ 0, by bisection to a relative tolerance (robust; each
 * evaluation here is one engine solve, so ~40 evaluations are cheap). Returns NaN if the bracket does not change sign
 * or f is not finite at a probe.
 */
export function findRoot(f: (x: number) => number, a: number, b: number, tol = 1e-11, maxIter = 200): number {
  let lo = Math.min(a, b);
  let hi = Math.max(a, b);
  let flo = f(lo);
  const fhi = f(hi);
  if (!Number.isFinite(flo) || !Number.isFinite(fhi)) return Number.NaN;
  if (flo === 0) return lo;
  if (fhi === 0) return hi;
  if (flo * fhi > 0) return Number.NaN;
  for (let i = 0; i < maxIter; i++) {
    const mid = (lo + hi) / 2;
    if (hi - lo <= tol * Math.max(1, Math.abs(mid))) return mid;
    const fm = f(mid);
    if (!Number.isFinite(fm)) return Number.NaN;
    if (fm === 0) return mid;
    if (fm * flo > 0) {
      lo = mid;
      flo = fm;
    } else {
      hi = mid;
    }
  }
  return (lo + hi) / 2;
}
