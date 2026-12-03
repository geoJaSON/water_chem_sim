import { useState } from 'react';
import type { CarbonateState, EngineOptions, Nutrients } from '../../../engine';
import { TaDicDiagram, type ReferenceIsoline, type TaDicRange } from '../../charts';
import { Segmented } from '../../components';
import { formatNumber } from '../../lib/format';
import type { AirSeaResult } from './airSea';

const SPAN = 800;

function viewAround(ta: number, dic: number): TaDicRange {
  const r50 = (v: number) => Math.round(v / 50) * 50;
  let d0 = r50(dic) - SPAN / 2;
  let t0 = r50(ta) - SPAN / 2;
  if (d0 < 0) d0 = 0;
  if (t0 < 0 && ta >= 0) t0 = 0;
  return { dic: [d0, d0 + SPAN], ta: [t0, t0 + SPAN] };
}

const sameRange = (a: TaDicRange, b: TaDicRange) =>
  a.dic[0] === b.dic[0] && a.dic[1] === b.dic[1] && a.ta[0] === b.ta[0] && a.ta[1] === b.ta[1];

function comfortablyInside(v: TaDicRange, ta: number, dic: number): boolean {
  const mx = (v.dic[1] - v.dic[0]) * 0.08;
  const my = (v.ta[1] - v.ta[0]) * 0.08;
  return dic >= v.dic[0] + mx && dic <= v.dic[1] - mx && ta >= v.ta[0] + my && ta <= v.ta[1] - my;
}

export function SampleDiagram({
  state,
  outputState,
  nutrients,
  options,
  airIn,
  airOut,
  onPick,
}: {
  state: CarbonateState;
  outputState?: CarbonateState;
  nutrients: Nutrients;
  options: EngineOptions;
  airIn: AirSeaResult | null;
  airOut: AirSeaResult | null;
  /** set when the input pair is TA + DIC, so a click can move the sample */
  onPick?: (ta: number, dic: number) => void;
}) {
  const [which, setWhich] = useState<'input' | 'output'>('input');
  const useOutput = which === 'output' && outputState != null;
  const s = useOutput ? outputState : state;
  const ta = state.alkalinity;
  const dic = state.dic;

  // Keep the view stable while the sample moves inside it; recentre when it leaves. The target check prevents a
  // render loop when the view is clamped at zero and a sample near zero can never be "comfortably" inside.
  const [view, setView] = useState<TaDicRange>(() => viewAround(ta, dic));
  if (Number.isFinite(ta) && Number.isFinite(dic) && !comfortablyInside(view, ta, dic)) {
    const target = viewAround(ta, dic);
    if (!sameRange(target, view)) setView(target);
  }

  const air = useOutput ? airOut : airIn;
  const references: ReferenceIsoline[] =
    air && air.kind === 'surface' && air.result.ok
      ? [{ family: 'pCO2', level: air.result.value.pCO2Air, label: `air ${formatNumber(air.result.value.pCO2Air, { decimals: 0 })} µatm` }]
      : [];

  return (
    <div className="sample-diagram">
      {outputState ? (
        <div className="sample-diagram__switch">
          <span className="muted">Isolines at</span>
          <Segmented
            ariaLabel="Conditions for the isolines"
            value={which}
            onChange={setWhich}
            options={[
              { value: 'input', label: 'input conditions' },
              { value: 'output', label: 'output conditions' },
            ]}
          />
        </div>
      ) : null}
      <TaDicDiagram
        title="Sample on the TA–DIC diagram"
        exportName="sample-ta-dic"
        conditions={s.conditions}
        nutrients={nutrients}
        options={options}
        ranges={view}
        referenceIsolines={references}
        points={[{ id: 'sample', ta, dic, label: 'Sample' }]}
        onClick={onPick}
        clickHint="Click the diagram (or press Enter on the keyboard cursor) to move the sample to that TA and DIC."
        height={420}
      />
      {!onPick ? (
        <p className="field__hint sample-diagram__hint">To pick a sample on the diagram, choose TA and DIC as the known pair.</p>
      ) : null}
    </div>
  );
}
