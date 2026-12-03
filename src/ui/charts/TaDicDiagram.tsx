/**
 * TA–DIC diagram (Deffeyes 1965 style; x = DIC, y = TA, both µmol/kg) with engine-computed isolines of pCO2, pH and
 * the saturation states of aragonite and calcite, plus overlays (points, labelled paths with arrowheads, process
 * vectors, shaded regions), an exact hover readout (engine.fromTADIC at the cursor), click/keyboard picking and zoom
 * presets.
 *
 * Isolines: engine-evaluated grid (see taDicGrid.ts) contoured with d3-contour (see isolines.ts). Grid nodes where the
 * engine throws are left empty, so isolines simply stop there.
 *
 * Reference: Deffeyes, K. S. (1965). Carbonate equilibria: a graphic and algebraic approach. Limnology and
 * Oceanography, 10, 412–426.
 */
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { scaleLinear } from 'd3-scale';
import { fromTADIC, type Conditions, type EngineOptions, type FastState, type Nutrients } from '../../engine';
import type { Cell } from '../lib/csv';
import { attempt, type Attempt } from '../lib/errors';
import { formatNumber } from '../lib/format';
import { K1K2_INFO, PH_SCALE_LABEL } from '../settings/optionInfo';
import { AxisBottom, AxisVertical, GridLines } from './Axes';
import { ChartFrame, LegendItem } from './ChartFrame';
import { DASH, INK, INK_2 } from './colors';
import type { ChartExportSpec, ExportLegendItem } from './export';
import { extractIsolines, type XY } from './isolines';
import {
  computeGrid,
  familyTransform,
  getCachedGrid,
  gridKey,
  ISOLINE_FAMILIES,
  type FieldGrid,
  type GridRequest,
  type IsolineFamily,
} from './taDicGrid';
import { useElementWidth } from './useElementWidth';

export type { IsolineFamily } from './taDicGrid';

/* ------------------------------------------------------------------ public types */

export interface TaDicPoint {
  /** total alkalinity, µmol/kg */
  ta: number;
  /** dissolved inorganic carbon, µmol/kg */
  dic: number;
}

export interface DiagramPoint extends TaDicPoint {
  id?: string;
  label?: string;
  /** CSS colour (default: primary ink) */
  color?: string;
  shape?: 'circle' | 'square' | 'diamond' | 'triangle';
  /** draw the outline only (e.g. a "ghost" state the water would reach) */
  hollow?: boolean;
  /** marker half-size in px (default 5.5) */
  size?: number;
  /** native tooltip (SVG <title>), e.g. for unlabelled data points */
  title?: string;
}

export interface DiagramPath {
  id?: string;
  points: TaDicPoint[];
  label?: string;
  color?: string;
  dash?: string;
  width?: number;
  /** arrowhead at the last point ('end', default), at the end of every segment ('each'), or none */
  arrows?: 'end' | 'each' | 'none';
  /** draw small dots at the vertices */
  vertices?: boolean;
}

export interface DiagramVector {
  id?: string;
  from: TaDicPoint;
  /** change in TA, µmol/kg */
  dTA: number;
  /** change in DIC, µmol/kg */
  dDIC: number;
  label?: string;
  color?: string;
  dash?: string;
  /** stroke width in px (default 1.75) */
  width?: number;
  /** opacity of the whole vector (default 1) */
  opacity?: number;
  /** native tooltip (SVG <title>) */
  title?: string;
}

/**
 * An infinite straight line through a point, drawn across the visible plot only (e.g. the tangent to the pCO₂
 * isoline through a state, slope s = 1/β). Lines never affect "Fit overlays".
 */
export interface DiagramLine {
  id?: string;
  through: TaDicPoint;
  /** slope dTA/dDIC (dimensionless; ±Infinity for a vertical line) */
  slope: number;
  label?: string;
  color?: string;
  dash?: string;
  /** stroke width in px (default 1.25) */
  width?: number;
  title?: string;
}

export interface DiagramRegion {
  id?: string;
  /** polygon vertices */
  points: TaDicPoint[];
  label?: string;
  color?: string;
  /** fill opacity (default 0.12) */
  opacity?: number;
}

export interface TaDicRange {
  dic: [number, number];
  ta: [number, number];
}

export interface ZoomPreset {
  label: string;
  range: TaDicRange;
}

/** An emphasized isoline, e.g. pCO2 in equilibrium with the atmosphere. */
export interface ReferenceIsoline {
  family: IsolineFamily;
  level: number;
  label: string;
}

export interface TaDicDiagramProps {
  conditions: Conditions;
  nutrients?: Nutrients;
  options: EngineOptions;
  /** default ("home") view; changing it resets the view */
  ranges: TaDicRange;
  /** isoline levels per family (pCO2 µatm, pH on options.pHScale, Ω). Omit to use DEFAULT_ISOLINE_LEVELS. */
  isolines?: Partial<Record<IsolineFamily, number[]>>;
  /** families visible initially (default pCO2, pH, Ω aragonite); users toggle them in the legend */
  initialFamilies?: IsolineFamily[];
  referenceIsolines?: ReferenceIsoline[];
  /** grid cells per axis across the view (default 80) */
  resolution?: number;
  points?: DiagramPoint[];
  paths?: DiagramPath[];
  vectors?: DiagramVector[];
  regions?: DiagramRegion[];
  /** infinite lines clipped to the plot (not used by "Fit overlays") */
  lines?: DiagramLine[];
  /** legend entries for the overlays (shown after the isoline families and included in image exports) */
  overlayLegend?: ExportLegendItem[];
  /** extra note appended to the footnote under the plot */
  note?: ReactNode;
  /** called with (TA, DIC) in µmol/kg when the user clicks the plot or presses Enter on the keyboard cursor */
  onClick?: (ta: number, dic: number) => void;
  zoomPresets?: ZoomPreset[];
  /** total SVG height in px (default 460) */
  height?: number;
  title?: string;
  /** plain-text subtitle; default describes conditions and constants */
  subtitle?: string;
  exportName?: string;
  /** shown under the plot when onClick is set */
  clickHint?: string;
}

/* ------------------------------------------------------------------ styles and defaults */

const fmtLevel = (v: number) => String(Number(v.toPrecision(6)));
const fmtPH = (v: number) => (Number.isInteger(v * 10) ? v.toFixed(1) : fmtLevel(v));

export const ISOLINE_STYLE: Record<IsolineFamily, { name: string; color: string; dash: string; label: (v: number) => string }> = {
  pCO2: { name: 'pCO₂ (µatm)', color: 'var(--series-1)', dash: DASH.solid, label: (v) => `${fmtLevel(v)} µatm` },
  pH: { name: 'pH', color: 'var(--series-2)', dash: DASH.dashed, label: (v) => `pH ${fmtPH(v)}` },
  omegaAragonite: { name: 'Ω aragonite', color: 'var(--series-3)', dash: DASH.dotted, label: (v) => `Ωar ${fmtLevel(v)}` },
  omegaCalcite: { name: 'Ω calcite', color: 'var(--series-3)', dash: DASH.dashDot, label: (v) => `Ωca ${fmtLevel(v)}` },
};

export const DEFAULT_ISOLINE_LEVELS: Record<IsolineFamily, number[]> = {
  pCO2: [100, 200, 300, 400, 500, 600, 800, 1000, 1500, 2000, 3000, 5000],
  pH: [6.6, 6.8, 7.0, 7.2, 7.4, 7.6, 7.8, 8.0, 8.2, 8.4, 8.6, 8.8],
  omegaAragonite: [0.5, 1, 1.5, 2, 3, 4, 5, 6],
  omegaCalcite: [0.5, 1, 2, 3, 4, 6, 8],
};

const DEFAULT_VISIBLE: IsolineFamily[] = ['pCO2', 'pH', 'omegaAragonite'];

export const DEFAULT_ZOOM_PRESETS: ZoomPreset[] = [
  { label: 'Open ocean', range: { dic: [1800, 2400], ta: [2150, 2550] } },
  { label: 'Coastal', range: { dic: [1200, 2800], ta: [1400, 3000] } },
  { label: 'Estuarine', range: { dic: [0, 3200], ta: [0, 3200] } },
];

const M = { top: 10, right: 18, bottom: 46, left: 66 };
const EMPTY_NUTRIENTS: Nutrients = {};

/* ------------------------------------------------------------------ geometry helpers */

interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

function pathD(points: XY[]): string {
  let s = '';
  for (let i = 0; i < points.length; i++) {
    const [px, py] = points[i];
    if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    s += `${s ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`;
  }
  return s;
}

/** Arrowhead triangle with its tip at (x2, y2), pointing from (x1, y1). */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, size = 8): string {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const spread = 0.42;
  const p1x = x2 - size * Math.cos(a - spread);
  const p1y = y2 - size * Math.sin(a - spread);
  const p2x = x2 - size * Math.cos(a + spread);
  const p2y = y2 - size * Math.sin(a + spread);
  return `${x2.toFixed(1)},${y2.toFixed(1)} ${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)}`;
}

/** Shorten the end of a segment so a stroke does not poke through its arrowhead. */
function trimEnd(x1: number, y1: number, x2: number, y2: number, by: number): [number, number] {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len <= by) return [x1, y1];
  return [x2 - ((x2 - x1) / len) * by, y2 - ((y2 - y1) / len) * by];
}

interface PlacedLabel {
  x: number;
  y: number;
  angle: number;
}

const FRACTIONS: Record<IsolineFamily, number[]> = {
  pCO2: [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74, 0.18, 0.82],
  pH: [0.3, 0.22, 0.38, 0.14, 0.46, 0.54, 0.62, 0.7, 0.78],
  omegaAragonite: [0.72, 0.8, 0.64, 0.88, 0.56, 0.48, 0.4, 0.3, 0.2],
  omegaCalcite: [0.86, 0.78, 0.92, 0.7, 0.62, 0.52, 0.42, 0.32, 0.22],
};

/** Place one inline label along the longest piece of an isoline, avoiding already placed labels and the plot edge. */
function placeLabel(lines: XY[][], text: string, w: number, h: number, placed: Box[], fractions: number[]): PlacedLabel | null {
  const tw = text.length * 5.9 + 8;
  const th = 13;
  let best: XY[] | null = null;
  let bestLen = 0;
  for (const l of lines) {
    let len = 0;
    for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
    if (len > bestLen) {
      bestLen = len;
      best = l;
    }
  }
  if (!best || bestLen < tw + 16) return null;
  const cum: number[] = [0];
  for (let i = 1; i < best.length; i++) cum.push(cum[i - 1] + Math.hypot(best[i][0] - best[i - 1][0], best[i][1] - best[i - 1][1]));
  const total = cum[cum.length - 1];
  const at = (d: number): XY => {
    const dd = Math.max(0, Math.min(total, d));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < dd) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const t = (dd - cum[i - 1]) / seg;
    return [best![i - 1][0] + t * (best![i][0] - best![i - 1][0]), best![i - 1][1] + t * (best![i][1] - best![i - 1][1])];
  };
  for (const f of fractions) {
    const d = f * total;
    const [px, py] = at(d);
    const [ax, ay] = at(d - 10);
    const [bx, by] = at(d + 10);
    let angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    if (angle > 90) angle -= 180;
    if (angle < -90) angle += 180;
    const rad = (angle * Math.PI) / 180;
    const hw = (Math.abs(Math.cos(rad)) * tw + Math.abs(Math.sin(rad)) * th) / 2;
    const hh = (Math.abs(Math.sin(rad)) * tw + Math.abs(Math.cos(rad)) * th) / 2;
    const b: Box = { x0: px - hw, y0: py - hh, x1: px + hw, y1: py + hh };
    if (b.x0 < 3 || b.y0 < 3 || b.x1 > w - 3 || b.y1 > h - 3) continue;
    if (placed.some((o) => overlaps(o, b))) continue;
    placed.push(b);
    return { x: px, y: py, angle };
  }
  return null;
}

const sameRange = (a: TaDicRange, b: TaDicRange) =>
  a.dic[0] === b.dic[0] && a.dic[1] === b.dic[1] && a.ta[0] === b.ta[0] && a.ta[1] === b.ta[1];

/** Bounding range of all overlays, padded and rounded outward to 10 µmol/kg. */
export function fitRange(points: TaDicPoint[], pad = 0.15, minSpan = 200): TaDicRange | null {
  const ok = points.filter((p) => Number.isFinite(p.ta) && Number.isFinite(p.dic));
  if (ok.length === 0) return null;
  const span = (lo: number, hi: number): [number, number] => {
    const c = (hi + lo) / 2;
    const s = Math.max(minSpan, (hi - lo) * (1 + 2 * pad));
    return [Math.floor((c - s / 2) / 10) * 10, Math.ceil((c + s / 2) / 10) * 10];
  };
  const dics = ok.map((p) => p.dic);
  const tas = ok.map((p) => p.ta);
  return { dic: span(Math.min(...dics), Math.max(...dics)), ta: span(Math.min(...tas), Math.max(...tas)) };
}

/**
 * The part of the infinite line through `through` with slope dTA/dDIC that lies inside `view` (Liang–Barsky
 * clipping in data coordinates), ordered by increasing DIC (or TA for a vertical line); null if it misses the view.
 */
export function clipLineToRange(through: TaDicPoint, slope: number, view: TaDicRange): [TaDicPoint, TaDicPoint] | null {
  if (!Number.isFinite(through.dic) || !Number.isFinite(through.ta) || Number.isNaN(slope)) return null;
  // direction (dx, dy) in (DIC, TA)
  const vertical = !Number.isFinite(slope);
  const dx = vertical ? 0 : 1;
  const dy = vertical ? 1 : slope;
  let t0 = -Infinity;
  let t1 = Infinity;
  const clip = (p: number, q: number): boolean => {
    // p·t ≤ q
    if (p === 0) return q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t0) t0 = r;
    } else if (r < t1) t1 = r;
    return t0 <= t1;
  };
  const ok =
    clip(-dx, through.dic - view.dic[0]) &&
    clip(dx, view.dic[1] - through.dic) &&
    clip(-dy, through.ta - view.ta[0]) &&
    clip(dy, view.ta[1] - through.ta);
  if (!ok || !Number.isFinite(t0) || !Number.isFinite(t1) || t1 - t0 <= 0) return null;
  return [
    { dic: through.dic + t0 * dx, ta: through.ta + t0 * dy },
    { dic: through.dic + t1 * dx, ta: through.ta + t1 * dy },
  ];
}

/* ------------------------------------------------------------------ component */

interface IsolineData {
  family: IsolineFamily;
  level: number;
  label: string;
  emphasized: boolean;
  reference: boolean;
  /** polylines in data coordinates [DIC, TA] */
  lines: XY[][];
}

export function TaDicDiagram({
  conditions,
  nutrients = EMPTY_NUTRIENTS,
  options,
  ranges,
  isolines,
  initialFamilies,
  referenceIsolines,
  resolution = 80,
  points = [],
  paths = [],
  vectors = [],
  regions = [],
  lines = [],
  overlayLegend = [],
  note,
  onClick,
  zoomPresets = DEFAULT_ZOOM_PRESETS,
  height = 460,
  title = 'TA–DIC diagram',
  subtitle,
  exportName = 'ta-dic-diagram',
  clickHint,
}: TaDicDiagramProps) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const width = useElementWidth(bodyRef, 720);
  const uid = useId().replace(/[^\w-]/g, '');
  const clipId = `tadic-clip-${uid}`;

  // View (zoom) state; resets when the caller's default ranges change.
  const rangesKey = JSON.stringify(ranges);
  const [view, setView] = useState<TaDicRange>(ranges);
  const [prevRangesKey, setPrevRangesKey] = useState(rangesKey);
  if (prevRangesKey !== rangesKey) {
    setPrevRangesKey(rangesKey);
    setView(ranges);
  }

  // Props such as `isolines` are often inline objects; memoize on their content, not their identity.
  const levelsKey = JSON.stringify(isolines ?? null);
  const levels = useMemo(() => {
    const parsed = JSON.parse(levelsKey) as Partial<Record<IsolineFamily, number[]>> | null;
    const out = {} as Record<IsolineFamily, number[]>;
    for (const f of ISOLINE_FAMILIES) out[f] = parsed ? (parsed[f] ?? []) : DEFAULT_ISOLINE_LEVELS[f];
    return out;
  }, [levelsKey]);
  const refsKey = JSON.stringify(referenceIsolines ?? []);

  const availableFamilies = ISOLINE_FAMILIES.filter((f) => levels[f].length > 0);
  const [visible, setVisible] = useState<Set<IsolineFamily>>(() => new Set(initialFamilies ?? DEFAULT_VISIBLE));
  const toggleFamily = (f: IsolineFamily) =>
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const cond: Required<Conditions> = {
    temperature: conditions.temperature,
    salinity: conditions.salinity,
    pressure: conditions.pressure ?? 0,
  };
  const request: GridRequest = { conditions: cond, nutrients, options, dic: view.dic, ta: view.ta, resolution };
  const key = gridKey(request);
  // The request object changes identity every render; keep the first one seen for each content key.
  const stableRequest = useMemo(() => request, [key]); // deps by content (key), not identity
  const conditionsValid = [cond.temperature, cond.salinity, cond.pressure].every(Number.isFinite);

  const [grid, setGrid] = useState<FieldGrid | null>(() => getCachedGrid(key) ?? null);
  const [computing, setComputing] = useState(false);

  useEffect(() => {
    if (!conditionsValid) return;
    const cached = getCachedGrid(key);
    if (cached) {
      setGrid(cached);
      setComputing(false);
      return;
    }
    const token = { cancelled: false };
    setComputing(true);
    const timer = window.setTimeout(() => {
      computeGrid(stableRequest, token).then(
        (g) => {
          if (!token.cancelled && g) {
            setGrid(g);
            setComputing(false);
          }
        },
        () => {
          if (!token.cancelled) setComputing(false);
        },
      );
    }, 90);
    return () => {
      token.cancelled = true;
      window.clearTimeout(timer);
    };
  }, [key, stableRequest, conditionsValid]);

  const gridIsCurrent = grid?.key === key;

  // Isolines in data coordinates (independent of pixel scales).
  const isolineData = useMemo<IsolineData[]>(() => {
    if (!grid) return [];
    const toData = (p: XY): XY => [grid.dic0 + (p[0] - 0.5) * grid.ddic, grid.ta0 + (p[1] - 0.5) * grid.dta];
    const out: IsolineData[] = [];
    const build = (family: IsolineFamily, level: number, label: string, emphasized: boolean, reference: boolean) => {
      const t = familyTransform(family)(level);
      if (!Number.isFinite(t)) return;
      const polys = extractIsolines(grid.fields[family], grid.nx, grid.ny, t);
      if (polys.length === 0) return;
      out.push({ family, level, label, emphasized, reference, lines: polys.map((pl) => pl.points.map(toData)) });
    };
    for (const family of ISOLINE_FAMILIES) {
      for (const level of levels[family]) {
        const omegaOne = (family === 'omegaAragonite' || family === 'omegaCalcite') && level === 1;
        build(family, level, ISOLINE_STYLE[family].label(level), omegaOne, false);
      }
    }
    for (const r of JSON.parse(refsKey) as ReferenceIsoline[]) build(r.family, r.level, r.label, true, true);
    return out;
  }, [grid, levels, refsKey]);

  const plotW = Math.max(60, width - M.left - M.right);
  const plotH = Math.max(60, height - M.top - M.bottom);
  const x = useMemo(() => scaleLinear().domain(view.dic).range([0, plotW]), [view.dic, plotW]);
  const y = useMemo(() => scaleLinear().domain(view.ta).range([plotH, 0]), [view.ta, plotH]);
  const xTicks = x.ticks(Math.max(3, Math.round(plotW / 90)));
  const yTicks = y.ticks(Math.max(3, Math.round(plotH / 60)));

  const pointsKey = JSON.stringify(points.map((p) => [p.dic, p.ta, p.label ?? '']));

  const renderedIsolines = useMemo(() => {
    const placed: Box[] = [];
    // Keep labels off the overlay points and their labels.
    for (const p of JSON.parse(pointsKey) as [number, number, string][]) {
      const px = x(p[0]);
      const py = y(p[1]);
      placed.push({ x0: px - 9, y0: py - 9, x1: px + 12 + p[2].length * 6.5, y1: py + 9 });
    }
    const items: { iso: IsolineData; d: string; label: PlacedLabel | null }[] = [];
    // References first so they get the best label positions.
    const ordered = [...isolineData].sort((a, b) => Number(b.reference) - Number(a.reference));
    for (const iso of ordered) {
      if (!iso.reference && !visible.has(iso.family)) continue;
      const px = iso.lines.map((l) => l.map(([d, t]) => [x(d), y(t)] as XY));
      const d = px.map(pathD).join('');
      if (!d) continue;
      const label = placeLabel(px, iso.label, plotW, plotH, placed, FRACTIONS[iso.family]);
      items.push({ iso, d, label });
    }
    return items;
  }, [isolineData, visible, x, y, plotW, plotH, pointsKey]);

  /* ---------- hover / keyboard cursor and exact readout ---------- */
  const [cursor, setCursor] = useState<{ px: number; py: number } | null>(null);
  const [focused, setFocused] = useState(false);
  const readout = useMemo<{ ta: number; dic: number; r: Attempt<FastState> } | null>(() => {
    if (!cursor) return null;
    const dic = x.invert(cursor.px);
    const ta = y.invert(cursor.py);
    // `key` covers conditions, nutrients and options (by content).
    return { ta, dic, r: attempt(() => fromTADIC(ta, dic, cond, nutrients, options)) };
  }, [cursor, x, y, key]);

  const toPlot = (e: MouseEvent<SVGRectElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {
      px: Math.max(0, Math.min(plotW, e.clientX - r.left)),
      py: Math.max(0, Math.min(plotH, e.clientY - r.top)),
    };
  };

  const onKeyDown = (e: KeyboardEvent<SVGRectElement>) => {
    const c = cursor ?? { px: plotW / 2, py: plotH / 2 };
    const step = e.shiftKey ? 0.1 : 0.01;
    let next = c;
    if (e.key === 'ArrowLeft') next = { ...c, px: Math.max(0, c.px - plotW * step) };
    else if (e.key === 'ArrowRight') next = { ...c, px: Math.min(plotW, c.px + plotW * step) };
    else if (e.key === 'ArrowUp') next = { ...c, py: Math.max(0, c.py - plotH * step) };
    else if (e.key === 'ArrowDown') next = { ...c, py: Math.min(plotH, c.py + plotH * step) };
    else if ((e.key === 'Enter' || e.key === ' ') && onClick) {
      e.preventDefault();
      onClick(y.invert(c.py), x.invert(c.px));
      return;
    } else if (e.key === 'Escape') {
      setCursor(null);
      return;
    } else return;
    e.preventDefault();
    setCursor(next);
  };

  /* ---------- overlays in pixels ---------- */
  const allOverlayPoints: TaDicPoint[] = [
    ...points,
    ...paths.flatMap((p) => p.points),
    ...vectors.flatMap((v) => [v.from, { ta: v.from.ta + v.dTA, dic: v.from.dic + v.dDIC }]),
    ...regions.flatMap((r) => r.points),
  ];
  const fitted = fitRange(allOverlayPoints);

  /* ---------- legend / export ---------- */
  const scaleName = PH_SCALE_LABEL[options.pHScale];
  const defaultSubtitle = `T ${formatNumber(cond.temperature, { sig: 6 })} °C, S ${formatNumber(cond.salinity, { sig: 6 })}, P ${formatNumber(cond.pressure, { sig: 6 })} dbar; K1, K2: ${K1K2_INFO[options.k1k2].short}; pH on the ${scaleName}`;
  const subtitleText = subtitle ?? defaultSubtitle;

  const familyLabel = (f: IsolineFamily) => (f === 'pH' ? `pH (${scaleName})` : ISOLINE_STYLE[f].name);
  const references = JSON.parse(refsKey) as ReferenceIsoline[];

  const legendItems: ExportLegendItem[] = [
    ...availableFamilies
      .filter((f) => visible.has(f))
      .map((f) => ({ label: familyLabel(f), color: ISOLINE_STYLE[f].color, dash: ISOLINE_STYLE[f].dash, kind: 'line' as const })),
    ...references.map((r) => ({ label: r.label, color: ISOLINE_STYLE[r.family].color, kind: 'line' as const })),
    ...overlayLegend,
  ];

  const clippedLines = lines.map((l) => ({ line: l, seg: clipLineToRange(l.through, l.slope, view) }));

  const getExportSpec = (): ChartExportSpec | null =>
    svgRef.current ? { svg: svgRef.current, title, subtitle: subtitleText, legend: legendItems } : null;

  const getCsv = (): Cell[][] => {
    const meta: Cell[] = [cond.temperature, cond.salinity, cond.pressure, options.pHScale, options.k1k2];
    const rows: Cell[][] = [
      ['kind', 'name', 'level', 'line', 'DIC_umol_kg', 'TA_umol_kg', 'T_C', 'S', 'P_dbar', 'pH_scale', 'k1k2'],
    ];
    for (const iso of isolineData) {
      if (!iso.reference && !visible.has(iso.family)) continue;
      iso.lines.forEach((l, li) => {
        for (const [d, t] of l) rows.push([iso.reference ? 'reference_isoline' : 'isoline', iso.family, iso.level, li + 1, d, t, ...meta]);
      });
    }
    points.forEach((p, i) => rows.push(['point', p.label ?? p.id ?? `point ${i + 1}`, null, null, p.dic, p.ta, ...meta]));
    paths.forEach((p, i) =>
      p.points.forEach((pt) => rows.push(['path', p.label ?? p.id ?? `path ${i + 1}`, null, i + 1, pt.dic, pt.ta, ...meta])),
    );
    vectors.forEach((v, i) => {
      const name = v.label ?? v.id ?? `vector ${i + 1}`;
      rows.push(['vector_start', name, null, i + 1, v.from.dic, v.from.ta, ...meta]);
      rows.push(['vector_end', name, null, i + 1, v.from.dic + v.dDIC, v.from.ta + v.dTA, ...meta]);
    });
    regions.forEach((r, i) =>
      r.points.forEach((pt) => rows.push(['region', r.label ?? r.id ?? `region ${i + 1}`, null, i + 1, pt.dic, pt.ta, ...meta])),
    );
    // lines: the visible segment; the "level" column holds the slope dTA/dDIC
    clippedLines.forEach(({ line, seg }, i) => {
      if (!seg) return;
      const name = line.label ?? line.id ?? `line ${i + 1}`;
      rows.push(['line_start', name, line.slope, i + 1, seg[0].dic, seg[0].ta, ...meta]);
      rows.push(['line_end', name, line.slope, i + 1, seg[1].dic, seg[1].ta, ...meta]);
    });
    return rows;
  };

  const allFailed = gridIsCurrent && grid && grid.failed >= grid.total;
  const someFailed = gridIsCurrent && grid && grid.failed > 0 && !allFailed;

  const toolbar = (
    <div className="tadic__zoom" role="group" aria-label="Diagram view">
      <span className="tadic__zoom-label">View</span>
      <button type="button" className="btn btn--small" aria-pressed={sameRange(view, ranges)} onClick={() => setView(ranges)}>
        Default
      </button>
      {zoomPresets.map((z) => (
        <button
          key={z.label}
          type="button"
          className="btn btn--small"
          aria-pressed={sameRange(view, z.range)}
          onClick={() => setView(z.range)}
        >
          {z.label}
        </button>
      ))}
      <button
        type="button"
        className="btn btn--small"
        disabled={!fitted}
        aria-pressed={fitted ? sameRange(view, fitted) : false}
        onClick={() => fitted && setView(fitted)}
      >
        Fit overlays
      </button>
      <span className="tadic__status" aria-live="polite">
        {computing ? 'Computing isolines…' : ''}
      </span>
    </div>
  );

  const legend = (
    <div className="legend" aria-label="Isolines">
      {availableFamilies.map((f) => (
        <LegendItem
          key={f}
          label={familyLabel(f)}
          color={ISOLINE_STYLE[f].color}
          dash={ISOLINE_STYLE[f].dash}
          width={1.6}
          active={visible.has(f)}
          onToggle={() => toggleFamily(f)}
        />
      ))}
      {references.map((r) => (
        <LegendItem key={`${r.family}-${r.level}`} label={r.label} color={ISOLINE_STYLE[r.family].color} width={2.4} />
      ))}
      {overlayLegend.map((o, i) => (
        <LegendItem key={`ov-${i}-${o.label}`} label={o.label} color={o.color} dash={o.dash} kind={o.kind} width={2} />
      ))}
    </div>
  );

  const readoutLeft = cursor ? cursor.px > plotW * 0.55 : false;

  return (
    <ChartFrame
      title={title}
      subtitle={subtitleText}
      exportName={exportName}
      getExportSpec={getExportSpec}
      getCsv={getCsv}
      toolbar={toolbar}
      legend={legend}
      className="tadic"
      footnote={
        <>
          {allFailed ? (
            <span className="chart__problem">Isolines unavailable: {grid?.firstError ?? 'the engine returned no values.'}</span>
          ) : someFailed ? (
            <span>
              The engine found no solution at {grid?.failed} of {grid?.total} grid nodes; isolines are omitted there
              {grid?.firstError ? ` (${grid.firstError})` : ''}.
            </span>
          ) : null}{' '}
          <span>
            Isolines interpolated on a {resolution} × {resolution} engine grid; the cursor readout is computed exactly.
            {onClick ? ` ${clickHint ?? 'Click the diagram (or press Enter on the keyboard cursor) to pick a TA and DIC.'}` : ''}
          </span>
          {note ? <> {note}</> : null}
        </>
      }
    >
      <div ref={bodyRef} className="chart__body">
        <svg
          ref={svgRef}
          className="chart__svg"
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label={`${title}. ${subtitleText}`}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={0} y={0} width={plotW} height={plotH} />
            </clipPath>
          </defs>
          <g transform={`translate(${M.left},${M.top})`}>
            <GridLines x={x} y={y} xTicks={xTicks} yTicks={yTicks} width={plotW} height={plotH} />
            <g clipPath={`url(#${clipId})`}>
              {regions.map((r, i) => {
                const pts = r.points.map((p) => `${x(p.dic).toFixed(1)},${y(p.ta).toFixed(1)}`).join(' ');
                return <polygon key={r.id ?? `r${i}`} points={pts} style={{ fill: r.color ?? INK_2, fillOpacity: r.opacity ?? 0.12 }} />;
              })}
              <g className={`tadic__isolines${gridIsCurrent ? '' : ' is-stale'}`}>
                {renderedIsolines.map(({ iso, d }) => (
                  <path
                    key={`${iso.reference ? 'ref' : iso.family}-${iso.level}`}
                    d={d}
                    className="tadic__isoline"
                    style={{
                      stroke: ISOLINE_STYLE[iso.family].color,
                      strokeDasharray: iso.reference ? undefined : ISOLINE_STYLE[iso.family].dash || undefined,
                      strokeWidth: iso.reference ? 2.4 : iso.emphasized ? 2 : iso.family === 'omegaAragonite' ? 1.5 : 1.25,
                    }}
                  />
                ))}
                {renderedIsolines.map(({ iso, label }) =>
                  label ? (
                    <text
                      key={`lbl-${iso.reference ? 'ref' : iso.family}-${iso.level}`}
                      className={`tadic__isolabel${iso.reference ? ' is-reference' : ''}`}
                      transform={`translate(${label.x.toFixed(1)},${label.y.toFixed(1)}) rotate(${label.angle.toFixed(1)})`}
                      textAnchor="middle"
                      dy="0.34em"
                    >
                      {iso.label}
                    </text>
                  ) : null,
                )}
              </g>
              {clippedLines.map(({ line, seg }, i) => {
                if (!seg) return null;
                const x1 = x(seg[0].dic);
                const y1 = y(seg[0].ta);
                const x2 = x(seg[1].dic);
                const y2 = y(seg[1].ta);
                const color = line.color ?? INK_2;
                // label inside the plot near the upper/right end of the visible segment
                const len = Math.hypot(x2 - x1, y2 - y1);
                const ux = len > 0 ? (x2 - x1) / len : 1;
                const uy = len > 0 ? (y2 - y1) / len : 0;
                const lx = x2 - ux * 8;
                const ly = y2 - uy * 8;
                let angle = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
                if (angle > 90) angle -= 180;
                if (angle < -90) angle += 180;
                return (
                  <g key={line.id ?? `ln${i}`} className="tadic__line">
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      style={{ stroke: color, strokeWidth: line.width ?? 1.25, strokeDasharray: line.dash || undefined }}
                      strokeLinecap="round"
                    >
                      {line.title ? <title>{line.title}</title> : null}
                    </line>
                    {line.label && len > 60 ? (
                      <text
                        className="chart__halo tadic__linelabel"
                        transform={`translate(${lx.toFixed(1)},${ly.toFixed(1)}) rotate(${angle.toFixed(1)})`}
                        textAnchor="end"
                        dy="-0.45em"
                        style={{ fill: color, fontSize: 10.5 }}
                      >
                        {line.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {regions.map((r, i) => {
                if (!r.label || r.points.length === 0) return null;
                const cx = r.points.reduce((s, p) => s + x(p.dic), 0) / r.points.length;
                const cy = r.points.reduce((s, p) => s + y(p.ta), 0) / r.points.length;
                return (
                  <text key={`rl${i}`} className="chart__halo chart__mutedtext" x={cx} y={cy} textAnchor="middle">
                    {r.label}
                  </text>
                );
              })}
              {paths.map((p, i) => {
                const px = p.points.map((pt) => [x(pt.dic), y(pt.ta)] as XY);
                if (px.length < 2) return null;
                const color = p.color ?? INK;
                const mode = p.arrows ?? 'end';
                const strokeW = p.width ?? 2;
                const heads: string[] = [];
                const segs: XY[] = [];
                for (let k = 1; k < px.length; k++) {
                  const [x1, y1] = px[k - 1];
                  const [x2, y2] = px[k];
                  const isHead = mode === 'each' || (mode === 'end' && k === px.length - 1);
                  const long = Math.hypot(x2 - x1, y2 - y1) > 9;
                  if (isHead && long) {
                    heads.push(arrowHead(x1, y1, x2, y2, 8));
                    if (k === 1) segs.push([x1, y1]);
                    segs.push(trimEnd(x1, y1, x2, y2, 6));
                    if (k < px.length - 1) segs.push([x2, y2]);
                  } else {
                    if (k === 1) segs.push([x1, y1]);
                    segs.push([x2, y2]);
                  }
                }
                const last = px[px.length - 1];
                return (
                  <g key={p.id ?? `p${i}`} className="tadic__path">
                    <path
                      d={pathD(segs)}
                      style={{ stroke: color, strokeWidth: strokeW, strokeDasharray: p.dash || undefined, fill: 'none' }}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {heads.map((h, k) => (
                      <polygon key={k} points={h} style={{ fill: color }} />
                    ))}
                    {p.vertices
                      ? px.map(([vx, vy], k) => <circle key={`v${k}`} cx={vx} cy={vy} r={2.5} style={{ fill: color }} />)
                      : null}
                    {p.label ? (
                      <text className="chart__halo tadic__pathlabel" x={last[0] + 8} y={last[1] - 8}>
                        {p.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {vectors.map((v, i) => {
                const x1 = x(v.from.dic);
                const y1 = y(v.from.ta);
                const x2 = x(v.from.dic + v.dDIC);
                const y2 = y(v.from.ta + v.dTA);
                const color = v.color ?? INK_2;
                const len = Math.hypot(x2 - x1, y2 - y1);
                const [lx, ly] = len > 9 ? trimEnd(x1, y1, x2, y2, 6) : [x2, y2];
                const ux = len > 0 ? (x2 - x1) / len : 1;
                const uy = len > 0 ? (y2 - y1) / len : 0;
                const sw = v.width ?? 1.75;
                return (
                  <g key={v.id ?? `v${i}`} className="tadic__vector" style={v.opacity != null ? { opacity: v.opacity } : undefined}>
                    {v.title ? <title>{v.title}</title> : null}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={lx}
                      y2={ly}
                      style={{ stroke: color, strokeWidth: sw, strokeDasharray: v.dash || undefined }}
                      strokeLinecap="round"
                    />
                    {len > 9 ? <polygon points={arrowHead(x1, y1, x2, y2, 7.5 + Math.max(0, sw - 1.75) * 1.5)} style={{ fill: color }} /> : null}
                    {v.label ? (
                      <text
                        className="chart__halo tadic__vectorlabel"
                        x={x2 + ux * 6}
                        y={y2 + uy * 6}
                        dy="0.34em"
                        textAnchor={ux < -0.3 ? 'end' : ux > 0.3 ? 'start' : 'middle'}
                      >
                        {v.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
              {points.map((p, i) => {
                const px = x(p.dic);
                const py = y(p.ta);
                if (!Number.isFinite(px) || !Number.isFinite(py)) return null;
                const color = p.color ?? INK;
                const ring = p.hollow
                  ? { fill: 'var(--chart-surface)', stroke: color, strokeWidth: 2 }
                  : { fill: color, stroke: 'var(--chart-surface)', strokeWidth: 2 };
                const shape = p.shape ?? 'circle';
                const r = p.size ?? 5.5;
                const flip = px > plotW - 90;
                return (
                  <g key={p.id ?? `pt${i}`} className="tadic__point">
                    {p.title ? <title>{p.title}</title> : null}
                    {shape === 'square' ? (
                      <rect x={px - r * 0.91} y={py - r * 0.91} width={r * 1.82} height={r * 1.82} rx={1.5} style={ring} />
                    ) : shape === 'diamond' ? (
                      <polygon
                        points={`${px},${py - r * 1.18} ${px + r * 1.18},${py} ${px},${py + r * 1.18} ${px - r * 1.18},${py}`}
                        style={ring}
                      />
                    ) : shape === 'triangle' ? (
                      <polygon
                        points={`${px},${py - r * 1.2} ${px + r * 1.1},${py + r * 0.75} ${px - r * 1.1},${py + r * 0.75}`}
                        style={ring}
                      />
                    ) : (
                      <circle cx={px} cy={py} r={r} style={ring} />
                    )}
                    {p.label ? (
                      <text
                        className="chart__halo tadic__pointlabel"
                        x={flip ? px - 10 : px + 10}
                        y={py}
                        dy="0.34em"
                        textAnchor={flip ? 'end' : 'start'}
                      >
                        {p.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
            <AxisBottom scale={x} ticks={xTicks} height={plotH} label="DIC (µmol kg⁻¹)" />
            <AxisVertical scale={y} ticks={yTicks} label="TA (µmol kg⁻¹)" labelOffset={52} />
            {cursor ? (
              <g className="tadic__crosshair" data-export="exclude" aria-hidden="true">
                <line x1={cursor.px} x2={cursor.px} y1={0} y2={plotH} />
                <line x1={0} x2={plotW} y1={cursor.py} y2={cursor.py} />
              </g>
            ) : null}
            <rect
              className={`tadic__hit${focused ? ' is-focused' : ''}`}
              data-export="exclude"
              x={0}
              y={0}
              width={plotW}
              height={plotH}
              tabIndex={0}
              role="button"
              aria-label={
                onClick
                  ? 'Diagram cursor. Arrow keys move it, Shift moves faster, Enter picks this TA and DIC.'
                  : 'Diagram cursor. Arrow keys move it and the readout shows the chemistry at the cursor.'
              }
              style={{ cursor: onClick ? 'crosshair' : 'default' }}
              onPointerMove={(e) => setCursor(toPlot(e))}
              onPointerLeave={() => {
                if (!focused) setCursor(null);
              }}
              onClick={(e) => {
                if (!onClick) return;
                const p = toPlot(e);
                onClick(y.invert(p.py), x.invert(p.px));
              }}
              onFocus={(e) => {
                // Only keyboard focus pins the cursor; a mouse click should not leave the crosshair behind.
                let keyboard = true;
                try {
                  keyboard = e.currentTarget.matches(':focus-visible');
                } catch {
                  // selector unsupported: treat as keyboard focus
                }
                if (!keyboard) return;
                setFocused(true);
                setCursor((c) => c ?? { px: plotW / 2, py: plotH / 2 });
              }}
              onBlur={() => {
                setFocused(false);
                setCursor(null);
              }}
              onKeyDown={onKeyDown}
            />
          </g>
        </svg>
        {readout ? (
          <div
            className={`tadic__readout${readoutLeft ? ' is-left' : ''}`}
            style={readoutLeft ? { left: M.left + 8, top: M.top + 8 } : { right: M.right + 8, top: M.top + 8 }}
            aria-live={focused ? 'polite' : 'off'}
          >
            <Readout readout={readout} scaleName={scaleName} />
          </div>
        ) : null}
      </div>
    </ChartFrame>
  );
}

function Readout({ readout, scaleName }: { readout: { ta: number; dic: number; r: Attempt<FastState> }; scaleName: string }) {
  const { ta, dic, r } = readout;
  return (
    <table className="readout-table">
      <tbody>
        <tr>
          <th scope="row">TA</th>
          <td className="n">{formatNumber(ta, { decimals: 1 })}</td>
          <td className="unit">µmol/kg</td>
        </tr>
        <tr>
          <th scope="row">DIC</th>
          <td className="n">{formatNumber(dic, { decimals: 1 })}</td>
          <td className="unit">µmol/kg</td>
        </tr>
        {r.ok ? (
          <>
            <tr>
              <th scope="row">pH</th>
              <td className="n">{formatNumber(r.value.pH, { decimals: 4 })}</td>
              <td className="unit">{scaleName}</td>
            </tr>
            <tr>
              <th scope="row">pCO₂</th>
              <td className="n">{formatNumber(r.value.pCO2, { decimals: 1 })}</td>
              <td className="unit">µatm</td>
            </tr>
            <tr>
              <th scope="row">Ω aragonite</th>
              <td className="n">{formatNumber(r.value.saturationAragonite, { decimals: 3 })}</td>
              <td className="unit" />
            </tr>
            <tr>
              <th scope="row">Ω calcite</th>
              <td className="n">{formatNumber(r.value.saturationCalcite, { decimals: 3 })}</td>
              <td className="unit" />
            </tr>
          </>
        ) : (
          <tr>
            <td colSpan={3} className="readout-table__error">
              Engine: {r.error}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );
}
