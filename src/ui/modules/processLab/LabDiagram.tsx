/**
 * Main TA–DIC view of the lab bench: isolines at the CURRENT water's T, S and nutrients (engine grid), the starting
 * point, the path of applied steps with arrows, the current point, the "ghost" point where the water would end after
 * full re-equilibration with the air (dashed arrow), preview vectors of the processes in view (at their extents),
 * and the pCO₂-neutral line through the current state (slope s = 1/β; also the committed-neutral slope at the
 * air-equilibrated state when it differs).
 */
import { useState } from 'react';
import type { EngineOptions, Nutrients } from '../../../engine';
import { engineNutrients } from '../../../processes';
import { DASH, TaDicDiagram, fitRange, type DiagramPath, type DiagramPoint, type DiagramVector, type TaDicRange } from '../../charts';
import type { DiagramLine } from '../../charts/TaDicDiagram';
import type { ExportLegendItem } from '../../charts';
import { formatNumber } from '../../lib/format';
import type { EquilibriumInfo, LabRun, LabStep } from './logic/lab';
import { shortCardLabel, type CardSettings } from './logic/palette';
import type { CardView } from './Palette';

const INK = 'var(--chart-ink)';
const INK_2 = 'var(--chart-ink-2)';
const AIR = 'var(--series-1)';
const ACCENT = 'var(--accent)';

function roundedView(points: { ta: number; dic: number }[]): TaDicRange | null {
  const r = fitRange(points, 0.35, 300);
  if (!r) return null;
  const r50 = (v: number, f: (x: number) => number) => f(v / 50) * 50;
  return {
    dic: [Math.max(0, r50(r.dic[0], Math.floor)), r50(r.dic[1], Math.ceil)],
    ta: [r50(r.ta[0], Math.floor), r50(r.ta[1], Math.ceil)],
  };
}

function inside(v: TaDicRange, p: { ta: number; dic: number }, margin = 0.06): boolean {
  const mx = (v.dic[1] - v.dic[0]) * margin;
  const my = (v.ta[1] - v.ta[0]) * margin;
  return p.dic >= v.dic[0] + mx && p.dic <= v.dic[1] - mx && p.ta >= v.ta[0] + my && p.ta <= v.ta[1] - my;
}

const same = (a: TaDicRange, b: TaDicRange) => a.dic[0] === b.dic[0] && a.dic[1] === b.dic[1] && a.ta[0] === b.ta[0] && a.ta[1] === b.ta[1];

interface Props {
  run: LabRun;
  current: LabStep;
  eq: EquilibriumInfo | null;
  options: EngineOptions;
  cards: CardView[];
  settings: Record<string, CardSettings>;
  showVectors: boolean;
  highlight: string | null;
}

export function LabDiagram({ run, current, eq, options, cards, settings, showVectors, highlight }: Props) {
  const steps = run.steps;
  const start = steps[0];
  const cur = { ta: current.state.alkalinity, dic: current.state.dic };
  const ghost = eq ? { ta: current.state.alkalinity, dic: eq.dicEq } : null;
  const showGhost = ghost != null && eq != null && Math.abs(eq.potentialUptake) > 0.05;

  // Keep the view stable while the states stay comfortably inside it; refit when they leave.
  const keyPoints = [{ ta: start.state.alkalinity, dic: start.state.dic }, cur, ...(ghost ? [ghost] : [])];
  const [view, setView] = useState<TaDicRange | null>(() => roundedView(keyPoints));
  if (view == null || !keyPoints.every((p) => inside(view, p))) {
    const target = roundedView(keyPoints);
    if (target && (view == null || !same(target, view))) setView(target);
  }

  let nutrients: Nutrients = {};
  try {
    nutrients = engineNutrients(current.state, options);
  } catch {
    nutrients = {};
  }

  const points: DiagramPoint[] = [];
  if (steps.length > 1) {
    points.push({ id: 'start', ta: start.state.alkalinity, dic: start.state.dic, label: 'Start', color: INK_2, shape: 'square', title: 'Starting water' });
  }
  if (showGhost && ghost) {
    points.push({
      id: 'ghost',
      ...ghost,
      hollow: true,
      color: AIR,
      label: 'if equilibrated',
      title: `Where the current water ends after full re-equilibration with the air (DIC ${formatNumber(ghost.dic, { decimals: 1 })} µmol/kg)`,
    });
  }
  points.push({ id: 'now', ...cur, label: steps.length > 1 ? 'Now' : 'Water', color: INK, title: 'Current water' });

  const paths: DiagramPath[] =
    steps.length > 1
      ? [
          {
            id: 'path',
            points: steps.map((s) => ({ ta: s.state.alkalinity, dic: s.state.dic })),
            color: INK,
            width: 2,
            arrows: 'each',
            vertices: true,
          },
        ]
      : [];

  const vectors: DiagramVector[] = [];
  if (showVectors) {
    for (const c of cards) {
      if (!c.preview || !c.preview.ok) continue;
      if (c.def.kind === 'equilibrate' || c.def.kind === 'temperature') continue;
      const { dTA, dDIC } = c.preview;
      if (Math.abs(dTA) < 1e-9 && Math.abs(dDIC) < 1e-9) continue;
      const hi = highlight === c.def.id;
      vectors.push({
        id: `pv-${c.def.id}`,
        from: cur,
        dTA,
        dDIC,
        label: shortCardLabel(c.def, settings[c.def.id]),
        color: ACCENT,
        width: hi ? 2.75 : 1.5,
        opacity: highlight == null || hi ? 0.95 : 0.4,
        title: `${c.def.title}: ΔTA ${formatNumber(dTA, { decimals: 2 })}, ΔDIC ${formatNumber(dDIC, { decimals: 2 })} µmol/kg`,
      });
    }
  }
  if (showGhost && ghost && eq) {
    vectors.push({
      id: 'equilibration',
      from: cur,
      dTA: 0,
      dDIC: eq.potentialUptake,
      color: AIR,
      dash: DASH.dashed,
      width: 1.75,
      title: `Full re-equilibration: ${formatNumber(Math.abs(eq.potentialUptake), { decimals: 2 })} µmol/kg ${eq.potentialUptake > 0 ? 'taken up from' : 'released to'} the air`,
    });
  }

  const lines: DiagramLine[] = [];
  const legend: ExportLegendItem[] = [];
  if (steps.length > 1) legend.push({ label: 'Applied steps', color: INK, kind: 'line' });
  legend.push({ label: steps.length > 1 ? 'Now' : 'Water', color: INK, kind: 'point' });
  if (showGhost) legend.push({ label: 'After full equilibration with the air', color: AIR, dash: DASH.dashed, kind: 'line' });
  if (vectors.some((v) => v.id?.startsWith('pv-'))) legend.push({ label: 'Preview vectors (extents set on the cards)', color: ACCENT, kind: 'line' });
  if (eq) {
    lines.push({
      id: 'neutral-local',
      through: cur,
      slope: eq.sLocal,
      color: INK_2,
      width: 1.1,
      dash: DASH.long,
      label: `pCO₂-neutral, s = ${eq.sLocal.toFixed(3)}`,
      title: 'Tangent to the pCO₂ isoline through the current water (slope s = 1/β). Steps ending to the right of it raise pCO₂.',
    });
    legend.push({ label: 'pCO₂-neutral line through the water (s = 1/β)', color: INK_2, dash: DASH.long, kind: 'line' });
    if (Math.abs(eq.sEq / eq.sLocal - 1) > 0.002) {
      lines.push({
        id: 'neutral-eq',
        through: cur,
        slope: eq.sEq,
        color: AIR,
        width: 1.1,
        dash: DASH.dotted,
        label: `committed-neutral, s = ${eq.sEq.toFixed(3)}`,
        title: 'Steps parallel to this line leave the committed exchange unchanged (slope 1/β at the air-equilibrated state).',
      });
      legend.push({ label: 'Committed-neutral direction (1/β at air equilibrium)', color: AIR, dash: DASH.dotted, kind: 'line' });
    }
  }

  const references = eq ? [{ family: 'pCO2' as const, level: eq.pCO2Air, label: `air ${formatNumber(eq.pCO2Air, { decimals: 1 })} µatm` }] : [];
  const conditions = { temperature: current.state.temperature, salinity: current.state.salinity, pressure: 0 };
  const tempChanged = steps.some((s) => s.state.temperature !== current.state.temperature || s.state.salinity !== current.state.salinity);

  if (!view) return null;
  return (
    <TaDicDiagram
      title="Process lab: water on the TA–DIC diagram"
      exportName="process-lab-ta-dic"
      conditions={conditions}
      nutrients={nutrients}
      options={options}
      ranges={view}
      referenceIsolines={references}
      points={points}
      paths={paths}
      vectors={vectors}
      lines={lines}
      overlayLegend={legend}
      height={470}
      note={
        <span>
          Isolines, the ghost point and the neutral lines are for the current water (T {formatNumber(current.state.temperature, { sig: 5 })} °C, S{' '}
          {formatNumber(current.state.salinity, { sig: 5 })}, its nutrients).
          {tempChanged ? ' Earlier points of the path were at their own T and S: their chemistry is in the ledger.' : ''}
        </span>
      }
    />
  );
}
