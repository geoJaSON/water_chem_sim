/**
 * Electrochemical (base-assisted, bipolar-membrane) carbonate precipitation with the acid-fate switch vs oyster
 * calcification (synthesis F3, D6): whole-system vectors side by side, from the registry, with the committed
 * consequence at the current water's air-equilibrated β.
 */
import { useMemo } from 'react';
import type { EngineOptions } from '../../../engine';
import { engineNutrients } from '../../../processes';
import { TaDicDiagram, fitRange } from '../../charts';
import { Callout, Explain, NumberField, Segmented } from '../../components';
import { attempt } from '../../lib/errors';
import { formatNumber } from '../../lib/format';
import { ACID_FATE_LABEL, electrochemicalComparison, type AcidFate } from './logic/analysis';
import type { EquilibriumInfo, LabStep } from './logic/lab';
import { SHARIFIAN_CASES, SHARIFIAN_CAVEATS, SHARIFIAN_SOURCE } from './logic/presets';
import type { ElectroSettings } from './logic/scenario';
import { parseNum } from './logic/util';
import { Flag, f1, f3, signed, TERMS, VerdictTag } from './parts';

interface Props {
  current: LabStep;
  eq: EquilibriumInfo;
  options: EngineOptions;
  settings: ElectroSettings;
  update: (patch: Partial<ElectroSettings>) => void;
}

export function ElectroView({ current, eq, options, settings, update }: Props) {
  const x = parseNum(settings.x);
  const p = parseNum(settings.p);
  const stripped = parseNum(settings.stripped);
  const G = parseNum(settings.amount);
  const res = useMemo(
    () => attempt(() => electrochemicalComparison({ x, p, fate: settings.fate, stripped: Number.isFinite(stripped) ? stripped : 0 }, eq)),
    [x, p, settings.fate, stripped, eq],
  );
  const nutrients = useMemo(() => {
    try {
      return engineNutrients(current.state, options);
    } catch {
      return {};
    }
  }, [current, options]);

  const onCase = (id: string) => {
    const c = SHARIFIAN_CASES.find((k) => k.id === id);
    if (c) update({ caseId: id, x: String(c.x), p: String(c.p), stripped: String(c.feedDIC) });
    else update({ caseId: 'custom' });
  };

  const origin = { ta: current.state.alkalinity, dic: current.state.dic };
  const r = res.ok ? res.value : null;
  const scaled = r && G > 0 ? { electro: { dTA: G * r.perCaCO3.dTA, dDIC: G * r.perCaCO3.dDIC }, oyster: { dTA: -2 * G, dDIC: -G } } : null;

  return (
    <div className="pl-view">
      <div className="pl-view__intro">
        <p>
          Precipitating CaCO₃ from seawater always generates two acid equivalents per mol, in an electrolyser or in an oyster. What decides the
          atmospheric outcome is where those acid equivalents end up (synthesis F3). The electrochemical route separates an acid stream that can,
          in principle, be kept out of the ocean–atmosphere system. An oyster has no separate acid stream: at steady state the two acid
          equivalents per CaCO₃ cannot accumulate in the animal (its internal fluid pools are 5–6 orders of magnitude smaller than the shell;
          synthesis F3, ext:biomineralization §0.5), so they end in the surrounding water. Marin et al. (2012, p.1111) list the possible proton
          routes (reabsorption by mantle cells via H⁺-ATPases; reaction with HCO₃⁻ to CO₂ that diffuses to the medium or into mantle tissue; NH₃
          neutralisation). None removes the acid from the animal–water system. Choose the fate of the acid stream to compare whole-system
          vectors.
        </p>
      </div>

      <div className="pl-controls">
        <div className="field">
          <label className="field__label" htmlFor="pl-electro-case">
            Case
          </label>
          <select id="pl-electro-case" className="select" value={settings.caseId} onChange={(e) => onCase(e.target.value)}>
            {SHARIFIAN_CASES.map((c) => (
              <option key={c.id} value={c.id}>
                Sharifian et al. 2022 {c.label}: x {c.x}, p {c.p} mM ({c.water})
              </option>
            ))}
            <option value="custom">Custom x and p</option>
          </select>
        </div>
        <NumberField label="Base added, x" unit="mM per L base stream" value={settings.x} onChange={(v) => update({ x: v, caseId: 'custom' })} step={0.01} />
        <NumberField label="CaCO₃ precipitated, p" unit="mM per L base stream" value={settings.p} onChange={(v) => update({ p: v, caseId: 'custom' })} step={0.01} />
        <div className="field">
          <span className="field__label">Acid stream</span>
          <Segmented<AcidFate>
            ariaLabel="Fate of the acid stream"
            value={settings.fate}
            onChange={(fate) => update({ fate })}
            options={[
              { value: 'returned', label: 'returned', title: ACID_FATE_LABEL.returned },
              { value: 'isolated', label: 'isolated', title: ACID_FATE_LABEL.isolated },
              { value: 'stripped', label: 'CO₂ stripped', title: ACID_FATE_LABEL.stripped },
            ]}
          />
          <span className="field__hint">{ACID_FATE_LABEL[settings.fate]}.</span>
        </div>
        {settings.fate === 'stripped' ? (
          <NumberField
            label="DIC stripped from the acid stream, c"
            unit="mM per L"
            value={settings.stripped}
            onChange={(v) => update({ stripped: v })}
            step={0.01}
            hint="Default: the case’s feed DIC (complete stripping)."
          />
        ) : null}
        <NumberField label="Draw per CaCO₃ amount" unit="µmol/kg" value={settings.amount} onChange={(v) => update({ amount: v })} step={10} hint="Scales both vectors on the diagram." />
      </div>

      <div className="pl-source">
        <p className="pl-source__ref">
          <span className="pl-source__k">Source</span> {SHARIFIAN_SOURCE.paper}; synthesis {SHARIFIAN_SOURCE.synthesis}.
        </p>
        <ul className="pl-flags">
          {SHARIFIAN_CAVEATS.map((c) => (
            <Flag key={c} kind="note">
              {c}
            </Flag>
          ))}
        </ul>
      </div>

      {!res.ok ? (
        <Callout tone="error" title="Check the inputs">
          {res.error}
        </Callout>
      ) : r ? (
        <>
          <div className="table-scroll">
            <table className="data-table pl-compare">
              <caption className="visually-hidden">Whole-system comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Whole system (all water returned to the sea)</th>
                  <th scope="col" className="n">
                    Electrochemical, acid {settings.fate === 'stripped' ? 'stripped' : settings.fate}
                  </th>
                  <th scope="col" className="n">
                    Oyster calcification
                  </th>
                  <th scope="col">Unit</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">ΔTA per L of base stream</th>
                  <td className="n">{signed(r.perL.dTA, 3)}</td>
                  <td className="n">{signed(r.oyster.perL.dTA, 3)}</td>
                  <td className="unit">mM</td>
                </tr>
                <tr>
                  <th scope="row">ΔDIC per L of base stream</th>
                  <td className="n">{signed(r.perL.dDIC, 3)}</td>
                  <td className="n">{signed(r.oyster.perL.dDIC, 3)}</td>
                  <td className="unit">mM</td>
                </tr>
                <tr>
                  <th scope="row">Vector per mol CaCO₃ (ΔTA, ΔDIC)</th>
                  <td className="n">
                    ({signed(r.perCaCO3.dTA, 3)}, {signed(r.perCaCO3.dDIC, 3)})
                  </td>
                  <td className="n">(−2, −1)</td>
                  <td className="unit">mol/mol</td>
                </tr>
                <tr>
                  <th scope="row">
                    Committed F<sub>out</sub> per L (+ = to the air)
                    <Explain entry={TERMS.fout} />
                  </th>
                  <td className="n">{signed(r.fOutPerL, 3)}</td>
                  <td className="n">{signed(r.oyster.fOutPerL, 3)}</td>
                  <td className="unit">mM</td>
                </tr>
                <tr>
                  <th scope="row">Committed F<sub>out</sub> per mol CaCO₃ (+ = to the air)</th>
                  <td className="n">{signed(r.fOutPerCaCO3, 3)}</td>
                  <td className="n">{signed(r.oyster.fOutPerCaCO3, 3)}</td>
                  <td className="unit">mol/mol</td>
                </tr>
                <tr>
                  <th scope="row">Outcome for the atmosphere</th>
                  <td className="n">
                    <VerdictTag value={-r.fOutPerL} tolerance={1e-4} />
                  </td>
                  <td className="n">
                    <VerdictTag value={-r.oyster.fOutPerL} tolerance={1e-4} />
                  </td>
                  <td />
                </tr>
                {settings.fate === 'stripped' ? (
                  <tr>
                    <th scope="row">CO₂ captured (stored gas, not released)</th>
                    <td className="n">{f3(r.captured)}</td>
                    <td className="n">0</td>
                    <td className="unit">mM</td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
          <ul className="pl-bullets">
            <li>
              β = {r.beta.toFixed(4)} (ψ = {r.psi.toFixed(3)}) at the current lab water’s air-equilibrated state, T{' '}
              {formatNumber(current.state.temperature, { sig: 4 })} °C. Synthesis E23 evaluates these cases with Hooper L4 water at its own pCO₂:
              to compare, choose that starting-water preset and set the lab air pCO₂ to the water’s pCO₂.
            </li>
            <li>
              With the acid returned, the electrochemical route is the same vector as oyster calcification (−2, −1) and releases ψ per mol CaCO₃.
            </li>
            <li>
              With the acid isolated, the water takes up CO₂ when x &gt; p(2 − 1/β) = {f3(r.isolatedThresholdX)} mM here (synthesis F3; corrected
              condition, H18). An oyster has no isolated acid stream; no source in the corpus documents one (synthesis F6).
            </li>
            <li>Every vector comes from the registry: base-assisted precipitation (acid returned or not) plus DIC removal for a stripped stream.</li>
          </ul>
          {scaled ? (
            <TaDicDiagram
              title="Whole-system vectors from the current water"
              subtitle={`Both scaled to ${formatNumber(G, { sig: 4 })} µmol/kg CaCO₃; T ${formatNumber(current.state.temperature, { sig: 4 })} °C, S ${formatNumber(current.state.salinity, { sig: 4 })}`}
              exportName="electrochemical-vs-oyster"
              conditions={{ temperature: current.state.temperature, salinity: current.state.salinity, pressure: 0 }}
              nutrients={nutrients}
              options={options}
              initialFamilies={['pCO2']}
              referenceIsolines={[{ family: 'pCO2', level: eq.pCO2Air, label: `air ${f1(eq.pCO2Air)} µatm` }]}
              ranges={
                fitRange(
                  [
                    origin,
                    { ta: origin.ta + scaled.electro.dTA, dic: origin.dic + scaled.electro.dDIC },
                    { ta: origin.ta + scaled.oyster.dTA, dic: origin.dic + scaled.oyster.dDIC },
                  ],
                  0.4,
                  150,
                ) ?? { dic: [origin.dic - 200, origin.dic + 200], ta: [origin.ta - 200, origin.ta + 200] }
              }
              points={[{ id: 'o', ...origin, label: 'water', color: 'var(--chart-ink)' }]}
              vectors={[
                { id: 'electro', from: origin, ...scaled.electro, label: `electrochemical (acid ${settings.fate})`, color: 'var(--series-7)', width: 2.5 },
                { id: 'oyster', from: origin, ...scaled.oyster, label: 'oyster calcification', color: 'var(--series-2)', width: 2.5, dash: settings.fate === 'returned' ? '6 4' : undefined },
              ]}
              lines={[{ id: 's', through: origin, slope: eq.sLocal, color: 'var(--chart-ink-2)', dash: '12 5', width: 1.1, label: `pCO₂-neutral s = ${eq.sLocal.toFixed(3)}` }]}
              overlayLegend={[
                { label: 'Electrochemical (whole system)', color: 'var(--series-7)', kind: 'line' },
                { label: 'Oyster calcification', color: 'var(--series-2)', kind: 'line' },
              ]}
              height={380}
              note={settings.fate === 'returned' ? 'With the acid returned the two vectors coincide (the oyster vector is drawn dashed on top).' : undefined}
            />
          ) : null}
        </>
      ) : null}
    </div>
  );
}
