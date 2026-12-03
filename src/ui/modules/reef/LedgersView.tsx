/**
 * Deterministic results: headline read-outs, the three accountings side by side (stock-based credit with the team
 * algorithm switch, Fodrie-style F with his sign, and the chemistry-based atmospheric ledger), the L1–L8 ledgers in
 * every unit, the process breakdown of the committed effect, shell provenance, the box anomaly and the closure checks.
 */
import type { ReactNode } from 'react';
import { PSI_OVERRIDES, YEAR_DAYS, type OutputSummary, type ReefModelResult, type ReefScenario, type ReefSwitches, type TeamProvenance } from '../../../models/reef';
import { BarChart, ChartTable } from '../../charts';
import { Explain, Segmented } from '../../components';
import { toCSV, type Cell } from '../../lib/csv';
import { downloadText, fileStamp, safeFilename } from '../../lib/download';
import { formatNumber } from '../../lib/format';
import { Card, KeyValues, SideNote } from './common';
import { REEF_GLOSSARY } from './glossary';
import type { PsiOverrideId, ReefUiState, UnitId } from './state';
import { allUnits, fmt, fmtSigned, mgCPerHaToMol, perReefKgCO2, sideOf, UNITS, UNIT_ORDER } from './units';
import { breakdownBars, chemistryRows, deterministicCsv, notMeasured, outsideRule, stockRows, termRows } from './views';

export interface Scale {
  unit: UnitId;
  /** per-footprint mol C m⁻² yr⁻¹ → display unit on the chosen basis */
  of: (molPerM2: number) => number;
  label: string;
  basisLabel: string;
  structure: boolean;
}

function Readout({ label, value, unit, sub, explain }: { label: string; value: string; unit?: string; sub?: ReactNode; explain?: keyof typeof REEF_GLOSSARY }) {
  return (
    <div className="rf-kpi">
      <div className="rf-kpi__value">{value}</div>
      <div className="rf-kpi__label">
        {label}
        {unit ? <span className="rf-kpi__unit"> {unit}</span> : null}
        {explain ? <Explain entry={REEF_GLOSSARY[explain]} /> : null}
      </div>
      {sub ? <div className="rf-kpi__sub">{sub}</div> : null}
    </div>
  );
}

export function Readouts({ r, scale, psiOverride }: { r: ReefModelResult; scale: Scale; psiOverride: number | null }) {
  const a = r.atmospheric;
  const v = r.values;
  return (
    <div className="rf-kpis" role="group" aria-label={`Headline results, ${scale.label}, ${scale.basisLabel}; positive = CO₂ removed from the atmosphere`}>
      <Readout label="L4 committed" unit={scale.label} value={fmtSigned(scale.of(a.L4))} sub={<SideNote value={a.L4} />} explain="L4" />
      <Readout label="L3 realised locally" unit={scale.label} value={fmtSigned(scale.of(a.L3))} sub={<SideNote value={a.L3} />} explain="L3" />
      <Readout
        label="L5b realised downstream"
        unit={scale.label}
        value={fmtSigned(scale.of(a.L5b))}
        sub={
          <>
            within min(t_s, {formatNumber(v.horizon, { sig: 4 })} yr)
            {a.Lheld !== 0 ? `; held in the closed box, never realised: ${fmtSigned(scale.of(a.Lheld))}` : ''}
          </>
        }
        explain="L5b"
      />
      <Readout label="L7 durable" unit={scale.label} value={fmtSigned(scale.of(a.L7))} sub={<SideNote value={a.L7} />} explain="L7" />
      <Readout
        label="ψ at equilibration"
        unit="mol CO₂ / mol CaCO₃"
        value={formatNumber(r.summary.psiWeighted, { decimals: 3 })}
        sub={
          <>
            in situ {formatNumber(r.summary.psiInSituWeighted, { decimals: 3 })}
            {psiOverride !== null ? ` · override ${psiOverride}` : ''}
          </>
        }
        explain="psiComputed"
      />
      <Readout
        label="τ_eq (annual mean)"
        unit="d"
        value={formatNumber(r.summary.tauEqMean, { sig: 3 })}
        sub={`L3/L4 = ${Number.isFinite(r.summary.fractionLocal) ? formatNumber(r.summary.fractionLocal, { decimals: 3 }) : '—'}`}
      />
    </div>
  );
}

const TEAM_PROVENANCE: { id: TeamProvenance; label: string; note: string }[] = [
  {
    id: 'reef-formed',
    label: '(a) Shell formed on the reef',
    note: 'Formation committed a release of ψ per mol (−ψ); burial forgoes the uptake (+ψ) that its later dissolution would bring.',
  },
  {
    id: 'imported',
    label: '(b) Imported or planted shell',
    note: 'Nothing at placement; burial forgoes the uptake (+ψ) of the dissolution that would have happened without the project (fraction f_cf,shell): −ψ·f_cf,shell per mol.',
  },
  {
    id: 'avoided-calcination',
    label: '(c) Avoided calcination or incineration',
    note: 'An avoided emission (PER p.7), unquantified in the corpus: the user input E_avoided (0 until documented).',
  },
  {
    id: 'authigenic',
    label: '(d) Authigenic carbonate from anaerobic alkalinity',
    note: 'Sulfate reduction + precipitation (P13 + P1): (0, +1) per S, a source.',
  },
];

function Row({ k, v, unit, note }: { k: ReactNode; v: string; unit?: string; note?: ReactNode }) {
  return (
    <tr>
      <th scope="row">{k}</th>
      <td className="n">{v}</td>
      <td className="unit">{unit}</td>
      {note !== undefined ? <td className="rf-note-cell">{note}</td> : null}
    </tr>
  );
}

function StockCard({ r, scale, sw, onSwitches }: { r: ReefModelResult; scale: Scale; sw: ReefSwitches; onSwitches: (p: Partial<ReefSwitches>) => void }) {
  const s = r.accounting.stock;
  const t = r.accounting.team;
  const v = r.values;
  const unit = UNITS[scale.unit].stockLabel;
  return (
    <Card
      title={
        <>
          Stock-based credit <Explain entry={REEF_GLOSSARY.stockCredit} />
        </>
      }
      lede="Carbon stored under and in the reef. Storage, not an atmospheric flux: the chemistry column values the same carbon."
      className="rf-acc rf-acc--stock"
    >
      <table className="data-table rf-table">
        <caption className="visually-hidden">Stock-based credit</caption>
        <tbody>
          <Row k="Organic C stored" v={fmt(scale.of(s.organicStored))} unit={unit} />
          <Row k="Inorganic C stored (shell stock change)" v={fmt(scale.of(s.inorganicStored))} unit={unit} />
          <Row k="Credit: organic only" v={fmt(scale.of(s.organicOnlyCredit))} unit={unit} />
          <Row k="Credit: organic + all accumulated shell" v={fmt(scale.of(s.allStoredCredit))} unit={unit} />
          <Row k={`Credit: team algorithm (organic + f_team × shell)`} v={fmt(scale.of(s.teamCredit))} unit={unit} />
          <tr className="rf-row--total">
            <th scope="row">Selected credit ({sw.teamAlgorithm ? 'team algorithm' : 'organic only'})</th>
            <td className="n">{fmt(scale.of(s.selected))}</td>
            <td className="unit">{unit}</td>
          </tr>
        </tbody>
      </table>
      <div className="rf-team">
        <label className="check">
          <input type="checkbox" checked={sw.teamAlgorithm} onChange={(e) => onSwitches({ teamAlgorithm: e.target.checked })} />
          <span>
            Team algorithm (TW2): credit part of the elevated inorganic C <Explain entry={REEF_GLOSSARY.teamAlgorithm} />
          </span>
        </label>
        <label className="field">
          <span className="field__label">Provenance of the credited inorganic C (synthesis F21)</span>
          <select className="select" value={sw.teamProvenance} onChange={(e) => onSwitches({ teamProvenance: e.target.value as TeamProvenance })}>
            {TEAM_PROVENANCE.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>
        <KeyValues
          items={[
            { k: `f_team (credited fraction)`, v: formatNumber(v.f_team, { sig: 4 }) },
            { k: 'Inorganic C credited (storage)', v: `${fmt(scale.of(t.creditedInorganic))} ${unit}` },
            { k: 'Atmospheric value of that C (+ = removal)', v: `${fmtSigned(scale.of(t.chemistryValue))} ${scale.label}` },
            { k: 'Credit minus atmospheric value', v: `${fmt(scale.of(t.overstatement))} ${scale.label}` },
          ]}
        />
        <table className="data-table rf-table rf-table--compact">
          <caption>Atmospheric value of 1 mol of credited inorganic C, by provenance (+ = removal, mol CO₂ per mol C)</caption>
          <tbody>
            {TEAM_PROVENANCE.map((p) => (
              <tr key={p.id} className={p.id === sw.teamProvenance ? 'is-selected' : undefined}>
                <th scope="row">
                  {p.label}
                  <span className="rf-cellnote">{p.note}</span>
                </th>
                <td className="n">{fmtSigned(t.valuePerMol[p.id], 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sw.teamAlgorithm ? <p className="field__hint">The switch is off: the selected stock credit counts organic C only. The values above show what the algorithm would credit.</p> : null}
        {r.accounting.notes.map((n) => (
          <p key={n} className="field__hint">
            {n}
          </p>
        ))}
      </div>
    </Card>
  );
}

function FodrieCard({ r, scale, sw, onSwitches, mode }: { r: ReefModelResult; scale: Scale; sw: ReefSwitches; onSwitches: (p: Partial<ReefSwitches>) => void; mode: ReefScenario['mode'] }) {
  const fo = r.accounting.fodrie;
  const F = fo.F;
  const word = F > 0 ? 'source (Fodrie’s convention)' : F < 0 ? 'sink (Fodrie’s convention)' : 'neutral';
  return (
    <Card
      title={
        <>
          Fodrie-style F <Explain entry={REEF_GLOSSARY.fodrieF} />
        </>
      }
      lede={
        <>
          F = ψ·B_inorg − B_org. <strong>Fodrie’s sign: positive = SOURCE</strong> to the atmosphere (opposite to the rest of this tab).
        </>
      }
      className="rf-acc rf-acc--fodrie"
    >
      <div className="rf-switch">
        <span className="rf-switch__label">ψ in F</span>
        <Segmented<ReefSwitches['psiFodrie']>
          ariaLabel="ψ used in Fodrie's F"
          value={sw.psiFodrie}
          onChange={(v) => onSwitches({ psiFodrie: v })}
          options={[
            { value: 'fixed', label: `Fixed ${fo.psiFixed}`, title: 'FOD p.3 (Ware et al. 1992, coral reefs)' },
            { value: 'computed', label: `Computed ${formatNumber(fo.psiComputed, { decimals: 3 })}`, title: 'ψ at the equilibration state, weighted by the carbonate term' },
          ]}
        />
      </div>
      <table className="data-table rf-table">
        <caption className="visually-hidden">Fodrie-style accounting</caption>
        <tbody>
          <Row k="B_inorg (net inorganic C accumulation)" v={fmt(fo.bInorg)} unit="Mg C ha⁻¹ yr⁻¹" />
          <Row k="B_org (organic C accumulation)" v={fmt(fo.bOrg)} unit="Mg C ha⁻¹ yr⁻¹" />
          <tr className="rf-row--total">
            <th scope="row">F (ψ = {sw.psiFodrie === 'fixed' ? fo.psiFixed : formatNumber(fo.psiComputed, { decimals: 3 })})</th>
            <td className="n">{fmtSigned(F)}</td>
            <td className="unit">Mg C ha⁻¹ yr⁻¹, + = source</td>
          </tr>
          <Row k={sw.psiFodrie === 'fixed' ? 'F with the computed ψ' : `F with ψ = ${fo.psiFixed}`} v={fmtSigned(sw.psiFodrie === 'fixed' ? fo.FComputed : fo.FFixed)} unit="Mg C ha⁻¹ yr⁻¹, + = source" />
        </tbody>
      </table>
      <p className="rf-card__sub">
        Reads as a {word}. In this tab’s convention (+ = removal) the same number is −F = {fmtSigned(scale.of(mgCPerHaToMol(-F)))} {scale.label}.
      </p>
      <p className="field__hint">
        {mode === 'mechanistic'
          ? 'Mechanistic mode: B_inorg and B_org are the modelled shell stock change and organic burial (L1), i.e. what a core under this reef would record.'
          : 'Core mode: B_inorg and B_org are the cored accumulation rates (the preset’s per-reef values, bootstrapped in the Monte Carlo).'}{' '}
        F implicitly assumes no counterfactual burial (f_cf = 0), permanent organic C, that all shell lost dissolves (f_diss = 1, so the shell turnover
        behind the net change cancels) and that the planted shell would not have dissolved without the reef (f_cf,shell = 0).
      </p>
    </Card>
  );
}

function ChemistryCard({ r, scale, psiOverride, onPsiOverride }: { r: ReefModelResult; scale: Scale; psiOverride: PsiOverrideId; onPsiOverride: (id: PsiOverrideId) => void }) {
  const rows = chemistryRows(r);
  return (
    <Card
      title="Chemistry-based (this model)"
      lede={
        <>
          Change in the CO₂ the atmosphere exchanges, reef − control. <strong>Positive = removal</strong> from the atmosphere.
        </>
      }
      className="rf-acc rf-acc--chem"
    >
      <table className="data-table rf-table">
        <caption className="visually-hidden">Chemistry-based ledger</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.id === 'L4' ? 'rf-row--total' : row.id === 'L4fixed' ? 'rf-row--override' : undefined}>
              <th scope="row">{row.name}</th>
              <td className="n">{fmtSigned(scale.of(row.value))}</td>
              <td className="unit">{scale.label}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <label className="field">
        <span className="field__label">
          Fixed-ψ override, shown next to the computed ψ <Explain entry={REEF_GLOSSARY.psiOverride} />
        </span>
        <select className="select" value={psiOverride} onChange={(e) => onPsiOverride(e.target.value as PsiOverrideId)}>
          <option value="none">None (computed ψ only)</option>
          {PSI_OVERRIDES.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        {psiOverride !== 'none' ? <span className="field__hint">{PSI_OVERRIDES.find((o) => o.id === psiOverride)?.source}</span> : null}
      </label>
      <p className="field__hint">
        ψ computed in every month at the ambient TA and S in equilibrium with the air at T_eq: weighted {formatNumber(r.summary.psiWeighted, { decimals: 3 })}; in-situ ψ{' '}
        {formatNumber(r.summary.psiInSituWeighted, { decimals: 3 })} (contrast only).
      </p>
    </Card>
  );
}

function LedgerTable({ r, scale }: { r: ReefModelResult; scale: Scale }) {
  const rows = chemistryRows(r);
  const area = r.units.perReefFactor;
  const factor = scale.structure ? r.units.perStructureFactor : 1;
  return (
    <div className="table-scroll">
      <table className="data-table rf-table rf-ledger">
        <caption className="visually-hidden">Atmospheric ledgers L3 to L8 in every unit</caption>
        <thead>
          <tr>
            <th scope="col">Ledger (+ = removal)</th>
            {UNIT_ORDER.map((u) => (
              <th key={u} scope="col" className="n">
                {UNITS[u].label}
              </th>
            ))}
            <th scope="col" className="n">
              Per reef, kg CO₂ yr⁻¹
            </th>
            <th scope="col">Direction</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const all = allUnits(row.value * factor);
            const key = row.id === 'L4fixed' ? null : (row.id as keyof typeof REEF_GLOSSARY);
            return (
              <tr key={row.id} className={row.id === 'L4' ? 'rf-row--total' : row.id === 'L4fixed' ? 'rf-row--override' : undefined}>
                <th scope="row">
                  {row.name}
                  {key && key in REEF_GLOSSARY ? <Explain entry={REEF_GLOSSARY[key]} /> : null}
                </th>
                {UNIT_ORDER.map((u) => (
                  <td key={u} className="n">
                    {fmtSigned(all[u])}
                  </td>
                ))}
                <td className="n">{fmtSigned(perReefKgCO2(row.value, area))}</td>
                <td className="rf-dir">{sideOf(row.value) === 'none' ? '—' : sideOf(row.value)}</td>
              </tr>
            );
          })}
          <tr>
            <th scope="row">
              L8 Incremental <Explain entry={REEF_GLOSSARY.L8} />
            </th>
            <td colSpan={5} className="rf-note-cell">
              {r.L8.description}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="rf-table__foot">
        Per-m² columns {scale.basisLabel}
        {scale.structure ? ` (× 1/f_live = ${formatNumber(r.units.perStructureFactor, { sig: 4 })})` : ''}; per reef = per m² of footprint × A_reef ={' '}
        {formatNumber(area, { sig: 6 })} m². Identities: L3 + L5 + Lheld = L4, L5b + L6 = L5 (largest residual {formatNumber(r.checks.splitResidual, { sci: 2 })} mol C m⁻² yr⁻¹).
        Lheld is the part held in a closed box (τ_res = ∞) in months with no gas transfer: it neither equilibrates nor leaves, so it is never realised
        {r.atmospheric.Lheld === 0 ? '; it is 0 here.' : '.'}
      </p>
    </div>
  );
}

function Breakdown({ r, scale, summary, mcNote, scenario }: { r: ReefModelResult; scale: Scale; summary: Record<string, OutputSummary> | null; mcNote: string | null; scenario: ReefScenario }) {
  const bars = breakdownBars(r, scale.of, scale.structure ? null : summary);
  const terms = termRows(r);
  // held in a closed box with no gas transfer: a column only when some term has it
  const anyHeld = terms.some((t) => t.held !== 0);
  const hasWhiskers = bars.some((b) => b.lower !== undefined);
  const note = scale.structure && summary ? 'Monte Carlo whiskers are shown on the footprint basis only (f_live varies between draws).' : mcNote;
  return (
    <>
      <BarChart
        title="Committed effect (L4) by process"
        subtitle={`${scale.label}, ${scale.basisLabel}; + = removal from the atmosphere, − = release. Sum = L4 = ${fmtSigned(scale.of(r.atmospheric.L4))}. ${scenario.label}.`}
        data={bars}
        valueLabel="Committed exchange (+ = removal)"
        unit={scale.label}
        intervalLabel={hasWhiskers ? 'Monte Carlo 2.5–97.5 percentiles of each term' : undefined}
        exportName={`reef-L4-by-process_${safeFilename(scenario.id)}`}
        footnote={
          <>
            Each bar is one ledger term (reef − control) valued with the monthly β at the equilibration state.{' '}
            {hasWhiskers ? 'Whiskers: percentiles of the same term across the Monte Carlo draws (each term separately).' : (note ?? '')}
          </>
        }
      />
      <details className="rf-details">
        <summary>
          Ledger terms: water changes and the split of each term <span className="rf-details__meta">(mol m⁻² yr⁻¹ of footprint; + = removal)</span>
        </summary>
        <div className="table-scroll">
          <table className="data-table rf-table">
            <caption className="visually-hidden">Ledger terms</caption>
            <thead>
              <tr>
                <th scope="col">Term</th>
                <th scope="col" className="n">ΔTA</th>
                <th scope="col" className="n">ΔDIC</th>
                <th scope="col" className="n">Committed</th>
                <th scope="col" className="n">Local</th>
                <th scope="col" className="n">Exported</th>
                <th scope="col" className="n">Downstream</th>
                <th scope="col" className="n">Deferred</th>
                {anyHeld ? (
                  <th scope="col" className="n">
                    Held in the box
                  </th>
                ) : null}
                <th scope="col" className="n">Durable</th>
              </tr>
            </thead>
            <tbody>
              {terms.map((t) => (
                <tr key={t.id}>
                  <th scope="row" title={t.description}>
                    {t.label}
                    <span className="rf-cellnote">
                      {t.processes.map((p) => `${p.label} [${p.processId}]`).join('; ')}
                      {t.durability !== 1 ? ` · permanence ${formatNumber(t.durability, { sig: 3 })}` : ''}
                    </span>
                  </th>
                  <td className="n">{fmtSigned(t.dTA)}</td>
                  <td className="n">{fmtSigned(t.dDIC)}</td>
                  <td className="n">{fmtSigned(t.committed)}</td>
                  <td className="n">{fmtSigned(t.realizedLocal)}</td>
                  <td className="n">{fmtSigned(t.exported)}</td>
                  <td className="n">{fmtSigned(t.realizedDownstream)}</td>
                  <td className="n">{fmtSigned(t.deferred)}</td>
                  {anyHeld ? <td className="n">{fmtSigned(t.held)}</td> : null}
                  <td className="n">{fmtSigned(t.durable)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {anyHeld ? (
          <p className="rf-table__foot">
            Held in the box: committed in months when the box is closed and has no gas transfer; it neither equilibrates nor leaves, so it is never
            realised. Committed = local + exported + held; exported = downstream + deferred.
          </p>
        ) : null}
      </details>
    </>
  );
}

function StocksTable({ r, scale }: { r: ReefModelResult; scale: Scale }) {
  const rows = stockRows(r);
  const factor = scale.structure ? r.units.perStructureFactor : 1;
  const area = r.units.perReefFactor;
  return (
    <div className="table-scroll">
      <table className="data-table rf-table">
        <caption className="visually-hidden">Stocks, L1</caption>
        <thead>
          <tr>
            <th scope="col">L1 quantity (stocks and gross rates; storage, not removal)</th>
            <th scope="col" className="n">
              mol C m⁻² yr⁻¹
            </th>
            <th scope="col" className="n">
              g C m⁻² yr⁻¹
            </th>
            <th scope="col" className="n">
              t CO₂-eq ha⁻¹ yr⁻¹
            </th>
            <th scope="col" className="n">
              Per reef, kg CO₂-eq yr⁻¹
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const missing = Number.isNaN(s.value);
            const u = allUnits(s.value * factor);
            return (
              <tr key={s.key}>
                <th scope="row">
                  {s.label}
                  {s.note ? <span className="rf-cellnote">{s.note}</span> : null}
                </th>
                {missing ? (
                  <td colSpan={4} className="rf-note-cell">
                    not modelled for this mode or preset
                  </td>
                ) : s.kind === 'carbon' ? (
                  <>
                    <td className="n">{fmt(u.mol)}</td>
                    <td className="n">{fmt(u.gC)}</td>
                    <td className="n">{fmt(u.tCO2)}</td>
                    <td className="n">{fmt(perReefKgCO2(s.value, area))}</td>
                  </>
                ) : (
                  <td colSpan={4} className="rf-note-cell">
                    {fmt(s.value)} {s.unit} {s.key === 'liveShellStock' || s.key === 'cultchInventory' ? '(per m² of footprint)' : ''}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="rf-table__foot">
        Per-m² columns {scale.basisLabel}; per reef = per m² of footprint × A_reef. CO₂-eq expresses stored carbon as CO₂ mass; it is not an exchange with the air.
      </p>
    </div>
  );
}

function ProvenanceCard({ r, scale, sw, onSwitches }: { r: ReefModelResult; scale: Scale; sw: ReefSwitches; onSwitches: (p: Partial<ReefSwitches>) => void }) {
  const p = r.accounting.shellProvenance;
  return (
    <Card
      title={
        <>
          Shell provenance <Explain entry={REEF_GLOSSARY.shellProvenance} />
        </>
      }
      lede="Synthesis F14: dissolution earns a credit only for shell formed outside the boundary, or whose formation CO₂ is booked in this ledger. Live shell qualifies (its calcification is charged here); cultch formed earlier in this system only returns alkalinity removed before the accounting period; imported cultch adds new alkalinity. Both views are reported (+ = removal)."
    >
      <div className="rf-switch">
        <span className="rf-switch__label">Planted shell (cultch) is</span>
        <Segmented<ReefSwitches['cultchProvenance']>
          ariaLabel="Cultch provenance"
          value={sw.cultchProvenance}
          onChange={(v) => onSwitches({ cultchProvenance: v })}
          options={[
            { value: 'imported', label: 'Imported' },
            { value: 'reef-formed', label: 'Reef-formed' },
          ]}
        />
      </div>
      <table className="data-table rf-table">
        <caption className="visually-hidden">Shell provenance views</caption>
        <tbody>
          <Row k="L4, in-system view (every dissolution in this water)" v={fmtSigned(scale.of(p.inSystem))} unit={scale.label} />
          <Row
            k="L4, cycle view (no credit for dissolving reef-formed cultch, whose formation lies outside this ledger; live-shell dissolution stays netted against this year’s calcification)"
            v={fmtSigned(scale.of(p.cycle))}
            unit={scale.label}
          />
          <Row k="Dissolution of live shell (formation booked in Calcification)" v={fmtSigned(scale.of(p.liveShellCredit))} unit={scale.label} />
          <Row k="Dissolution of reef-formed cultch (dropped in the cycle view)" v={fmtSigned(scale.of(p.reefFormedCultchCredit))} unit={scale.label} />
          <Row
            k="Dissolution of imported cultch, net of its counterfactual dissolution (new alkalinity)"
            v={fmtSigned(scale.of(p.newAlkalinityCredit))}
            unit={scale.label}
          />
        </tbody>
      </table>
      <p className="field__hint">
        Each dissolution row is the committed effect of that dissolution (+ = removal), already part of the in-system L4. Cycle view = in-system L4 − the
        reef-formed cultch row.
        {r.mode === 'core'
          ? ' Core mode: the cores cannot tell which shell was lost, so the whole loss is booked as planted cultch (FOD p.6) and the live-shell row is 0.'
          : ''}
      </p>
    </Card>
  );
}

function AnomalyLedgerDetails({ r }: { r: ReefModelResult }) {
  const L2 = r.L2;
  if (!L2) return null;
  const tauRes = r.values.tau_res;
  // share of a year-start anomaly still present a year later: the periodic state takes about 3·τ_res to establish
  const carryOver = L2.closed ? NaN : Math.exp(-YEAR_DAYS / tauRes);
  const start = L2.closed
    ? 'Closed box (τ_res = ∞): the TA anomaly has no periodic state, so the table shows the first year from zero (the reef starts on 1 January).'
    : `Flushed box: the periodic state, the annual cycle the box settles into${
        carryOver > 0.05
          ? `; with τ_res = ${formatNumber(tauRes, { sig: 3 })} d it takes about 3·τ_res ≈ ${formatNumber((3 * tauRes) / YEAR_DAYS, { sig: 2 })} yr to establish (the anomaly of a younger reef has not reached it yet)`
          : ''
      }.`;
  return (
    <details className="rf-details">
      <summary>
        L2 box anomaly (reef − control, per kg of receiving-box water) <Explain entry={REEF_GLOSSARY.L2} />{' '}
        <span className="rf-details__meta">
          area fraction {formatNumber(L2.areaFraction, { sig: 3 })}
          {L2.closed ? ', closed box' : ''}; max |ΔTA| {formatNumber(L2.maxAbsAlkalinity, { sig: 3 })} µmol kg⁻¹
        </span>
      </summary>
      <div className="table-scroll">
        <table className="data-table rf-table">
          <caption className="visually-hidden">Month-end box anomaly</caption>
          <thead>
            <tr>
              <th scope="col">Month end</th>
              <th scope="col" className="n">ΔTA (µmol kg⁻¹)</th>
              <th scope="col" className="n">ΔDIC (µmol kg⁻¹)</th>
              <th scope="col" className="n">Potential uptake (µmol kg⁻¹)</th>
              <th scope="col" className="n">ΔpH</th>
              <th scope="col" className="n">ΔpCO₂ (µatm)</th>
              <th scope="col" className="n">ΔΩ calcite</th>
            </tr>
          </thead>
          <tbody>
            {r.months.map((m, i) => (
              <tr key={m.label}>
                <th scope="row">{m.label}</th>
                <td className="n">{formatNumber(L2.alkalinity[i], { sig: 4 })}</td>
                <td className="n">{formatNumber(L2.dic[i], { sig: 4 })}</td>
                <td className="n">{formatNumber(L2.potentialUptake[i], { sig: 4 })}</td>
                <td className="n">{formatNumber(L2.pH[i], { sig: 3 })}</td>
                <td className="n">{formatNumber(L2.pCO2[i], { sig: 3 })}</td>
                <td className="n">{formatNumber(L2.omegaCalcite[i], { sig: 3 })}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="rf-table__foot">
        Potential uptake: + = the anomaly will take up CO₂ when it equilibrates. Linear integration; compare with the box-model time course. {start}
      </p>
    </details>
  );
}

function ChecksDetails({ r }: { r: ReefModelResult }) {
  const c = r.checks;
  return (
    <details className="rf-details">
      <summary>
        Closure checks and flags <span className="rf-details__meta">({r.flags.length} flags)</span>
      </summary>
      <KeyValues
        items={[
          { k: 'Carbon balance residual', v: `${formatNumber(c.carbonResidual, { sci: 2 })} mol C m⁻² yr⁻¹` },
          { k: 'Explicit-conservative TA residual', v: `${formatNumber(c.alkalinityResidual, { sci: 2 })} mol m⁻² yr⁻¹` },
          { k: 'L3 + L5 + Lheld − L4, L5b + L6 − L5 (max)', v: `${formatNumber(c.splitResidual, { sci: 2 })} mol C m⁻² yr⁻¹` },
          { k: 'Σ terms − (reef box − control box), max over species', v: `${formatNumber(c.decompositionResidual, { sci: 2 })} mol m⁻² yr⁻¹` },
        ]}
      />
      <ul className="rf-list rf-list--flags">
        {r.flags.map((fl, i) => (
          <li key={`${i}-${fl}`}>{fl}</li>
        ))}
      </ul>
    </details>
  );
}

export function LedgersView({
  r,
  scenario,
  state,
  scale,
  psiOverride,
  onSwitches,
  onPsiOverride,
  mcSummary,
  mcNote,
  meta,
}: {
  r: ReefModelResult;
  scenario: ReefScenario;
  state: ReefUiState;
  scale: Scale;
  psiOverride: number | null;
  onSwitches: (p: Partial<ReefSwitches>) => void;
  onPsiOverride: (id: PsiOverrideId) => void;
  mcSummary: Record<string, OutputSummary> | null;
  mcNote: string | null;
  meta: { constants: string; atmosphere: string };
}) {
  const sw = state.switches;
  const download = () => {
    const rows = deterministicCsv(r, scenario, { ...meta, psiOverride: psiOverride === null ? 'none' : String(psiOverride) });
    downloadText(toCSV(rows), `reef-ledger_${safeFilename(scenario.id)}_${fileStamp()}.csv`, 'text/csv;charset=utf-8');
  };
  return (
    <div className="rf-results">
      <div className="rf-acc-grid">
        <StockCard r={r} scale={scale} sw={sw} onSwitches={onSwitches} />
        <FodrieCard r={r} scale={scale} sw={sw} onSwitches={onSwitches} mode={scenario.mode} />
        <ChemistryCard r={r} scale={scale} psiOverride={state.psiOverride} onPsiOverride={onPsiOverride} />
      </div>
      <p className="rf-reading">
        The three columns answer different questions; they are not three estimates of one number. Stock methods count carbon stored. Fodrie’s F credits
        organic accumulation and charges ψ per mol of net inorganic accumulation (crediting ψ for a net loss). The chemistry ledger values every modelled
        change in TA and DIC with β at the equilibration state and splits where and when the atmosphere sees it.
      </p>

      <Card
        title="Atmospheric ledgers L3–L8 (reef − control)"
        lede="Each per-year number in every unit; the direction column names the sign (+ = removal)."
        tools={
          <button type="button" className="btn btn--small" onClick={download} title="All parameters, months, terms, ledgers, stocks, accounting views and checks">
            Download ledger (CSV)
          </button>
        }
      >
        <LedgerTable r={r} scale={scale} />
      </Card>

      <Card title="Process breakdown of the committed effect">
        <Breakdown r={r} scale={scale} summary={mcSummary} mcNote={mcNote} scenario={scenario} />
      </Card>

      <div className="rf-two">
        <Card
          title={
            <>
              Stocks (L1) <Explain entry={REEF_GLOSSARY.L1} />
            </>
          }
          lede="Stored carbon, the gross shell and respiration rates behind it, and the other buried or removed elements. Never added to the atmospheric ledgers."
        >
          <StocksTable r={r} scale={scale} />
        </Card>
        <ProvenanceCard r={r} scale={scale} sw={sw} onSwitches={onSwitches} />
      </div>

      <AnomalyLedgerDetails r={r} />
      <ChecksDetails r={r} />
    </div>
  );
}

/**
 * The month table (used by the horizon view). Monthly ledger values in mol C m⁻² of footprint per month. Months whose
 * temperature, temperature at equilibration or salinity lie outside a sampled series are marked "not measured" (the
 * value shown is the series' rule outside its span, not data; REEF-6).
 */
export function MonthsTable({ r, scenario }: { r: ReefModelResult; scenario?: ReefScenario }) {
  const a = r.atmospheric.monthly;
  const anyOutside = r.months.some((m) => notMeasured(m).length > 0);
  // closed box with no gas transfer in some month: its committed flux is held in the box (columns only then)
  const anyHeld = r.months.some((m) => m.fractionHeld !== 0);
  const nm = (x: number, flag: boolean): Cell => (flag ? `${formatNumber(x, { sig: 4 })} (not measured)` : x);
  const rows: Cell[][] = r.months.map((m) => [
    m.label,
    ...(anyOutside ? [notMeasured(m).length ? `not measured: ${notMeasured(m).join(', ')}` : 'within the sampled series'] : []),
    m.days,
    nm(m.temperature, m.outsideData.temperature),
    nm(m.temperatureEq, m.outsideData.temperatureEq),
    nm(m.salinity, m.outsideData.salinity),
    m.psi,
    m.psiInSitu,
    m.kCmPerHour,
    m.tauEq,
    m.tauDown,
    m.fractionLocal,
    m.fractionExported,
    ...(anyHeld ? [m.fractionHeld] : []),
    m.fractionDownstream,
    m.seasonalWeight,
    a.L4[m.index],
    a.L3[m.index],
    a.L5[m.index],
    ...(anyHeld ? [a.Lheld[m.index]] : []),
  ]);
  const header: Cell[] = [
    'Month',
    ...(anyOutside ? ['Water data'] : []),
    'Days',
    'T (°C)',
    'T_eq (°C)',
    'S',
    'ψ at equilibration',
    'ψ in situ',
    'k (cm/h)',
    'τ_eq (d)',
    'τ_eq,down (d)',
    'Local fraction',
    'Exported fraction',
    ...(anyHeld ? ['Held fraction'] : []),
    'Downstream fraction (of the exported part)',
    'Seasonal weight',
    'L4 (mol C/m², month, + = removal)',
    'L3 (mol C/m², month)',
    'L5 (mol C/m², month)',
    ...(anyHeld ? ['Held in the box (mol C/m², month)'] : []),
  ];
  return (
    <>
      <ChartTable rows={[header, ...rows]} caption="Monthly equilibration state and ledger" />
      {anyHeld ? (
        <p className="rf-table__foot">
          Held: months when the box is closed (τ_res = ∞) and has no gas transfer (k = 0). Their committed flux neither equilibrates nor leaves the box, so
          it is never realised; it is not part of L3, L5 or L5b.
        </p>
      ) : null}
      {anyOutside ? (
        <p className="rf-table__foot">
          Not measured: the month’s mid-day (T, S) or mid-day + lag (T_eq) lies outside the sampled series, where {outsideRule(scenario)} (an
          assumption, not data). ψ and τ_eq of those months are computed from these values.
        </p>
      ) : null}
    </>
  );
}
