/**
 * Anomaly tools (docs/REEF_MODEL.md §7): the transit-time kernel (how large a reef − control anomaly local
 * calcification can make for given current, depth, path length and seasonal rate), the Tomasetti et al. (2023) pairs
 * with the two-vector decomposition, the three-tracer closure and the OLS / RMA / inverse-OLS slope comparison.
 * Neutral by construction: each tool states what an assumption implies; none decides the attribution question (F16).
 */
import { useDeferredValue, useMemo, useState } from 'react';
import type { EngineOptions } from '../../../engine';
import { TURNING_PARCEL_FACTOR, salinityCorrectedTA, slackWaterResidence, threeTracerClosure, tidalPrismCurrent, type Dist, type PairAnomaly, type TransitKernelResult } from '../../../models/reef';
import { Histogram, LineChart } from '../../charts';
import { Callout, Explain, NumberField, Segmented } from '../../components';
import { attempt, type Attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import {
  BASE_ORDER,
  KERNEL_DIST_BOUNDS,
  KERNEL_DIST_ORDER,
  KERNEL_FIELDS,
  KERNEL_LIMITS_NOTE,
  KERNEL_ORDER,
  clippedLine,
  contactTimes,
  currentSweep,
  defaultAnomalyState,
  defaultKernelDists,
  defaultKernelForm,
  fixedKernelValues,
  figureOxygen,
  isocapnicReference,
  kernelAt,
  kernelCentralValues,
  kernelDistParams,
  kernelDistribution,
  kernelSpec,
  observed,
  pairKey,
  parseKernelForm,
  type AnomalyToolsState,
  type KernelDistKey,
  type KernelField,
  type KernelValues,
} from './anomalyModel';
import { Card, KeyValues } from './common';
import { EventBudgetComparison } from './EventBudgetComparison';
import { EventOxygenImport } from './EventOxygenImport';
import { defaultEventBudgetSettings } from './eventBudgetSettings';
import { REEF_GLOSSARY } from './glossary';
import { DistEditor } from './ParamPanel';
import { parseParamText } from './state';
import { fmtSigned, pct } from './units';

const num = (t: string) => parseParamText(t, false);

function KernelCard({ s, set, options, refs, parsed, point }: {
  s: AnomalyToolsState; set: (p: Partial<AnomalyToolsState>) => void; options: EngineOptions;
  refs: { label: string; dTA: number }[]; parsed: ReturnType<typeof parseKernelForm>; point: Attempt<TransitKernelResult> | null;
}) {
  const deferred = useDeferredValue(parsed.input);
  const sweep = useMemo(() => (deferred ? attempt(() => currentSweep(deferred, options)) : null), [deferred, options]);
  const setField = (k: KernelField, v: string) => set({ kernel: { ...s.kernel, [k]: v } });
  const times = point?.ok ? contactTimes(point.value.rate, refs) : [];
  return (
    <Card
      id="rf-event-transit"
      title={
        <>
          Transit-time kernel <Explain entry={REEF_GLOSSARY.transit} />
        </>
      }
      lede="Anomaly a water parcel picks up crossing a calcifying reef: ΔTA = −2·G·m_s/(M_CaCO₃·h·ρ)·(L/u); calcification only (ΔDIC = ΔTA/2). ΔpH, ΔΩ and ΔpCO₂ are computed by the engine at the base water with the active constants."
    >
      <div className="rf-kernel">
        <div className="rf-kernel__inputs">
          <div className="rf-grid2">
            {KERNEL_ORDER.map((k) => (
              <NumberField
                key={k}
                label={KERNEL_FIELDS[k].label}
                unit={KERNEL_FIELDS[k].unit === '–' ? undefined : KERNEL_FIELDS[k].unit}
                value={s.kernel[k]}
                onChange={(v) => setField(k, v)}
                error={parsed.errors[k]}
                hint={KERNEL_FIELDS[k].source}
              />
            ))}
          </div>
          <details className="rf-details">
            <summary>
              Base (control) water <span className="rf-details__meta">default: Shinnecock SC means of Table 5</span>
            </summary>
            <div className="rf-grid2">
              {BASE_ORDER.map((k) => (
                <NumberField
                  key={k}
                  label={KERNEL_FIELDS[k].label}
                  unit={KERNEL_FIELDS[k].unit === '–' ? undefined : KERNEL_FIELDS[k].unit}
                  value={s.kernel[k]}
                  onChange={(v) => setField(k, v)}
                  error={parsed.errors[k]}
                />
              ))}
            </div>
            <button type="button" className="btn btn--small" onClick={() => set({ kernel: { ...s.kernel, ...Object.fromEntries(BASE_ORDER.map((k) => [k, defaultKernelForm()[k]])) } })}>
              Reset to the SC means
            </button>
          </details>
          <button type="button" className="btn btn--small btn--quiet" onClick={() => set({ kernel: defaultKernelForm() })}>
            Reset all kernel inputs
          </button>
        </div>
        <div className="rf-kernel__out">
          {point && !point.ok ? (
            <Callout tone="error" title="This kernel cannot be evaluated">
              {point.error}
            </Callout>
          ) : null}
          {point?.ok ? (
            <>
              <KeyValues
                items={[
                  { k: 'TA drawdown rate', v: `${formatNumber(point.value.rate, { sig: 4 })} µmol kg⁻¹ h⁻¹` },
                  { k: 'Contact time L/u', v: `${formatNumber(point.value.residenceHours, { sig: 4 })} h` },
                  { k: 'ΔTA (reef − control)', v: `${fmtSigned(point.value.dTA)} µmol kg⁻¹` },
                  { k: 'ΔDIC', v: `${fmtSigned(point.value.dDIC)} µmol kg⁻¹` },
                  { k: 'ΔpH', v: fmtSigned(point.value.dpH, 3) },
                  { k: 'ΔΩ calcite', v: fmtSigned(point.value.dOmegaCalcite, 3) },
                  { k: 'ΔpCO₂', v: `${fmtSigned(point.value.dpCO2)} µatm` },
                ]}
              />
              <table className="data-table rf-table rf-table--compact">
                <caption>Contact time the selected rate needs for the observed ΔTA (Table 5 pairs)</caption>
                <tbody>
                  {times.map((t) => (
                    <tr key={t.label}>
                      <th scope="row">
                        ΔTA {fmtSigned(t.dTA)} µmol kg⁻¹ <span className="rf-cellnote">{t.label}</span>
                      </th>
                      <td className="n">{formatNumber(t.hours, { sig: 3 })} h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : null}
        </div>
      </div>
      {sweep?.ok && parsed.input ? (
        <LineChart
          title="Expected anomaly vs current speed"
          subtitle={`Kernel at G ${s.kernel.G} kg m⁻² yr⁻¹, m_s ${s.kernel.multiplier}, h ${s.kernel.depth} m, L ${s.kernel.pathLength} m; reference lines: observed ΔTA (Table 5 pairs).`}
          series={[
            { id: 'dTA', label: 'ΔTA', x: sweep.value.u, y: sweep.value.dTA, unit: 'µmol/kg' },
            { id: 'dDIC', label: 'ΔDIC', x: sweep.value.u, y: sweep.value.dDIC, unit: 'µmol/kg', dash: '6 4' },
          ]}
          references={[
            ...refs.map((r) => ({ orientation: 'y' as const, value: r.dTA, label: `observed ${r.label}` })),
            { orientation: 'x' as const, value: parsed.input.currentCmPerS, label: 'selected u' },
          ]}
          xLabel="Current speed u (cm s⁻¹)"
          yLabel="Anomaly (µmol kg⁻¹)"
          exportName="reef-transit-kernel-vs-u"
          footnote="Log-spaced speeds from 0.2 to 20 cm s⁻¹ (the critique’s scenario range). Full mixing over h is assumed; water confined near the bed would see a smaller effective depth."
        />
      ) : null}
      {sweep && !sweep.ok && point?.ok ? (
        <p className="field__hint">The curve over current speeds from 0.2 to 20 cm s⁻¹ cannot be drawn with these inputs: {sweep.error}</p>
      ) : null}
    </Card>
  );
}

type HistKey = 'dTA' | 'dpH' | 'dOmegaCalcite';

/** Hint under "Fixed" in the kernel's distribution editors: where the fixed value comes from. */
const KERNEL_KIND_NOTES: Partial<Record<Dist['kind'], string>> = {
  fixed: 'The value of this input in the transit-time kernel above is used in every draw (no uncertainty).',
};

function KernelMcCard({ s, set, options, refs }: { s: AnomalyToolsState; set: (p: Partial<AnomalyToolsState>) => void; options: EngineOptions; refs: { label: string; dTA: number }[] }) {
  const defaults = useMemo(() => defaultKernelDists(options), [options]);
  const dists = s.dists ?? defaults;
  // the point kernel's values: the central value of each input ("Fixed" uses it; new ranges are seeded around it)
  const central = useMemo(() => kernelCentralValues(s.kernel), [s.kernel]);
  const { params, originals } = useMemo(() => kernelDistParams(dists, defaults, central), [dists, defaults, central]);
  const parsed = useMemo(() => parseKernelForm(s.kernel), [s.kernel]);
  const n = Number(s.n);
  const seed = Number(s.seed);
  const nOk = Number.isInteger(n) && n >= 10 && n <= 20000;
  const seedOk = Number.isInteger(seed) && seed >= 0;
  // keyed by value so the draws are recomputed only when an input changes (deferred: typing stays responsive); the
  // point-kernel values of the fixed inputs are part of the key
  const reqKey = useDeferredValue(
    parsed.input && nOk && seedOk ? JSON.stringify({ base: parsed.input.base, dists, values: fixedKernelValues(dists, parsed.input), n, seed }) : null,
  );
  const result = useMemo(() => {
    if (!reqKey) return null;
    const req = JSON.parse(reqKey) as { base: { alkalinity: number; dic: number; temperature: number; salinity: number }; dists: typeof dists; values: KernelValues; n: number; seed: number };
    return attempt(() => kernelDistribution(kernelSpec(req.dists, req.base, options, req.values), req.n, req.seed, refs));
  }, [reqKey, options, refs]);
  const [hist, setHist] = useState<HistKey>('dTA');
  const setDist = (k: KernelDistKey, d: Dist) => set({ dists: { ...dists, [k]: d } });
  const HIST: Record<HistKey, { label: string; unit?: string }> = {
    dTA: { label: 'ΔTA', unit: 'µmol kg⁻¹' },
    dpH: { label: 'ΔpH' },
    dOmegaCalcite: { label: 'ΔΩ calcite' },
  };
  return (
    <Card
      title="Kernel over distributions of u, h, L, m_s and G"
      lede="The same kernel evaluated for random draws of its inputs (seeded; the base water is fixed). The share of draws that reach an observed anomaly describes these assumed ranges, not a measured probability."
    >
      <details className="rf-details">
        <summary>
          Input distributions <span className="rf-details__meta">{s.dists ? 'edited' : 'defaults of the synthesis (C1–C2; CRIT G4-1)'}</span>
        </summary>
        <p className="field__hint">{KERNEL_LIMITS_NOTE}</p>
        <div className="rf-kernel__dists">
          {params.map((p, i) => (
            <div key={p.id} className="rf-kernel__dist">
              <p className="rf-param__label">
                {p.label} <span className="rf-param__sym">{p.symbol}</span> <span className="muted">{p.unit === '–' ? '' : p.unit}</span>
              </p>
              <p className="rf-param__src">{p.source}</p>
              <DistEditor
                param={p}
                original={originals[i]}
                params={params}
                onCommit={(d) => setDist(KERNEL_DIST_ORDER[i], d)}
                bounds={KERNEL_DIST_BOUNDS[KERNEL_DIST_ORDER[i]]}
                kindNotes={KERNEL_KIND_NOTES}
              />
            </div>
          ))}
        </div>
        {s.dists ? (
          <button type="button" className="btn btn--small" onClick={() => set({ dists: null })}>
            Back to the default distributions
          </button>
        ) : null}
      </details>
      <div className="rf-runbar__fields">
        <NumberField label="Draws" value={s.n} onChange={(v) => set({ n: v })} error={nOk ? null : 'A whole number from 10 to 20000.'} step={500} />
        <NumberField label="Seed" value={s.seed} onChange={(v) => set({ seed: v })} error={seedOk ? null : 'A whole number ≥ 0.'} step={1} />
      </div>
      {!parsed.input ? (
        <p className="field__hint">Fix the transit-time kernel inputs above to run the draws: they use its base water and the value of each input set to Fixed.</p>
      ) : null}
      {result && !result.ok ? (
        <Callout tone="error" title="The kernel distribution failed">
          {result.error}
        </Callout>
      ) : null}
      {result?.ok ? (
        <>
          <div className="rf-switch">
            <span className="rf-switch__label">Show</span>
            <Segmented<HistKey>
              ariaLabel="Kernel output shown"
              value={hist}
              onChange={setHist}
              options={(Object.keys(HIST) as HistKey[]).map((k) => ({ value: k, label: HIST[k].label }))}
            />
          </div>
          <Histogram
            title={`${HIST[hist].label} from the transit-time kernel (${result.value.n} draws)`}
            subtitle={`Reef − control${HIST[hist].unit ? `, ${HIST[hist].unit}` : ''}; seed ${result.value.seed}. Median ${formatNumber(result.value.percentiles[hist].p50, { sig: 3 })}; 95% interval ${formatNumber(result.value.percentiles[hist].p2_5, { sig: 3 })} to ${formatNumber(result.value.percentiles[hist].p97_5, { sig: 3 })}.`}
            values={result.value[hist]}
            xLabel={HIST[hist].label}
            unit={HIST[hist].unit}
            bins={40}
            markers={[
              { value: result.value.percentiles[hist].p2_5, label: '2.5%', dash: '4 3' },
              { value: result.value.percentiles[hist].p50, label: 'median' },
              { value: result.value.percentiles[hist].p97_5, label: '97.5%', dash: '4 3' },
              ...(hist === 'dTA' ? refs.map((r) => ({ value: r.dTA, label: `observed ${r.label.split(' (')[0]}`, dash: '1.5 3' })) : []),
            ]}
            exportName={`reef-transit-${hist}`}
          />
          <table className="data-table rf-table rf-table--compact">
            <caption>Share of kernel draws whose ΔTA is at least as negative as an observed anomaly</caption>
            <tbody>
              {result.value.reach.map((r) => (
                <tr key={r.label}>
                  <th scope="row">
                    ΔTA ≤ {fmtSigned(r.dTA)} µmol kg⁻¹ <span className="rf-cellnote">{r.label}</span>
                  </th>
                  <td className="n">{pct(r.share)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </Card>
  );
}

function ChecksCard({ s, set }: { s: AnomalyToolsState; set: (p: Partial<AnomalyToolsState>) => void }) {
  const L = num(s.slack.L);
  const U0 = num(s.slack.U0);
  const slack = L > 0 && U0 > 0 ? slackWaterResidence(L, U0) / 3600 : Number.NaN;
  const area = num(s.prism.area);
  const range = num(s.prism.range);
  const width = num(s.prism.width);
  const depth = num(s.prism.depth);
  const prism = area > 0 && range > 0 && width > 0 && depth > 0 ? 100 * tidalPrismCurrent(area * 1e6, range, width * depth) : Number.NaN;
  return (
    <Card title="Residence and current checks" lede="Two order-of-magnitude checks used in the critique (synthesis E16 d–e); the defaults are the critique’s inputs.">
      <div className="rf-two">
        <div>
          <p className="rf-subhead">Slack-water residence (CRIT E8)</p>
          <p className="field__hint">A parcel starting at slack under u = U₀·sin(ωt) (M2 tide) needs t ≈ √(2L/(U₀ω)) to cross L; one that turns over the reef stays up to {TURNING_PARCEL_FACTOR}× longer.</p>
          <div className="rf-grid2">
            <NumberField label="Path length L" unit="m" value={s.slack.L} onChange={(v) => set({ slack: { ...s.slack, L: v } })} error={L > 0 ? null : 'Must be > 0.'} />
            <NumberField label="Tidal current amplitude U₀" unit="cm s⁻¹" value={s.slack.U0} onChange={(v) => set({ slack: { ...s.slack, U0: v } })} error={U0 > 0 ? null : 'Must be > 0.'} />
          </div>
          <KeyValues
            items={[
              { k: 'Residence from slack', v: `${formatNumber(slack, { sig: 3 })} h` },
              { k: `Turning parcel (× ${TURNING_PARCEL_FACTOR})`, v: `${formatNumber(slack * TURNING_PARCEL_FACTOR, { sig: 3 })} h` },
            ]}
          />
        </div>
        <div>
          <p className="rf-subhead">Tidal-prism current (CRIT E9)</p>
          <p className="field__hint">Mean current through a section that fills and drains the basin each half tide: u ≈ A_basin·R / ((T/2)·A_section).</p>
          <div className="rf-grid2">
            <NumberField label="Basin area" unit="km²" value={s.prism.area} onChange={(v) => set({ prism: { ...s.prism, area: v } })} error={area > 0 ? null : 'Must be > 0.'} />
            <NumberField label="Tidal range R" unit="m" value={s.prism.range} onChange={(v) => set({ prism: { ...s.prism, range: v } })} error={range > 0 ? null : 'Must be > 0.'} />
            <NumberField label="Section width" unit="m" value={s.prism.width} onChange={(v) => set({ prism: { ...s.prism, width: v } })} error={width > 0 ? null : 'Must be > 0.'} />
            <NumberField label="Section depth" unit="m" value={s.prism.depth} onChange={(v) => set({ prism: { ...s.prism, depth: v } })} error={depth > 0 ? null : 'Must be > 0.'} />
          </div>
          <KeyValues items={[{ k: 'Mean tidal current', v: `${formatNumber(prism, { sig: 3 })} cm s⁻¹` }]} />
        </div>
      </div>
    </Card>
  );
}

function PairsCard({ obs, s, set }: { obs: ReturnType<typeof observed>; s: AnomalyToolsState; set: (p: Partial<AnomalyToolsState>) => void }) {
  const slope = num(s.salinitySlope);
  const sum = obs.summary;
  return (
    <Card
      title={
        <>
          Tomasetti et al. (2023) reef − control pairs <Explain entry={REEF_GLOSSARY.twoVector} />
        </>
      }
      lede="The 18 Table 5 pairs (SR1 − SC and SR2 − SC at 9 events, summer 2021; 6 of 9 events between 02:30 and 08:30 EDT (night or early morning): not to be annualised). ΔpH, ΔΩ and ΔpCO₂ are computed by the engine at each sample’s own T and S."
    >
      <NumberField
        label="TA–salinity slope for the salinity-corrected ΔTA"
        unit="µmol kg⁻¹ per unit S"
        value={s.salinitySlope}
        onChange={(v) => set({ salinitySlope: v })}
        error={Number.isFinite(slope) ? null : 'Enter a number.'}
        hint="46.6: reference line TA = 46.6·S + 670.6 (source unstated); in-bay fit 25.6 ± 15.3 (r² 0.10), SC-only 41.2 (CRIT G1-5; synthesis C1, E16 i)."
        className="rf-narrow"
      />
      <div className="table-scroll rf-scroll">
        <table className="data-table rf-table">
          <caption className="visually-hidden">Reef − control pairs</caption>
          <thead>
            <tr>
              <th scope="col">Event (EDT)</th>
              <th scope="col">Reef</th>
              <th scope="col" className="n">ΔTA</th>
              <th scope="col" className="n">ΔDIC</th>
              <th scope="col" className="n">ΔS</th>
              <th scope="col" className="n">ΔT (°C)</th>
              <th scope="col" className="n">ΔpH_T</th>
              <th scope="col" className="n">ΔΩ_cal</th>
              <th scope="col" className="n">ΔpCO₂ (µatm)</th>
              <th scope="col" className="n">CaCO₃-eq −ΔTA/2</th>
              <th scope="col" className="n">DIC_org ΔDIC − ΔTA/2</th>
              <th scope="col" className="n">ΔTA, S-corrected</th>
            </tr>
          </thead>
          <tbody>
            {obs.pairs.map((p) => (
              <tr key={pairKey(p)}>
                <th scope="row">{p.event}</th>
                <td>{p.reef}</td>
                <td className="n">{fmtSigned(p.dTA)}</td>
                <td className="n">{fmtSigned(p.dDIC)}</td>
                <td className="n">{fmtSigned(p.dS, 3)}</td>
                <td className="n">{fmtSigned(p.dT, 3)}</td>
                <td className="n">{fmtSigned(p.dpHTotal, 3)}</td>
                <td className="n">{fmtSigned(p.dOmegaCalcite, 3)}</td>
                <td className="n">{fmtSigned(p.dpCO2)}</td>
                <td className="n">{fmtSigned(p.caco3Eq)}</td>
                <td className="n">{fmtSigned(p.dicOrg)}</td>
                <td className="n">{Number.isFinite(slope) ? fmtSigned(salinityCorrectedTA(p.dTA, p.dS, slope)) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <KeyValues
        items={[
          { k: 'Mean / median ΔTA', v: `${fmtSigned(sum.meanDTA)} / ${fmtSigned(sum.medianDTA)} µmol kg⁻¹ (${sum.negativeDTA} of ${sum.n} negative)` },
          { k: 'Mean ΔDIC', v: `${fmtSigned(sum.meanDDIC)} µmol kg⁻¹` },
          { k: 'Mean CaCO₃-eq / DIC_org', v: `${fmtSigned(sum.meanCaCO3Eq)} / ${fmtSigned(sum.meanDicOrg)} µmol kg⁻¹` },
          { k: 'SD of CaCO₃-eq / DIC_org', v: `${formatNumber(sum.sdCaCO3Eq, { sig: 4 })} / ${formatNumber(sum.sdDicOrg, { sig: 4 })} µmol kg⁻¹` },
          { k: 'cov(NCC, NCP), critique convention', v: `${fmtSigned(sum.covNCCNCP)} (µmol kg⁻¹)²` },
        ]}
      />
      <p className="rf-table__foot">
        CaCO₃-eq &gt; 0: net calcification signal; DIC_org &gt; 0: net respiration signal (synthesis A3.5). Positive DIC_org with negative ΔTA means both
        processes raise pCO₂ in the sampled water; the decomposition does not say which organisms or which part of the site produced them.
      </p>
    </Card>
  );
}

function SlopesCard({ obs, base, atmosphere, options }: { obs: ReturnType<typeof observed>; base: { alkalinity: number; temperature: number; salinity: number } | null; atmosphere: { xCO2: number; pressureAtm: number }; options: EngineOptions }) {
  const reg = obs.summary.regression;
  const xs = obs.pairs.map((p) => p.dDIC);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const pad = 0.05 * (x1 - x0 || 1);
  const lo = x0 - pad;
  const hi = x1 + pad;
  const iso = useMemo(() => (base ? attempt(() => isocapnicReference(base, atmosphere, options)) : null), [base, atmosphere, options]);
  const sorted = [...obs.pairs].sort((a, b) => a.dDIC - b.dDIC);
  // lines are drawn inside the data's ΔTA window (padded) so they do not stretch the plot
  const ys = obs.pairs.map((p) => p.dTA);
  const yPad = 0.15 * (Math.max(...ys) - Math.min(...ys) || 1);
  const y0 = Math.min(...ys, 0) - yPad;
  const y1 = Math.max(...ys, 0) + yPad;
  const line = (a: number, b: number) => clippedLine(a, b, lo, hi, y0, y1);
  const fits = [
    { id: 'ols', label: `OLS ${formatNumber(reg.ols.slope, { sig: 3 })}`, pts: line(reg.ols.intercept, reg.ols.slope), dash: undefined, width: 2 },
    { id: 'rma', label: `RMA ${formatNumber(reg.rma.slope, { sig: 3 })}`, pts: line(reg.rma.intercept, reg.rma.slope), dash: '6 4', width: 2 },
    { id: 'inv', label: `Inverse OLS ${formatNumber(reg.inverseOls.slope, { sig: 3 })}`, pts: line(reg.inverseOls.intercept, reg.inverseOls.slope), dash: '1.5 3.5', width: 2 },
    { id: 'calc', label: 'Calcification vector 2:1', pts: line(0, 2), dash: '9 3 2 3', width: 1.25 },
    ...(iso?.ok ? [{ id: 'iso', label: `pCO₂-neutral 1/β = ${formatNumber(iso.value.slope, { sig: 4 })}`, pts: line(0, iso.value.slope), dash: '12 5', width: 1.25 }] : []),
  ];
  const loo = obs.summary.leaveOneOutP;
  const above = loo.filter((p) => p > 0.05).length;
  const ci = (c: [number, number]) => `${formatNumber(c[0], { sig: 3 })} to ${formatNumber(c[1], { sig: 3 })}`;
  return (
    <Card
      title={
        <>
          Slopes of ΔTA on ΔDIC <Explain entry={REEF_GLOSSARY.slopes} />
        </>
      }
      lede="Three fits of the same 18 points answer different questions when both anomalies are noisy; reference vectors are drawn through the origin for orientation."
    >
      <LineChart
        title="ΔTA vs ΔDIC (reef − control), Table 5 pairs"
        subtitle="µmol kg⁻¹. Points: pairs; lines: fits and reference vectors (calcification 2:1, pCO₂-neutral slope 1/β)."
        series={[
          { id: 'pairs', label: 'Pairs', x: sorted.map((p) => p.dDIC), y: sorted.map((p) => p.dTA), markers: true, width: 0, unit: 'µmol/kg' },
          ...fits.filter((l) => l.pts !== null).map((l) => ({ id: l.id, label: l.label, x: l.pts!.x, y: l.pts!.y, dash: l.dash, width: l.width, unit: 'µmol/kg' })),
        ]}
        references={[
          { orientation: 'x', value: 0 },
          { orientation: 'y', value: 0 },
        ]}
        xDomain={[lo, hi]}
        xLabel="ΔDIC (µmol kg⁻¹)"
        yLabel="ΔTA (µmol kg⁻¹)"
        exportName="reef-tomasetti-slopes"
        footnote={
          iso?.ok
            ? `1/β at the base water of the kernel (TA ${formatNumber(base!.alkalinity, { sig: 5 })}, S ${formatNumber(base!.salinity, { sig: 4 })}, ${formatNumber(base!.temperature, { sig: 4 })} °C) in equilibrium with the active atmosphere (pCO₂ ${formatNumber(iso.value.pCO2, { sig: 4 })} µatm; ψ ${formatNumber(iso.value.psi, { sig: 3 })}). At that state, anomalies below the line (less TA for their ΔDIC) raise pCO₂ and anomalies above it lower pCO₂, to first order; at the samples’ own (higher) pCO₂ the neutral slope differs, and each pair’s exact ΔpCO₂ is in the table above. Lines are drawn within the data’s ΔTA range.`
            : 'Lines are drawn within the data’s ΔTA range.'
        }
      />
      <div className="table-scroll">
        <table className="data-table rf-table">
          <caption className="visually-hidden">Slope estimates</caption>
          <thead>
            <tr>
              <th scope="col">Fit</th>
              <th scope="col" className="n">Slope</th>
              <th scope="col" className="n">95% CI</th>
              <th scope="col" className="n">Intercept (µmol kg⁻¹)</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">OLS, ΔTA on ΔDIC</th>
              <td className="n">
                {formatNumber(reg.ols.slope, { sig: 4 })} ± {formatNumber(reg.ols.slopeSE, { sig: 3 })}
              </td>
              <td className="n">{ci(reg.ols.ci95)}</td>
              <td className="n">
                {fmtSigned(reg.ols.intercept)} ± {formatNumber(reg.ols.interceptSE, { sig: 3 })}
              </td>
              <td>
                r² {formatNumber(reg.ols.r2, { sig: 3 })}; t {formatNumber(reg.ols.t, { sig: 3 })}, p {formatNumber(reg.ols.p, { sig: 3 })} ({reg.n - 2} df)
              </td>
            </tr>
            <tr>
              <th scope="row">Reduced major axis</th>
              <td className="n">{formatNumber(reg.rma.slope, { sig: 4 })}</td>
              <td className="n">{ci(reg.rma.ci95)}</td>
              <td className="n">{fmtSigned(reg.rma.intercept)}</td>
              <td>sign(r)·SD(ΔTA)/SD(ΔDIC); CI of Jolicoeur &amp; Mosimann (1968)</td>
            </tr>
            <tr>
              <th scope="row">Inverse OLS (1 / slope of ΔDIC on ΔTA)</th>
              <td className="n">{formatNumber(reg.inverseOls.slope, { sig: 4 })}</td>
              <td className="n">{ci(reg.inverseOls.ci95)}</td>
              <td className="n">{fmtSigned(reg.inverseOls.intercept)}</td>
              <td>CI by inverting the CI of the ΔDIC-on-ΔTA slope</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="rf-table__foot">
        Robustness (CRIT G5a-2): leaving out one pair at a time, {above} of {loo.length} refits give p &gt; 0.05 for the OLS slope (largest p{' '}
        {formatNumber(Math.max(...loo), { sig: 3 })}). Pearson r = {formatNumber(reg.r, { sig: 3 })}.
      </p>
    </Card>
  );
}

function EventAnalysis({ pairs, s, onChange, transit }: {
  pairs: PairAnomaly[];
  s: AnomalyToolsState;
  onChange: (update: (prev: AnomalyToolsState) => AnomalyToolsState) => void;
  transit: TransitKernelResult | null;
}) {
  const pair = pairs.find((p) => pairKey(p) === s.pair) ?? pairs[0];
  const key = pairKey(pair);
  const reference = figureOxygen(pair);
  const imported = s.oxygenFile?.pairs[key];
  const sourceText = imported
    ? `Paired oxygen observations from ${s.oxygenFile!.name}.`
    : reference?.source ?? 'No oxygen value on file for this pair.';
  const overridden = s.aouByPair[key] !== undefined;
  const aouText = s.aouByPair[key] ?? (imported ? String(Number(imported.deltaAOU.toFixed(4))) : reference?.value ?? '');
  const parsedAou = num(aouText);
  const parsedRq = num(s.rq);
  const aou = !overridden && imported ? imported.deltaAOU : Number.isFinite(parsedAou) ? parsedAou : null;
  const rq = parsedRq > 0 ? parsedRq : null;
  return (
    <>
      <EventBudgetComparison
        pair={pair}
        aou={aou}
        aouSource={aou === null ? 'missing' : overridden ? 'entered' : imported ? 'file' : 'reference'}
        controlOxygen={imported?.controlOxygen}
        rq={rq}
        transit={transit}
        settings={s.eventBudgets[key] ?? defaultEventBudgetSettings()}
        onSettings={(settings) => onChange((prev) => ({ ...prev, eventBudgets: { ...prev.eventBudgets, [key]: settings } }))}
      >
        <div className="rf-grid3">
          <label className="field">
            <span className="field__label">Sampling event and reef (EDT)</span>
            <select className="select" value={key} onChange={(e) => {
              const next = e.target.value;
              onChange((prev) => ({ ...prev, pair: next }));
            }}>
              {pairs.map((p) => <option key={pairKey(p)} value={pairKey(p)}>{p.event} · {p.reef} − SC</option>)}
            </select>
          </label>
          <div>
            <NumberField
              label="ΔAOU (reef − control)"
              unit="µmol/kg"
              value={aouText}
              onChange={(v) => onChange((prev) => ({ ...prev, aouByPair: { ...prev.aouByPair, [key]: v } }))}
              error={aouText.trim() && aou === null ? 'Enter a number.' : null}
              hint={overridden ? 'Your oxygen input for this pair.' : sourceText}
            />
            {overridden && (
              <button type="button" className="btn btn--small btn--quiet" onClick={() => onChange((prev) => {
                const overrides = { ...prev.aouByPair };
                delete overrides[key];
                return { ...prev, aouByPair: overrides };
              })}>{imported ? 'Use oxygen from file' : reference ? 'Use figure estimate' : 'Clear oxygen override'}</button>
            )}
          </div>
          <NumberField
            label="Respiratory quotient"
            unit="mol CO₂/mol O₂"
            value={s.rq}
            onChange={(v) => onChange((prev) => ({ ...prev, rq: v }))}
            error={rq === null ? 'Enter a value greater than zero.' : null}
            hint="CO₂ produced per O₂ consumed during aerobic respiration."
          />
        </div>
        <EventOxygenImport file={s.oxygenFile} onChange={(oxygenFile) => onChange((prev) => ({ ...prev, oxygenFile }))} />
      </EventBudgetComparison>
      <ClosureCard pair={pair} aou={aou} rq={rq} />
    </>
  );
}

function ClosureCard({ pair, aou, rq }: { pair: PairAnomaly; aou: number | null; rq: number | null }) {
  const res = aou !== null && rq !== null ? threeTracerClosure(pair.dTA, pair.dDIC, aou, rq) : null;
  return (
    <Card
      title={
        <>
          Three-tracer closure <Explain entry={REEF_GLOSSARY.threeTracer} />
        </>
      }
      lede={`For ${pairKey(pair)} (EDT), solve ΔTA = −2c + a, ΔDIC = −c + r + a and ΔAOU = r/RQ. Here c is calcification, r is aerobic respiration and a is an assumed 1:1 anaerobic TA and DIC source (µmol/kg). This diagnostic attributes the entire selected ΔAOU to respiration. The event comparison above accounts for the change in oxygen saturation with temperature and salinity.`}
    >
      {res ? (
        <KeyValues
          items={[
            { k: 'Calcification c', v: `${fmtSigned(res.c)} µmol kg⁻¹` },
            { k: 'Aerobic respiration r', v: `${fmtSigned(res.r)} µmol kg⁻¹` },
            { k: 'Anaerobic 1:1 source a', v: `${fmtSigned(res.a)} µmol kg⁻¹` },
          ]}
        />
      ) : (
        <p className="field__hint">Enter a valid ΔAOU and respiratory quotient in the event comparison above.</p>
      )}
      <p className="rf-table__foot">
        A large positive a means that aerobic respiration, as constrained by ΔAOU, cannot reconcile ΔTA and ΔDIC: the budget then closes only with a TA-and-DIC
        source (anaerobic, 1:1), or the anomaly has another cause such as mixing or a site difference. The closure itself does not say which (synthesis F16).
      </p>
    </Card>
  );
}

/**
 * The anomaly-tools section. Its inputs live in the tab's state (persisted with the rest of the tab under
 * 'wcs.reef.v1'); pass `state` and `onChange`, or omit them to keep the inputs local (tests).
 */
export function AnomalyTools({
  options,
  atmosphere,
  constantsLabel,
  recommended,
  onUseRecommended,
  state,
  onChange,
}: {
  options: EngineOptions;
  atmosphere: { xCO2: number; pressureAtm: number };
  constantsLabel: string;
  recommended: { id: string; label: string } | null;
  onUseRecommended: () => void;
  state?: AnomalyToolsState;
  onChange?: (update: (prev: AnomalyToolsState) => AnomalyToolsState) => void;
}) {
  const [local, setLocal] = useState<AnomalyToolsState>(defaultAnomalyState);
  const s = state ?? local;
  const setS = onChange ?? setLocal;
  const set = (p: Partial<AnomalyToolsState>) => setS((prev) => ({ ...prev, ...p }));
  const obs = useMemo(() => attempt(() => observed(options)), [options]);
  const refs = useMemo(() => (obs.ok ? obs.value.references : []), [obs]);
  const parsed = useMemo(() => parseKernelForm(s.kernel), [s.kernel]);
  const point = useMemo(() => parsed.input ? attempt(() => kernelAt(parsed.input!, options)) : null, [parsed, options]);
  return (
    <div className="rf-anomaly">
      <div className="rf-constants">
        <span>
          Constants: <strong>{constantsLabel}</strong>. Table 5 was computed with the authors’ CO2SYS settings (Millero 2010 K1 K2).
        </span>
        {recommended ? (
          <button type="button" className="btn btn--small" onClick={onUseRecommended} title="Changes Constants for every tab">
            Use {recommended.label}
          </button>
        ) : null}
        <button type="button" className="btn btn--small btn--quiet" onClick={() => setS(() => defaultAnomalyState())}>
          Reset the anomaly tools
        </button>
      </div>
      {!obs.ok ? (
        <Callout tone="error" title="The Table 5 pairs could not be evaluated">
          {obs.error}
        </Callout>
      ) : null}
      {obs.ok && <EventAnalysis pairs={obs.value.pairs} s={s} onChange={setS} transit={point?.ok ? point.value : null} />}
      <KernelCard s={s} set={set} options={options} refs={refs} parsed={parsed} point={point} />
      <KernelMcCard s={s} set={set} options={options} refs={refs} />
      <ChecksCard s={s} set={set} />
      {obs.ok ? (
        <>
          <PairsCard obs={obs.value} s={s} set={set} />
          <SlopesCard obs={obs.value} base={parsed.input?.base ?? null} atmosphere={atmosphere} options={options} />
        </>
      ) : null}
    </div>
  );
}
