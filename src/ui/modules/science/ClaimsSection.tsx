/** Section 5: claims to test (synthesis F1–F25), filterable, with live numbers and links to the tab that tests each. */
import { memo, useId, useMemo } from 'react';
import { downloadCsv } from '../../charts';
import type { Cell } from '../../lib/csv';
import { LiveTag, Section, SmartLink } from './common';
import { CLAIMS, SIDE_LABEL, VERDICT_LABEL, claimCounts, filterClaims, resolveClaims, type ClaimSide, type ClaimVerdict } from './claims';
import type { LiveFacts } from './facts';
import type { ClaimSideFilter, ClaimVerdictFilter, ScienceInputs } from './inputs';

type SetInput = <K extends keyof ScienceInputs>(k: K, v: ScienceInputs[K]) => void;

function ClaimsSectionImpl({ facts, inputs, setInput }: { facts: LiveFacts; inputs: ScienceInputs; setInput: SetInput }) {
  const ids = useId().replace(/[^\w-]/g, '');
  const resolved = useMemo(() => resolveClaims(CLAIMS, facts), [facts]);
  const shown = useMemo(
    () => filterClaims(resolved, { side: inputs.claimSide, verdict: inputs.claimVerdict, query: inputs.claimQuery }),
    [resolved, inputs.claimSide, inputs.claimVerdict, inputs.claimQuery],
  );
  const counts = claimCounts(CLAIMS);

  const onCsv = () => {
    const rows: Cell[][] = [
      ['id', 'claim', 'who', 'side', 'state_of_evidence', 'status', 'simulator_test', 'supports_if', 'refutes_if', 'evidence_now', 'synthesis'],
      ...shown.map((c) => [c.id, c.claim, c.who, SIDE_LABEL[c.side], VERDICT_LABEL[c.verdict], c.status, c.test, c.supports, c.refutes, c.evidence, c.synthesis]),
    ];
    downloadCsv(rows, 'science-claims');
  };

  return (
    <Section
      id="sci-claims"
      number="5"
      title="Claims to test"
      lede="The claims on both sides of the “are oyster reefs or bivalves a net CO₂ sink?” question collected in the synthesis (F1–F25): who makes each, how the simulator tests it, what result would support or refute it, and what the corpus shows now. Numbers marked live are recomputed with the current choices."
      tools={
        <button type="button" className="btn btn--small" onClick={onCsv}>
          Download CSV
        </button>
      }
    >
      <div className="sci-filters" role="search" aria-label="Filter claims">
        <label className="field">
          <span className="field__label">Side of the argument</span>
          <select
            className="select"
            value={inputs.claimSide}
            onChange={(e) => setInput('claimSide', e.target.value as ClaimSideFilter)}
          >
            <option value="all">All sides ({CLAIMS.length})</option>
            {(Object.keys(SIDE_LABEL) as ClaimSide[]).map((s) => (
              <option key={s} value={s}>
                {SIDE_LABEL[s]} ({counts.side[s]})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">State of the evidence</span>
          <select
            className="select"
            value={inputs.claimVerdict}
            onChange={(e) => setInput('claimVerdict', e.target.value as ClaimVerdictFilter)}
          >
            <option value="all">Any</option>
            {(Object.keys(VERDICT_LABEL) as ClaimVerdict[]).map((v) => (
              <option key={v} value={v}>
                {VERDICT_LABEL[v]} ({counts.verdict[v]})
              </option>
            ))}
          </select>
        </label>
        <label className="field sci-filters__search">
          <span className="field__label">Search text</span>
          <input
            className="field__input"
            type="search"
            value={inputs.claimQuery}
            placeholder="e.g. Fodrie, ψ, denitrification"
            onChange={(e) => setInput('claimQuery', e.target.value)}
            aria-describedby={`${ids}-count`}
          />
        </label>
        <p id={`${ids}-count`} className="sci-filters__count" role="status">
          {shown.length} of {CLAIMS.length} claims
        </p>
      </div>
      <p className="sci-note">
        The side tells which conclusion a claim argues for, not whether it is right; the state of the evidence applies to the claim as stated.
        Overreach is flagged on both sides (for example F2 and F5 on the source side, F1 and F21 on the sink side; F25 is a source-side position
        that no corpus document states in that form). Fodrie’s F keeps his sign (+ = source) and the Process lab shows committed exchange as
        F_out (+ = to the air), both labelled; every other flux uses + = CO₂ into the water.
      </p>

      {shown.length === 0 ? (
        <p className="muted">No claim matches these filters.</p>
      ) : (
        <table className="sci-claims">
          <caption className="visually-hidden">Claims to test</caption>
          <thead>
            <tr>
              <th scope="col">Claim and who makes it</th>
              <th scope="col">Test in the simulator</th>
              <th scope="col">Would support / would refute</th>
              <th scope="col">
                Evidence now <LiveTag />
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id} id={`claim-${c.id}`}>
                <th scope="row" data-label="Claim">
                  <span className="sci-claims__id">{c.id}</span>
                  <span className="sci-claims__claim">{c.claim}</span>
                  <span className="sci-claims__who">{c.who}</span>
                  <span className="sci-claims__badges">
                    <span className="sci-flag sci-flag--side">{SIDE_LABEL[c.side]}</span>
                    <span className="sci-flag sci-flag--verdict">{VERDICT_LABEL[c.verdict]}</span>
                  </span>
                </th>
                <td data-label="Test in the simulator">
                  {c.test}
                  <span className="sci-claims__links">
                    {c.links.map((l) => (
                      <SmartLink key={l.href + l.label} href={l.href}>
                        {l.label}
                      </SmartLink>
                    ))}
                  </span>
                </td>
                <td data-label="Would support / would refute">
                  <span className="sci-claims__k">Supports if:</span> {c.supports}
                  <br />
                  <span className="sci-claims__k">Refutes if:</span> {c.refutes}
                </td>
                <td data-label="Evidence now">
                  <strong className="sci-claims__status">{c.status}</strong> {c.evidence}
                  <span className="sci-claims__syn">Synthesis: {c.synthesis}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Section>
  );
}

/** Memoised: re-renders only when its own inputs or the live facts change. */
export const ClaimsSection = memo(ClaimsSectionImpl);
