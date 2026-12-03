/** "How to read this": a short, neutral orientation at the top of the Validation tab. */
export function Intro({ open, onToggle }: { open: boolean; onToggle: (open: boolean) => void }) {
  return (
    <details className="vt-intro" open={open} onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>How to read this</summary>
      <div className="vt-intro__body">
        <ul>
          <li>
            <strong>Two kinds of comparison.</strong> Against reference software (PyCO2SYS and seacarb), on thousands of random and edge-case
            waters: these test that the equations are implemented as published. Against published numbers (tables, worked examples and
            figures in the papers the simulator draws on): these test that the simulator reproduces what the authors reported, with the
            constants they used where they said which.
          </li>
          <li>
            <strong>Expected vs computed.</strong> Every computed value on this tab comes from the app’s engine, process lab, box model or
            reef model; the expected values come from the cited source. Each check states its tolerance and where that tolerance comes from.
          </li>
          <li>
            <strong>Status.</strong> R targets reproduce a published number with stated constants; P targets have unstated constants (loose
            tolerance); X targets are cross-checks or diagnostics, reported but not pass/fail. An X result outside its tolerance is a
            finding about the reference or an alternative reading, not an engine failure.
          </li>
          <li>
            <strong>Flags.</strong> Where a source does not state an input (constants, nutrients, how xCO₂ became pCO₂), the target says what
            was assumed. Agreement under an assumption supports the assumption only weakly.
          </li>
          <li>
            <strong>What it does not show.</strong> A pass means the arithmetic agrees, not that the constants are right for a water, that a
            model is right about a reef, or that a claim about CO₂ uptake or release is true. See “What validation means”.
          </li>
        </ul>
      </div>
    </details>
  );
}
