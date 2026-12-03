/**
 * Engine-evaluated field over a TA × DIC grid for the isolines of the TA–DIC (Deffeyes-type) diagram.
 *
 * Every grid node is computed with `engine.fromTADIC` at the diagram's conditions, nutrients and constants (no
 * interpolation tables, no hard-coded values). Nodes where the engine throws or returns a non-finite value are NaN
 * and are skipped by the isoline extraction. The quantity contoured is log10(pCO2), pH, log10(Ω): in log space the
 * fields are close to linear in DIC, which keeps the linear interpolation of marching squares accurate (sub-µmol/kg
 * at the default resolution). Exact values at any point come from the hover readout, which calls the engine directly.
 *
 * The grid extends one cell beyond the visible range on each side, so isolines reach the plot edge after the cells
 * touching the grid frame are discarded.
 */
import { fromTADIC, type Conditions, type EngineOptions, type Nutrients } from '../../engine';
import { describeError, isNotImplemented } from '../lib/errors';

export type IsolineFamily = 'pCO2' | 'pH' | 'omegaAragonite' | 'omegaCalcite';
export const ISOLINE_FAMILIES: IsolineFamily[] = ['pCO2', 'pH', 'omegaAragonite', 'omegaCalcite'];

export interface GridRequest {
  conditions: Required<Conditions>;
  nutrients: Nutrients;
  options: EngineOptions;
  /** visible DIC range, µmol/kg */
  dic: [number, number];
  /** visible TA range, µmol/kg */
  ta: [number, number];
  /** number of cells across the visible range on each axis */
  resolution: number;
}

export interface FieldGrid {
  key: string;
  /** number of nodes along DIC (columns) and TA (rows) */
  nx: number;
  ny: number;
  /** DIC of column i = dic0 + i·ddic; TA of row j = ta0 + j·dta (µmol/kg) */
  dic0: number;
  ddic: number;
  ta0: number;
  dta: number;
  /** row-major (index j·nx + i); log10 pCO2, pH, log10 Ω; NaN where unavailable */
  fields: Record<IsolineFamily, Float64Array>;
  /** nodes where the engine threw */
  failed: number;
  total: number;
  firstError?: string;
}

/** Transform applied to a family's values (and thresholds) before contouring. */
export function familyTransform(family: IsolineFamily): (v: number) => number {
  return family === 'pH' ? (v) => v : (v) => (v > 0 ? Math.log10(v) : Number.NaN);
}

export function gridKey(req: GridRequest): string {
  const c = req.conditions;
  const n = req.nutrients;
  return JSON.stringify([
    c.temperature,
    c.salinity,
    c.pressure,
    n.totalPhosphate ?? 0,
    n.totalSilicate ?? 0,
    n.totalAmmonia ?? 0,
    n.totalSulfide ?? 0,
    n.totalCalcium ?? null,
    n.totalBorate ?? null,
    n.totalFluoride ?? null,
    n.totalSulfate ?? null,
    req.options.k1k2,
    req.options.kso4,
    req.options.kf,
    req.options.totalBoron,
    req.options.pHScale,
    req.dic,
    req.ta,
    req.resolution,
  ]);
}

const cache = new Map<string, FieldGrid>();
const CACHE_LIMIT = 16;

export function getCachedGrid(key: string): FieldGrid | undefined {
  const g = cache.get(key);
  if (g) {
    cache.delete(key);
    cache.set(key, g);
  }
  return g;
}

function remember(grid: FieldGrid): void {
  cache.set(grid.key, grid);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

export interface CancelToken {
  cancelled: boolean;
}

const yieldToBrowser = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * Evaluate the grid in time slices (~12 ms) so the page stays responsive. Returns null if cancelled.
 * Engine errors never reject: they mark the node as NaN and are counted.
 */
export async function computeGrid(req: GridRequest, token: CancelToken): Promise<FieldGrid | null> {
  const key = gridKey(req);
  const n = Math.max(8, Math.min(400, Math.round(req.resolution)));
  const nx = n + 3;
  const ny = n + 3;
  const ddic = (req.dic[1] - req.dic[0]) / n;
  const dta = (req.ta[1] - req.ta[0]) / n;
  const dic0 = req.dic[0] - ddic;
  const ta0 = req.ta[0] - dta;
  const size = nx * ny;
  const fields: Record<IsolineFamily, Float64Array> = {
    pCO2: new Float64Array(size).fill(Number.NaN),
    pH: new Float64Array(size).fill(Number.NaN),
    omegaAragonite: new Float64Array(size).fill(Number.NaN),
    omegaCalcite: new Float64Array(size).fill(Number.NaN),
  };
  let failed = 0;
  let firstError: string | undefined;
  const conditions: Conditions = { ...req.conditions };
  let deadline = performance.now() + 12;

  for (let j = 0; j < ny; j++) {
    const ta = ta0 + j * dta;
    for (let i = 0; i < nx; i++) {
      const dic = dic0 + i * ddic;
      // DIC must be positive for a carbonate system to exist; such nodes are left empty without counting a failure.
      if (!(dic > 0)) continue;
      const k = j * nx + i;
      try {
        const s = fromTADIC(ta, dic, conditions, req.nutrients, req.options);
        fields.pCO2[k] = s.pCO2 > 0 ? Math.log10(s.pCO2) : Number.NaN;
        fields.pH[k] = Number.isFinite(s.pH) ? s.pH : Number.NaN;
        fields.omegaAragonite[k] = s.saturationAragonite > 0 ? Math.log10(s.saturationAragonite) : Number.NaN;
        fields.omegaCalcite[k] = s.saturationCalcite > 0 ? Math.log10(s.saturationCalcite) : Number.NaN;
      } catch (e) {
        failed++;
        if (firstError === undefined) {
          firstError = describeError(e);
          // An unimplemented engine fails everywhere: stop early instead of throwing at every node.
          if (isNotImplemented(firstError)) {
            return { key, nx, ny, dic0, ddic, ta0, dta, fields, failed: size, total: size, firstError };
          }
        }
      }
    }
    if (performance.now() > deadline) {
      await yieldToBrowser();
      if (token.cancelled) return null;
      deadline = performance.now() + 12;
    }
  }
  const grid: FieldGrid = { key, nx, ny, dic0, ddic, ta0, dta, fields, failed, total: size, firstError };
  remember(grid);
  return grid;
}
