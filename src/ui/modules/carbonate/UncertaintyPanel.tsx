/**
 * First-order uncertainty propagation (engine.propagateUncertainty, Orr et al. 2018 method): the user's standard
 * uncertainties for the two measured parameters, T and S, plus optionally the Orr et al. (2018) standard
 * uncertainties of the equilibrium constants and total borate. Components add in quadrature; the breakdown chart
 * shows each source's contribution in the output's units.
 *
 * Reference: Orr, J. C., Epitalon, J.-M., Dickson, A. G., & Gattuso, J.-P. (2018). Routine uncertainty propagation
 * for the marine carbon dioxide system. Marine Chemistry, 207, 84–107.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  ORR2018_UNCERTAINTIES,
  propagateUncertainty,
  type EngineOptions,
  type ParamType,
  type SystemInput,
  type UncertaintyResult,
  type UncertaintySpec,
} from '../../../engine';
import { BarChart, seriesColor } from '../../charts';
import { Callout, NumberField, parseInputNumber } from '../../components';
import { toCSV } from '../../lib/csv';
import { downloadText, fileStamp } from '../../lib/download';
import { attempt, type Attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { PH_SCALE_LABEL } from '../../settings/optionInfo';
import { PARAM_INFO, paramUnit } from './model';

const DEFAULT_PAR_U: Record<ParamType, string> = { alkalinity: '2', dic: '2', pH: '0.01', pCO2: '2', fCO2: '2' };

const OUTPUT_LABELS: Record<string, { label: string; unit: string }> = {
  alkalinity: { label: 'Total alkalinity', unit: 'µmol/kg' },
  dic: { label: 'DIC', unit: 'µmol/kg' },
  pH: { label: 'pH', unit: '' },
  pHTotal: { label: 'pH, total scale', unit: '' },
  pHSeawater: { label: 'pH, seawater scale', unit: '' },
  pHFree: { label: 'pH, free scale', unit: '' },
  pHNBS: { label: 'pH, NBS scale', unit: '' },
  pCO2: { label: 'pCO₂', unit: 'µatm' },
  fCO2: { label: 'fCO₂', unit: 'µatm' },
  xCO2: { label: 'xCO₂', unit: 'ppm' },
  CO2: { label: 'CO₂*', unit: 'µmol/kg' },
  HCO3: { label: 'HCO₃⁻', unit: 'µmol/kg' },
  CO3: { label: 'CO₃²⁻', unit: 'µmol/kg' },
  saturationCalcite: { label: 'Ω calcite', unit: '' },
  saturationAragonite: { label: 'Ω aragonite', unit: '' },
  revelleFactor: { label: 'Revelle factor', unit: '' },
  psi: { label: 'ψ', unit: 'mol/mol' },
  isocapnicQuotient: { label: 'Isocapnic quotient Q', unit: '' },
};

function sourceLabel(key: string, input: SystemInput): string {
  switch (key) {
    case 'par1':
      return `${PARAM_INFO[input.par1.type].short} (measured)`;
    case 'par2':
      return `${PARAM_INFO[input.par2.type].short} (measured)`;
    case 'pK0':
      return 'pK0';
    case 'pK1':
      return 'pK1';
    case 'pK2':
      return 'pK2';
    case 'pKB':
      return 'pKB';
    case 'pKW':
      return 'pKW';
    case 'pKspCalcite':
      return 'pK*sp calcite';
    case 'pKspAragonite':
      return 'pK*sp aragonite';
    case 'totalBorateRel':
      return 'Total borate';
    case 'temperature':
      return 'Temperature';
    case 'salinity':
      return 'Salinity';
    default:
      return key;
  }
}

const ORR_LABELS: { key: keyof typeof ORR2018_UNCERTAINTIES; label: string; format: (v: number) => string }[] = [
  { key: 'pK0', label: 'pK0', format: (v) => `± ${v}` },
  { key: 'pK1', label: 'pK1', format: (v) => `± ${v}` },
  { key: 'pK2', label: 'pK2', format: (v) => `± ${v}` },
  { key: 'pKB', label: 'pKB', format: (v) => `± ${v}` },
  { key: 'pKW', label: 'pKW', format: (v) => `± ${v}` },
  { key: 'pKspCalcite', label: 'pK*sp calcite', format: (v) => `± ${v}` },
  { key: 'pKspAragonite', label: 'pK*sp aragonite', format: (v) => `± ${v}` },
  { key: 'totalBorateRel', label: 'Total borate', format: (v) => `± ${formatNumber(v * 100, { sig: 3 })} %` },
];

export function UncertaintyPanel({ input, options }: { input: SystemInput | null; options: EngineOptions }) {
  const [open, setOpen] = useState(false);
  const [parU, setParU] = useState<Record<ParamType, string>>(DEFAULT_PAR_U);
  const [uT, setUT] = useState('0');
  const [uS, setUS] = useState('0');
  const [withConstants, setWithConstants] = useState(true);
  const [result, setResult] = useState<Attempt<UncertaintyResult> | null>(null);
  const [computing, setComputing] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const t1 = input?.par1.type;
  const t2 = input?.par2.type;
  const spec = useMemo<UncertaintySpec | null>(() => {
    if (!t1 || !t2) return null;
    const vals = [parseInputNumber(parU[t1]), parseInputNumber(parU[t2]), parseInputNumber(uT), parseInputNumber(uS)];
    if (!vals.every((v) => Number.isFinite(v) && v >= 0)) return null;
    return {
      par1: vals[0],
      par2: vals[1],
      temperature: vals[2],
      salinity: vals[3],
      ...(withConstants ? ORR2018_UNCERTAINTIES : {}),
    };
  }, [t1, t2, parU, uT, uS, withConstants]);

  const inputKey = JSON.stringify(input);
  const optionsKey = JSON.stringify(options);
  const specKey = JSON.stringify(spec);

  useEffect(() => {
    if (!open || !input || !spec) return;
    setComputing(true);
    const timer = window.setTimeout(() => {
      setResult(attempt(() => propagateUncertainty(input, options, spec)));
      setComputing(false);
    }, 250);
    return () => window.clearTimeout(timer);
    // Inputs are compared by content (keys) because parent objects are rebuilt on every edit.
  }, [open, inputKey, optionsKey, specKey]); // deps by content (JSON keys), not identity

  const entries = result && result.ok ? Object.entries(result.value) : [];
  const selectedKey = selected && result?.ok && result.value[selected] ? selected : (entries[0]?.[0] ?? null);
  const sel = selectedKey && result?.ok ? result.value[selectedKey] : null;
  // The engine reports outputs by CarbonateState field name, with "_out" appended at output conditions.
  const labelFor = (k: string): { label: string; unit: string } => {
    const isOut = k.endsWith('_out');
    const name = isOut ? k.slice(0, -4) : k;
    const base = OUTPUT_LABELS[name];
    const suffix = isOut ? ' (comparison conditions)' : '';
    if (!base) return { label: k, unit: '' };
    if (name === 'pH') return { label: `pH, ${PH_SCALE_LABEL[options.pHScale]}${suffix}`, unit: '' };
    return { label: `${base.label}${suffix}`, unit: base.unit };
  };

  const download = () => {
    if (!result?.ok || !input) return;
    const rows: (string | number | null)[][] = [['output', 'value', 'standard_uncertainty', 'source', 'component']];
    for (const [k, v] of Object.entries(result.value)) {
      rows.push([k, v.value, v.total, 'total', null]);
      for (const [src, c] of Object.entries(v.components)) rows.push([k, v.value, v.total, src, c]);
    }
    downloadText(toCSV(rows), `carbonate-uncertainty_${fileStamp()}.csv`, 'text/csv;charset=utf-8');
  };

  return (
    <details className="group uncertainty" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        Uncertainty propagation
        <span className="group__meta">first-order, Orr et al. (2018)</span>
      </summary>
      <div className="group__body uncertainty__body">
        <div className="uncertainty__inputs">
          <p className="field__hint">
            Enter standard uncertainties (1σ) for your measurements. The starting values are placeholders, not
            recommendations.
          </p>
          <div className="inputs__grid">
            {t1 && t2 && input
              ? ([t1, t2] as ParamType[]).map((t) => (
                  <NumberField
                    key={t}
                    label={`u(${PARAM_INFO[t].short})`}
                    unit={t === 'pH' ? 'pH units' : paramUnit(t, options.pHScale)}
                    value={parU[t]}
                    onChange={(v) => setParU((p) => ({ ...p, [t]: v }))}
                    step={PARAM_INFO[t].step}
                    error={!(parseInputNumber(parU[t]) >= 0) ? 'Enter 0 or a positive number.' : null}
                  />
                ))
              : null}
            <NumberField label="u(temperature)" unit="°C" value={uT} onChange={setUT} step={0.01} error={!(parseInputNumber(uT) >= 0) ? 'Enter 0 or a positive number.' : null} />
            <NumberField label="u(salinity)" unit="" value={uS} onChange={setUS} step={0.01} error={!(parseInputNumber(uS) >= 0) ? 'Enter 0 or a positive number.' : null} />
          </div>
          <label className="check">
            <input type="checkbox" checked={withConstants} onChange={(e) => setWithConstants(e.target.checked)} />
            <span>Include uncertainties of the constants and total borate (Orr et al. 2018 standard values)</span>
          </label>
          {withConstants ? (
            <table className="data-table uncertainty__orr">
              <caption className="visually-hidden">Orr et al. (2018) standard uncertainties</caption>
              <tbody>
                {ORR_LABELS.map((o) => (
                  <tr key={o.key}>
                    <th scope="row">{o.label}</th>
                    <td className="n">{o.format(ORR2018_UNCERTAINTIES[o.key])}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </div>

        <div className="uncertainty__results">
          {!input ? (
            <p className="muted">Fix the sample inputs to propagate uncertainties.</p>
          ) : !spec ? (
            <p className="muted">Enter valid uncertainties (0 or positive numbers).</p>
          ) : result && !result.ok ? (
            <Callout tone="error" title="Uncertainty propagation failed">
              {result.error}
            </Callout>
          ) : result && result.ok ? (
            <>
              <div className="results__toolbar">
                <span className="muted" role="status">
                  {computing ? 'Updating…' : 'Select an output to see where its uncertainty comes from.'}
                </span>
                <button type="button" className="btn btn--small" onClick={download}>
                  Download CSV
                </button>
              </div>
              <div className="table-scroll" style={{ maxHeight: 300 }}>
                <table className="data-table">
                  <caption className="visually-hidden">Propagated standard uncertainties</caption>
                  <thead>
                    <tr>
                      <th scope="col">Output</th>
                      <th scope="col" className="n">
                        Value
                      </th>
                      <th scope="col" className="n">
                        ± u (1σ)
                      </th>
                      <th scope="col" className="n">
                        Relative
                      </th>
                      <th scope="col">Largest source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries.map(([k, v]) => {
                      const comps = Object.entries(v.components).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
                      const top = comps[0];
                      const { label, unit } = labelFor(k);
                      const isSel = k === selectedKey;
                      return (
                        <tr key={k} className={isSel ? 'is-selected' : undefined}>
                          <th scope="row">
                            <button type="button" className="linklike" aria-pressed={isSel} onClick={() => setSelected(k)}>
                              {label}
                            </button>
                          </th>
                          <td className="n">
                            {formatNumber(v.value, { sig: 6 })} <span className="unit">{unit}</span>
                          </td>
                          <td className="n">{formatNumber(v.total, { sig: 3 })}</td>
                          <td className="n">
                            {v.value !== 0 ? `${formatNumber((100 * v.total) / Math.abs(v.value), { sig: 2 })} %` : '—'}
                          </td>
                          <td>
                            {top
                              ? `${sourceLabel(top[0], input)} (${formatNumber(v.total > 0 ? (100 * top[1] * top[1]) / (v.total * v.total) : 0, { decimals: 0 })} % of variance)`
                              : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {sel && selectedKey ? (
                <BarChart
                  title={`Sources of uncertainty in ${labelFor(selectedKey).label}`}
                  subtitle={`Total ± ${formatNumber(sel.total, { sig: 3 })}${labelFor(selectedKey).unit ? ` ${labelFor(selectedKey).unit}` : ''} (components add in quadrature)`}
                  exportName={`uncertainty-${selectedKey}`}
                  valueLabel="Contribution, 1σ"
                  unit={labelFor(selectedKey).unit || undefined}
                  color={seriesColor(1)}
                  data={Object.entries(sel.components)
                    .map(([src, c]) => ({
                      label: sourceLabel(src, input),
                      value: Math.abs(c),
                      note:
                        sel.total > 0 ? `${formatNumber((100 * c * c) / (sel.total * sel.total), { decimals: 1 })} % of the variance` : undefined,
                    }))
                    .sort((a, b) => b.value - a.value)}
                  formatValue={(v) => formatNumber(v, { sig: 3 })}
                />
              ) : null}
            </>
          ) : (
            <p className="muted">{computing ? 'Computing…' : 'Open this panel to compute.'}</p>
          )}
        </div>
      </div>
    </details>
  );
}
