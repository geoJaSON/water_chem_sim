/**
 * Explicit Runge–Kutta integration with error control: Dormand & Prince (1980) 5(4) pair (DOPRI5) with the PI step
 * controller and FSAL as in Hairer, Nørsett & Wanner (1993), Solving Ordinary Differential Equations I, 2nd ed.,
 * §II.4–II.5 (code DOPRI5).
 *
 * Mass conservation: every explicit RK method preserves LINEAR invariants exactly (up to round-off): if the state
 * carries both a concentration and the time integrals of each of its source terms, then concentration − Σ integrals
 * is conserved to machine precision. The box model uses this for its carbon and alkalinity closure check.
 *
 * The integration interval is split at `stops` (output times and forcing discontinuities). Within each piece the RHS
 * receives `ref`, the piece midpoint, to resolve one-sided values of discontinuous forcings; the integrator never
 * steps across a stop. At stops flagged as discontinuities the FSAL derivative is re-evaluated.
 */

/** dydt ← f(t, y); `ref` is a time strictly inside the current integration piece. */
export type Rhs = (t: number, y: Float64Array, dydt: Float64Array, ref: number) => void;

export interface OdeOptions {
  /** relative tolerance (default 1e-7) */
  rtol?: number;
  /** absolute tolerance, scalar or per component (default 1e-9) */
  atol?: number | Float64Array;
  /** maximum step, same unit as t (default Infinity) */
  maxStep?: number;
  /** first trial step (default: Hairer's starting-step heuristic) */
  initialStep?: number;
  /** maximum number of steps over the whole integration (default 1e6) */
  maxSteps?: number;
}

export interface OdeStats {
  steps: number;
  rejected: number;
  evaluations: number;
  /** RHS evaluations that threw (treated as rejected steps) */
  failedEvaluations: number;
}

export interface Stop {
  t: number;
  /** true if the RHS may jump at this time (forcing discontinuity) */
  discontinuity: boolean;
}

// Dormand–Prince 5(4) coefficients (Hairer et al. 1993, Table 5.2)
const C2 = 1 / 5;
const C3 = 3 / 10;
const C4 = 4 / 5;
const C5 = 8 / 9;
const A21 = 1 / 5;
const A31 = 3 / 40;
const A32 = 9 / 40;
const A41 = 44 / 45;
const A42 = -56 / 15;
const A43 = 32 / 9;
const A51 = 19372 / 6561;
const A52 = -25360 / 2187;
const A53 = 64448 / 6561;
const A54 = -212 / 729;
const A61 = 9017 / 3168;
const A62 = -355 / 33;
const A63 = 46732 / 5247;
const A64 = 49 / 176;
const A65 = -5103 / 18656;
const A71 = 35 / 384;
const A73 = 500 / 1113;
const A74 = 125 / 192;
const A75 = -2187 / 6784;
const A76 = 11 / 84;
// error coefficients e = b(5th order) − b*(4th order)
const E1 = 71 / 57600;
const E3 = -71 / 16695;
const E4 = 71 / 1920;
const E5 = -17253 / 339200;
const E6 = 22 / 525;
const E7 = -1 / 40;

/**
 * Integrate y' = f(t, y) from stops[0].t to the last stop, calling onStop(index, t, y) at every stop (including the
 * first). `y` is updated in place and holds the final state on return.
 */
export function integrate(
  rhs: Rhs,
  y: Float64Array,
  stops: Stop[],
  options: OdeOptions,
  onStop: (index: number, t: number, y: Float64Array) => void,
): OdeStats {
  const n = y.length;
  const rtol = options.rtol ?? 1e-7;
  const atolOpt = options.atol ?? 1e-9;
  const atol = typeof atolOpt === 'number' ? new Float64Array(n).fill(atolOpt) : atolOpt;
  if (atol.length !== n) throw new Error('atol must have one entry per state component.');
  const maxStep = options.maxStep ?? Infinity;
  const maxSteps = options.maxSteps ?? 1_000_000;
  const stats: OdeStats = { steps: 0, rejected: 0, evaluations: 0, failedEvaluations: 0 };

  const k1 = new Float64Array(n);
  const k2 = new Float64Array(n);
  const k3 = new Float64Array(n);
  const k4 = new Float64Array(n);
  const k5 = new Float64Array(n);
  const k6 = new Float64Array(n);
  const k7 = new Float64Array(n);
  const yt = new Float64Array(n);
  const yn = new Float64Array(n);

  let lastError = '';
  const evalAt = (t: number, yy: Float64Array, out: Float64Array, ref: number): boolean => {
    stats.evaluations++;
    try {
      rhs(t, yy, out, ref);
    } catch (e) {
      stats.failedEvaluations++;
      lastError = e instanceof Error ? e.message : String(e);
      return false;
    }
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(out[i])) {
        lastError = `non-finite derivative of component ${i}`;
        return false;
      }
    }
    return true;
  };
  const why = () => (lastError ? ` Last error: ${lastError}` : '');

  // Hairer's controller constants
  const SAFE = 0.9;
  const FAC1 = 0.2; // max decrease 5x
  const FAC2 = 10; // max increase 10x
  const BETA = 0.04;
  const EXPO1 = 0.2 - BETA * 0.75;
  let facold = 1e-4;

  onStop(0, stops[0].t, y);
  if (stops.length < 2) return stats;

  let h = options.initialStep ?? NaN;
  let fsalValid = false;

  for (let s = 0; s < stops.length - 1; s++) {
    const a = stops[s].t;
    const b = stops[s + 1].t;
    if (!(b > a)) throw new Error(`Integration stops must be strictly increasing (${a} → ${b}).`);
    const ref = 0.5 * (a + b);
    if (!fsalValid || stops[s].discontinuity) {
      if (!evalAt(a, y, k1, ref)) throw new Error(`The model could not be evaluated at t = ${a} d.${why()}`);
    }
    if (!Number.isFinite(h)) h = initialStep(rhs, y, k1, a, b, rtol, atol, ref, stats);
    let t = a;
    let consecutiveFailures = 0;
    while (t < b) {
      if (stats.steps + stats.rejected >= maxSteps) {
        throw new Error(`Integration stopped after ${maxSteps} steps at t = ${t} d (too stiff or tolerances too tight).`);
      }
      let hh = Math.min(h, maxStep, b - t);
      // avoid a tiny remainder step
      if (b - t - hh < 1e-10 * Math.max(1, Math.abs(b))) hh = b - t;
      if (!(hh > 1e-13 * Math.max(1, Math.abs(t)))) {
        throw new Error(`Step size underflow at t = ${t} d (the model may be singular or a quantity is exhausted).${why()}`);
      }
      let ok = true;
      for (let i = 0; i < n; i++) yt[i] = y[i] + hh * A21 * k1[i];
      ok = ok && evalAt(t + C2 * hh, yt, k2, ref);
      if (ok) {
        for (let i = 0; i < n; i++) yt[i] = y[i] + hh * (A31 * k1[i] + A32 * k2[i]);
        ok = evalAt(t + C3 * hh, yt, k3, ref);
      }
      if (ok) {
        for (let i = 0; i < n; i++) yt[i] = y[i] + hh * (A41 * k1[i] + A42 * k2[i] + A43 * k3[i]);
        ok = evalAt(t + C4 * hh, yt, k4, ref);
      }
      if (ok) {
        for (let i = 0; i < n; i++) yt[i] = y[i] + hh * (A51 * k1[i] + A52 * k2[i] + A53 * k3[i] + A54 * k4[i]);
        ok = evalAt(t + C5 * hh, yt, k5, ref);
      }
      if (ok) {
        for (let i = 0; i < n; i++) {
          yt[i] = y[i] + hh * (A61 * k1[i] + A62 * k2[i] + A63 * k3[i] + A64 * k4[i] + A65 * k5[i]);
        }
        ok = evalAt(t + hh, yt, k6, ref);
      }
      if (ok) {
        for (let i = 0; i < n; i++) {
          yn[i] = y[i] + hh * (A71 * k1[i] + A73 * k3[i] + A74 * k4[i] + A75 * k5[i] + A76 * k6[i]);
        }
        ok = evalAt(t + hh, yn, k7, ref);
      }
      if (!ok) {
        // an evaluation failed (e.g. a stage overshot into an impossible chemical state): shrink and retry
        stats.rejected++;
        consecutiveFailures++;
        if (consecutiveFailures > 60) {
          throw new Error(`The model could not be evaluated near t = ${t} d (repeated failures while reducing the step).${why()}`);
        }
        h = hh * 0.25;
        continue;
      }
      consecutiveFailures = 0;
      let err = 0;
      for (let i = 0; i < n; i++) {
        const sk = atol[i] + rtol * Math.max(Math.abs(y[i]), Math.abs(yn[i]));
        const e = (hh * (E1 * k1[i] + E3 * k3[i] + E4 * k4[i] + E5 * k5[i] + E6 * k6[i] + E7 * k7[i])) / sk;
        err += e * e;
      }
      err = Math.sqrt(err / n);
      const fac11 = Math.pow(err, EXPO1);
      let fac = fac11 / Math.pow(facold, BETA);
      fac = Math.max(1 / FAC2, Math.min(1 / FAC1, fac / SAFE));
      const hnew = hh / fac;
      if (err <= 1) {
        facold = Math.max(err, 1e-4);
        stats.steps++;
        y.set(yn);
        k1.set(k7);
        t = hh === b - t ? b : t + hh;
        h = hnew;
      } else {
        stats.rejected++;
        h = hh / Math.min(1 / FAC1, fac11 / SAFE);
      }
    }
    fsalValid = true;
    onStop(s + 1, b, y);
  }
  return stats;
}

/** Starting step (Hairer et al. 1993, §II.4, "Starting step size"), bounded by the piece length. */
function initialStep(
  rhs: Rhs,
  y: Float64Array,
  f0: Float64Array,
  t0: number,
  t1: number,
  rtol: number,
  atol: Float64Array,
  ref: number,
  stats: OdeStats,
): number {
  const n = y.length;
  let d0 = 0;
  let d1 = 0;
  for (let i = 0; i < n; i++) {
    const sk = atol[i] + rtol * Math.abs(y[i]);
    d0 += (y[i] / sk) ** 2;
    d1 += (f0[i] / sk) ** 2;
  }
  d0 = Math.sqrt(d0 / n);
  d1 = Math.sqrt(d1 / n);
  let h0 = d0 < 1e-5 || d1 < 1e-5 ? 1e-6 : 0.01 * (d0 / d1);
  h0 = Math.min(h0, t1 - t0);
  const y1 = new Float64Array(n);
  const f1 = new Float64Array(n);
  for (let i = 0; i < n; i++) y1[i] = y[i] + h0 * f0[i];
  stats.evaluations++;
  try {
    rhs(t0 + h0, y1, f1, ref);
  } catch {
    stats.failedEvaluations++;
    return h0 * 0.1;
  }
  let d2 = 0;
  for (let i = 0; i < n; i++) {
    const sk = atol[i] + rtol * Math.abs(y[i]);
    d2 += ((f1[i] - f0[i]) / sk) ** 2;
  }
  d2 = Math.sqrt(d2 / n) / h0;
  const dm = Math.max(d1, d2);
  const h1 = dm <= 1e-15 ? Math.max(1e-6, h0 * 1e-3) : Math.pow(0.01 / dm, 1 / 5);
  return Math.min(100 * h0, h1, t1 - t0);
}
