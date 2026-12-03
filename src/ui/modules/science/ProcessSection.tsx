/** Section 2: process stoichiometry rendered live from the registry, with the alkalinity rule and committed exchange. */
import { memo, Fragment, useMemo, useState } from 'react';
import { ORGANIC_MATTER_PRESETS, type ConcentrationField, type Deltas } from '../../../processes';
import { BarChart, type BarDatum } from '../../charts';
import { Segmented } from '../../components';
import { formatNumber } from '../../lib/format';
import { Eq, LiveTag, Section, Src, SubHead, fx } from './common';
import { INFORMATION_ONLY } from './content';
import type { LiveFacts } from './facts';
import { SCI_GLOSSARY } from './glossary';
import type { ScienceInputs, VectorScale } from './inputs';
import { a1Rows, processRows, scaleDeltas, type ProcessRow } from './processTable';

const COLUMNS: { field: ConcentrationField; label: string }[] = [
  { field: 'alkalinity', label: 'ΔTA' },
  { field: 'dic', label: 'ΔDIC' },
  { field: 'nitrate', label: 'ΔNO₃⁻' },
  { field: 'ammonium', label: 'ΔNH₄ᵀ' },
  { field: 'phosphate', label: 'ΔPO₄ᵀ' },
  { field: 'oxygen', label: 'ΔO₂' },
  { field: 'calciumExcess', label: 'ΔCa²⁺' },
  { field: 'sulfateExcess', label: 'ΔSO₄ᵀ' },
  { field: 'sulfide', label: 'ΔH₂Sᵀ' },
];

/** Vector components: integers exactly, others with 4 significant digits. */
function vec(v: number): string {
  if (!Number.isFinite(v)) return '—';
  if (v === 0) return '0';
  if (Math.abs(v - Math.round(v)) < 1e-9 * Math.max(1, Math.abs(v))) return formatNumber(Math.round(v), { decimals: 0 });
  return formatNumber(v, { sig: 4 });
}

function RowDetails({ row }: { row: ProcessRow }) {
  return (
    <div className="sci-rowdetails">
      {row.params.length ? (
        <p>
          <strong>Parameters (defaults):</strong>{' '}
          {row.params.map((p, i) => (
            <span key={p.label}>
              {i ? '; ' : ''}
              {p.label} = {formatNumber(p.value, { sig: 6 })}
              {p.unit ? ` ${p.unit}` : ''}
            </span>
          ))}
        </p>
      ) : null}
      {row.textbook.length ? (
        <div>
          <strong>Literature forms (machine-checked for balance in tests/processes.stoichiometry.test.ts):</strong>
          <ul>
            {row.textbook.map((t) => (
              <li key={t.label}>
                {t.label}: <span className="sci-reaction">{t.reaction}</span> <span className="muted">— {t.source}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {row.notes.length ? (
        <div>
          <strong>Notes:</strong>
          <ul>
            {row.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      ) : null}
      <div>
        <strong>References:</strong>
        <ul className="sci-refs-small">
          {row.references.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function RegistryTable({ rows, scale }: { rows: ProcessRow[]; scale: VectorScale }) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <div className="table-scroll sci-scroll sci-scroll--tall">
      <table className="data-table sci-table sci-table--num">
        <caption className="visually-hidden">Process stoichiometry from the registry</caption>
        <thead>
          <tr>
            <th scope="col">Process</th>
            <th scope="col">Per</th>
            <th scope="col">Balanced reaction (default parameters)</th>
            {COLUMNS.map((c) => (
              <th key={c.field} scope="col" className="n">
                {c.label}
              </th>
            ))}
            <th scope="col" className="n">ΔTA/ΔDIC</th>
            <th scope="col" className="n" title="Committed exchange after re-equilibration at the equilibration state; + = CO₂ into the water">
              Committed uptake
            </th>
            <th scope="col" title="ΔTA equals the explicit-conservative expression">A0</th>
            <th scope="col">
              <span className="visually-hidden">Details</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const f = scale === 'reaction' ? r.per : 1;
            const v: Deltas = scaleDeltas(r.vector, f);
            const isOpen = open.has(r.id);
            const ok = Math.abs(r.a0Residual) < 1e-9;
            return (
              <Fragment key={r.id}>
                <tr>
                  <th scope="row" className="sci-table__name">
                    {r.name}
                    <span className="sci-table__sub">
                      {r.category}
                      {r.synthesisRows.length ? ` · synthesis ${r.synthesisRows.join(', ')}` : ''}
                    </span>
                  </th>
                  <td className="sci-table__unit">{f === 1 ? r.extentUnit : `${formatNumber(f, { sig: 6 })} × ${r.extentUnit}`}</td>
                  <td className="sci-reaction">{r.reaction}</td>
                  {COLUMNS.map((c) => (
                    <td key={c.field} className="n">
                      {vec(v[c.field])}
                    </td>
                  ))}
                  <td className="n">{Number.isFinite(r.ratio) ? fx(r.ratio, 3) : '—'}</td>
                  <td className="n sci-strong">{r.id === 'airsea_co2' ? '—' : fx(r.uptake * f, 3)}</td>
                  <td>{ok ? <span className="sci-ok">✓</span> : <span className="sci-warn-inline">{vec(r.a0Residual)}</span>}</td>
                  <td>
                    <button type="button" className="btn btn--small" aria-expanded={isOpen} onClick={() => toggle(r.id)}>
                      {isOpen ? 'Hide' : 'Details'}
                      <span className="visually-hidden"> for {r.name}</span>
                    </button>
                  </td>
                </tr>
                {isOpen ? (
                  <tr className="sci-table__details">
                    <td colSpan={COLUMNS.length + 7}>
                      <RowDetails row={r} />
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ProcessSectionImpl({
  facts,
  inputs,
  setInput,
}: {
  facts: LiveFacts;
  inputs: ScienceInputs;
  setInput: <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;
}) {
  const beta = facts.eq.beta;
  const rows = useMemo(() => processRows(beta), [beta]);
  const a1 = useMemo(() => a1Rows(beta), [beta]);
  const maxResidual = Math.max(...rows.map((r) => Math.abs(r.a0Residual)));
  const untracked = rows.filter((r) => Math.abs(r.untrackedTA) > 0);
  const siZero = rows.every((r) => r.vector.silicate === 0);
  const bars: BarDatum[] = rows
    .filter((r) => r.id !== 'airsea_co2')
    .map((r) => ({
      id: r.id,
      label: r.name,
      value: r.uptake,
      color: r.uptake >= 0 ? 'var(--series-1)' : 'var(--series-2)',
      note: `per ${r.extentUnit}; ΔTA ${vec(r.vector.alkalinity)}, ΔDIC ${vec(r.vector.dic)}`,
    }));

  return (
    <Section
      id="sci-processes"
      number="2"
      title="Process stoichiometry"
      lede="Every process is a vector of concentration changes per unit of reaction extent, read live from the registry (src/processes/registry.ts) at its default parameters. Applying a process is closed-system: state + extent × vector."
      tools={
        <Segmented<VectorScale>
          ariaLabel="Vector basis"
          value={inputs.vectorScale}
          onChange={(v) => setInput('vectorScale', v)}
          options={[
            { value: 'unit', label: 'Per unit extent' },
            { value: 'reaction', label: 'Per reaction as written' },
          ]}
        />
      }
    >
      <SubHead explain={SCI_GLOSSARY.explicitTA}>Conservative alkalinity rule (synthesis A0)</SubHead>
      <Eq note="Wolf-Gladrow et al. (2007), cited in the corpus by T23 p.13 and PER ref. 102. Total sulfide and DIC do not appear; the engine still counts HS⁻ in Dickson TA at the current pH.">
        ΔTA = 2ΔCa²⁺ + ΔNH₄ᵀ − ΔNO₃⁻ − ΔPO₄ᵀ − 2ΔSO₄ᵀ (+ ΔNa⁺ − ΔCl⁻ for added base or acid)
      </Eq>
      <p className="sci-p">
        <LiveTag /> Check over all {rows.length} registry processes: the registry ΔTA equals the rule applied to its own vector plus the Na⁺/Cl⁻
        of its balanced reaction; largest residual {formatNumber(maxResidual, { sci: 2 })} µmol kg⁻¹ per unit extent.
        {untracked.length ? ` Processes carrying Na⁺ or Cl⁻ that the water state does not track: ${untracked.map((r) => r.name).join('; ')}.` : ''}
        {siZero ? ' ΔSi is 0 for every process (silicic acid is a zero-level species, so diatom Si uptake would not change TA).' : ''}
      </p>
      <p className="sci-p">
        Two printed coefficients in the corpus are corrected here: Tomasetti et al. printed +18 and −14 TA per 106 C for production on nitrate
        and on ammonium; counting the phosphate taken up gives <strong>{vec(facts.redfieldTA.nitrate)}</strong> and{' '}
        <strong>{vec(facts.redfieldTA.ammonium)}</strong> <LiveTag /> (T23 p.5; synthesis H4). Chen et al. applied the nitrate coefficient although they
        added only NH₄Cl (CHEN p.6–7; H5).
      </p>

      <SubHead explain={SCI_GLOSSARY.committed}>Committed exchange of each vector (synthesis A2)</SubHead>
      <Eq
        note={`β is evaluated where the water re-equilibrates: ${facts.eq.label} (${facts.eq.waterName}), air ${facts.airLabel}. Linear; for large steps re-solve the carbonate system at the target pCO₂.`}
      >
        committed uptake = β·ΔTA − ΔDIC (+ = CO₂ into the water, − = release) ; β = {fx(beta, 4)} , ψ = 2β − 1 = {fx(facts.eq.psi, 4)} , s = 1/β = {fx(facts.eq.s, 4)}
      </Eq>
      <p className="sci-p">
        Anaerobic pathways (denitrification, sulfate reduction) still release CO₂ in absolute terms, because they oxidise organic carbon; their
        benefit exists only relative to aerobic remineralisation of the same organic matter (+2β per S buried as pyrite, +β per external nitrate
        denitrified; synthesis A2). The air–sea process itself is an exchange with the air, so its committed value is not shown.
      </p>
      <RegistryTable rows={rows} scale={inputs.vectorScale} />

      <BarChart
        title="Committed air–sea exchange per unit of each process"
        subtitle={`Linear, at ${facts.eq.label}; + = CO₂ into the water (uptake), − = release; units differ (see the table)`}
        data={bars}
        valueLabel="Committed uptake per unit extent"
        unit="mol CO₂"
        exportName="science-committed-exchange"
        formatValue={(v) => fx(v, 3)}
        footnote="Blue: uptake from the air; orange: release to the air. Organic-matter processes use the registry default composition (Redfield 106:16:1); a production credit applies only while the organic carbon stays out of the water."
      />

      <SubHead>
        Synthesis A1 rows on their own basis <LiveTag />
      </SubHead>
      <p className="sci-p">
        The same registry recomputed on the basis printed in the synthesis table (e.g. per 106 mol C, per mol S buried), for direct comparison
        with docs/SCIENCE_SYNTHESIS.md §A1. Rows P11 (coupled nitrification–denitrification), P23 (brucite), P24–P26 (mixing, dilution,
        temperature), P27 (macroalgae: production with the Atkinson & Smith composition) and P28 (burial: no water vector) are not single
        registry processes.
      </p>
      <div className="table-scroll sci-scroll sci-scroll--tall">
        <table className="data-table sci-table sci-table--num">
          <caption className="visually-hidden">Synthesis A1 rows recomputed from the registry</caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Registry process (parameters)</th>
              <th scope="col">Basis</th>
              {COLUMNS.map((c) => (
                <th key={c.field} scope="col" className="n">
                  {c.label}
                </th>
              ))}
              <th scope="col" className="n">Committed uptake</th>
            </tr>
          </thead>
          <tbody>
            {a1.map((r) => (
              <tr key={r.key}>
                <th scope="row">{r.key}</th>
                <td className="sci-table__note">
                  {r.processName}
                  {r.params ? <span className="sci-table__sub"> {Object.entries(r.params).map(([k, v]) => `${k} = ${formatNumber(v ?? Number.NaN, { sig: 4 })}`).join(', ')}</span> : null}
                  {r.note ? <span className="sci-table__sub"> {r.note}</span> : null}
                </td>
                <td className="sci-table__unit">{r.basis}</td>
                {COLUMNS.map((c) => (
                  <td key={c.field} className="n">
                    {vec(r.vector[c.field])}
                  </td>
                ))}
                <td className="n sci-strong">{r.processId === 'airsea_co2' ? '—' : fx(r.uptake, 3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <SubHead>Organic-matter compositions in the registry</SubHead>
      <ul className="sci-reflist">
        {ORGANIC_MATTER_PRESETS.map((p) => (
          <li key={p.id}>
            <strong>{p.label}</strong> — C {formatNumber(p.values.C, { sig: 6 })} : N {formatNumber(p.values.N, { sig: 6 })} : P{' '}
            {formatNumber(p.values.P, { sig: 6 })}, mean oxidation state of C {formatNumber(p.values.zC, { decimals: 3 })}
            <span className="sci-reflist__ref">{p.source}</span>
          </li>
        ))}
      </ul>
      <p className="sci-note">
        Redfield is convenient but not physiologically mandated (HES p.1187–1188); estuarine POM C:N is 8.6–9.8 (DIAS p.5–6). Macroalgal
        C:N:P is MISSING for the sites in the corpus (Tomasetti cites Atkinson & Smith 1983 without values).
      </p>

      <SubHead>Information only: never moves a state on the TA–DIC chart</SubHead>
      <ul className="sci-list">
        {INFORMATION_ONLY.map((i) => (
          <li key={i.item}>
            {i.item} <span className="muted">({i.source})</span>
          </li>
        ))}
      </ul>
      <Src>
        External vector of calcification: (−2, −1) per mol CaCO₃ whatever the internal pathway (MAR p.14 [j.1111]; PER p.12–13 App. B;
        synthesis executive summary 1). Internal regulation changes the rate and timing of precipitation, not the per-mol external vector.
      </Src>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const ProcessSection = memo(ProcessSectionImpl);
