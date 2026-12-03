import { Explain } from '../../components';
import { formatNumber } from '../../lib/format';
import { HORIZON_CLASS_TEXT, type HorizonClass } from './analysis';
import { TX_GLOSSARY } from './glossary';
import type { SingleOutcome } from './runner';

const fmt = (x: number | null | undefined, sig = 3) => formatNumber(x, { sig });

/**
 * Neutral explanation of what the tab shows: ψ, why release (and uptake) is delayed and displaced but not cancelled,
 * Halloran's horizons, and the symmetric treatment of claimed uptake (synthesis B5, B6, F5, F20).
 */
export function ExplainPanel({ outcome }: { outcome: SingleOutcome | null }) {
  const k = outcome?.analysis.kpis;
  const flushed = outcome ? Number.isFinite(outcome.result.config.residenceTime) : false;
  return (
    <section className="tx-card tx-explain" aria-labelledby="tx-explain-title">
      <h3 id="tx-explain-title" className="tx-card__title">
        Delayed and displaced, not cancelled: how to interpret the ledger
      </h3>
      <div className="tx-explain__grid">
        <div>
          <h4 className="tx-explain__h">
            What ψ is <Explain term="psi" />
          </h4>
          <p>
            Precipitating 1 mol of CaCO₃ removes 2 mol of TA and 1 mol of DIC from the water whatever the internal pathway (synthesis A1, P1). In a
            closed parcel this raises pCO₂ at once, but no CO₂ has left yet. Only as the water re-equilibrates with the air does it release ψ mol of
            CO₂ per mol of CaCO₃, with ψ = 2·(∂DIC/∂TA)<sub>pCO₂</sub> − 1 (Frankignoulle et al. 1994; synthesis A2, B4). ψ depends on temperature,
            salinity, TA and pCO₂; it is neither 1 (the literal reaction) nor the small closed-system rise in CO₂* (claims F2, F3).
            {k
              ? ` In the last run the engine gives ψ = ${fmt(k.psiEquilibrium.start)} for the box water brought to equilibrium with the air (the value that applies to atmospheric accounting, synthesis B4) and ${fmt(k.psi.twinStart)} at its in-situ pCO₂.`
              : ''}
            {k && k.committedPerCaCO3 !== null ? ` Its CaCO₃ commits ${fmt(k.committedPerCaCO3)} mol of CO₂ per mol (finite step).` : ''}
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">
            Why the exchange is delayed <Explain entry={TX_GLOSSARY.tauEq} />
          </h4>
          <p>
            Only the dissolved CO₂* fraction of DIC crosses the air–sea interface, at a rate set by the gas-transfer velocity k. Carbonate buffering
            makes a DIC anomaly decay with τ_eq = h·DIC/(k·RF·[CO₂*]), roughly ten times slower than an inert gas near atmospheric pCO₂ (synthesis
            B3). Sources describe the timescale as weeks to years (PER p.4; HAL p.2; HOO p.2).
            {k ? ` In the last run τ_eq ≈ ${fmt(k.tauEq.mean)} d.` : ''}
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">
            Displaced, not cancelled <Explain entry={TX_GLOSSARY.exported} />
          </h4>
          <p>
            If water leaves before equilibrating, its committed exchange leaves with it: it is realised downstream, or deferred if the water leaves the
            surface layer first (synthesis B6, rows L5–L6; HAL p.5). Mixing lowers the anomaly per kilogram but not its total (B6 rule 1); this tab
            values each export at the receiving water’s final state, diluted into the background water and re-equilibrated with the air (β of that
            water at air equilibrium, B6 L5). In a well-mixed box whose background water is at air equilibrium the share realised locally is τ_res/(τ_res
            + τ_eq) (B5); if the background is not, the share is scaled by ψ_in/ψ_eq (B4). Either way a measured local flux smaller than ψ times the
            calcification does not by itself show that the CO₂ was not released (claim F20).
            {k && flushed && k.resolvedSplit.value !== null && !k.resolvedSplit.mixedSigns
              ? ` In the last run ${fmt(100 * k.resolvedSplit.value)} % of the resolved exchange was realised in the box (linear expectation ${fmt(100 * k.linearExpectation)} %${
                  Number.isFinite(k.basisFactor) && Math.abs(k.basisFactor - 1) > 0.02
                    ? `; ${fmt(100 * k.linearExpectationInSitu)} % with the background’s in-situ ψ`
                    : ''
                }).`
              : ''}
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">
            Halloran’s horizons <Explain entry={TX_GLOSSARY.horizons} />
          </h4>
          <ul className="tx-list">
            {(['days–weeks', 'months', 'years'] as HorizonClass[]).map((h) => (
              <li key={h}>
                <strong>{h}</strong>: {HORIZON_CLASS_TEXT[h]}.
              </li>
            ))}
          </ul>
          <p>
            The horizons table reports the ledger at 1 day, 1 week, 30 days, 3 months and 1 year where the run is long enough (Halloran et al. 2025,
            p.7; synthesis B6 rule 2).
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">The same rules for claimed uptake</h4>
          <p>
            Alkalinity addition, DIC removal, or production whose carbon stays out of the water commit an uptake that is realised over the same τ_eq and
            partly downstream; a local measurement can miss it in the same way (synthesis B6 rule 3; F20). The ledger is computed identically for both
            signs: the OAE and DOCCS presets use exactly the machinery of the calcification presets.
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">Claims this tab tests</h4>
          <ul className="tx-list">
            <li>
              <strong>F5</strong>: calcification CO₂ goes to the air at the same time as calcification (HE24 p.2, “simultaneously”). Supported if
              τ_eq ≪ τ_res (realised share → 1); refuted if τ_eq ≳ τ_res. The synthesis reads the corpus as: direction right, timing overstated.
            </li>
            <li>
              <strong>F20</strong>: no measured efflux over a reef means no CO₂ release (implicit on both sides). The synthesis reads it as refuted as an
              inference when τ_eq ≳ τ_res; the same applies to an unmeasured uptake.
            </li>
          </ul>
        </div>
        <div>
          <h4 className="tx-explain__h">
            Two ledgers <Explain entry={TX_GLOSSARY.stored} />
          </h4>
          <p>
            Carbon stored in shell CaCO₃, organic matter or a captured gas stream is a stock. It is shown separately and is never labelled as removed
            from the atmosphere; the atmospheric ledger records what the air gains or loses (synthesis B6 row L1; A3 rule 2).
          </p>
        </div>
        <div>
          <h4 className="tx-explain__h">Limits of this model</h4>
          <p>
            One well-mixed box (no stratification or sub-tidal residence structure), a linear treatment of each exported increment downstream (valued
            and relaxed in the background water: accurate when the anomaly is diluted into a larger water body), process rates that are prescribed and
            do not respond to the chemistry (the model warns when TA falls below zero or CaCO₃ forms at Ω_aragonite &lt; 1), no chemically enhanced CO₂
            transfer at very high pH, and no mineral precipitation unless a process is added. Constants are those chosen in Constants. Not
            authoritative: confirm publication numbers independently.
          </p>
        </div>
      </div>
    </section>
  );
}
