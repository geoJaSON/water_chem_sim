/**
 * Special functions and small statistics for the reef model, Monte Carlo and anomaly tools (pure TS, no
 * dependencies). Every function here is a standard numerical method, cited inline; tests/reef.random.test.ts checks
 * them against tabulated reference values.
 *
 *  - lnGamma: Lanczos (1964) approximation, g = 7, n = 9 coefficients (as tabulated by Godfrey; relative error
 *    ≈ 1e-15 for x > 0), with the reflection formula for x < 0.5.
 *  - Regularised incomplete gamma P(a, x), Q(a, x): series for x < a + 1, Lentz continued fraction otherwise
 *    (Press et al. 2007, Numerical Recipes 3rd ed., §6.2).
 *  - Normal CDF Φ from erfc(z) = Q(½, z²) (exact identity), so the tails keep full relative precision.
 *  - Normal quantile Φ⁻¹: Abramowitz & Stegun (1964) 26.2.23 starting value (|error| < 4.5e-4) refined by Halley
 *    iterations on the accurate Φ (converges to ≈ 1e-15).
 *  - Regularised incomplete beta I_x(a, b): Lentz continued fraction with the symmetry switch (Numerical Recipes
 *    §6.4); Student-t CDF and quantile from it; Beta and Gamma quantiles by safeguarded bisection/Newton.
 *  - Sample quantiles: type 7 of Hyndman & Fan (1996) (linear interpolation between order statistics; R's
 *    default). Spearman's ρ: Pearson correlation of mid-ranks (ties get the average rank).
 */

const LANCZOS_G = 7;
const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];
const LN_SQRT_2PI = 0.9189385332046728; // ln √(2π)
const EPS = 1e-16;
const TINY = 1e-300;

/** ln Γ(x) for x > 0 (and non-integer x ≤ 0 via reflection). */
export function lnGamma(x: number): number {
  if (!Number.isFinite(x)) return NaN;
  if (x < 0.5) {
    // reflection: Γ(x)Γ(1 − x) = π / sin(πx)
    const s = Math.sin(Math.PI * x);
    if (s === 0) return Infinity;
    return Math.log(Math.PI / Math.abs(s)) - lnGamma(1 - x);
  }
  const z = x - 1;
  let a = LANCZOS[0];
  const t = z + LANCZOS_G + 0.5;
  for (let i = 1; i < LANCZOS.length; i++) a += LANCZOS[i] / (z + i);
  return LN_SQRT_2PI + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

/** Regularised lower and upper incomplete gamma functions P(a, x) and Q(a, x) = 1 − P, for a > 0, x ≥ 0. */
export function gammaPQ(a: number, x: number): { P: number; Q: number } {
  if (!(a > 0) || !(x >= 0)) throw new Error(`gammaPQ: need a > 0 and x ≥ 0 (got a = ${a}, x = ${x}).`);
  if (x === 0) return { P: 0, Q: 1 };
  if (x === Infinity) return { P: 1, Q: 0 };
  const lnPre = -x + a * Math.log(x) - lnGamma(a);
  if (x < a + 1) {
    // series: P = e^{−x} x^a / Γ(a) · Σ x^n / (a (a+1) … (a+n))
    let ap = a;
    let del = 1 / a;
    let sum = del;
    for (let n = 0; n < 10000; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * EPS) break;
    }
    const P = Math.exp(lnPre) * sum;
    return { P: Math.min(1, P), Q: Math.max(0, 1 - P) };
  }
  // continued fraction for Q (modified Lentz)
  let b = x + 1 - a;
  let c = 1 / TINY;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 10000; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < TINY) d = TINY;
    c = b + an / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  const Q = Math.exp(lnPre) * h;
  return { P: Math.max(0, 1 - Q), Q: Math.min(1, Q) };
}

/** Complementary error function, erfc(z) = Q(½, z²) for z ≥ 0 and 1 + P(½, z²) for z < 0. */
export function erfc(z: number): number {
  if (Number.isNaN(z)) return NaN;
  const { P, Q } = gammaPQ(0.5, z * z);
  return z >= 0 ? Q : 1 + P;
}

/** Standard normal density. */
export function normalPdf(x: number): number {
  return Math.exp(-0.5 * x * x - LN_SQRT_2PI);
}

/** Standard normal cumulative distribution Φ(x) (full relative precision in both tails). */
export function normalCdf(x: number): number {
  if (Number.isNaN(x)) return NaN;
  if (x === Infinity) return 1;
  if (x === -Infinity) return 0;
  const { P, Q } = gammaPQ(0.5, 0.5 * x * x);
  // Φ(x) = ½ erfc(−x/√2): for x < 0 that is ½ Q(½, x²/2); for x ≥ 0, 1 − ½ Q(½, x²/2) = ½(1 + P)
  return x < 0 ? 0.5 * Q : 0.5 * (1 + P);
}

/** Upper tail 1 − Φ(x), accurate for large x. */
export function normalSf(x: number): number {
  return normalCdf(-x);
}

/** Standard normal quantile Φ⁻¹(p), 0 < p < 1 (±Infinity at 0 and 1). */
export function normalQuantile(p: number): number {
  if (Number.isNaN(p) || p < 0 || p > 1) return NaN;
  if (p === 0) return -Infinity;
  if (p === 1) return Infinity;
  if (p === 0.5) return 0;
  const lower = p < 0.5;
  const q = lower ? p : 1 - p; // tail probability, ≤ 0.5
  // Abramowitz & Stegun 26.2.23
  const t = Math.sqrt(-2 * Math.log(q));
  let x = t - (2.515517 + 0.802853 * t + 0.010328 * t * t) / (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t);
  // x is the upper-tail quantile (positive); refine on the upper tail: f(x) = Q(x) − q, Q(x) = Φ(−x)
  for (let i = 0; i < 6; i++) {
    const err = normalCdf(-x) - q;
    const pdf = normalPdf(x);
    if (pdf === 0) break;
    const u = err / pdf; // Newton step for f'(x) = −pdf: x ← x + u
    const step = u / (1 - 0.5 * x * u); // Halley correction (f''/f' = −x for the upper tail)
    x += step;
    if (Math.abs(step) < 1e-15 * Math.max(1, Math.abs(x))) break;
  }
  return lower ? -x : x;
}

/** Regularised incomplete beta function I_x(a, b), a, b > 0, 0 ≤ x ≤ 1. */
export function incompleteBeta(x: number, a: number, b: number): number {
  if (!(a > 0) || !(b > 0)) throw new Error(`incompleteBeta: need a, b > 0 (got ${a}, ${b}).`);
  if (Number.isNaN(x)) return NaN;
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const lnFront = lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log1p(-x);
  if (x < (a + 1) / (a + b + 2)) return (Math.exp(lnFront) * betaContinuedFraction(x, a, b)) / a;
  return 1 - (Math.exp(lnFront) * betaContinuedFraction(1 - x, b, a)) / b;
}

function betaContinuedFraction(x: number, a: number, b: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < TINY) d = TINY;
  d = 1 / d;
  let h = d;
  for (let m = 1; m < 10000; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < TINY) d = TINY;
    c = 1 + aa / c;
    if (Math.abs(c) < TINY) c = TINY;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}

/** Quantile of the Beta(a, b) distribution on [0, 1] (bisection to 1e-15; monotone and safe). */
export function betaQuantile(p: number, a: number, b: number): number {
  if (!(p >= 0 && p <= 1)) return NaN;
  if (p === 0) return 0;
  if (p === 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = 0.5 * (lo + hi);
    if (incompleteBeta(mid, a, b) < p) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-15) break;
  }
  return 0.5 * (lo + hi);
}

/** Quantile of the Gamma(shape, scale 1) distribution (bracketed bisection on P(a, x)). */
export function gammaQuantile(p: number, shape: number): number {
  if (!(p >= 0 && p <= 1) || !(shape > 0)) return NaN;
  if (p === 0) return 0;
  if (p === 1) return Infinity;
  let lo = 0;
  let hi = Math.max(1, shape);
  while (gammaPQ(shape, hi).P < p) hi *= 2;
  for (let i = 0; i < 300; i++) {
    const mid = 0.5 * (lo + hi);
    if (gammaPQ(shape, mid).P < p) lo = mid;
    else hi = mid;
    if (hi - lo <= 1e-15 * Math.max(1e-300, hi)) break;
  }
  return 0.5 * (lo + hi);
}

/** Student-t cumulative distribution with ν degrees of freedom. */
export function studentTCdf(t: number, df: number): number {
  if (!(df > 0)) throw new Error(`studentTCdf: degrees of freedom must be > 0 (got ${df}).`);
  if (Number.isNaN(t)) return NaN;
  if (t === Infinity) return 1;
  if (t === -Infinity) return 0;
  const x = df / (df + t * t);
  const tail = 0.5 * incompleteBeta(x, 0.5 * df, 0.5);
  return t > 0 ? 1 - tail : tail;
}

/** Two-sided p-value of a t statistic. */
export function studentTTwoSidedP(t: number, df: number): number {
  if (!Number.isFinite(t)) return t === t ? 0 : NaN;
  return incompleteBeta(df / (df + t * t), 0.5 * df, 0.5);
}

/** Student-t quantile (bisection on the CDF; |error| < 1e-12). */
export function studentTQuantile(p: number, df: number): number {
  if (!(p > 0 && p < 1)) return p === 0 ? -Infinity : p === 1 ? Infinity : NaN;
  if (p === 0.5) return 0;
  const upper = p > 0.5;
  const q = upper ? p : 1 - p;
  let lo = 0;
  let hi = 1;
  while (studentTCdf(hi, df) < q) hi *= 2;
  for (let i = 0; i < 300; i++) {
    const mid = 0.5 * (lo + hi);
    if (studentTCdf(mid, df) < q) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-13 * Math.max(1, hi)) break;
  }
  const x = 0.5 * (lo + hi);
  return upper ? x : -x;
}

// ---------------------------------------------------------------------------------------------------------------
// Descriptive statistics
// ---------------------------------------------------------------------------------------------------------------

export function mean(xs: ArrayLike<number>): number {
  let s = 0;
  for (let i = 0; i < xs.length; i++) s += xs[i];
  return xs.length > 0 ? s / xs.length : NaN;
}

/** Sample variance (n − 1 denominator). */
export function variance(xs: ArrayLike<number>): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const m = mean(xs);
  let s = 0;
  for (let i = 0; i < n; i++) s += (xs[i] - m) * (xs[i] - m);
  return s / (n - 1);
}

export function standardDeviation(xs: ArrayLike<number>): number {
  return Math.sqrt(variance(xs));
}

/** Sample covariance (n − 1 denominator). */
export function covariance(xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  const n = xs.length;
  if (n !== ys.length) throw new Error('covariance: arrays must have equal length.');
  if (n < 2) return NaN;
  const mx = mean(xs);
  const my = mean(ys);
  let s = 0;
  for (let i = 0; i < n; i++) s += (xs[i] - mx) * (ys[i] - my);
  return s / (n - 1);
}

/** Pearson correlation; NaN if either variable is constant. */
export function pearson(xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  const n = xs.length;
  if (n !== ys.length) throw new Error('pearson: arrays must have equal length.');
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    sxy += dx * dy;
    sxx += dx * dx;
    syy += dy * dy;
  }
  if (sxx === 0 || syy === 0) return NaN;
  return sxy / Math.sqrt(sxx * syy);
}

/** Mid-ranks (1-based; ties share the average of the ranks they span). */
export function ranks(xs: ArrayLike<number>): Float64Array {
  const n = xs.length;
  const idx = Array.from({ length: n }, (_, i) => i).sort((a, b) => xs[a] - xs[b]);
  const r = new Float64Array(n);
  let i = 0;
  while (i < n) {
    let j = i;
    while (j + 1 < n && xs[idx[j + 1]] === xs[idx[i]]) j++;
    const avg = 0.5 * (i + j) + 1;
    for (let k = i; k <= j; k++) r[idx[k]] = avg;
    i = j + 1;
  }
  return r;
}

/** Spearman's rank correlation (Pearson correlation of mid-ranks). */
export function spearman(xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  return pearson(ranks(xs), ranks(ys));
}

/** Type-7 sample quantile (Hyndman & Fan 1996) of already sorted values. */
export function quantileSorted(sorted: ArrayLike<number>, p: number): number {
  const n = sorted.length;
  if (n === 0) return NaN;
  if (n === 1) return sorted[0];
  const h = (n - 1) * Math.min(1, Math.max(0, p));
  const lo = Math.floor(h);
  const hi = Math.min(n - 1, lo + 1);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

/** Type-7 sample quantiles of unsorted values (NaN values are ignored). */
export function quantiles(xs: ArrayLike<number>, ps: readonly number[]): number[] {
  const v = Array.from(xs).filter((x) => !Number.isNaN(x)).sort((a, b) => a - b);
  return ps.map((p) => quantileSorted(v, p));
}
