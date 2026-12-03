/** Section 4: reef model concepts (docs/REEF_MODEL.md): ledgers, counterfactuals, structure and missing inputs. */
import { memo } from 'react';
import { Explain } from '../../components';
import { Eq, MissingFlag, Section, Src, SubHead } from './common';
import { COUNTERFACTUALS, LEDGER, MISSING_INPUTS, MISSING_PARAMETERS } from './content';
import { SCI_GLOSSARY } from './glossary';

const KIND_LABEL = { stock: 'stock', atmosphere: 'atmosphere', state: 'state', comparison: 'comparison' } as const;

function ReefSectionImpl() {
  return (
    <Section
      id="sci-reef"
      number="4"
      title="Reef model concepts"
      lede="What the reef box model (Module 4, specification docs/REEF_MODEL.md) reports and why: separate stored-carbon and atmospheric ledgers, explicit counterfactuals, and the inputs the literature does not provide. The model reports what each assumption implies; it does not pick a side."
    >
      <SubHead>Ledgers reported for every run (synthesis B6)</SubHead>
      <p className="sci-p">
        Per m² of reef footprint and per reef, per year, for a reef and a control area under the same water and forcing. Atmospheric numbers
        are positive for removal from the atmosphere (CO₂ into the water), the app-wide convention; Fodrie’s F keeps his own sign (+ = source)
        and is labelled as such (the Process lab’s F_out columns are the other labelled exception, + = to the air).
      </p>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table">
          <caption className="visually-hidden">Ledgers</caption>
          <thead>
            <tr>
              <th scope="col">Ledger</th>
              <th scope="col">Kind</th>
              <th scope="col">Meaning</th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {LEDGER.map((l) => (
              <tr key={l.id}>
                <th scope="row" className="sci-table__name">
                  {l.id} {l.name}
                </th>
                <td>
                  <span className={`sci-flag sci-flag--${l.kind}`}>{KIND_LABEL[l.kind]}</span>
                </td>
                <td className="sci-table__note">{l.meaning}</td>
                <td className="sci-table__note">{l.notes}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="sci-table__name">
                Accounting comparison
              </th>
              <td>
                <span className="sci-flag sci-flag--comparison">comparison</span>
              </td>
              <td className="sci-table__note">
                Stock-based credit · Fodrie-style F = ψ_F·B_inorg − B_org · chemistry-based (this model), side by side.
              </td>
              <td className="sci-table__note">docs/REEF_MODEL.md §1.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sci-p">
        The stored-carbon ledger <Explain entry={SCI_GLOSSARY.stock} /> and the atmospheric ledgers are never added together: carbon in shell is a
        stock whose formation committed a release of ψ per mol CaCO₃; the durable ledger <Explain entry={SCI_GLOSSARY.durable} /> keeps only what
        persists over the accounting horizon.
      </p>

      <SubHead explain={SCI_GLOSSARY.counterfactual}>Counterfactuals</SubHead>
      <ul className="sci-list">
        {COUNTERFACTUALS.map((c) => (
          <li key={c.name}>
            <strong>{c.name}.</strong> {c.what} <span className="muted">({c.source})</span>
          </li>
        ))}
      </ul>

      <SubHead>Model structure (docs/REEF_MODEL.md §2–6)</SubHead>
      <ul className="sci-list">
        <li>
          <strong>Two modes.</strong> Mechanistic (biology → fluxes) and core accounting (“Fodrie mode”: measured net inorganic and organic carbon
          accumulation → fluxes, with a per-reef bootstrap). A core records only the net inorganic change B_inorg = new shell retained − shell
          lost, so Fodrie mode takes the shell lost behind the net change, L_core (missing in the corpus; an explicit input of at least the
          net loss, range 0–7.05 Mg C ha⁻¹ yr⁻¹ derived from the planted cultch, ext:reef_carbon D3), books the new shell retained in the
          cores, G_core = B_inorg + L_core, as calcification and the dissolved fraction f_diss of L_core as dissolution. The shell lost is
          booked as planted cultch, so with imported cultch the share f_cf,shell that would have dissolved anyway earns no credit. With
          Fodrie’s implicit f_diss = 1 and f_cf,shell = 0 this reduces to his crediting of the net change, whatever L_core is. Buried
          organic carbon is credited × (1 − f_cf) × permanence (Fodrie implicitly uses f_cf = 0 and permanence 1).
        </li>
        <li>
          <strong>Calcification</strong> G = N·f_live·G_ind / M_CaCO₃ (or from allometry and growth), with seasonal weights; vector (−2, −1) per mol.
        </li>
        <li>
          <strong>Shell loss</strong> from the live-shell stock (k_diss, a fraction of the standing stock per year, as WAL p.899–900 apply their
          10 % yr⁻¹) and planted cultch; the dissolved fraction f_diss has vector (+2, +1), the rest is physical export, booked with no chemistry (as if it stays intact,
          e.g. buried elsewhere; shell that dissolves elsewhere belongs in f_diss). Shell provenance decides
          whether dissolution is new alkalinity: dissolving imported cultch is credited only for the part that would not have dissolved without
          the project (1 − f_cf,shell).
        </li>
        <li>
          <strong>Respiration and NH₄⁺ excretion</strong> from the reef’s dark O₂ flux per oyster (eddy covariance; a community flux that includes
          associated fauna and sediment, so an upper bound on the oysters’ own respiration), less the on-reef biodeposit remineralisation that
          is booked separately below, with RQ and an atomic O:N ratio (E_N = 2·R_O₂/(O:N)), multiplied by the additionality fraction f_resp.
        </li>
        <li>
          <strong>Biodeposits</strong>: buried fraction ε_bur; the rest remineralised through a pathway mix (aerobic, denitrification of external
          nitrate, sulfate reduction with pyrite or FeS burial or re-oxidation), against a counterfactual in which the same organic carbon is
          buried with probability ε_bur·f_cf and otherwise remineralised aerobically (docs/REEF_MODEL.md §3; synthesis A2), so the reef’s
          denitrification and sulfate reduction with buried sulfide are credited relative to aerobic remineralisation of the same carbon. This
          is a structural assumption, not an input.
        </li>
        <li>
          <strong>Macroalgae</strong>: incremental production with N source, C:N:P and fate; only the buried part has a net vector.
        </li>
      </ul>
      <Eq note="β_m evaluated at the equilibration state of month m: ambient TA and S, the air pCO₂ (water-vapour corrected) and the month’s temperature plus an optional lag. ψ is recomputed in every Monte Carlo draw, never sampled on its own; fixed ψ values (0.6 Fodrie, 0.71 Pernet) are named overrides shown next to the computed value.">
        committed uptake of process i in month m = β_m·ΔTA_i − ΔDIC_i ; ψ_m = 2β_m − 1 ; realised locally τ_res/(τ_res + τ_eq,m) ; exported τ_eq,m/(τ_res + τ_eq,m)
      </Eq>
      <p className="sci-p">
        Monte Carlo over the literature ranges (seeded generator, run in a Web Worker): distributions of every ledger, percentiles 2.5/25/50/75/97.5,
        P(net removal &gt; 0), Spearman rank correlations, a one-at-a-time tornado and a sign-flip table showing which inputs flip the result.
      </p>

      <SubHead>Inputs missing from the literature (synthesis H-B)</SubHead>
      <p className="sci-p">The model must take these as explicit, uncertain user inputs and report which of them flip the sign of the result.</p>
      <ul className="sci-missing-list">
        {MISSING_INPUTS.map((m) => (
          <MissingFlag key={m.area}>
            <strong>{m.area}:</strong> {m.items}
          </MissingFlag>
        ))}
      </ul>
      <details className="group sci-details">
        <summary>
          Reef parameters with evidence status “missing” (synthesis C1–C7) <span className="group__meta">{MISSING_PARAMETERS.length} parameters</span>
        </summary>
        <div className="group__body">
          <div className="table-scroll sci-scroll">
            <table className="data-table sci-table">
              <caption className="visually-hidden">Missing reef parameters</caption>
              <thead>
                <tr>
                  <th scope="col">Symbol</th>
                  <th scope="col">Parameter</th>
                  <th scope="col">Units</th>
                  <th scope="col">What the corpus offers</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                {MISSING_PARAMETERS.map((p) => (
                  <tr key={p.name}>
                    <th scope="row">{p.symbol}</th>
                    <td className="sci-table__note">{p.name}</td>
                    <td className="unit">{p.units}</td>
                    <td className="sci-table__note">{p.offered}</td>
                    <td className="sci-table__ref">{p.source}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </details>
      <Src>
        Parameter values, ranges and evidence status: synthesis C1–C7. The only reef carbon budget in the corpus (Fodrie et al. 2017) is a burial
        accounting with fixed ψ = 0.6, not a chemistry measurement; the only direct reef chemistry dataset (Tomasetti et al. 2023) measured no
        fluxes, burial or nutrients (synthesis executive summary 6–8).
      </Src>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const ReefSection = memo(ReefSectionImpl);
