import { useMemo, useState, type ReactNode } from 'react';
import type { PHScale } from '../../../engine';
import { carbonUnits, type BoxRunSeries } from '../../../models/box';
import { DASH, downloadCsv, LineChart, seriesColor, type LineSeries, type ReferenceLine } from '../../charts';
import { Callout, Explain, Segmented } from '../../components';
import { formatNumber, formatSci } from '../../lib/format';
import { K1K2_INFO, KF_INFO, PH_SCALE_LABEL } from '../../settings/optionInfo';
import { CACO3_CHECK_TOLERANCE, HORIZON_CLASS_TEXT, type FractionSummary } from './analysis';
import { allSeriesRows } from './exportRows';
import { TX_GLOSSARY } from './glossary';
import type { SingleOutcome } from './runner';

const MUTED = 'var(--chart-muted)';
const INK = 'var(--chart-ink-2)';

const fmt = (x: number | null | undefined, sig = 4) => formatNumber(x, { sig });
const pct = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? '—' : `${formatNumber(100 * x, { sig: 3 })} %`);

function direction(x: number): string {
  if (!Number.isFinite(x) || x === 0) return 'no net exchange';
  return x < 0 ? 'release to the air' : 'uptake from the air';
}

function fraction(f: FractionSummary): { text: string; note: string | null } {
  if (f.value === null) return { text: '—', note: f.reason };
  return { text: pct(f.value), note: f.mixedSigns ? f.reason : null };
}

/** "a" or "a–b" for the finite values of a τ series. */
function receivingTauRange(tau: number[]): string {
  let lo = Infinity;
  let hi = -Infinity;
  for (const x of tau) {
    if (!Number.isFinite(x)) continue;
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  if (!(lo <= hi)) return '∞';
  return hi - lo > 1e-6 * hi ? `${fmt(lo, 3)}–${fmt(hi, 3)}` : fmt(lo, 3);
}

/** |basisFactor − 1| above which the in-situ linear expectation is shown and the background is named. */
const BASIS_NOTE = 0.02;
/** |split/linear − 1| above which the departure from the linear expectation is explained. */
const SPLIT_NOTE = 0.05;

const RECEIVING_BACKGROUND_TEXT: Record<string, string> = {
  inSitu: 'the counterfactual water in situ (its own pCO₂)',
  airEquilibrium: 'the counterfactual water brought to air equilibrium',
  fixed: 'a fixed receiving water',
};

/**
 * Why the realised share departs from τ_res/(τ_res + τ_eq), naming only causes the run shows: a chemistry check that
 * failed, a background away from air equilibrium (synthesis B4), a large anomaly (nonlinearity) or otherwise varying
 * forcing. Null when the share is within 5 % of the linear value (or cannot be compared).
 */
function shareNote(outcome: SingleOutcome): string | null {
  const { result: r, analysis: a } = outcome;
  const k = a.kpis;
  if (!Number.isFinite(r.config.residenceTime)) return null;
  if (r.checks.alkalinityBelowZero || r.checks.precipitationUndersaturated) {
    return 'The run water left the range where its prescribed process rates are chemically meaningful (see Model warnings), so the comparison with the linear value does not apply.';
  }
  const split = k.resolvedSplit;
  if (split.value === null || split.mixedSigns || !(k.linearExpectation > 0)) return null;
  if (!(Math.abs(split.value / k.linearExpectation - 1) > SPLIT_NOTE)) return null;
  const parts: string[] = [];
  const background = Number.isFinite(k.basisFactor) && Math.abs(k.basisFactor - 1) > BASIS_NOTE && k.linearExpectationInSitu > 0;
  if (background) {
    parts.push(
      `The background (twin) water is not at air equilibrium (pCO₂ ${fmt(r.counterfactual.pCO2[0])} µatm vs ${fmt(a.airPCO2[0])} µatm for water in equilibrium with the air at t = 0): the local flux follows its in-situ buffering (ψ ${fmt(k.psi.twinStart, 3)}) while exports and the committed exchange are booked at air equilibrium (ψ ${fmt(k.psiEquilibrium.start, 3)}), which scales the linear share by ${fmt(k.basisFactor, 3)} to ${pct(k.linearExpectationInSitu)} (synthesis B4).`,
    );
  }
  // what the background does not explain
  const reference = background ? k.linearExpectationInSitu : k.linearExpectation;
  if (Math.abs(split.value / reference - 1) > SPLIT_NOTE) {
    if (k.maxPCO2Departure > 0.1) {
      parts.push(`Large anomaly (run pCO₂ up to ${pct(k.maxPCO2Departure)} from the twin): τ_eq changes with it, so the model departs from the linear value.`);
    } else {
      parts.push(
        `${background ? 'The remaining difference' : 'The difference'} (${pct(split.value)} vs ${pct(reference)}) comes from the size of the anomaly (run pCO₂ up to ${pct(k.maxPCO2Departure)} from the twin, so τ_eq changes with it) or from forcing and rates that vary during the run (τ_eq here is rate-averaged).`,
      );
    }
  }
  return parts.join(' ');
}

function Kpi({ label, value, unit, sub, tone }: { label: ReactNode; value: ReactNode; unit?: string; sub?: ReactNode; tone?: 'ok' | 'warn' }) {
  return (
    <div className={`tx-kpi${tone ? ` tx-kpi--${tone}` : ''}`} role="listitem">
      <span className="tx-kpi__label">{label}</span>
      <span className="tx-kpi__value">
        {value}
        {unit ? <span className="tx-kpi__unit"> {unit}</span> : null}
      </span>
      {sub ? <span className="tx-kpi__sub">{sub}</span> : null}
    </div>
  );
}

type ChemKey = 'dic' | 'ta' | 'pH' | 'omegaCa' | 'omegaAr' | 'o2' | 'potential' | 'psi' | 'tau' | 'rf';
type EnvKey = 'T' | 'S' | 'wind' | 'k' | 'xCO2' | 'receivingTau';

const CHEM: Record<ChemKey, { label: string; unit: string; get: (s: BoxRunSeries) => number[] }> = {
  dic: { label: 'DIC', unit: 'µmol/kg', get: (s) => s.states.map((w) => w.dic) },
  ta: { label: 'TA', unit: 'µmol/kg', get: (s) => s.states.map((w) => w.alkalinity) },
  pH: { label: 'pH', unit: '', get: (s) => s.pH },
  omegaCa: { label: 'Ω calcite', unit: '', get: (s) => s.omegaCalcite },
  omegaAr: { label: 'Ω aragonite', unit: '', get: (s) => s.omegaAragonite },
  o2: { label: 'O₂', unit: 'µmol/kg', get: (s) => s.states.map((w) => w.oxygen) },
  potential: { label: 'DIC_eq − DIC', unit: 'µmol/kg', get: (s) => s.potentialUptake },
  psi: { label: 'ψ', unit: 'mol/mol', get: (s) => s.psi },
  tau: { label: 'τ_eq', unit: 'd', get: (s) => s.equilibrationTime.map((t) => (Number.isFinite(t) ? t : Number.NaN)) },
  rf: { label: 'Revelle factor', unit: '', get: (s) => s.revelleFactor },
};

export function ResultsView({ outcome, pHScale }: { outcome: SingleOutcome; pHScale: PHScale }) {
  const { result: r, analysis: a } = outcome;
  const [gas, setGas] = useState<'pCO2' | 'fCO2'>('pCO2');
  const [chem, setChem] = useState<ChemKey>('dic');
  const [env, setEnv] = useState<EnvKey>('T');
  const t = r.times;
  const last = t.length - 1;
  const flushed = Number.isFinite(r.config.residenceTime);
  const k = a.kpis;

  const pco2Series = useMemo<LineSeries[]>(
    () =>
      gas === 'pCO2'
        ? [
            { id: 'run', label: 'Box water (run)', x: t, y: r.run.pCO2, color: seriesColor(1), unit: 'µatm' },
            { id: 'twin', label: 'Counterfactual twin (no processes)', x: t, y: r.counterfactual.pCO2, color: seriesColor(2), dash: DASH.dashed, unit: 'µatm' },
            { id: 'air', label: 'Air (pCO₂ of water in equilibrium)', x: t, y: a.airPCO2, color: MUTED, dash: DASH.dotted, unit: 'µatm' },
          ]
        : [
            { id: 'run', label: 'Box water (run)', x: t, y: r.run.fCO2, color: seriesColor(1), unit: 'µatm' },
            { id: 'twin', label: 'Counterfactual twin (no processes)', x: t, y: r.counterfactual.fCO2, color: seriesColor(2), dash: DASH.dashed, unit: 'µatm' },
            { id: 'air', label: 'Air fCO₂', x: t, y: r.environment.fCO2Air, color: MUTED, dash: DASH.dotted, unit: 'µatm' },
          ],
    [gas, r, a, t],
  );

  const fluxSeries = useMemo<LineSeries[]>(
    () => [
      { id: 'attr', label: 'Attributable (run − twin)', x: t, y: r.attributable.co2Flux, color: seriesColor(1), width: 2.5, unit: 'mmol m⁻² d⁻¹' },
      { id: 'run', label: 'Run', x: t, y: r.run.co2Flux, color: seriesColor(3), dash: DASH.dashed, unit: 'mmol m⁻² d⁻¹' },
      { id: 'twin', label: 'Counterfactual twin', x: t, y: r.counterfactual.co2Flux, color: seriesColor(2), dash: DASH.dotted, unit: 'mmol m⁻² d⁻¹' },
    ],
    [r, t],
  );

  const ledgerSeries = useMemo<LineSeries[]>(() => {
    const L = a.ledger;
    const s: LineSeries[] = [
      { id: 'committed', label: 'Committed (total)', x: t, y: L.committed, color: INK, dash: DASH.dashDot, width: 1.75, unit: 'mol C m⁻²' },
      { id: 'local', label: 'Realised locally', x: t, y: L.local, color: seriesColor(1), width: 2.5, unit: 'mol C m⁻²' },
      { id: 'inBox', label: 'Still in the box', x: t, y: L.inBox, color: seriesColor(5), dash: DASH.dotted, unit: 'mol C m⁻²' },
    ];
    if (flushed) {
      s.push({ id: 'exported', label: 'Exported unequilibrated', x: t, y: L.exported, color: seriesColor(2), unit: 'mol C m⁻²' });
      if (L.downstream && L.deferred) {
        s.push(
          { id: 'downstream', label: 'Realised downstream', x: t, y: L.downstream, color: seriesColor(3), unit: 'mol C m⁻²' },
          { id: 'deferred', label: 'Exported, not yet realised', x: t, y: L.deferred, color: seriesColor(4), dash: DASH.dashed, unit: 'mol C m⁻²' },
        );
      }
    }
    return s;
  }, [a, t, flushed]);

  const fractionSeries = useMemo<LineSeries[]>(() => {
    const s: LineSeries[] = [{ id: 'realized', label: 'Realised locally ÷ committed', x: t, y: a.realizedSeries, color: seriesColor(1) }];
    if (flushed) s.push({ id: 'split', label: 'Realised locally ÷ (realised locally + exported)', x: t, y: a.splitSeries, color: seriesColor(2), dash: DASH.dashed });
    return s;
  }, [a, t, flushed]);
  const basisDiffers = flushed && Number.isFinite(k.basisFactor) && Math.abs(k.basisFactor - 1) > BASIS_NOTE;
  const fractionRefs: ReferenceLine[] =
    flushed && Number.isFinite(k.linearExpectation)
      ? [
          { orientation: 'y', value: k.linearExpectation, label: `linear τ_res/(τ_res + τ_eq) = ${fmt(k.linearExpectation, 3)}` },
          ...(basisDiffers && Number.isFinite(k.linearExpectationInSitu)
            ? [{ orientation: 'y' as const, value: k.linearExpectationInSitu, label: `in-situ basis × ${fmt(k.basisFactor, 3)} = ${fmt(k.linearExpectationInSitu, 3)}` }]
            : []),
        ]
      : [];
  const note = shareNote(outcome);
  const check = k.caco3Check;

  const chemInfo = CHEM[chem];
  const chemLabel = chem === 'pH' ? `pH (${PH_SCALE_LABEL[pHScale]})` : chemInfo.label;
  const chemSeries = useMemo<LineSeries[]>(
    () => [
      { id: 'run', label: 'Run', x: t, y: chemInfo.get(r.run), color: seriesColor(1), unit: chemInfo.unit },
      { id: 'twin', label: 'Counterfactual twin', x: t, y: chemInfo.get(r.counterfactual), color: seriesColor(2), dash: DASH.dashed, unit: chemInfo.unit },
    ],
    [chemInfo, r, t],
  );

  const envOptions: { value: EnvKey; label: string }[] = [
    { value: 'T', label: 'T' },
    { value: 'S', label: 'S' },
    { value: 'wind', label: 'U₁₀' },
    { value: 'k', label: 'k(CO₂)' },
    { value: 'xCO2', label: 'xCO₂' },
    ...(r.receiving ? [{ value: 'receivingTau' as const, label: 'τ_eq downstream' }] : []),
  ];
  const envKey: EnvKey = env === 'receivingTau' && !r.receiving ? 'T' : env;
  const envSpec: Record<EnvKey, { label: string; unit: string; y: number[] }> = {
    T: { label: 'Temperature', unit: '°C', y: r.environment.temperature },
    S: { label: 'Salinity', unit: '', y: r.environment.salinity },
    wind: { label: 'Wind speed U₁₀', unit: 'm/s', y: r.environment.windSpeed },
    k: {
      label:
        r.config.co2Exchange === false
          ? 'CO₂ transfer velocity k from the wind (not applied: air–sea CO₂ exchange in the box is off)'
          : 'CO₂ transfer velocity k (at the water’s Schmidt number)',
      unit: 'cm/h',
      y: r.environment.kCO2,
    },
    xCO2: { label: 'Atmospheric xCO₂', unit: 'ppm', y: r.environment.xCO2 },
    receivingTau: { label: 'τ_eq of the receiving water', unit: 'd', y: r.receiving ? r.receiving.tau.map((x) => (Number.isFinite(x) ? x : Number.NaN)) : [] },
  };
  const envSel = envSpec[envKey];

  const split = fraction(k.resolvedSplit);
  const realized = fraction(k.realizedOfCommitted);
  const closureBroken = !(a.closure.maxRelative <= 1e-9);
  const cons = a.constants;
  const totals = k.totals;
  const pendingDownstream =
    totals.downstreamCommittedRealized !== null && totals.downstreamRealizedByEnd !== null
      ? totals.downstreamCommittedRealized - totals.downstreamRealizedByEnd
      : null;
  const ledgerRows: { label: ReactNode; value: number | null; indent?: boolean; strong?: boolean }[] = [
    { label: <>Realised locally (box air–sea)</>, value: totals.local },
    ...(flushed
      ? [
          { label: <>Exported unequilibrated <Explain entry={TX_GLOSSARY.exported} /></>, value: totals.exported },
          ...(totals.downstreamRealizedByEnd !== null
            ? [
                { label: 'realised downstream by the end', value: totals.downstreamRealizedByEnd, indent: true },
                { label: 'still equilibrating downstream (will be realised)', value: pendingDownstream, indent: true },
                { label: 'carried below the surface unrealised (deferred)', value: totals.downstreamUnrealized, indent: true },
              ]
            : []),
        ]
      : []),
    { label: <>Still in the box <Explain entry={TX_GLOSSARY.inBox} /></>, value: totals.inBox },
    { label: <>Committed exchange (total) <Explain entry={TX_GLOSSARY.committed} /></>, value: totals.committed, strong: true },
  ];

  const xLabel = 'Time (days)';
  const subtitle = `${r.config.depth} m, ${flushed ? `τ_res ${fmt(r.config.residenceTime, 4)} d` : 'closed'}; ${r.config.processes?.length ?? 0} process(es)`;

  return (
    <div className="tx-results">
      <div className="tx-kpis" role="list" aria-label="Key results">
        <Kpi
          label={
            <>
              τ_eq <Explain entry={TX_GLOSSARY.tauEq} />
            </>
          }
          value={fmt(k.tauEq.mean, 3)}
          unit="d"
          sub={
            <>
              twin water, rate-averaged{Number.isFinite(k.tauEq.min) && k.tauEq.max - k.tauEq.min > 1e-6 * k.tauEq.mean ? ` (${fmt(k.tauEq.min, 3)}–${fmt(k.tauEq.max, 3)} d)` : ''}; run water at
              t = 0: {fmt(k.tauEq.runStart, 3)} d
            </>
          }
        />
        <Kpi
          label={
            <>
              ψ at air equilibrium <Explain term="psi" />
            </>
          }
          value={fmt(k.psiEquilibrium.start, 3)}
          unit="mol/mol"
          sub={
            <>
              twin water equilibrated with the air at t = 0 ({fmt(k.psiEquilibrium.end, 3)} at the end; synthesis B4); in situ {fmt(k.psi.twinStart, 3)}
              {k.committedPerCaCO3 !== null ? `; this run commits ${fmt(k.committedPerCaCO3, 3)} mol CO₂ per mol CaCO₃` : ''}
              {check
                ? check.flagged
                  ? ` (outside ψ at air equilibrium over the run, ${fmt(check.psiRange[0], 3)}–${fmt(check.psiRange[1], 3)}, by ${pct(check.deviation)}: see below)`
                  : ` (consistent with ψ at air equilibrium within ${pct(CACO3_CHECK_TOLERANCE)})`
                : ''}
            </>
          }
          tone={check?.flagged ? 'warn' : undefined}
        />
        <Kpi
          label={
            <>
              Committed exchange <Explain entry={TX_GLOSSARY.committed} />
            </>
          }
          value={fmt(totals.committed, 3)}
          unit="mol C m⁻²"
          sub={`${direction(totals.committed)}; + = into the water`}
        />
        <Kpi
          label="Realised in the box so far"
          value={realized.text}
          sub={realized.note ?? 'of the committed exchange, by the end of the run'}
        />
        <Kpi
          label={
            <>
              Realised share vs linear <Explain entry={TX_GLOSSARY.linear} />
            </>
          }
          value={flushed ? `${split.text} vs ${pct(k.linearExpectation)}` : 'closed box'}
          sub={
            <>
              {flushed
                ? split.note ?? 'realised ÷ (realised + exported) vs τ_res/(τ_res + τ_eq) (background at air equilibrium)'
                : Number.isFinite(k.tauEq.mean)
                  ? 'no export: everything is eventually realised in the box (linear expectation 1)'
                  : 'no export and no air–sea CO₂ exchange in the box: nothing is realised in it (linear expectation 0)'}
              {basisDiffers ? `; ${pct(k.linearExpectationInSitu)} with the background’s in-situ ψ (× ${fmt(k.basisFactor, 3)})` : ''}
              {note ? `. ${note}` : ''}
            </>
          }
        />
        <Kpi
          label={
            <>
              Bookkeeping closure <Explain entry={TX_GLOSSARY.closure} />
            </>
          }
          value={formatSci(a.closure.maxRelative, 2)}
          sub="integrated source terms vs the change in DIC/TA, run and twin; holds by construction (explicit RK), not a test of the physics"
          tone={closureBroken ? 'warn' : undefined}
        />
      </div>

      {cons.switched.includes('k1k2') ? (
        <Callout tone="warn" title="The K1, K2 formulation switches during this run">
          The active constants choose their formulation from temperature and salinity, and the run crosses a switching point. Values on either
          side use different constants: a jump at a switch is an artefact of the constant choice, not chemistry (synthesis H27). Choose a fixed
          set in Constants to avoid it. Formulations in use (engine, checked at each output time):
          <ul>
            {cons.segments.map((s, i) => (
              <li key={i}>
                t = {fmt(s.start, 4)}–{fmt(s.end, 4)} d: K1, K2 {K1K2_INFO[s.resolved.k1k2]?.short ?? s.resolved.k1k2}; KF {KF_INFO[s.resolved.kf]?.short ?? s.resolved.kf}
              </li>
            ))}
          </ul>
          <details>
            <summary>Engine notes at each switch</summary>
            <ul>
              {cons.segments.flatMap((s, i) => s.notes.map((n, j) => <li key={`${i}-${j}`}>{n}</li>))}
            </ul>
          </details>
        </Callout>
      ) : cons.switched.length > 0 ? (
        <Callout tone="info" title={`Constant selection changes during this run (${cons.switched.join(', ')})`}>
          K1 and K2 do not change, but{' '}
          {cons.switched.includes('kf') ? 'the HF constant (KF) switches between formulations' : 'another constant switches formulation'} as temperature or
          salinity cross a switching point:{' '}
          {cons.segments
            .map((s) => `t = ${fmt(s.start, 4)}–${fmt(s.end, 4)} d: KF ${KF_INFO[s.resolved.kf]?.short ?? s.resolved.kf}`)
            .join('; ')}
          .
        </Callout>
      ) : cons.automatic && cons.segments[0] ? (
        <p className="tx-note">
          Automatic constant choice: no switch during this run (K1, K2 {K1K2_INFO[cons.segments[0].resolved.k1k2]?.short ?? cons.segments[0].resolved.k1k2}; KF{' '}
          {KF_INFO[cons.segments[0].resolved.kf]?.short ?? cons.segments[0].resolved.kf} throughout).
        </p>
      ) : null}
      {cons.validity.changed ? (
        <Callout tone="warn" title="K1, K2 are outside their published range for part of the run">
          <ul>
            {cons.validity.segments.map((s, i) => (
              <li key={i}>
                t = {fmt(s.start, 4)}–{fmt(s.end, 4)} d: {s.messages.length ? s.messages.join(' ') : 'inside the published range'}
              </li>
            ))}
          </ul>
        </Callout>
      ) : null}
      {r.warnings.length > 0 ? (
        <Callout tone="warn" title={`Model warnings (${r.warnings.length})`}>
          <ul>
            {r.warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Callout>
      ) : null}
      {check?.flagged ? (
        <Callout tone="warn" title="Consistency check: committed exchange per mol CaCO₃">
          This run commits {fmt(check.committedPerCaCO3, 3)} mol CO₂ per mol CaCO₃, outside ψ at air equilibrium of the counterfactual water over the run
          ({fmt(check.psiRange[0], 3)}–{fmt(check.psiRange[1], 3)}) by {pct(check.deviation)}. For CaCO₃ alone they agree within a few percent (finite step,
          temperature path; synthesis A2, B4); a larger gap points to a very large anomaly (nonlinear chemistry: see the warnings) or an error in the inputs
          or the model.
        </Callout>
      ) : null}

      <div className="tx-charts">
        <div className="tx-chartwrap">
          <Segmented<'pCO2' | 'fCO2'>
            ariaLabel="Gas quantity"
            value={gas}
            onChange={setGas}
            options={[
              { value: 'pCO2', label: 'pCO₂' },
              { value: 'fCO2', label: 'fCO₂' },
            ]}
          />
          <LineChart
            title={`${gas === 'pCO2' ? 'pCO₂' : 'fCO₂'}: box water vs air`}
            subtitle={subtitle}
            series={pco2Series}
            xLabel={xLabel}
            yLabel={`${gas === 'pCO2' ? 'pCO₂' : 'fCO₂'} (µatm)`}
            exportName={`time-exchange-${gas}`}
            footnote="Water above the air line releases CO₂, below it takes CO₂ up. The twin has the same water, flushing and forcing with every process off."
          />
        </div>
        <LineChart
          title="Air–sea CO₂ flux"
          subtitle={`${subtitle}. + = into the water (uptake), − = release to the air`}
          series={fluxSeries}
          references={[{ orientation: 'y', value: 0, label: 'no exchange' }]}
          xLabel={xLabel}
          yLabel="Flux (mmol m⁻² d⁻¹, + into water)"
          exportName="time-exchange-airsea-flux"
          footnote="Attributable = run − counterfactual twin: the change in air–sea exchange caused by the processes (synthesis B6, L8)."
        />
        <LineChart
          title="Attributable CO₂ exchange ledger (cumulative)"
          subtitle={`${subtitle}. + = CO₂ into the water (removed from the air), − = released to the air`}
          series={ledgerSeries}
          references={[{ orientation: 'y', value: 0 }]}
          xLabel={xLabel}
          yLabel="mol C m⁻² (+ into water)"
          exportName="time-exchange-ledger"
          footnote={
            <>
              Committed = realised locally + exported + still in the box; exported = realised downstream + not yet realised. Stored carbon (CaCO₃,
              organic matter) is a separate ledger below and is never counted here.
            </>
          }
        />
        <LineChart
          title="Share of the committed exchange realised in the box"
          subtitle={subtitle}
          series={fractionSeries}
          references={fractionRefs}
          xLabel={xLabel}
          yLabel="Fraction"
          exportName="time-exchange-realised-share"
          footnote={
            flushed
              ? 'In the linear limit the dashed line equals τ_res/(τ_res + τ_eq) at all times when the background water is at air equilibrium; otherwise the share is scaled by ψ_in/ψ_eq (the in-situ basis line, synthesis B4, B5). Other departures show nonlinearity (τ_eq changes with the anomaly) or varying forcing.'
              : Number.isFinite(k.tauEq.mean)
                ? 'Closed box: the share rises towards 1 with the e-folding time τ_eq.'
                : 'Closed box without air–sea CO₂ exchange: nothing is realised.'
          }
        />
        <div className="tx-chartwrap">
          <label className="tx-chartwrap__pick">
            <span>Quantity</span>
            <select className="select select--small" value={chem} onChange={(e) => setChem(e.target.value as ChemKey)}>
              {(Object.keys(CHEM) as ChemKey[]).map((key) => (
                <option key={key} value={key}>
                  {key === 'pH' ? `pH (${PH_SCALE_LABEL[pHScale]})` : CHEM[key].label}
                </option>
              ))}
            </select>
          </label>
          <LineChart
            title={`${chemLabel}: run and counterfactual twin`}
            subtitle={subtitle}
            series={chemSeries}
            xLabel={xLabel}
            yLabel={chemInfo.unit ? `${chemLabel} (${chemInfo.unit})` : chemLabel}
            exportName={`time-exchange-${chem}`}
          />
        </div>
        <div className="tx-chartwrap">
          <Segmented<EnvKey> ariaLabel="Forcing" value={envKey} onChange={setEnv} options={envOptions} />
          <LineChart
            title={envSel.label}
            subtitle="Forcing and gas exchange (shared by the run and the twin)"
            series={[{ id: 'env', label: envSel.label, x: t, y: envSel.y, color: seriesColor(1), unit: envSel.unit }]}
            xLabel={xLabel}
            yLabel={envSel.unit ? `${envSel.label} (${envSel.unit})` : envSel.label}
            exportName={`time-exchange-forcing-${envKey}`}
          />
        </div>
      </div>

      <div className="tx-tables">
        <section className="tx-card" aria-labelledby="tx-ledger-title">
          <h3 id="tx-ledger-title" className="tx-card__title">
            Atmospheric CO₂ ledger at the end (attributable)
          </h3>
          <p className="tx-card__lede">+ = CO₂ into the water (removed from the air); − = released to the air. Run − counterfactual twin.</p>
          <div className="table-scroll">
            <table className="data-table">
              <caption className="visually-hidden">Atmospheric CO₂ ledger</caption>
              <thead>
                <tr>
                  <th scope="col">Term</th>
                  <th scope="col" className="n">
                    mol C m⁻²
                  </th>
                  <th scope="col" className="n">
                    g C m⁻²
                  </th>
                  <th scope="col" className="n">
                    t CO₂ ha⁻¹
                  </th>
                  <th scope="col" className="n">
                    Whole box (mol C)
                  </th>
                </tr>
              </thead>
              <tbody>
                {ledgerRows.map((row, i) => {
                  const u = row.value === null ? null : carbonUnits(row.value);
                  return (
                    <tr key={i} className={row.strong ? 'tx-row--total' : undefined}>
                      <th scope="row" className={row.indent ? 'tx-indent' : undefined}>
                        {row.label}
                      </th>
                      <td className="n">{fmt(u?.molCPerM2)}</td>
                      <td className="n">{fmt(u?.gCPerM2)}</td>
                      <td className="n">{fmt(u?.tCO2PerHa)}</td>
                      <td className="n">{fmt(u ? u.molCPerM2 * r.area : null)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tx-note">
            Background (counterfactual twin) air–sea exchange over the run: {fmt(r.totals.localAirSea.counterfactual)} mol C m⁻² ({direction(r.totals.localAirSea.counterfactual)}
            ); run total {fmt(r.totals.localAirSea.run)} mol C m⁻². Only the difference is attributable to the processes.
          </p>
          {r.receiving ? (
            <p className="tx-note">
              Downstream: the receiving water’s τ_eq is {receivingTauRange(r.receiving.tau)} d, from {RECEIVING_BACKGROUND_TEXT[r.receiving.background] ?? 'the receiving water'}{' '}
              at the time of export. Exports are valued at the background water brought to air equilibrium (its final state, synthesis B6 L5).
            </p>
          ) : null}
        </section>

        <section className="tx-card" aria-labelledby="tx-stored-title">
          <h3 id="tx-stored-title" className="tx-card__title">
            Stored-carbon ledger (stocks, not atmospheric removals) <Explain entry={TX_GLOSSARY.stored} />
          </h3>
          {a.stored.length === 0 ? (
            <p className="field__hint">No process moved carbon into or out of a stored pool.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <caption className="visually-hidden">Stored-carbon ledger</caption>
                <thead>
                  <tr>
                    <th scope="col">Pool</th>
                    <th scope="col" className="n">
                      mol C m⁻²
                    </th>
                    <th scope="col" className="n">
                      g C m⁻²
                    </th>
                    <th scope="col" className="n">
                      Whole box (mol C)
                    </th>
                    <th scope="col">Processes</th>
                  </tr>
                </thead>
                <tbody>
                  {a.stored.map((s) => (
                    <tr key={s.pool}>
                      <th scope="row">{s.label}</th>
                      <td className="n">{fmt(s.molC)}</td>
                      <td className="n">{fmt(s.units.gCPerM2)}</td>
                      <td className="n">{fmt(s.boxMol)}</td>
                      <td>{s.processes.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="tx-note">
            + = carbon moved from the water into the pool. Whether the atmosphere gained or lost CO₂ is the ledger above: for CaCO₃ precipitation the
            committed exchange is a release of about ψ per mol, not a removal.
          </p>
        </section>

        <section className="tx-card" aria-labelledby="tx-horizon-title">
          <h3 id="tx-horizon-title" className="tx-card__title">
            Ledger at Halloran’s horizons <Explain entry={TX_GLOSSARY.horizons} />
          </h3>
          <div className="table-scroll">
            <table className="data-table">
              <caption className="visually-hidden">Attributable exchange at Halloran’s horizons</caption>
              <thead>
                <tr>
                  <th scope="col">Horizon</th>
                  <th scope="col" className="n">
                    t (d)
                  </th>
                  <th scope="col" className="n">
                    Realised locally
                  </th>
                  {flushed ? (
                    <>
                      <th scope="col" className="n">
                        Exported
                      </th>
                      <th scope="col" className="n">
                        Realised downstream
                      </th>
                      <th scope="col" className="n">
                        Not yet realised
                      </th>
                    </>
                  ) : null}
                  <th scope="col" className="n">
                    In the box
                  </th>
                  <th scope="col" className="n">
                    Committed
                  </th>
                  <th scope="col" className="n">
                    Seen by the air
                  </th>
                </tr>
              </thead>
              <tbody>
                {a.horizons.map((h) => (
                  <tr key={h.label}>
                    <th scope="row">
                      {h.label}
                      <span className="tx-sub">{h.klass === 'end' ? 'end of the run' : `${h.klass}: ${HORIZON_CLASS_TEXT[h.klass]}`}</span>
                    </th>
                    <td className="n">{fmt(h.t)}</td>
                    <td className="n">{fmt(h.local)}</td>
                    {flushed ? (
                      <>
                        <td className="n">{fmt(h.exported)}</td>
                        <td className="n">{h.downstream === null ? '—' : fmt(h.downstream)}</td>
                        <td className="n">{h.deferred === null ? '—' : fmt(h.deferred)}</td>
                      </>
                    ) : null}
                    <td className="n">{fmt(h.inBox)}</td>
                    <td className="n">{fmt(h.committed)}</td>
                    <td className="n">{fraction(h.seenByAir).text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tx-note">mol C m⁻², + = into the water. Times are from the start of the run. “Seen by the air” = (realised locally + downstream) ÷ committed.</p>
        </section>

        <section className="tx-card" aria-labelledby="tx-proc-title">
          <h3 id="tx-proc-title" className="tx-card__title">
            Processes and budget closure
          </h3>
          {r.processes.length > 0 ? (
            <div className="table-scroll">
              <table className="data-table">
                <caption className="visually-hidden">Process extents</caption>
                <thead>
                  <tr>
                    <th scope="col">Process</th>
                    <th scope="col" className="n">
                      Requested (mol m⁻²)
                    </th>
                    <th scope="col" className="n">
                      Realised (mol m⁻²)
                    </th>
                    <th scope="col" className="n">
                      Realised (µmol/kg of box water)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {r.processes.map((p, i) => (
                    <tr key={i}>
                      <th scope="row">{p.label}</th>
                      <td className="n">{fmt(p.requested, 6)}</td>
                      <td className="n">{fmt(p.realized, 6)}</td>
                      <td className="n">{fmt((p.realized * 1e6) / r.massPerArea, 6)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <div className="table-scroll">
            <table className="data-table">
              <caption className="visually-hidden">Budget closure</caption>
              <thead>
                <tr>
                  <th scope="col">Budget</th>
                  <th scope="col" className="n">
                    Residual (µmol/kg)
                  </th>
                  <th scope="col" className="n">
                    Relative
                  </th>
                  <th scope="col">Terms (µmol/kg of box water)</th>
                </tr>
              </thead>
              <tbody>
                {a.closure.rows.map((c) => (
                  <tr key={`${c.run}-${c.quantity}`}>
                    <th scope="row">
                      {c.quantity === 'carbon' ? 'DIC' : 'TA'}, {c.run === 'run' ? 'run' : 'twin'}
                    </th>
                    <td className="n">{formatSci(c.residual, 2)}</td>
                    <td className="n">{formatSci(c.relative, 2)}</td>
                    <td className="tx-terms">
                      {Object.entries(c.terms)
                        .filter(([, v]) => v !== 0)
                        .map(([key, v]) => `${key} ${fmt(v, 5)}`)
                        .join(' · ') || 'none'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="tx-note">
            Integrator: {r.stats.steps} steps, {r.stats.rejected} rejected, {r.stats.evaluations} evaluations; model time {fmt(r.stats.elapsedMs, 3)} ms. Box
            water {fmt(r.massPerArea, 5)} kg m⁻².
          </p>
        </section>
      </div>

      <div className="tx-downloads">
        <button type="button" className="btn btn--small" onClick={() => downloadCsv(allSeriesRows(r, a), 'time-exchange-all-series')}>
          Download every series (CSV)
        </button>
        <span className="field__hint">
          {t.length} output times, t = 0–{fmt(t[last])} d; fluxes and ledger + = into the water.
        </span>
      </div>
    </div>
  );
}
