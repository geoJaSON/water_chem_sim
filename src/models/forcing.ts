/**
 * Time-dependent forcings for the box models (time t in days from the start of a run).
 *
 * A Forcing is a plain JSON-serialisable description (so scenarios export/import as JSON):
 *   - a number or { kind: 'constant' }
 *   - 'pulse': `value` during [start, start + duration) (optionally repeated `every` days, `count` times), else `base`
 *   - 'diel': mean + amplitude·cos(2π(t − peak)) with t and peak in days (peak 0.5 = noon if t = 0 is midnight)
 *   - 'seasonal': mean + amplitude·cos(2π(t − peak)/period), period default 365.25 d
 *   - 'series': user time series (times ascending, days), linear or step interpolation, held or periodic outside
 *   - 'sum' / 'product' of forcings, and 'clip' to [min, max] (e.g. light-limited production ≥ 0)
 *
 * Discontinuities (pulse edges, series knots) are reported by `breakpoints` so the integrator never steps across
 * them; within an integration piece, `ref` (a time strictly inside the piece) selects the branch of a discontinuous
 * forcing so that stage evaluations at the piece end use the correct one-sided value.
 */

export type Forcing =
  | number
  | { kind: 'constant'; value: number }
  | { kind: 'pulse'; value: number; start: number; duration: number; base?: number; every?: number; count?: number }
  | { kind: 'diel'; mean: number; amplitude: number; peak?: number }
  | { kind: 'seasonal'; mean: number; amplitude: number; peak: number; period?: number }
  | {
      kind: 'series';
      times: number[];
      values: number[];
      interpolation?: 'linear' | 'step';
      outside?: 'hold' | 'periodic';
      /** period of a periodic series, days (required when outside = 'periodic') */
      period?: number;
    }
  | { kind: 'sum'; terms: Forcing[] }
  | { kind: 'product'; terms: Forcing[] }
  | { kind: 'clip'; forcing: Forcing; min?: number; max?: number };

const TWO_PI = 2 * Math.PI;

/** Throws a clear error for an invalid forcing description. `name` is used in the message. */
export function validateForcing(f: Forcing, name: string): void {
  const bad = (msg: string): never => {
    throw new Error(`${name}: ${msg}`);
  };
  if (typeof f === 'number') {
    if (!Number.isFinite(f)) bad(`value must be a finite number (got ${f}).`);
    return;
  }
  if (!f || typeof f !== 'object') bad('missing forcing.');
  switch (f.kind) {
    case 'constant':
      if (!Number.isFinite(f.value)) bad('constant value must be finite.');
      return;
    case 'pulse':
      if (![f.value, f.start, f.duration].every(Number.isFinite)) bad('pulse value, start and duration must be finite.');
      if (!(f.duration > 0)) bad('pulse duration must be > 0 d.');
      if (f.base !== undefined && !Number.isFinite(f.base)) bad('pulse base must be finite.');
      if (f.every !== undefined && !(f.every > f.duration)) bad('pulse repeat interval must exceed its duration.');
      if (f.count !== undefined && !(Number.isInteger(f.count) && f.count >= 1)) bad('pulse count must be an integer ≥ 1.');
      return;
    case 'diel':
    case 'seasonal':
      if (![f.mean, f.amplitude].every(Number.isFinite)) bad('mean and amplitude must be finite.');
      if (f.kind === 'seasonal') {
        if (!Number.isFinite(f.peak)) bad('seasonal peak day must be finite.');
        if (f.period !== undefined && !(f.period > 0)) bad('seasonal period must be > 0 d.');
      } else if (f.peak !== undefined && !Number.isFinite(f.peak)) bad('diel peak must be finite.');
      return;
    case 'series': {
      const { times, values } = f;
      if (!Array.isArray(times) || !Array.isArray(values) || times.length === 0 || times.length !== values.length) {
        bad('series needs equal-length, non-empty times and values.');
      }
      for (let i = 0; i < times.length; i++) {
        if (!Number.isFinite(times[i]) || !Number.isFinite(values[i])) bad(`series point ${i} is not finite.`);
        if (i > 0 && !(times[i] > times[i - 1])) bad('series times must be strictly increasing.');
      }
      if (f.outside === 'periodic') {
        if (!(f.period !== undefined && f.period > 0)) bad('a periodic series needs period > 0 d.');
        if (times[times.length - 1] - times[0] >= f.period!) bad('periodic series times must span less than one period.');
      }
      return;
    }
    case 'sum':
    case 'product':
      if (!Array.isArray(f.terms) || f.terms.length === 0) bad(`${f.kind} needs at least one term.`);
      f.terms.forEach((t, i) => validateForcing(t, `${name} term ${i + 1}`));
      return;
    case 'clip':
      validateForcing(f.forcing, `${name} (clipped)`);
      if (f.min !== undefined && f.max !== undefined && !(f.max >= f.min)) bad('clip max must be ≥ min.');
      return;
    default:
      bad(`unknown forcing kind "${String((f as { kind?: string }).kind)}".`);
  }
}

/** Index i of the pulse repetition containing time x (or −1), with active = start + i·every ≤ x < … + duration. */
function pulseActive(f: Extract<Forcing, { kind: 'pulse' }>, x: number): boolean {
  if (x < f.start) return false;
  if (f.every === undefined) return x < f.start + f.duration;
  const i = Math.floor((x - f.start) / f.every);
  if (f.count !== undefined && i >= f.count) return false;
  return x - (f.start + i * f.every) < f.duration;
}

/** Map t into the base period of a periodic series. */
function wrapSeriesTime(f: Extract<Forcing, { kind: 'series' }>, t: number): number {
  if (f.outside !== 'periodic') return t;
  const t0 = f.times[0];
  const P = f.period!;
  return t0 + ((((t - t0) % P) + P) % P);
}

/** Segment index for series value at time x (segment i spans [times[i], times[i+1])). */
function seriesSegment(times: number[], x: number): number {
  let lo = 0;
  let hi = times.length - 1;
  if (x < times[0]) return -1;
  if (x >= times[hi]) return hi;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= x) lo = mid;
    else hi = mid;
  }
  return lo;
}

function seriesValue(f: Extract<Forcing, { kind: 'series' }>, t: number, ref: number): number {
  const { times, values } = f;
  const n = times.length;
  if (n === 1) return values[0];
  const periodic = f.outside === 'periodic';
  const x = wrapSeriesTime(f, t);
  // the branch is chosen at ref (inside the current piece); t may sit exactly on the piece end
  let seg = seriesSegment(times, wrapSeriesTime(f, ref));
  if (periodic) {
    // between the last point and the first point of the next period: interpolate across the wrap
    const P = f.period!;
    if (seg === n - 1 || seg === -1) {
      const tl = times[n - 1];
      const tf = times[0] + P;
      // x was wrapped into [times[0], times[0] + P); points before tl belong to the next period
      const xx = x < tl ? x + P : x;
      if (f.interpolation === 'step') return values[n - 1];
      return values[n - 1] + ((values[0] - values[n - 1]) * (xx - tl)) / (tf - tl);
    }
  } else {
    if (seg === -1) return values[0];
    if (seg === n - 1) return values[n - 1];
  }
  if (f.interpolation === 'step') return values[seg];
  // guard: x may fall just outside the segment chosen at ref when the periodic wrap moves it
  seg = Math.min(Math.max(seg, 0), n - 2);
  const t0 = times[seg];
  const t1 = times[seg + 1];
  return values[seg] + ((values[seg + 1] - values[seg]) * (x - t0)) / (t1 - t0);
}

function seriesSlope(f: Extract<Forcing, { kind: 'series' }>, ref: number): number {
  const { times, values } = f;
  const n = times.length;
  if (n === 1 || f.interpolation === 'step') return 0;
  const seg = seriesSegment(times, wrapSeriesTime(f, ref));
  if (f.outside === 'periodic' && (seg === n - 1 || seg === -1)) {
    return (values[0] - values[n - 1]) / (times[0] + f.period! - times[n - 1]);
  }
  if (seg < 0 || seg >= n - 1) return 0;
  return (values[seg + 1] - values[seg]) / (times[seg + 1] - times[seg]);
}

/** Value of a forcing at time t (days). `ref` selects branches at discontinuities (defaults to t). */
export function evaluate(f: Forcing, t: number, ref: number = t): number {
  if (typeof f === 'number') return f;
  switch (f.kind) {
    case 'constant':
      return f.value;
    case 'pulse':
      return pulseActive(f, ref) ? f.value : (f.base ?? 0);
    case 'diel':
      return f.mean + f.amplitude * Math.cos(TWO_PI * (t - (f.peak ?? 0.5)));
    case 'seasonal':
      return f.mean + f.amplitude * Math.cos((TWO_PI * (t - f.peak)) / (f.period ?? 365.25));
    case 'series':
      return seriesValue(f, t, ref);
    case 'sum': {
      let s = 0;
      for (const term of f.terms) s += evaluate(term, t, ref);
      return s;
    }
    case 'product': {
      let p = 1;
      for (const term of f.terms) p *= evaluate(term, t, ref);
      return p;
    }
    case 'clip': {
      let v = evaluate(f.forcing, t, ref);
      if (f.min !== undefined && v < f.min) v = f.min;
      if (f.max !== undefined && v > f.max) v = f.max;
      return v;
    }
  }
}

/** Time derivative (per day) of a forcing at t, consistent with `evaluate` within a piece. */
export function derivative(f: Forcing, t: number, ref: number = t): number {
  if (typeof f === 'number') return 0;
  switch (f.kind) {
    case 'constant':
    case 'pulse':
      return 0;
    case 'diel':
      return -f.amplitude * TWO_PI * Math.sin(TWO_PI * (t - (f.peak ?? 0.5)));
    case 'seasonal': {
      const P = f.period ?? 365.25;
      return ((-f.amplitude * TWO_PI) / P) * Math.sin((TWO_PI * (t - f.peak)) / P);
    }
    case 'series':
      return seriesSlope(f, ref);
    case 'sum': {
      let s = 0;
      for (const term of f.terms) s += derivative(term, t, ref);
      return s;
    }
    case 'product': {
      // d(∏ f_i) = Σ_i f_i' ∏_{j≠i} f_j
      let s = 0;
      for (let i = 0; i < f.terms.length; i++) {
        let p = derivative(f.terms[i], t, ref);
        for (let j = 0; j < f.terms.length; j++) if (j !== i) p *= evaluate(f.terms[j], t, ref);
        s += p;
      }
      return s;
    }
    case 'clip': {
      const v = evaluate(f.forcing, t, ref);
      if ((f.min !== undefined && v < f.min) || (f.max !== undefined && v > f.max)) return 0;
      return derivative(f.forcing, t, ref);
    }
  }
}

/**
 * Times in (t0, t1) where the forcing is discontinuous or has a kink that the integrator should not step across:
 * pulse edges and series knots (including periodic repeats). Clip points are not reported (adaptive steps handle
 * those kinks).
 */
export function breakpoints(f: Forcing, t0: number, t1: number): number[] {
  const out: number[] = [];
  const addIn = (x: number) => {
    if (x > t0 && x < t1) out.push(x);
  };
  const visit = (g: Forcing) => {
    if (typeof g === 'number') return;
    switch (g.kind) {
      case 'pulse': {
        if (g.every === undefined) {
          addIn(g.start);
          addIn(g.start + g.duration);
        } else {
          const iMax = g.count !== undefined ? g.count - 1 : Math.ceil((t1 - g.start) / g.every);
          for (let i = Math.max(0, Math.floor((t0 - g.start) / g.every)); i <= iMax; i++) {
            const s = g.start + i * g.every;
            if (s > t1) break;
            addIn(s);
            addIn(s + g.duration);
          }
        }
        return;
      }
      case 'series': {
        if (g.outside === 'periodic') {
          const P = g.period!;
          const kMin = Math.floor((t0 - g.times[g.times.length - 1]) / P);
          const kMax = Math.ceil((t1 - g.times[0]) / P);
          for (let k = kMin; k <= kMax; k++) for (const x of g.times) addIn(x + k * P);
        } else {
          for (const x of g.times) addIn(x);
        }
        return;
      }
      case 'sum':
      case 'product':
        g.terms.forEach(visit);
        return;
      case 'clip':
        visit(g.forcing);
        return;
      default:
        return;
    }
  };
  visit(f);
  return out;
}

/** True if the forcing is continuous in time (no pulses and no step-interpolated series). */
export function isContinuous(f: Forcing): boolean {
  if (typeof f === 'number') return true;
  switch (f.kind) {
    case 'pulse':
      return false;
    case 'series':
      // linear series are continuous, including across the wrap of a periodic series
      return f.interpolation !== 'step';
    case 'sum':
    case 'product':
      return f.terms.every(isContinuous);
    case 'clip':
      return isContinuous(f.forcing);
    default:
      return true;
  }
}

/** True if the forcing contains a diel (sub-daily) cycle; used to cap the integrator step. */
export function hasDiel(f: Forcing): boolean {
  if (typeof f === 'number') return false;
  switch (f.kind) {
    case 'diel':
      return true;
    case 'sum':
    case 'product':
      return f.terms.some(hasDiel);
    case 'clip':
      return hasDiel(f.forcing);
    case 'series': {
      // sub-daily data (spacing ≤ 12 h) or a periodic pattern repeating within ~a day
      if (f.outside === 'periodic' && f.period !== undefined && f.period <= 1.5) return true;
      let minGap = Infinity;
      for (let i = 1; i < f.times.length; i++) minGap = Math.min(minGap, f.times[i] - f.times[i - 1]);
      return minGap <= 0.5;
    }
    default:
      return false;
  }
}

/** Time integral of a forcing over [a, b] by composite Simpson's rule on n panels (for reporting requested totals). */
export function integrateForcing(f: Forcing, a: number, b: number, n = 2000): number {
  if (!(b > a)) return 0;
  const cuts = [a, ...breakpoints(f, a, b).sort((x, y) => x - y), b];
  let total = 0;
  for (let c = 0; c < cuts.length - 1; c++) {
    const lo = cuts[c];
    const hi = cuts[c + 1];
    const m = Math.max(2, 2 * Math.ceil((n * (hi - lo)) / (b - a) / 2));
    const h = (hi - lo) / m;
    const ref = 0.5 * (lo + hi);
    let s = evaluate(f, lo, ref) + evaluate(f, hi, ref);
    for (let i = 1; i < m; i++) s += (i % 2 === 1 ? 4 : 2) * evaluate(f, lo + i * h, ref);
    total += (s * h) / 3;
  }
  return total;
}
