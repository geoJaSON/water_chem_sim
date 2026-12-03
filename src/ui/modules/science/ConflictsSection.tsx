/**
 * Section 6: the "Minor Point" answered by mass balance (synthesis F2), the electrochemical comparison (F3), the
 * conflicts and errors found in the corpus (H-A) and the open questions (H-C). Numbers are live.
 */
import { memo, useMemo } from 'react';
import { Explain } from '../../components';
import { Eq, LiveTag, Section, Src, SubHead, fx } from './common';
import { OPEN_QUESTIONS, resolveConflicts } from './conflicts';
import { HOOPER_DOCCS_OUTFLOW_DIC, type LiveFacts } from './facts';
import { SCI_GLOSSARY } from './glossary';

const sign = (v: number, d: number) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${fx(v, d)}` : '—');

function MinorPoint({ facts }: { facts: LiveFacts }) {
  const eq = facts.eq;
  const m = facts.minorPoint;
  const t = facts.t23;
  const oneToOne = eq.beta * -1 - -1; // committed uptake of (ΔTA, ΔDIC) = (−1, −1)
  return (
    <div id="sci-minor-point" className="sci-block" tabIndex={-1}>
      <SubHead explain={SCI_GLOSSARY.s}>The “Minor Point” answered by mass balance (synthesis F2)</SubHead>
      <p className="sci-p">
        <strong>The claim (TW3).</strong> Calcification by itself releases CO₂, but accompanying processes (secretions, reabsorbed CO₂, a
        microbiome that raises alkalinity, or ecological effects such as primary production) could shift the net change from ΔTA:ΔDIC = 2:1
        toward 1:1. The water would then end up at a lower pCO₂ and draw CO₂ down, which would make the reef a net sink.
      </p>
      <ol className="sci-steps">
        <li>
          <strong>Where the dividing line is.</strong> A change that lowers both TA and DIC leaves pCO₂ unchanged when ΔTA/ΔDIC equals the
          slope s of the pCO₂ isoline; steeper raises pCO₂, shallower lowers it. The direction of the Minor Point is therefore right, but the
          line is at s = <strong>{fx(eq.s, 3)}</strong> <LiveTag /> for {eq.label} ({eq.waterName}), not at 1. A 1:1 vector already commits an uptake of{' '}
          {fx(oneToOne, 3)} mol per unit. Pernet (PER p.2) and Chen (CHEN p.3) put the threshold at about 1, which is imprecise.
        </li>
        <li>
          <strong>Moving the ratio needs real processes.</strong> Committed exchanges add:
          <Eq>total committed uptake = Σᵢ nᵢ (β·ΔTAᵢ − ΔDICᵢ) ; calcification contributes −ψ = {fx(-eq.psi, 3)} per mol CaCO₃</Eq>
          Any shift toward 1:1 must come from other processes whose own committed exchange is an uptake, and each must be physically real,
          permanent within the horizon and additional to the no-reef counterfactual. Internal physiology (calcifying-fluid pH regulation,
          carbonic anhydrase, urease, proton pumps, the shell-cavity microbiome, metabolic CO₂) contributes nothing: at steady state the external
          vector stays (−2, −1) (mass balance; PER p.12–13 App. B). The proton routes Marin lists are internal steps (MAR p.14 [j.1111]).
        </li>
        <li>
          <strong>What each candidate offset can supply</strong> per mol of net CaCO₃ <LiveTag /> (vectors from the registry, β = {fx(eq.beta, 4)}):
        </li>
      </ol>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table sci-table--num">
          <caption className="visually-hidden">Break-even offsets per mol CaCO3</caption>
          <thead>
            <tr>
              <th scope="col">Candidate offset</th>
              <th scope="col" className="n">Offset vector (ΔTA, ΔDIC) per unit</th>
              <th scope="col" className="n">Committed uptake per unit</th>
              <th scope="col" className="n">Break-even per mol CaCO₃</th>
              <th scope="col">Conditions</th>
            </tr>
          </thead>
          <tbody>
            {facts.breakEven.map((b) => (
              <tr key={b.id}>
                <th scope="row" className="sci-table__name">
                  {b.label}
                  <span className="sci-table__sub">{b.source}</span>
                </th>
                <td className="n">
                  ({sign(b.dTA, 3)}, {sign(b.dDIC, 3)}) per {b.unit}
                </td>
                <td className="n">{fx(b.uptakePerUnit, 3)}</td>
                <td className="n sci-strong">{b.canShift ? `${fx(b.breakEven, 2)} ${b.unit}` : 'reduces net CaCO₃ 1:1'}</td>
                <td className="sci-table__note">{b.conditions}</td>
              </tr>
            ))}
            <tr>
              <th scope="row" className="sci-table__name">
                Internal physiology of the oyster
              </th>
              <td className="n">(0, 0)</td>
              <td className="n">0</td>
              <td className="n sci-strong">cannot shift the vector</td>
              <td className="sci-table__note">
                Mass and charge balance (PER p.12–13 App. B; ext:biomineralization §0); Marin’s proton routes are internal steps (MAR p.14 [j.1111]).
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ol className="sci-steps" start={4}>
        <li>
          <strong>A worked example</strong> <LiveTag /> (synthesis E25). Start from the equilibration water ({fx(m.start.alkalinity, 1)} TA,{' '}
          {fx(m.start.dic, 1)} DIC µmol kg⁻¹ at pCO₂ {fx(m.start.pCO2, 1)} µatm) and precipitate {fx(m.G, 0)} µmol kg⁻¹ CaCO₃:
        </li>
      </ol>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table sci-table--num sci-table--compact">
          <caption className="visually-hidden">Minor Point worked example</caption>
          <thead>
            <tr>
              <th scope="col">Case</th>
              <th scope="col" className="n">Organic C fixed (µmol kg⁻¹)</th>
              <th scope="col" className="n">Net (ΔTA, ΔDIC)</th>
              <th scope="col" className="n">pCO₂ before exchange (µatm)</th>
              <th scope="col" className="n">Eventual exchange (µmol kg⁻¹; + uptake)</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Calcification only</th>
              <td className="n">0</td>
              <td className="n">
                ({sign(-2 * m.G, 1)}, {sign(-m.G, 1)})
              </td>
              <td className="n">{fx(m.calcOnly.pCO2, 1)}</td>
              <td className="n sci-strong">{sign(m.calcOnly.uptake, 2)}</td>
            </tr>
            <tr>
              <th scope="row">+ production on nitrate, net 1:1</th>
              <td className="n">{fx(m.no3.production, 2)}</td>
              <td className="n">
                ({sign(m.no3.net, 2)}, {sign(m.no3.net, 2)})
              </td>
              <td className="n">{fx(m.no3.pCO2, 1)}</td>
              <td className="n sci-strong">{sign(m.no3.uptake, 2)}</td>
            </tr>
            <tr>
              <th scope="row">+ production on ammonium, net 1:1</th>
              <td className="n">{fx(m.nh4.production, 2)}</td>
              <td className="n">
                ({sign(m.nh4.net, 2)}, {sign(m.nh4.net, 2)})
              </td>
              <td className="n">{fx(m.nh4.pCO2, 1)}</td>
              <td className="n sci-strong">{sign(m.nh4.uptake, 2)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="sci-p">
        The uptake in the last two rows exists only while that organic carbon stays out of the water (buried or exported beyond the horizon).
        Respired in place, the result returns to the calcification-only release. Nutrient totals are not tracked in this illustration.
      </p>
      <ol className="sci-steps" start={5}>
        <li>
          <strong>What the only reef dataset shows</strong> <LiveTag /> (Tomasetti Table 5, {t.nPairs} reef − control pairs): mean ΔTA{' '}
          {fx(t.meanDTA, 1)} and ΔDIC {fx(t.meanDDIC, 1)} µmol kg⁻¹, a ratio of {fx(t.ratio, 2)}, steeper than s. The two-vector decomposition gives a
          CaCO₃ equivalent of {fx(t.calcificationEq, 1)} µmol kg⁻¹ and DIC_org = {sign(t.dicOrganic, 1)} µmol kg⁻¹ (net respiration); both raise pCO₂,
          and the printed reef − control pCO₂ differs by {sign(t.meanDpCO2Printed, 0)} µatm on average. Caveats: {t.nNightDawn} of {t.nEvents} events fell
          between 02:30 and 08:30 EDT (night or early morning), all in summer, and the attribution is disputed (claim F16).
        </li>
        <li>
          <strong>What would settle it at a real site.</strong> Support: full-year, flow-aware measurements showing reef − counterfactual net
          vectors shallower than s, and an independently measured permanent offset at least as large as the break-even (dated organic-carbon
          burial below the taphonomically active zone, pyrite or AVS accumulation, N₂ flux on external nitrate). Refute: measured net vectors at or
          steeper than s, or measured permanent offsets of those kinds below the break-even. Without such measurements the Minor Point is
          unverified, neither supported nor refuted.
        </li>
      </ol>
    </div>
  );
}

function Electrochem({ facts }: { facts: LiveFacts }) {
  const sh = facts.sharifian;
  return (
    <div id="sci-electrochem" className="sci-block" tabIndex={-1}>
      <SubHead>Electrochemical carbonate precipitation versus oyster calcification (synthesis F3)</SubHead>
      <p className="sci-p">
        Precipitating CaCO₃ from seawater always generates two acid equivalents per mol, whether in an electrolyser or in an oyster. What decides
        the atmospheric outcome is where that acid ends up. The electrochemical route can remove CO₂ only because it physically separates an
        acid stream that can be kept out of the ocean–atmosphere system; Halloran et al. note that the protons “must be disposed of” (HAL p.4).
        An oyster has no such stream. Marin et al. list the routes that remove the calcification proton from the calcifying fluid: reabsorption
        into mantle cells by H⁺-ATPases; reaction with HCO₃⁻ to CO₂ (carbonic anhydrase), which diffuses into the medium or is taken up by
        mantle tissue; and NH₃ neutralisation (MAR p.14 [j.1111]). None of them stores the acid permanently, and the internal pools could hold
        only seconds to hours of production (ext:biomineralization §0.5), so at steady state the acid ends in the surrounding water (a
        mass-balance inference; Marin does not state it). Halloran lists biogenic shell formation among the feedbacks that reduce CO₂ removal
        (HAL p.5).
      </p>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table sci-table--num">
          <caption className="visually-hidden">Four cases in TA–DIC terms</caption>
          <thead>
            <tr>
              <th scope="col">Case</th>
              <th scope="col">Net vector of all water returned to the sea</th>
              <th scope="col" className="n">
                Committed exchange <LiveTag />
              </th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" className="sci-table__name">DOCCS: acidify, strip CO₂, re-basify</th>
              <td>(0, −c)</td>
              <td className="n">
                uptake c = {fx(sh.doccsRemoved, 1)} µmol kg⁻¹ (90 % removal from L4 water, outflow DIC {HOOPER_DOCCS_OUTFLOW_DIC})
              </td>
              <td className="sci-table__ref">HAL p.4–5; HOO p.4 Table 1</td>
            </tr>
            <tr>
              <th scope="row" className="sci-table__name">Hydroxide OAE</th>
              <td>(+x, 0)</td>
              <td className="n">uptake β·x = {fx(sh.beta, 3)} per OH⁻ (L4 water)</td>
              <td className="sci-table__ref">HAL p.2–4</td>
            </tr>
            <tr>
              <th scope="row" className="sci-table__name">Electrochemical precipitation, acid permanently isolated</th>
              <td>(x − 2p, −p)</td>
              <td className="n">uptake p − β(2p − x), positive when x &gt; (2 − 1/β)·p = {fx(sh.threshold, 3)}·p</td>
              <td className="sci-table__ref">SHA Eqs. 1–4; ext:cdr_mrv C7</td>
            </tr>
            <tr>
              <th scope="row" className="sci-table__name">Electrochemical precipitation, acid returned (or reaching the sea)</th>
              <td>(−2p, −p)</td>
              <td className="n">release ψ·p, ψ = {fx(sh.psi, 3)}</td>
              <td className="sci-table__ref">same</td>
            </tr>
            <tr>
              <th scope="row" className="sci-table__name">Oyster calcification</th>
              <td>(−2, −1) per CaCO₃</td>
              <td className="n">release ψ per mol</td>
              <td className="sci-table__ref">A1 P1</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="table-scroll sci-scroll">
        <table className="data-table sci-table sci-table--num sci-table--compact">
          <caption className="visually-hidden">Sharifian cases</caption>
          <thead>
            <tr>
              <th scope="col">Sharifian et al. case</th>
              <th scope="col" className="n">OH⁻ added x (mM)</th>
              <th scope="col" className="n">CaCO₃ p (mM)</th>
              <th scope="col" className="n">Base stream ΔTA x − 2p (mM)</th>
              <th scope="col" className="n">Acid isolated: uptake (mM)</th>
              <th scope="col" className="n">Acid returned: exchange (mM; − release)</th>
            </tr>
          </thead>
          <tbody>
            {sh.cases.map((c) => (
              <tr key={c.id}>
                <th scope="row">
                  {c.id} <span className="sci-table__sub">{c.note}</span>
                </th>
                <td className="n">{fx(c.x, 2)}</td>
                <td className="n">{fx(c.p, 2)}</td>
                <td className="n">{sign(c.netTA, 2)}</td>
                <td className="n sci-strong">{sign(c.uptakeIsolated, 2)}</td>
                <td className="n sci-strong">{sign(c.uptakeReturned, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="sci-p">
        So oyster calcification is the “acid returned” case: a source of ψ per mol. The analogy in TW1 and TW2 would need oysters that release base
        while permanently sequestering acid; no source in the corpus documents such a pathway (claim F6). On the source itself: Sharifian’s
        statement that returning the base stream brings net alkalinisation is contradicted by its own numbers in three of four cases (negative
        x − 2p above); with the acid isolated, removal needs net DIC removal, not net alkalinisation (synthesis H17, H18).
      </p>
      <Src>
        x and p: charge per volume (SHA p.7) and Fig. 7A (SHA, read from the figure), as derived in ext:cdr_mrv C6. β of L4 water at its
        in-situ state, seacarb-default constants (or Settings), computed live.
      </Src>
    </div>
  );
}

function ConflictsSectionImpl({ facts }: { facts: LiveFacts }) {
  const conflicts = useMemo(() => resolveConflicts(facts), [facts]);
  return (
    <Section
      id="sci-conflicts"
      number="6"
      title="Minor Point, electrochemistry, conflicts and open questions"
      lede="Two questions raised by the team answered by mass balance, then the conflicts and errors found while checking the corpus against its sources, and the questions that remain open."
    >
      <MinorPoint facts={facts} />
      <Electrochem facts={facts} />
      <SubHead>Conflicts and errors found (synthesis H-A)</SubHead>
      <p className="sci-p">
        Each was checked against the source text or recomputed. Errors appear on both sides of the debate; the resolution column says what the
        simulator does about each. <LiveTag /> numbers are recomputed.
      </p>
      <div className="table-scroll sci-scroll sci-scroll--tall">
        <table className="data-table sci-table">
          <caption className="visually-hidden">Conflicts and errors</caption>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Conflict or error</th>
              <th scope="col">What the simulator does</th>
              <th scope="col">Source</th>
            </tr>
          </thead>
          <tbody>
            {conflicts.map((c) => (
              <tr key={c.id}>
                <th scope="row">{c.id}</th>
                <td className="sci-table__note">{c.issue}</td>
                <td className="sci-table__note">{c.resolution}</td>
                <td className="sci-table__ref">{c.source}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <SubHead explain={SCI_GLOSSARY.counterfactual}>Open questions (synthesis H-C)</SubHead>
      <ol className="sci-steps">
        {OPEN_QUESTIONS.map((q) => (
          <li key={q.id}>
            <strong>{q.question}</strong> {q.why} <span className="muted">({q.source})</span>
          </li>
        ))}
      </ol>
      <p className="sci-note">
        The neutral reporting rule <Explain entry={SCI_GLOSSARY.durable} />: always show the stored-carbon ledger next to the durable atmospheric
        ledger, the break-even quantities above, and which uncertain inputs flip the sign.
      </p>
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const ConflictsSection = memo(ConflictsSectionImpl);
