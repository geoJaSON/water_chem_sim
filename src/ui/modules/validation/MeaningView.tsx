/** What validation does and does not mean: a short, neutral note. */
export function MeaningView() {
  return (
    <div className="vt-view vt-meaning">
      <section className="vt-panel" aria-label="What a pass means">
        <h3 className="vt-h3">What a pass means</h3>
        <ul className="vt-list">
          <li>
            The engine evaluates the published equations the same way PyCO2SYS and seacarb do: same constants, same pH-scale conversions, same
            alkalinity terms, to round-off. Where the codes differ by convention (seacarb&rsquo;s atomic weights, boron rounding, fugacity term),
            the difference is documented and sized.
          </li>
          <li>
            The process lab, box model and reef model reproduce numbers that authors and reviewers printed, with the constants they used where
            they said which. That catches unit errors, sign errors and wrong stoichiometry, and it shows which assumption a published number
            depends on.
          </li>
        </ul>
      </section>
      <section className="vt-panel" aria-label="What a pass does not mean">
        <h3 className="vt-h3">What it does not mean</h3>
        <ul className="vt-list">
          <li>
            <strong>Not that the constants are right for your water.</strong> Agreement with PyCO2SYS is agreement between two implementations
            of the same fits. The fits themselves have uncertainties (for example ±0.0075 in pK₁ and ±0.015 in pK₂, Orr et al. 2018) that are
            usually larger than any difference shown here, and they are less certain at low salinity and in waters with unusual composition.
          </li>
          <li>
            <strong>Not that a published number is correct.</strong> Reproducing a table shows the calculation can be repeated with the stated
            inputs; it says nothing about how the samples were taken or measured. Some targets reproduce a number only under an assumption the
            paper did not state (shown as flags); others reveal that a printed value rests on rounding or on another reading of a unit.
          </li>
          <li>
            <strong>Not that a model is right about a reef.</strong> Box and reef models are checked for internal consistency (mass balance,
            linear limits, reproducing a paper&rsquo;s bookkeeping) and against the few published numbers available. Most reef rates are missing
            from the literature the simulator draws on and are user inputs; the results depend on them.
          </li>
          <li>
            <strong>Not evidence for or against a CO₂ claim.</strong> Whether oyster reefs are a net CO₂ sink or source depends on rates,
            pathways, counterfactuals and accounting choices that no validation target can settle. The tool is not authoritative: confirm
            publication numbers with PyCO2SYS or seacarb.
          </li>
        </ul>
      </section>
      <section className="vt-panel" aria-label="Where the details are">
        <h3 className="vt-h3">Where the details are</h3>
        <ul className="vt-list">
          <li>docs/VALIDATION.md: what was compared, how the fixtures were generated, the largest differences and the known deviations.</li>
          <li>docs/SCIENCE_SYNTHESIS.md section E: the validation targets, their sources and tolerances; section H: conflicts and gaps.</li>
          <li>
            validation/: the reference generators (validation/pyco2sys_reference.py, validation/pyco2sys_extra.py,
            validation/seacarb_reference.R) and their fixtures; tests/: the suites that compare and write the reports.
          </li>
        </ul>
      </section>
    </div>
  );
}
