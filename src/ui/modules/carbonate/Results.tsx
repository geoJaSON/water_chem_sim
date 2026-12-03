import { useState, type ReactNode } from 'react';
import { isConstantChoiceNote, type CarbonateState, type EngineOptions, type SystemInput, type SystemResult } from '../../../engine';
import type { ConstantPreset } from '../../../engine/presets';
import { Callout, Explain } from '../../components';
import type { GlossaryKey } from '../../glossary';
import { toCSV, toTSV } from '../../lib/csv';
import { copyText, downloadText, fileStamp } from '../../lib/download';
import { formatNumber, formatSci, pK, type NumberStyle } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import type { AtmosphereSettings } from '../../settings/SettingsContext';
import { AIR_SEA_NOTE, type AirSea, type AirSeaResult } from './airSea';
import { sampleExportRows } from './exportRows';
import {
  ALKALINITY_ROWS,
  alkalinitySum,
  CONSTANT_ROWS,
  FACTOR_ROWS,
  GROUPS,
  TOTALS_ROWS,
  type QuantityRow,
} from './quantities';

interface Props {
  input: SystemInput;
  result: SystemResult;
  options: EngineOptions;
  preset: ConstantPreset | undefined;
  atmosphere: AtmosphereSettings;
  airIn: AirSeaResult | null;
  airOut: AirSeaResult | null;
  /** content placed beside the result tables on wide screens (the sample diagram) */
  aside?: ReactNode;
}

const conditionsLabel = (s: CarbonateState) =>
  `${formatNumber(s.conditions.temperature, { sig: 6 })} °C, ${formatNumber(s.conditions.pressure, { sig: 6 })} dbar`;

function KeyReadout({
  label,
  unit,
  value,
  outValue,
  explain,
}: {
  label: string;
  unit?: string;
  value: string;
  outValue?: string;
  explain?: GlossaryKey;
}) {
  return (
    <div className="readout">
      <div className="readout__value">{value}</div>
      <div className="readout__label">
        {label}
        {unit ? <span className="readout__unit"> {unit}</span> : null}
        {explain ? <Explain term={explain} /> : null}
      </div>
      {outValue != null ? <div className="readout__out">At comparison conditions<br />{outValue}</div> : null}
    </div>
  );
}

function ConditionHeading({ state, comparison = false, colSpan }: { state: CarbonateState; comparison?: boolean; colSpan?: number }) {
  return (
    <th scope={colSpan ? 'colgroup' : 'col'} colSpan={colSpan} className="n results-table__heading">
      {comparison ? 'At comparison conditions' : 'At sample conditions'}
      <span className="results-table__cond">{conditionsLabel(state)}</span>
    </th>
  );
}

function GroupTable({
  caption,
  rows,
  input,
  output,
  full,
  extraRows,
}: {
  caption: string;
  rows: QuantityRow[];
  input: CarbonateState;
  output?: CarbonateState;
  full: boolean;
  extraRows?: ReactNode;
}) {
  return (
    <table className="data-table results-table">
      <caption className="visually-hidden">{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Quantity</th>
          <ConditionHeading state={input} />
          {output && <ConditionHeading state={output} comparison />}
          <th scope="col">Unit</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row" className="results-table__name">
              {r.sign === -1 ? <span className="results-table__sign" aria-label="subtracted">−</span> : null}
              {r.label}
              {r.explain ? <Explain term={r.explain} /> : null}
            </th>
            <td className="n">{formatNumber(r.get(input), r.style, full)}</td>
            {output ? <td className="n">{formatNumber(r.get(output), r.style, full)}</td> : null}
            <td className="unit">{r.unit}</td>
          </tr>
        ))}
        {extraRows}
      </tbody>
    </table>
  );
}

function airValue(a: AirSeaResult | null, pick: (v: AirSea) => number, style: NumberStyle, full: boolean): ReactNode {
  if (!a) return '—';
  if (a.kind === 'not-surface') return <span className="muted">surface only</span>;
  if (!a.result.ok) return <span className="results-table__error">{a.result.error}</span>;
  return formatNumber(pick(a.result.value), style, full);
}

export function Results({ input, result, options, preset, atmosphere, airIn, airOut, aside }: Props) {
  const [full, setFull] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const s = result.input;
  const o = result.output;
  const scale = PH_SCALE_LABEL[options.pHScale];
  const f = (v: number, style: NumberStyle) => formatNumber(v, style, full);

  // Notes on which formulation a seacarb option uses are information, not warnings: keep them out of the callout.
  const messages = [
    ...s.warnings.map((w) => ({ text: w, note: isConstantChoiceNote(w) })),
    ...(o ? o.warnings.map((w) => ({ text: `At comparison conditions — ${w}`, note: isConstantChoiceNote(w) })) : []),
  ];
  const warnings = Array.from(new Set(messages.filter((m) => !m.note).map((m) => m.text)));
  const notes = Array.from(new Set(messages.filter((m) => m.note).map((m) => m.text)));

  const exportRows = () => sampleExportRows({ input, result, options, preset, atmosphere, airIn, airOut });
  const onCopy = async () => {
    const ok = await copyText(toTSV(exportRows()));
    setStatus(ok ? 'Copied all results as tab-separated text.' : 'Copy failed: the browser blocked clipboard access.');
  };
  const onDownload = () => {
    downloadText(toCSV(exportRows()), `carbonate-system_${fileStamp()}.csv`, 'text/csv;charset=utf-8');
    setStatus('CSV downloaded.');
  };

  const residual = (st: CarbonateState) => st.alkalinity - alkalinitySum(st);

  return (
    <section className="results" aria-label="Results">
      <div className="readouts" role="group" aria-label="Key results at sample conditions">
        <KeyReadout label={`pH, ${scale}`} value={f(s.pH, { decimals: 4 })} outValue={o ? f(o.pH, { decimals: 4 }) : undefined} explain="pHScales" />
        <KeyReadout label="pCO₂" unit="µatm" value={f(s.pCO2, { decimals: 1 })} outValue={o ? f(o.pCO2, { decimals: 1 }) : undefined} />
        <KeyReadout label="Ω aragonite" value={f(s.saturationAragonite, { decimals: 3 })} outValue={o ? f(o.saturationAragonite, { decimals: 3 }) : undefined} explain="omega" />
        <KeyReadout label="Ω calcite" value={f(s.saturationCalcite, { decimals: 3 })} outValue={o ? f(o.saturationCalcite, { decimals: 3 }) : undefined} />
        <KeyReadout label="Revelle factor" value={f(s.buffers.revelleFactor, { decimals: 3 })} outValue={o ? f(o.buffers.revelleFactor, { decimals: 3 }) : undefined} explain="revelle" />
        <KeyReadout label="ψ" unit="mol CO₂ / mol CaCO₃" value={f(s.buffers.psi, { decimals: 4 })} outValue={o ? f(o.buffers.psi, { decimals: 4 }) : undefined} explain="psi" />
      </div>

      {warnings.length > 0 ? (
        <Callout tone="warn" title={warnings.length === 1 ? 'Check this result' : `Check these results (${warnings.length} notes)`}>
          <ul>
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </Callout>
      ) : null}

      {notes.length > 0 ? (
        <div className="results__notes" aria-label="Constants used at these conditions">
          <span className="results__notes-title">Constants used here</span>
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="results__toolbar">
        <button type="button" className="btn" onClick={onCopy}>
          Copy as TSV
        </button>
        <button type="button" className="btn" onClick={onDownload}>
          Download CSV
        </button>
        <label className="check results__full">
          <input type="checkbox" checked={full} onChange={(e) => setFull(e.target.checked)} />
          <span>Show full precision</span>
        </label>
        <span className="results__status" role="status">
          {status}
        </span>
      </div>

      <div className="results__body">
      <div className="results__groups">
        {GROUPS.map((g) => (
          <details key={g.id} className="group" open={g.defaultOpen}>
            <summary>
              {g.title}
              <span className="group__meta">{g.rows.length} quantities</span>
            </summary>
            <div className="group__body">
              <GroupTable caption={g.title} rows={g.rows} input={s} output={o} full={full} />
              {g.note ? <p className="group__note">{g.note}</p> : null}
            </div>
          </details>
        ))}

        <details className="group" open>
          <summary>
            Air–sea comparison
            <span className="group__meta">
              xCO₂ {formatNumber(atmosphere.xCO2, { sig: 6 })} ppm, {formatNumber(atmosphere.pressureAtm, { sig: 6 })} atm (set in Constants)
            </span>
          </summary>
          <div className="group__body">
            <table className="data-table results-table">
              <caption className="visually-hidden">Air–sea comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Quantity</th>
                  <ConditionHeading state={s} />
                  {o && <ConditionHeading state={o} comparison />}
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="results-table__name">
                    pCO₂ of the air (moist air at the water’s temperature and salinity)
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.pCO2Air, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.pCO2Air, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µatm</td>
                </tr>
                <tr>
                  <th scope="row" className="results-table__name">
                    fCO₂ of the air
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.fCO2Air, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.fCO2Air, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µatm</td>
                </tr>
                <tr>
                  <th scope="row" className="results-table__name">
                    pCO₂ of water in equilibrium with the air
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.pCO2Equilibrium, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.pCO2Equilibrium, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µatm</td>
                </tr>
                <tr>
                  <th scope="row" className="results-table__name">
                    pCO₂(water) − pCO₂ in equilibrium with the air
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.deltaPCO2, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.deltaPCO2, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µatm</td>
                </tr>
                <tr>
                  <th scope="row" className="results-table__name">
                    DIC in equilibrium with the air, same TA
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.dicEquilibrium, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.dicEquilibrium, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µmol/kg</td>
                </tr>
                <tr>
                  <th scope="row" className="results-table__name">
                    Equilibration potential (+ = uptake by the water)
                    <Explain term="equilibration" />
                  </th>
                  <td className="n">{airValue(airIn, (a) => a.equilibrationUptake, { decimals: 2 }, full)}</td>
                  {o ? <td className="n">{airValue(airOut, (a) => a.equilibrationUptake, { decimals: 2 }, full)}</td> : null}
                  <td className="unit">µmol/kg</td>
                </tr>
              </tbody>
            </table>
            <p className="group__note">{AIR_SEA_NOTE}</p>
          </div>
        </details>

        <details className="group">
          <summary>
            Alkalinity contributions
            <span className="group__meta">sum of the parts should equal TA</span>
          </summary>
          <div className="group__body">
            <GroupTable
              caption="Alkalinity contributions"
              rows={ALKALINITY_ROWS}
              input={s}
              output={o}
              full={full}
              extraRows={
                <>
                  <tr className="results-table__total">
                    <th scope="row" className="results-table__name">
                      Sum of contributions
                    </th>
                    <td className="n">{f(alkalinitySum(s), { decimals: 3 })}</td>
                    {o ? <td className="n">{f(alkalinitySum(o), { decimals: 3 })}</td> : null}
                    <td className="unit">µmol/kg</td>
                  </tr>
                  <tr>
                    <th scope="row" className="results-table__name">
                      TA − sum (closure check)
                    </th>
                    <td className="n">{formatSci(residual(s), 3)}</td>
                    {o ? <td className="n">{formatSci(residual(o), 3)}</td> : null}
                    <td className="unit">µmol/kg</td>
                  </tr>
                </>
              }
            />
          </div>
        </details>

        <details className="group">
          <summary>
            Equilibrium constants
            <span className="group__meta">acid–base constants on the {scale}; KSO4 and KF on the free scale</span>
          </summary>
          <div className="group__body">
            <table className="data-table results-table results-table--constants">
              <caption className="visually-hidden">Equilibrium constants</caption>
              <colgroup span={1} />
              <colgroup span={2} />
              {o && <colgroup span={2} />}
              <colgroup span={1} />
              <thead>
                <tr>
                  <th scope="col" rowSpan={2}>Constant</th>
                  <ConditionHeading state={s} colSpan={2} />
                  {o && <ConditionHeading state={o} comparison colSpan={2} />}
                  <th scope="col" rowSpan={2}>Unit</th>
                </tr>
                <tr>
                  <th scope="col" className="n">pK</th>
                  <th scope="col" className="n">K</th>
                  {o && <th scope="col" className="n">pK</th>}
                  {o && <th scope="col" className="n">K</th>}
                </tr>
              </thead>
              <tbody>
                {CONSTANT_ROWS.map((c) => {
                  const k = s.constants[c.key];
                  const ko = o ? o.constants[c.key] : null;
                  return (
                    <tr key={c.key}>
                      <th scope="row" className="results-table__name">
                        {c.label}
                      </th>
                      <td className="n">{formatNumber(pK(k), { decimals: 5 }, full)}</td>
                      <td className="n">{full ? formatNumber(k, { sci: 6 }, true) : formatSci(k, 5)}</td>
                      {o && ko != null ? (
                        <>
                          <td className="n">{formatNumber(pK(ko), { decimals: 5 }, full)}</td>
                          <td className="n">{full ? formatNumber(ko, { sci: 6 }, true) : formatSci(ko, 5)}</td>
                        </>
                      ) : null}
                      <td className="unit">{c.unit}</td>
                    </tr>
                  );
                })}
                {FACTOR_ROWS.map((fr) => (
                  <tr key={fr.key}>
                    <th scope="row" className="results-table__name">
                      {fr.label}
                    </th>
                    <td className="n" colSpan={2}>
                      {formatNumber(s.constants[fr.key], { decimals: 6 }, full)}
                    </td>
                    {o ? (
                      <td className="n" colSpan={2}>
                        {formatNumber(o.constants[fr.key], { decimals: 6 }, full)}
                      </td>
                    ) : null}
                    <td className="unit" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <details className="group">
          <summary>
            Totals
            <span className="group__meta">salinity-derived unless overridden</span>
          </summary>
          <div className="group__body">
            <GroupTable caption="Totals" rows={TOTALS_ROWS} input={s} output={o} full={full} />
          </div>
        </details>
      </div>
      {aside ? <div className="results__aside">{aside}</div> : null}
      </div>
    </section>
  );
}
