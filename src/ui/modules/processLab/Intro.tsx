/** "How to read this": a short, neutral orientation at the top of the tab. */
export function Intro({ open, onToggle }: { open: boolean; onToggle: (open: boolean) => void }) {
  return (
    <details className="pl-intro" open={open} onToggle={(e) => onToggle((e.currentTarget as HTMLDetailsElement).open)}>
      <summary>How to read this</summary>
      <div className="pl-intro__body">
        <ul>
          <li>
            <strong>Steps are closed-system.</strong> Each process changes the water by its balanced reaction (registry of the processes module,
            Wolf-Gladrow et al. 2007 alkalinity bookkeeping). Nothing is exchanged with the air unless the step is an air–sea step or an
            equilibration.
          </li>
          <li>
            <strong>Two ledgers, kept apart.</strong> The air–sea ledger counts CO₂ exchanged with the air: realised so far, and{' '}
            <em>committed</em> = realised + what the water would exchange if it re-equilibrated now. The stored ledger counts carbon moved into
            CaCO₃, organic matter or a captured gas stream (and buried reduced sulfur). A stock is not, by itself, a removal from the atmosphere.
          </li>
          <li>
            <strong>Sign convention.</strong> Air–sea amounts are positive when CO₂ goes into the water; every amount is also written out as “from
            the air into the water” or “from the water to the air”. F<sub>out</sub> = ΔDIC − β·ΔTA (synthesis A2) is positive to the air and is
            labelled as such.
          </li>
          <li>
            <strong>The diagram.</strong> x = DIC, y = TA. Isolines are computed with the engine at the current water’s T, S and nutrients. The
            dashed line through the water has the pCO₂-neutral slope s = 1/β: a step that ends to the right of it raises pCO₂, to the left lowers
            it. The hollow point shows where the water would end after full equilibration with the air.
          </li>
          <li>
            <strong>What the numbers do not decide.</strong> Whether an offset is permanent, and additional to what would happen without the reef,
            is outside the chemistry: the tab states those conditions next to each offset. Results depend on the constants (Settings) and the lab
            atmosphere; confirm publication numbers with PyCO2SYS or seacarb.
          </li>
        </ul>
      </div>
    </details>
  );
}
