/**
 * Field-data overlay: Tomasetti et al. (2023) Table 5 (bundled) or a user CSV (TA, DIC, S, T, label, group). Points
 * on a TA–DIC diagram whose isolines are for ONE reference T/S, reef − control anomaly vectors (paired by label), the
 * two-vector decomposition (CaCO₃-eq = −ΔTA/2, DIC_org = ΔDIC − ΔTA/2), and per-sample chemistry at each sample's
 * own T and S. Large CSV files are solved in time slices so the page stays responsive.
 */
import { useDeferredValue, useEffect, useMemo, useState, type ChangeEvent } from 'react';
import { isocapnicSlope, type EngineOptions } from '../../../engine';
import { TaDicDiagram, fitRange, downloadCsv, type DiagramPoint, type DiagramVector } from '../../charts';
import type { DiagramLine } from '../../charts/TaDicDiagram';
import { Callout, NumberField, Segmented } from '../../components';
import type { Cell } from '../../lib/csv';
import { attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { TOMASETTI_CITATION } from '../../../data/tomasetti2023';
import { CONSTANT_PRESETS } from '../../../engine/presets';
import { csvTooLargeToStoreText, sameConstants, STORED_CSV_LIMIT } from './logic/scenario';
import {
  anomalies,
  csvProblemsTitle,
  defaultControlGroup,
  groupsOf,
  ignoredRowsText,
  meanConditions,
  parseFieldCsv,
  RATIO_UNSTABLE_DIC,
  sampleChemistry,
  summarize,
  tomasettiSamples,
  type Anomaly,
  type AnomalyResult,
  type FieldSample,
  type SampleChemResult,
} from './logic/fieldData';
import type { LabStep } from './logic/lab';
import type { FieldSettings, ReferenceMode } from './logic/scenario';
import { mean, parseNum } from './logic/util';
import { f1, f2, f3, Flag, signed } from './parts';

interface Props {
  current: LabStep;
  options: EngineOptions;
  settings: FieldSettings;
  update: (patch: Partial<FieldSettings>) => void;
  onUseAsStart: (s: FieldSample) => void;
  /** apply an engine constant preset (Settings) by id */
  applyConstants?: (presetId: string) => void;
}

const T23_PRESET = CONSTANT_PRESETS.find((p) => p.id === 'tomasetti2023');

/** Rendering caps for very large user files (exports always contain every row). */
const MAX_POINTS = 4000;
const MAX_VECTORS = 2000;
const MAX_ROWS = 1000;

const OTHER_COLORS = ['var(--series-7)', 'var(--series-5)', 'var(--series-6)', 'var(--series-4)', 'var(--series-8)', 'var(--series-3)'];
const SHAPES: DiagramPoint['shape'][] = ['square', 'diamond', 'triangle', 'circle'];

function useSampleChemistry(samples: FieldSample[], options: EngineOptions) {
  const [state, setState] = useState<{ key: FieldSample[]; options: EngineOptions; results: SampleChemResult[]; done: boolean } | null>(null);
  useEffect(() => {
    let cancelled = false;
    const results: SampleChemResult[] = [];
    let i = 0;
    let timer = 0;
    const step = () => {
      const deadline = performance.now() + 12;
      while (i < samples.length && performance.now() < deadline) {
        results.push(sampleChemistry(samples[i], options));
        i++;
      }
      if (cancelled) return;
      if (i < samples.length) {
        setState({ key: samples, options, results: results.slice(), done: false });
        timer = window.setTimeout(step, 0);
      } else {
        setState({ key: samples, options, results, done: true });
      }
    };
    step();
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [samples, options]);
  return state && state.key === samples && state.options === options ? state : null;
}

export function FieldDataView({ current, options, settings, update, onUseAsStart, applyConstants }: Props) {
  const csvText = useDeferredValue(settings.csv);
  const bundled = useMemo(() => tomasettiSamples(), []);
  const parsed = useMemo(() => (settings.source === 'user' ? parseFieldCsv(csvText) : null), [settings.source, csvText]);
  const samples = settings.source === 'user' ? (parsed?.samples ?? []) : bundled;
  const groups = useMemo(() => groupsOf(samples), [samples]);
  // never the first group in file order: '' until a control is named like one or chosen
  const control = defaultControlGroup(groups, settings.control);
  const pairs = useMemo<AnomalyResult>(
    () => (control ? anomalies(samples, control) : { anomalies: [], unpaired: 0, duplicateControls: 0, duplicateLabels: [], ambiguous: 0 }),
    [samples, control],
  );
  const chem = useSampleChemistry(samples, options);
  const chemById = useMemo(() => {
    const m = new Map<string, SampleChemResult>();
    if (chem) chem.results.forEach((r, i) => m.set(samples[i].id, r));
    return m;
  }, [chem, samples]);
  const scale = PH_SCALE_LABEL[options.pHScale];

  const ref = useMemo(() => {
    if (settings.reference === 'lab') return { temperature: current.state.temperature, salinity: current.state.salinity };
    if (settings.reference === 'custom') return { temperature: parseNum(settings.refT), salinity: parseNum(settings.refS) };
    return samples.length ? meanConditions(samples) : { temperature: Number.NaN, salinity: Number.NaN };
  }, [settings.reference, settings.refT, settings.refS, current, samples]);
  const refValid = Number.isFinite(ref.temperature) && Number.isFinite(ref.salinity) && ref.salinity >= 0;

  const groupStyle = (g: string): { color: string; shape: DiagramPoint['shape'] } => {
    if (g === control) return { color: 'var(--chart-ink)', shape: 'circle' };
    const i = groups.filter((x) => x !== control).indexOf(g);
    return { color: OTHER_COLORS[i % OTHER_COLORS.length], shape: SHAPES[i % SHAPES.length] };
  };

  const controls = samples.filter((s) => s.group === control);
  const meanControl = controls.length ? { ta: mean(controls.map((s) => s.alkalinity)), dic: mean(controls.map((s) => s.dic)) } : null;
  const dTA = summarize(pairs.anomalies.map((a) => a.dTA));
  const dDIC = summarize(pairs.anomalies.map((a) => a.dDIC));
  const sAtMean = useMemo(() => {
    if (!meanControl || !refValid) return null;
    const r = attempt(() => 1 / isocapnicSlope(meanControl.ta, meanControl.dic, { ...ref, pressure: 0 }, {}, options));
    return r.ok ? r.value : null;
  }, [meanControl?.ta, meanControl?.dic, ref, refValid, options]); // keyed by values

  const points: DiagramPoint[] = samples.slice(0, MAX_POINTS).map((s) => ({
    id: s.id,
    ta: s.alkalinity,
    dic: s.dic,
    ...groupStyle(s.group),
    size: 4.5,
    title: `${s.label} · ${s.group}: TA ${s.alkalinity}, DIC ${s.dic} µmol/kg, T ${s.temperature} °C, S ${s.salinity}`,
  }));
  const vectors: DiagramVector[] = [];
  if (settings.showVectors) {
    for (const a of pairs.anomalies.slice(0, MAX_VECTORS)) {
      vectors.push({
        id: `an-${a.reef.id}`,
        from: { ta: a.control.alkalinity, dic: a.control.dic },
        dTA: a.dTA,
        dDIC: a.dDIC,
        color: groupStyle(a.group).color,
        width: 1.25,
        opacity: 0.75,
        title: `${a.label}: ${a.group} − ${control}: ΔTA ${a.dTA.toFixed(2)}, ΔDIC ${a.dDIC.toFixed(2)} µmol/kg`,
      });
    }
  }
  if (settings.showMean && meanControl && dTA.n > 0) {
    vectors.push({
      id: 'mean',
      from: meanControl,
      dTA: dTA.mean,
      dDIC: dDIC.mean,
      color: 'var(--accent)',
      width: 3,
      label: `mean anomaly (${formatNumber(dTA.mean / dDIC.mean, { sig: 3 })}:1)`,
    });
  }
  const lines: DiagramLine[] =
    meanControl && sAtMean
      ? [{ id: 's', through: meanControl, slope: sAtMean, color: 'var(--chart-ink-2)', dash: '12 5', width: 1.1, label: `pCO₂-neutral at mean control, s = ${sAtMean.toFixed(3)}` }]
      : [];

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    file.text().then(
      (text) => update({ csv: text, source: 'user' }),
      () => undefined,
    );
  };

  const anomalyRows = (): Cell[][] => [
    ['label', 'group', 'control_group', 'dTA_umol_kg', 'dDIC_umol_kg', 'dTA_over_dDIC', 'ratio_unstable', 'CaCO3_eq_umol_kg', 'DIC_org_umol_kg', 'dpH', 'dpCO2_uatm', 'dOmega_calcite', 'dS', 'dT_C'],
    ...pairs.anomalies.map((a) => {
      const d = chemDelta(a, chemById);
      return [a.label, a.group, control, a.dTA, a.dDIC, a.ratio, a.ratioUnstable, a.caco3Eq, a.dicOrg, d?.pH ?? null, d?.pCO2 ?? null, d?.omega ?? null, a.dS, a.dT] as Cell[];
    }),
  ];
  const sampleRows = (): Cell[][] => [
    ['label', 'group', 'T_C', 'S', 'TA_umol_kg', 'DIC_umol_kg', `pH_${options.pHScale}`, 'pCO2_uatm', 'CO3_umol_kg', 'omega_calcite', 'omega_aragonite', 'revelle', 'psi_in_situ', 'error'],
    ...samples.map((s) => {
      const c = chemById.get(s.id);
      return c?.ok
        ? ([s.label, s.group, s.temperature, s.salinity, s.alkalinity, s.dic, c.value.pH, c.value.pCO2, c.value.CO3, c.value.omegaCalcite, c.value.omegaAragonite, c.value.revelle, c.value.psiInSitu, ''] as Cell[])
        : ([s.label, s.group, s.temperature, s.salinity, s.alkalinity, s.dic, null, null, null, null, null, null, null, c && !c.ok ? c.error : 'pending'] as Cell[]);
    }),
  ];

  const isT23 = settings.source === 'tomasetti';
  const range = fitRange(samples.map((s) => ({ ta: s.alkalinity, dic: s.dic })), 0.15, 200);

  return (
    <div className="pl-view">
      <div className="pl-view__intro">
        <p>
          Overlay measured samples on the TA–DIC diagram and split each reef − control difference into two vectors: CaCO₃-equivalent = −ΔTA/2
          (calcification-like) and DIC<sub>org</sub> = ΔDIC − ΔTA/2 (organic-like: positive = net respiration). The split assumes all ΔTA comes from
          a 2:1 carbonate vector; nutrient TA terms, mixing and water-mass differences alias into both terms.
        </p>
      </div>

      <div className="pl-controls">
        <div className="field">
          <span className="field__label">Data</span>
          <Segmented<'tomasetti' | 'user'>
            ariaLabel="Data source"
            value={settings.source}
            onChange={(source) => update({ source, control: source === 'tomasetti' ? 'SC' : '' })}
            options={[
              { value: 'tomasetti', label: 'Tomasetti et al. 2023, Table 5' },
              { value: 'user', label: 'Your CSV' },
            ]}
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="pl-field-control">
            Control group
          </label>
          <select id="pl-field-control" className="select" value={control} onChange={(e) => update({ control: e.target.value })} disabled={groups.length < 2}>
            {control === '' ? <option value="">Choose the control group</option> : null}
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <span className="field__label">Isolines at</span>
          <Segmented<ReferenceMode>
            ariaLabel="Reference conditions for the isolines"
            value={settings.reference}
            onChange={(reference) => update({ reference })}
            options={[
              { value: 'mean', label: 'mean T, S of the data' },
              { value: 'lab', label: 'lab water' },
              { value: 'custom', label: 'custom' },
            ]}
          />
        </div>
        {settings.reference === 'custom' ? (
          <>
            <NumberField label="Reference T" unit="°C" value={settings.refT} onChange={(v) => update({ refT: v })} step={0.5} className="pl-narrow" />
            <NumberField label="Reference S" value={settings.refS} onChange={(v) => update({ refS: v })} step={0.5} className="pl-narrow" />
          </>
        ) : null}
        <label className="check">
          <input type="checkbox" checked={settings.showVectors} onChange={(e) => update({ showVectors: e.target.checked })} />
          <span>Anomaly vectors (control → reef)</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={settings.showMean} onChange={(e) => update({ showMean: e.target.checked })} />
          <span>Mean anomaly</span>
        </label>
      </div>

      {settings.source === 'user' ? (
        <div className="pl-csv">
          <label className="field__label" htmlFor="pl-field-csv">
            CSV (columns TA, DIC, S, T and optionally label, group; header names are case-insensitive, and units in brackets or after an
            underscore, e.g. TA_umol_kg, are ignored; −999 and −9999 are read as missing)
          </label>
          <textarea
            id="pl-field-csv"
            className="textarea"
            value={settings.csv}
            onChange={(e) => update({ csv: e.target.value })}
            placeholder={'label,group,TA,DIC,S,T\n7/16 08:30,control,2138.7,2053.5,28.95,25.83\n7/16 08:30,reef,2082.4,2031.2,28.81,26.09'}
            spellCheck={false}
          />
          <div className="pl-csv__tools">
            <label className="btn btn--small">
              Load a file…
              <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="visually-hidden" onChange={onFile} />
            </label>
            <span className="field__hint">
              Samples sharing a label are paired: every non-control sample minus the control sample with the same label. The label is a
              label, pair, event, sample or id column if there is one, else a date-time column, else Date and Time together. Nutrients are not
              read: 0 is used (MISSING).
            </span>
          </div>
          {parsed && parsed.headers.length > 0 ? (
            <p className="field__hint">
              {parsed.pairingBy ? (
                <>
                  Pairing by: <strong>{parsed.pairingBy}</strong>
                  {parsed.pairingWeak ? <> (a date alone or a time alone can pair samples taken at different times or on different days)</> : null}
                </>
              ) : (
                'Pairing by: no label, pair, event, sample, id, date or time column found, so no samples are paired.'
              )}
            </p>
          ) : null}
          {settings.csv.length > STORED_CSV_LIMIT ? (
            <Callout tone="warn" title="This CSV is not kept after a reload">
              {csvTooLargeToStoreText(settings.csv.length)}
            </Callout>
          ) : null}
          {parsed && (parsed.errors.length > 0 || parsed.ignoredRows > 0) ? (
            <Callout tone={parsed.samples.length ? 'warn' : 'info'} title={csvProblemsTitle(parsed)}>
              <ul>
                {parsed.ignoredRows > 0 ? <li>{ignoredRowsText(parsed.ignoredRows)}</li> : null}
                {parsed.errors.slice(0, 8).map((e) => (
                  <li key={e}>{e}</li>
                ))}
                {parsed.errors.length > 8 ? <li>… and {parsed.errors.length - 8} more.</li> : null}
              </ul>
            </Callout>
          ) : null}
        </div>
      ) : (
        <div className="pl-source">
          <p className="pl-source__ref">
            <span className="pl-source__k">Source</span> {TOMASETTI_CITATION} Synthesis D1, E1.
          </p>
          <ul className="pl-flags">
            <Flag kind="missing">Nutrients and O₂ not measured: 0 used in the chemistry.</Flag>
            <Flag kind="note">
              Summer 2021 only; 6 of 9 events between 02:30 and 08:30 EDT (night or early morning): do not annualise (synthesis D1).
            </Flag>
            <Flag kind="note">Reef and control salinity differ by up to 0.84 and temperature by up to 1.17 °C within pairs; the 9/10 ΔS is mostly instrumental (synthesis H14).</Flag>
            <Flag kind="note">Attribution of the anomalies (reef calcification vs site, water-mass or sediment effects) is disputed (synthesis F16, critique §2).</Flag>
          </ul>
        </div>
      )}

      {samples.length > 0 && groups.length > 1 && control === '' ? (
        <Callout tone="info" title="Choose the control group">
          No group is named like a control (SC, control, ctrl, ref, reference, ambient). Choose which group is the control above; no anomalies
          are computed until then, because taking a reef as the control would invert every anomaly.
        </Callout>
      ) : null}
      {pairs.duplicateLabels.length > 0 ? (
        <Callout tone="warn" title={`${pairs.duplicateLabels.length} control label(s) occur more than once: those pairs are left out`}>
          <p>
            The control group “{control}” has more than one sample labelled{' '}
            {pairs.duplicateLabels
              .slice(0, 8)
              .map((l) => `“${l}”`)
              .join(', ')}
            {pairs.duplicateLabels.length > 8 ? ` and ${pairs.duplicateLabels.length - 8} more` : ''}, so the control for those labels is ambiguous.{' '}
            {pairs.ambiguous} other sample(s) with these labels are not paired. Give each control sample a unique label (for example date and time
            together), or average replicate controls before loading.
          </p>
        </Callout>
      ) : null}
      {pairs.unpaired > 0 ? <p className="field__hint">{pairs.unpaired} sample(s) have no control sample with the same label.</p> : null}

      {samples.length > 0 && range && refValid ? (
        <TaDicDiagram
          title={isT23 ? 'Tomasetti et al. (2023) samples on the TA–DIC diagram' : 'Your samples on the TA–DIC diagram'}
          subtitle={`Isolines at ONE reference T ${formatNumber(ref.temperature, { sig: 4 })} °C, S ${formatNumber(ref.salinity, { sig: 4 })} (no nutrients); samples were at their own T and S`}
          exportName={isT23 ? 'tomasetti-2023-ta-dic' : 'field-data-ta-dic'}
          conditions={{ temperature: ref.temperature, salinity: ref.salinity, pressure: 0 }}
          options={options}
          ranges={range}
          points={points}
          vectors={vectors}
          lines={lines}
          overlayLegend={[
            ...groups.map((g) => ({ label: g === control ? `${g} (control)` : g, color: groupStyle(g).color, kind: 'point' as const })),
            ...(settings.showMean ? [{ label: 'Mean anomaly', color: 'var(--accent)', kind: 'line' as const }] : []),
          ]}
          height={460}
          note={
            <span>
              {samples.length > MAX_POINTS || pairs.anomalies.length > MAX_VECTORS
                ? `Drawing the first ${Math.min(samples.length, MAX_POINTS)} samples and ${Math.min(pairs.anomalies.length, MAX_VECTORS)} anomaly vectors. `
                : ''}
              The isolines are computed for one reference temperature and salinity only. Each sample’s pH, pCO₂ and Ω in the table below are computed
              at its own T and S, so a point can sit on an isoline here and still differ from it in situ.
            </span>
          }
        />
      ) : !refValid ? (
        <p className="field__error">Enter a valid reference temperature and salinity.</p>
      ) : null}

      {pairs.anomalies.length > 0 ? (
        <section className="pl-panel" aria-label="Anomalies and decomposition">
          <div className="pl-ledger__head">
            <h3 className="pl-panel__title">Reef − control anomalies and two-vector decomposition</h3>
            <button type="button" className="btn btn--small" onClick={() => downloadCsv(anomalyRows(), 'field-anomalies')}>
              Export CSV
            </button>
          </div>
          <div className="table-scroll pl-ledger__table">
            <table className="data-table">
              <caption className="visually-hidden">Anomalies</caption>
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">Pair</th>
                  <th scope="col" className="n">ΔTA</th>
                  <th scope="col" className="n">ΔDIC</th>
                  <th scope="col" className="n">ΔTA/ΔDIC</th>
                  <th scope="col" className="n">CaCO₃-eq</th>
                  <th scope="col" className="n">DIC<sub>org</sub></th>
                  <th scope="col" className="n">ΔpH</th>
                  <th scope="col" className="n">ΔpCO₂</th>
                  <th scope="col" className="n">ΔΩ ca</th>
                  <th scope="col" className="n">ΔS</th>
                  <th scope="col" className="n">ΔT</th>
                </tr>
                <tr className="pl-ledger__units">
                  <th />
                  <th />
                  <th className="n">µmol/kg</th>
                  <th className="n">µmol/kg</th>
                  <th />
                  <th className="n">µmol/kg</th>
                  <th className="n">µmol/kg</th>
                  <th className="n">{scale.replace(' scale', '')}</th>
                  <th className="n">µatm</th>
                  <th />
                  <th />
                  <th className="n">°C</th>
                </tr>
              </thead>
              <tbody>
                {pairs.anomalies.slice(0, MAX_ROWS).map((a) => {
                  const d = chemDelta(a, chemById);
                  return (
                    <tr key={a.reef.id}>
                      <th scope="row">{a.label}</th>
                      <td>
                        {a.group} − {control}
                      </td>
                      <td className="n">{signed(a.dTA, 2)}</td>
                      <td className="n">{signed(a.dDIC, 2)}</td>
                      <td className="n">
                        {formatNumber(a.ratio, { sig: 4 })}
                        {a.ratioUnstable ? (
                          <sup className="pl-unstable" title={`|ΔDIC| < ${RATIO_UNSTABLE_DIC} µmol/kg: the ratio is dominated by noise`}>
                            unstable
                          </sup>
                        ) : null}
                      </td>
                      <td className="n">{signed(a.caco3Eq, 2)}</td>
                      <td className="n">{signed(a.dicOrg, 2)}</td>
                      <td className="n">{d ? signed(d.pH, 4) : '—'}</td>
                      <td className="n">{d ? signed(d.pCO2, 1) : '—'}</td>
                      <td className="n">{d ? signed(d.omega, 3) : '—'}</td>
                      <td className="n">{signed(a.dS, 2)}</td>
                      <td className="n">{signed(a.dT, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                {(['mean', 'sd', 'median'] as const).map((k) => {
                  const col = (vals: number[]) => {
                    const s = summarize(vals);
                    return s[k];
                  };
                  const ds = pairs.anomalies.map((a) => chemDelta(a, chemById));
                  const label = k === 'mean' ? `Mean (n = ${pairs.anomalies.length})` : k === 'sd' ? 'SD' : 'Median';
                  return (
                    <tr key={k} className="pl-summary-row">
                      <th scope="row" colSpan={2}>
                        {label}
                      </th>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.dTA)))}</td>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.dDIC)))}</td>
                      <td className="n">{k === 'mean' ? formatNumber(dTA.mean / dDIC.mean, { sig: 4 }) : ''}</td>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.caco3Eq)))}</td>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.dicOrg)))}</td>
                      <td className="n">{formatNumber(col(ds.map((d) => d?.pH ?? Number.NaN)), { decimals: 4 })}</td>
                      <td className="n">{f1(col(ds.map((d) => d?.pCO2 ?? Number.NaN)))}</td>
                      <td className="n">{f3(col(ds.map((d) => d?.omega ?? Number.NaN)))}</td>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.dS)))}</td>
                      <td className="n">{f2(col(pairs.anomalies.map((a) => a.dT)))}</td>
                    </tr>
                  );
                })}
              </tfoot>
            </table>
          </div>
          <p className="field__hint">
            “Mean” ratio = mean ΔTA / mean ΔDIC{sAtMean ? `; for comparison s = ${sAtMean.toFixed(3)} at the mean control water and the reference T, S` : ''}. Per-pair
            ratios are flagged when |ΔDIC| &lt; {RATIO_UNSTABLE_DIC} µmol/kg, comparable to the noise of a difference of two DIC measurements (synthesis
            A3 rule 5, B7). Changes in pH, pCO₂ and Ω are reef minus control, each at its own T and S.
            {pairs.anomalies.length > MAX_ROWS ? ` Showing the first ${MAX_ROWS} of ${pairs.anomalies.length} pairs; the summary rows and the CSV export use all.` : ''}
          </p>
        </section>
      ) : samples.length > 0 && control !== '' ? (
        <p className="field__hint">No reef − control pairs: give the samples a label shared between the control group and the other groups.</p>
      ) : null}

      {samples.length > 0 ? (
        <section className="pl-panel" aria-label="Per-sample chemistry">
          <div className="pl-ledger__head">
            <h3 className="pl-panel__title">Per-sample chemistry at each sample’s own T and S</h3>
            <span className="pl-status" role="status">
              {chem && !chem.done ? `Solving ${chem.results.length} of ${samples.length}…` : ''}
            </span>
            <button type="button" className="btn btn--small" onClick={() => downloadCsv(sampleRows(), 'field-samples')} disabled={!chem?.done}>
              Export CSV
            </button>
          </div>
          <div className="table-scroll pl-ledger__table">
            <table className="data-table">
              <caption className="visually-hidden">Samples</caption>
              <thead>
                <tr>
                  <th scope="col">Label</th>
                  <th scope="col">Group</th>
                  <th scope="col" className="n">T °C</th>
                  <th scope="col" className="n">S</th>
                  <th scope="col" className="n">TA</th>
                  <th scope="col" className="n">DIC</th>
                  <th scope="col" className="n">pH</th>
                  {isT23 ? <th scope="col" className="n">printed</th> : null}
                  <th scope="col" className="n">pCO₂</th>
                  {isT23 ? <th scope="col" className="n">printed</th> : null}
                  <th scope="col" className="n">Ω ca</th>
                  {isT23 ? <th scope="col" className="n">printed</th> : null}
                  <th scope="col" className="n">Ω ar</th>
                  <th scope="col" className="n">ψ in situ</th>
                  <th scope="col">
                    <span className="visually-hidden">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {samples.slice(0, MAX_ROWS).map((s) => {
                  const c = chemById.get(s.id);
                  return (
                    <tr key={s.id}>
                      <th scope="row">{s.label}</th>
                      <td>{s.group}</td>
                      <td className="n">{formatNumber(s.temperature, { sig: 5 })}</td>
                      <td className="n">{formatNumber(s.salinity, { sig: 5 })}</td>
                      <td className="n">{f1(s.alkalinity)}</td>
                      <td className="n">{f2(s.dic)}</td>
                      <td className="n">{c?.ok ? c.value.pH.toFixed(3) : c ? '!' : '…'}</td>
                      {isT23 ? <td className="n muted">{s.printed?.pHTotal.toFixed(2)}</td> : null}
                      <td className="n">{c?.ok ? f1(c.value.pCO2) : ''}</td>
                      {isT23 ? <td className="n muted">{s.printed?.pCO2.toFixed(1)}</td> : null}
                      <td className="n">{c?.ok ? f3(c.value.omegaCalcite) : ''}</td>
                      {isT23 ? <td className="n muted">{s.printed?.omegaCalcite.toFixed(2)}</td> : null}
                      <td className="n">{c?.ok ? f3(c.value.omegaAragonite) : ''}</td>
                      <td className="n">{c?.ok ? f3(c.value.psiInSitu) : c && !c.ok ? <span className="field__error">{c.error}</span> : ''}</td>
                      <td>
                        <button type="button" className="btn btn--small" onClick={() => onUseAsStart(s)} title="Use this sample as the lab’s starting water">
                          Use in lab
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {isT23 && T23_PRESET && !sameConstants(T23_PRESET.options, options) && applyConstants ? (
            <p className="pl-suggest">
              <span>The printed columns were computed by the authors with other constants than those in use.</span>
              <button type="button" className="btn btn--small" onClick={() => applyConstants(T23_PRESET.id)}>
                Use “{T23_PRESET.label}”
              </button>
              <span className="field__hint">Changes Constants for every tab.</span>
            </p>
          ) : null}
          <p className="field__hint">
            Computed with the constants in Settings ({scale}); nutrients 0.
            {isT23
              ? ' Printed columns are Tomasetti et al. (2023) Table 5 (CO2SYS, Millero 2010 constants): choose the “As Tomasetti et al. (2023)” constant set to reproduce them (synthesis E1). ψ in situ is at each sample’s own pCO₂, not the air-equilibrated value used for atmospheric accounting (synthesis B4).'
              : ' ψ in situ is at each sample’s own pCO₂, not the air-equilibrated value used for atmospheric accounting (synthesis B4).'}
            {samples.length > MAX_ROWS ? ` Showing the first ${MAX_ROWS} of ${samples.length} samples; the CSV export has all.` : ''}
          </p>
        </section>
      ) : null}
    </div>
  );
}

function chemDelta(a: Anomaly, chemById: Map<string, SampleChemResult>): { pH: number; pCO2: number; omega: number } | null {
  const r = chemById.get(a.reef.id);
  const c = chemById.get(a.control.id);
  if (!r?.ok || !c?.ok) return null;
  return { pH: r.value.pH - c.value.pH, pCO2: r.value.pCO2 - c.value.pCO2, omega: r.value.omegaCalcite - c.value.omegaCalcite };
}
