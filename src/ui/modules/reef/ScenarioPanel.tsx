/**
 * Top of the left column: preset picker with the preset's sources and visible MISSING flags, the mode switch
 * (mechanistic / core accounting) and the model switches of docs/REEF_MODEL.md (calcification input, allometry,
 * gas transfer; core-mode organic vector and shell-to-C factor).
 */
import { useEffect, useState } from 'react';
import { ALLOMETRIES, activeParamIds, displayParamIds, shellToCFactor, type AllometryId, type ReefScenario, type ReefSwitches } from '../../../models/reef';
import { GAS_TRANSFER_METHODS, type GasTransferMethod } from '../../../processes';
import { Segmented } from '../../components';
import { MissingFlag } from './common';
import { presetFamily, presetList, windMethods, type ReefUiState } from './state';

function groupedPresets() {
  const groups = new Map<string, ReefScenario[]>();
  for (const p of presetList()) {
    const g = presetFamily(p.id).group;
    groups.set(g, [...(groups.get(g) ?? []), p]);
  }
  return [...groups.entries()];
}

export function PresetCard({
  state,
  preset,
  scenario,
  onLoad,
}: {
  state: ReefUiState;
  preset: ReefScenario;
  scenario: ReefScenario;
  onLoad: (id: string) => void;
}) {
  const [choice, setChoice] = useState(state.presetId);
  useEffect(() => setChoice(state.presetId), [state.presetId]);
  const fam = presetFamily(preset.id);
  // ledger inputs and the inputs of displayed results outside the per-m² ledger (A_reef, the box run's NO3_amb)
  const used = new Set([...activeParamIds(scenario), ...displayParamIds(scenario)]);
  const missing = scenario.params.filter((p) => p.status === 'MA' && used.has(p.id));
  const nEdits = Object.keys(state.edits).length;
  return (
    <section className="rf-preset" aria-labelledby="rf-preset-title">
      <h3 id="rf-preset-title" className="rf-side__title">
        Preset scenario
      </h3>
      <div className="rf-preset__pick">
        <select className="select" aria-label="Preset scenario" value={choice} onChange={(e) => setChoice(e.target.value)}>
          {groupedPresets().map(([g, list]) => (
            <optgroup key={g} label={g}>
              {list.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => onLoad(choice)}
          title="Replace every input (mode, switches and parameter edits) with this preset"
        >
          Load
        </button>
      </div>
      {nEdits > 0 ? <p className="field__hint">Loading a preset discards the {nEdits} edited parameter(s); export the scenario first to keep them.</p> : null}
      <p className="rf-preset__label">
        <strong>{preset.label}</strong> <span className="muted">· {fam.section}</span>
      </p>
      <p className="rf-preset__desc">{preset.description}</p>
      {preset.sources[0] ? (
        <p className="rf-preset__src">
          <span className="rf-preset__k">Source:</span> {preset.sources[0]}
        </p>
      ) : null}
      <div className="rf-flags" role="list" aria-label="Flags of this preset: missing inputs and extrapolations">
        {preset.flags.map((f) => (
          <MissingFlag key={f}>{f}</MissingFlag>
        ))}
      </div>
      <details className="rf-details">
        <summary>
          MISSING inputs used by this scenario <span className="rf-details__meta">({missing.length}, flagged MA in the parameter list)</span>
        </summary>
        <ul className="rf-chiplist">
          {missing.map((p) => (
            <li key={p.id} className="rf-chip" title={p.source}>
              {p.symbol} <span className="muted">{p.label}</span>
            </li>
          ))}
        </ul>
      </details>
      <details className="rf-details">
        <summary>Sources and caveats</summary>
        <ul className="rf-list">
          {preset.sources.map((s) => (
            <li key={s}>{s}</li>
          ))}
          {preset.core ? (
            <li>
              Core-accounting bootstrap over reefs {preset.core.reefIds.join(', ')} ({preset.core.analogue}). {preset.core.source}
            </li>
          ) : null}
          <li>Box-model area fraction: {preset.box.note}</li>
          {preset.water.temperature.kind === 'series' ? <li>Temperature series: {preset.water.temperature.source}</li> : null}
          {preset.water.salinity.kind === 'series' ? <li>Salinity series: {preset.water.salinity.source}</li> : null}
          {preset.water.carbonate.kind === 'dic' ? <li>Ambient carbonate state: {preset.water.carbonate.source}</li> : null}
          {preset.season.kind === 'weights' ? <li>Seasonal weights: {preset.season.source}</li> : null}
        </ul>
        {preset.caveats.length > 0 ? (
          <>
            <p className="rf-details__h">Caveats</p>
            <ul className="rf-list">
              {preset.caveats.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </>
        ) : null}
      </details>
    </section>
  );
}

const SHELL_TO_C_LABEL: Record<ReefSwitches['shellToC'], string> = {
  fodrie: 'Fodrie data (Dryad workbook): 0.11',
  'whole-shell': 'Whole shell: 0.111',
  stoichiometric: 'Stoichiometric: 0.95 × 12.011/100.086',
};

export function ModelSwitches({
  state,
  preset,
  onMode,
  onSwitches,
}: {
  state: ReefUiState;
  preset: ReefScenario;
  onMode: (m: ReefUiState['mode']) => void;
  onSwitches: (patch: Partial<ReefSwitches>) => void;
}) {
  const sw = state.switches;
  const g = sw.gasTransfer;
  return (
    <section className="rf-switches" aria-labelledby="rf-switches-title">
      <h3 id="rf-switches-title" className="rf-side__title">
        Model
      </h3>
      <div className="rf-switch">
        <span className="rf-switch__label" id="rf-mode-label">
          Mode
        </span>
        <Segmented<ReefUiState['mode']>
          ariaLabel="Model mode"
          value={state.mode}
          onChange={onMode}
          options={[
            { value: 'mechanistic', label: 'Mechanistic', title: 'Biology → fluxes (REEF_MODEL.md §3–4)' },
            { value: 'core', label: 'Core accounting', title: 'Measured net inorganic and organic C accumulation → fluxes (REEF_MODEL.md §2)' },
          ]}
        />
      </div>
      <p className="field__hint">
        {state.mode === 'mechanistic'
          ? 'Oyster density, growth, respiration, biodeposition, sediment pathways, shell loss and macroalgae → process fluxes → atmospheric ledger.'
          : 'Cored net inorganic (B_inorg) and organic (B_org) carbon accumulation → fluxes, valued with the computed ψ. The cores give only the net inorganic change: the shell lost behind it (L_core, MISSING) is an input, the new shell retained (B_inorg + L_core) is booked as calcification and f_diss of the loss as dissolution. With f_diss = 1 and f_cf,shell = 0 this is Fodrie et al.’s (2017) netting ψ·B_inorg.'}
        {state.mode !== preset.mode ? ` This preset was built for ${preset.mode === 'core' ? 'core accounting' : 'the mechanistic mode'}: the other mode's parameters keep the base-registry values shown with their sources.` : ''}
      </p>

      {state.mode === 'mechanistic' ? (
        <>
          <div className="rf-switch">
            <span className="rf-switch__label">Calcification input</span>
            <Segmented<ReefSwitches['calcificationInput']>
              ariaLabel="Calcification input"
              value={sw.calcificationInput}
              onChange={(v) => onSwitches({ calcificationInput: v })}
              options={[
                { value: 'direct', label: 'G_ind given', title: 'Per-oyster gross calcification G_ind (g CaCO₃ ind⁻¹ yr⁻¹)' },
                { value: 'allometry', label: 'From growth', title: 'G_ind = f_CaCO₃·f_allom·a·(H^b − (H − dH/dt)^b)' },
              ]}
            />
          </div>
          <label className="field">
            <span className="field__label">Shell mass–height allometry (also sets the live-shell stock)</span>
            <select className="select" value={sw.allometry} onChange={(e) => onSwitches({ allometry: e.target.value as AllometryId })}>
              {(Object.keys(ALLOMETRIES) as AllometryId[]).map((id) => (
                <option key={id} value={id}>
                  {ALLOMETRIES[id].label}
                </option>
              ))}
            </select>
            <span className="field__hint">{ALLOMETRIES[sw.allometry].source}</span>
          </label>
        </>
      ) : (
        <>
          <div className="rf-switch">
            <span className="rf-switch__label">Credited organic C valued as</span>
            <Segmented<ReefSwitches['coreOrganicVector']>
              ariaLabel="Organic burial vector"
              value={sw.coreOrganicVector}
              onChange={(v) => onSwitches({ coreOrganicVector: v })}
              options={[
                { value: 'aerobic', label: 'Avoided remineralisation', title: 'Avoided aerobic remineralisation of biodeposit-like matter (C:N_dep, nitrified with f_nit)' },
                { value: 'carbohydrate', label: 'CH₂O (TA-neutral)', title: 'Fodrie’s implicit 1:1 (carbohydrate, no nitrogen)' },
              ]}
            />
          </div>
          <label className="field">
            <span className="field__label">Shell-to-carbon factor of the cored inorganic C</span>
            <select className="select" value={sw.shellToC} onChange={(e) => onSwitches({ shellToC: e.target.value as ReefSwitches['shellToC'] })}>
              {(['fodrie', 'whole-shell', 'stoichiometric'] as const).map((id) => (
                <option key={id} value={id}>
                  {SHELL_TO_C_LABEL[id]} = {shellToCFactor(id).toFixed(4)}
                </option>
              ))}
            </select>
            <span className="field__hint">
              The cored values use 0.11 g C per g CaCO₃ (the authors’ Dryad workbook), although FOD p.3 prints 0.95 × 0.111 = 0.1055; the other options rescale
              them from 0.11. The stoichiometric C fraction of CaCO₃ is 0.120 (synthesis H6).
            </span>
          </label>
        </>
      )}

      <div className="rf-switch">
        <span className="rf-switch__label">Gas transfer (receiving box)</span>
        <Segmented<'k600' | 'wind'>
          ariaLabel="Gas transfer"
          value={g.mode}
          onChange={(m) => onSwitches({ gasTransfer: m === 'k600' ? { mode: 'k600' } : { mode: 'wind', method: g.mode === 'wind' ? g.method : 'wanninkhof2014' } })}
          options={[
            { value: 'k600', label: 'k₆₀₀', title: 'Transfer velocity normalised to Sc = 600 (parameter k₆₀₀)' },
            { value: 'wind', label: 'From wind', title: 'U₁₀ with a published parameterisation (src/processes/airsea)' },
          ]}
        />
      </div>
      {g.mode === 'wind' ? (
        <label className="field">
          <span className="field__label">Wind parameterisation</span>
          <select className="select" value={g.method} onChange={(e) => onSwitches({ gasTransfer: { mode: 'wind', method: e.target.value as GasTransferMethod } })}>
            {windMethods().map((m) => (
              <option key={m} value={m}>
                {GAS_TRANSFER_METHODS[m].label}
              </option>
            ))}
          </select>
          <span className="field__hint">
            {GAS_TRANSFER_METHODS[g.method].formula}. {GAS_TRANSFER_METHODS[g.method].environment}
            {g.method === 'borges2004' ? ' The reef model passes no current speed (0 cm/s).' : ''}
          </span>
        </label>
      ) : null}
    </section>
  );
}
