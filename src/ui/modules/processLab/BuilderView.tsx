/**
 * Combination builder (the team's "Minor Point", synthesis F2): per mol of CaCO₃ precipitated, add amounts of other
 * processes and see the net TA–DIC vector against the pCO₂-neutral slope, whether the combination is a committed
 * source or sink, and the break-even amount of each offset computed with the engine for the current water, with a
 * neutral statement of what would have to be true for it to count.
 */
import { useDeferredValue, useMemo } from 'react';
import type { EngineOptions } from '../../../engine';
import { engineNutrients, fastChemistry, ORGANIC_MATTER_PRESETS } from '../../../processes';
import { TaDicDiagram, fitRange, type DiagramPath, type DiagramVector } from '../../charts';
import type { DiagramLine } from '../../charts/TaDicDiagram';
import { Callout, Explain, NumberField, Segmented } from '../../components';
import { attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { CANDIDATES, runBuilder, type CandidateId, type SequenceBasis } from './logic/analysis';
import type { LabContext, LabStep } from './logic/lab';
import type { BuilderSettings } from './logic/scenario';
import { parseNum } from './logic/util';
import { Exchange, f1, f3, signed, TERMS, VerdictTag } from './parts';

interface Props {
  ctx: LabContext;
  current: LabStep;
  options: EngineOptions;
  settings: BuilderSettings;
  update: (patch: Partial<BuilderSettings>) => void;
}

const SHORT: Record<CandidateId, string> = {
  org_ch2o: 'org C (CH₂O)',
  org_no3: 'org C on NO₃⁻',
  org_nh4: 'org C on NH₄⁺',
  pyrite: 'pyrite S',
  denit: 'ext. NO₃⁻ denitrified',
  nh4_excretion: 'NH₄⁺ excretion',
  oh: 'OH⁻ added',
  dissolution: 'dissolution',
  respiration: 'respiration',
};

export function BuilderView({ ctx, current, options, settings, update }: Props) {
  const deferred = useDeferredValue(settings);
  const om = ORGANIC_MATTER_PRESETS.find((p) => p.id === deferred.omPreset)?.values ?? ORGANIC_MATTER_PRESETS[0].values;
  const scale = parseNum(deferred.scale);
  const amounts = useMemo(() => {
    const out: Partial<Record<CandidateId, number>> = {};
    for (const c of CANDIDATES) {
      const v = parseNum(deferred.amounts[c.id] ?? '0');
      out[c.id] = Number.isFinite(v) ? v : 0;
    }
    return out;
  }, [deferred.amounts]);
  const invalid = CANDIDATES.filter((c) => !Number.isFinite(parseNum(settings.amounts[c.id] ?? '0')) && (settings.amounts[c.id] ?? '').trim() !== '');

  const result = useMemo(
    () => (scale > 0 ? attempt(() => runBuilder(current.state, { amounts, om, scale, basis: deferred.basis }, ctx)) : null),
    [scale, current, amounts, om, deferred.basis, ctx],
  );

  const setAmount = (id: CandidateId, v: string) => update({ amounts: { ...settings.amounts, [id]: v } });

  return (
    <div className="pl-view">
      <div className="pl-view__intro">
        <p>
          The team’s “Minor Point” (synthesis F2): accompanying processes might turn the 2:1 calcification vector toward 1:1 and make the water
          take up CO₂. Here each amount is <strong>per mol of CaCO₃</strong>. Committed fluxes add linearly; the dividing line is the pCO₂-neutral
          slope s = 1/β (not 1). Whether an offset counts is a separate question: it must be physically real, permanent within the accounting
          horizon and additional to what would happen without the reef.
        </p>
      </div>

      <div className="pl-controls">
        <div className="field">
          <span className="field__label">Water</span>
          <Segmented<SequenceBasis>
            ariaLabel="Water for the builder"
            value={settings.basis}
            onChange={(basis) => update({ basis })}
            options={[
              { value: 'equilibrated', label: 'current water at air equilibrium', title: 'As in synthesis F2 and E25' },
              { value: 'asis', label: 'current water as it is' },
            ]}
          />
        </div>
        <NumberField
          label="CaCO₃ for the exact (finite) calculation"
          unit="µmol/kg"
          value={settings.scale}
          onChange={(v) => update({ scale: v })}
          step={10}
          error={scale > 0 ? null : 'Must be greater than 0.'}
        />
        <div className="field">
          <label className="field__label" htmlFor="pl-builder-om">
            Organic matter C:N:P (organic offsets)
          </label>
          <select id="pl-builder-om" className="select" value={settings.omPreset} onChange={(e) => update({ omPreset: e.target.value })}>
            {ORGANIC_MATTER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
          <span className="field__hint">{ORGANIC_MATTER_PRESETS.find((p) => p.id === settings.omPreset)?.source}</span>
        </div>
      </div>
      {invalid.length > 0 ? <p className="field__error">Enter numbers for: {invalid.map((c) => SHORT[c.id]).join(', ')} (treated as 0).</p> : null}

      {result && !result.ok ? (
        <Callout tone="error" title="The builder cannot evaluate this water">
          {result.error}
        </Callout>
      ) : null}

      {result?.ok ? <BuilderResultView r={result.value} settings={settings} setAmount={setAmount} scale={scale} options={options} /> : null}
    </div>
  );
}

function BuilderResultView({
  r,
  settings,
  setAmount,
  scale,
  options,
}: {
  r: ReturnType<typeof runBuilder>;
  settings: BuilderSettings;
  setAmount: (id: CandidateId, v: string) => void;
  scale: number;
  options: EngineOptions;
}) {
  const beta = r.eq.betaEq;
  const water = r.water;
  const pCO2Before = useMemo(() => attempt(() => fastChemistry(water, options).pCO2), [water, options]);
  const nutrients = useMemo(() => {
    try {
      return engineNutrients(water, options);
    } catch {
      return {};
    }
  }, [water, options]);

  // Diagram: calcification, then each offset tip to tail, and the net vector, all × scale.
  const origin = { ta: water.alkalinity, dic: water.dic };
  const pts = [origin, { ta: origin.ta + scale * r.calcification.dTA, dic: origin.dic + scale * r.calcification.dDIC }];
  const labels: string[] = ['calcification'];
  for (const c of r.contributions) {
    const prev = pts[pts.length - 1];
    pts.push({ ta: prev.ta + scale * c.dTA, dic: prev.dic + scale * c.dDIC });
    labels.push(SHORT[c.id as CandidateId] ?? c.id);
  }
  const paths: DiagramPath[] = [{ id: 'chain', points: pts, color: 'var(--chart-ink-2)', width: 1.75, arrows: 'each', vertices: true }];
  const vectors: DiagramVector[] = [
    {
      id: 'net',
      from: origin,
      dTA: scale * r.net.dTA,
      dDIC: scale * r.net.dDIC,
      label: `net (${formatNumber(r.ratio, { sig: 3 })}:1)`,
      color: 'var(--accent)',
      width: 3,
    },
  ];
  const lines: DiagramLine[] = [
    { id: 's-local', through: origin, slope: r.eq.sLocal, color: 'var(--chart-ink-2)', dash: '12 5', width: 1.1, label: `pCO₂-neutral s = ${r.eq.sLocal.toFixed(3)}` },
  ];
  if (Math.abs(r.eq.sEq / r.eq.sLocal - 1) > 0.002) {
    lines.push({ id: 's-eq', through: origin, slope: r.eq.sEq, color: 'var(--series-1)', dash: '1.5 3.5', width: 1.1, label: `committed-neutral s = ${r.eq.sEq.toFixed(3)}` });
  }
  lines.push({ id: 'one', through: origin, slope: 1, color: 'var(--chart-muted)', dash: '6 4', width: 1, label: '1:1' });
  const range = fitRange([...pts, { ta: origin.ta + scale * r.net.dTA, dic: origin.dic + scale * r.net.dDIC }], 0.3, 120) ?? {
    dic: [origin.dic - 200, origin.dic + 200],
    ta: [origin.ta - 200, origin.ta + 200],
  };

  const finite = r.finite;
  const linearUptake = -r.linearFOut; // app convention
  const finiteUptake = finite.ok ? -finite.committedOut : Number.NaN;

  return (
    <>
      <div className="pl-two">
        <div>
          <div className="pl-readouts pl-readouts--3" role="group" aria-label="Net result">
            <div className="pl-readout">
              <div className="pl-readout__value">
                {signed(r.net.dTA, 3)} : {signed(r.net.dDIC, 3)}
              </div>
              <div className="pl-readout__label">Net ΔTA : ΔDIC per mol CaCO₃</div>
              <div className="pl-readout__sub">
                ratio {formatNumber(r.ratio, { sig: 4 })} vs s = {r.eq.sLocal.toFixed(3)} (pCO₂-neutral here)
                <Explain entry={TERMS.neutral} />
              </div>
            </div>
            <div className="pl-readout">
              <div className="pl-readout__value">{signed(-linearUptake, 3)}</div>
              <div className="pl-readout__label">
                Linear F<sub>out</sub> per mol CaCO₃ (+ = to the air)
                <Explain entry={TERMS.fout} />
              </div>
              <div className="pl-readout__sub">
                <VerdictTag value={linearUptake} tolerance={1e-4} /> β = {beta.toFixed(4)}, ψ = {r.eq.psiEq.toFixed(3)}
              </div>
            </div>
            <div className="pl-readout">
              <div className="pl-readout__value">{finite.ok ? signed(finite.committedOut, 2) : '—'}</div>
              <div className="pl-readout__label">Exact, for {formatNumber(scale, { sig: 4 })} µmol/kg CaCO₃ (µmol/kg, + = to the air)</div>
              <div className="pl-readout__sub">
                {finite.ok ? (
                  <>
                    <VerdictTag value={finiteUptake} tolerance={1e-3} /> pCO₂ {pCO2Before.ok ? f1(pCO2Before.value) : '—'} → {f1(finite.pCO2After)} µatm
                    right after the step
                  </>
                ) : (
                  finite.error
                )}
              </div>
            </div>
          </div>
          {finite.ok && finite.mode === 'ta-dic' ? (
            <p className="field__hint">
              The current water lacks the {finite.shortOf ?? 'nutrients'} that the chosen offsets consume at this scale, so the exact calculation
              changes TA and DIC only (nutrient pools held, as in synthesis E25). Add nutrients to the starting water to include their acid–base
              effect.
            </p>
          ) : null}
          <p className="pl-sentence">
            Committed exchange of this combination: <Exchange value={finiteUptake} /> for {formatNumber(scale, { sig: 4 })} µmol/kg of CaCO₃ (exact);
            linear estimate <Exchange value={linearUptake * scale} />.
          </p>
        </div>
        <TaDicDiagram
          title="Net vector against the pCO₂-neutral slope"
          subtitle={`Per ${formatNumber(scale, { sig: 4 })} µmol/kg CaCO₃ from the builder water (T ${formatNumber(water.temperature, { sig: 4 })} °C, S ${formatNumber(water.salinity, { sig: 4 })})`}
          exportName="minor-point-builder"
          conditions={{ temperature: water.temperature, salinity: water.salinity, pressure: 0 }}
          nutrients={nutrients}
          options={options}
          ranges={range}
          initialFamilies={['pCO2']}
          referenceIsolines={[{ family: 'pCO2', level: r.eq.pCO2Air, label: `air ${f1(r.eq.pCO2Air)} µatm` }]}
          points={[{ id: 'o', ...origin, label: 'water', color: 'var(--chart-ink)' }]}
          paths={paths}
          vectors={vectors}
          lines={lines}
          overlayLegend={[
            { label: `Steps: ${labels.join(' → ')}`, color: 'var(--chart-ink-2)', kind: 'line' },
            { label: 'Net vector', color: 'var(--accent)', kind: 'line' },
            { label: 'pCO₂-neutral slope s', color: 'var(--chart-ink-2)', dash: '12 5', kind: 'line' },
            { label: '1:1 line', color: 'var(--chart-muted)', dash: '6 4', kind: 'line' },
          ]}
          height={400}
          note="A net vector ending to the right of (below) the pCO₂-neutral line raises pCO₂; to the left lowers it."
        />
      </div>

      <div className="table-scroll">
        <table className="data-table pl-builder-table">
          <caption className="visually-hidden">Offsets per mol CaCO₃ and their break-even amounts</caption>
          <thead>
            <tr>
              <th scope="col">Process (per unit)</th>
              <th scope="col" className="n">
                Amount per mol CaCO₃
              </th>
              <th scope="col" className="n">
                ΔTA
              </th>
              <th scope="col" className="n">
                ΔDIC
              </th>
              <th scope="col" className="n" title="Linear committed consequence per unit; + = CO₂ to the air">
                F<sub>out</sub> per unit (+ = to the air)
              </th>
              <th scope="col" className="n">
                Break-even, linear
              </th>
              <th scope="col" className="n">
                Break-even, exact
              </th>
              <th scope="col">What would have to be true</th>
            </tr>
          </thead>
          <tbody>
            <tr className="pl-builder-table__calc">
              <th scope="row">CaCO₃ precipitation (mol CaCO₃)</th>
              <td className="n">1</td>
              <td className="n">{signed(r.calcification.dTA, 3)}</td>
              <td className="n">{signed(r.calcification.dDIC, 3)}</td>
              <td className="n">{signed(r.calcification.fOut, 3)}</td>
              <td className="n" colSpan={2}>
                ψ = {r.eq.psiEq.toFixed(3)} released per mol
              </td>
              <td>Internal physiology (calcifying-fluid pH, carbonic anhydrase, urease, H⁺ pumps, metabolic CO₂ in shell) does not change this external vector at steady state (synthesis F2, F6, F9).</td>
            </tr>
            {CANDIDATES.map((c) => {
              const v = c.vector(ORGANIC_MATTER_PRESETS.find((p) => p.id === settings.omPreset)?.values ?? ORGANIC_MATTER_PRESETS[0].values);
              const fOut = v.dic - beta * v.alkalinity;
              const be = r.breakEven.find((b) => b.id === c.id);
              return (
                <tr key={c.id}>
                  <th scope="row">
                    {c.label} <span className="muted">({c.unit})</span>
                    {c.relative ? <span className="pl-badge">relative</span> : null}
                  </th>
                  <td className="n">
                    <input
                      className="field__input pl-amount"
                      type="text"
                      inputMode="decimal"
                      aria-label={`${c.label}, ${c.unit} per mol CaCO₃`}
                      value={settings.amounts[c.id] ?? '0'}
                      onChange={(e) => setAmount(c.id, e.target.value)}
                    />
                  </td>
                  <td className="n">{signed(v.alkalinity, 3)}</td>
                  <td className="n">{signed(v.dic, 3)}</td>
                  <td className="n">{signed(fOut, 3)}</td>
                  <td className="n">{be && Number.isFinite(be.linear) ? f3(be.linear) : '—'}</td>
                  <td className="n">
                    {be && Number.isFinite(be.finite) ? (
                      <>
                        {f3(be.finite)}
                        {be.finiteMode === 'ta-dic' ? <sup title={be.note}>†</sup> : null}{' '}
                        <button type="button" className="btn btn--small" onClick={() => setAmount(c.id, String(Number(be.finite.toPrecision(6))))}>
                          use
                        </button>
                      </>
                    ) : (
                      <span className="muted">{be?.note ?? '—'}</span>
                    )}
                  </td>
                  <td className="pl-builder-table__cond">{c.conditions}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="field__hint">
        Break-even = amount per mol CaCO₃ that, alone, cancels the committed release of calcification. Linear: ψ / (−F<sub>out</sub>) with β at the
        air-equilibrated state (synthesis A2, F2 convention: TA and DIC only). Exact: engine root of the committed exchange for{' '}
        {formatNumber(scale, { sig: 4 })} µmol/kg CaCO₃, including curvature and, when the water holds the nutrients, their acid–base effect (for
        NH₄⁺ excretion part of the added alkalinity is carried by NH₃, so more N is needed than the linear value). † nutrient pools held fixed.
        “Relative” offsets are counted against aerobic remineralisation of the same organic matter. β = {beta.toFixed(4)} and s ={' '}
        {r.eq.sEq.toFixed(3)} at the air-equilibrated state, T {formatNumber(water.temperature, { sig: 4 })} °C, with the constants and lab
        atmosphere in use.
      </p>
      <details className="group">
        <summary>What would support or refute the Minor Point at a real site (synthesis F2 item 6)</summary>
        <div className="group__body pl-prose">
          <p>
            <strong>Supports:</strong> full-year, flow-aware measurements show reef − counterfactual net vectors shallower than s, and an
            independently measured permanent offset stock or flux of at least the break-even size (dated organic-C burial below the taphonomically
            active zone, pyrite or AVS accumulation, N₂ flux on external nitrate).
          </p>
          <p>
            <strong>Refutes:</strong> measured net vectors at or steeper than s, or measured permanent offsets (dated OC burial, pyrite/AVS
            accumulation, external-nitrate N₂ flux) below the break-even. Without such measurements the Minor Point is unverified (neither
            supported nor refuted).
          </p>
          <p>
            For reference only: the one direct reef–control chemistry data set in the corpus (Tomasetti et al. 2023) has a mean summer anomaly
            steeper than s (see Field data). Its samples are biased to night, early morning and summer, it has no flux, burial or nutrient data, and the
            attribution of the anomaly is disputed (synthesis F2 item 5, D1, F16), so it neither establishes nor rules out the Minor Point for
            other sites or seasons.
          </p>
          <p>
            A 1:1 net vector already gives a small committed uptake (it is shallower than s), but only while the organic carbon that produced it
            stays out of the water: respired in place, the result returns to the calcification-only release (synthesis F2 item 4, E25).
          </p>
        </div>
      </details>
    </>
  );
}
