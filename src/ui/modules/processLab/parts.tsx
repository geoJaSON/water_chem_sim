/**
 * Small presentational pieces shared by the process-lab views: number formatting, exchange-direction wording,
 * instrument-style readouts, preset source and MISSING flags.
 */
import type { ReactNode } from 'react';
import { Explain } from '../../components';
import type { GlossaryEntry } from '../../glossary';
import { formatNumber } from '../../lib/format';
import type { WaterPreset } from './logic/presets';

export const f1 = (v: number | null | undefined) => formatNumber(v, { decimals: 1 });
export const f2 = (v: number | null | undefined) => formatNumber(v, { decimals: 2 });
export const f3 = (v: number | null | undefined) => formatNumber(v, { decimals: 3 });
export const f4 = (v: number | null | undefined) => formatNumber(v, { decimals: 4 });
export const sig = (v: number | null | undefined, n = 4) => formatNumber(v, { sig: n });

/** Signed value with an explicit plus sign (for changes). */
export function signed(v: number, decimals: number): string {
  if (!Number.isFinite(v)) return formatNumber(v);
  const s = formatNumber(v, { decimals });
  return v > 0 && !/^0\.?0*$/.test(s) ? `+${s}` : s;
}

/**
 * An air–sea amount in the app convention (+ = CO₂ into the water), written with its direction in words so that no
 * reader has to remember the sign convention.
 */
export function Exchange({ value, unit = 'µmol/kg', decimals = 2, strong }: { value: number; unit?: string; decimals?: number; strong?: boolean }) {
  if (!Number.isFinite(value)) return <span className="muted">—</span>;
  const mag = formatNumber(Math.abs(value), { decimals });
  const zero = Number(Math.abs(value).toFixed(decimals)) === 0;
  const num = strong ? <strong className="pl-num">{mag}</strong> : <span className="pl-num">{mag}</span>;
  if (zero)
    return (
      <span className="pl-exchange">
        {num} {unit} <span className="pl-dir">(no exchange)</span>
      </span>
    );
  return (
    <span className={`pl-exchange ${value > 0 ? 'is-uptake' : 'is-release'}`}>
      {num} {unit}{' '}
      <span className="pl-dir">{value > 0 ? 'from the air into the water' : 'from the water to the air'}</span>
    </span>
  );
}

/** One-word verdict for a committed exchange (+ into water). */
export function verdict(v: number, tolerance = 5e-3): 'sink' | 'source' | 'neutral' {
  if (!Number.isFinite(v) || Math.abs(v) <= tolerance) return 'neutral';
  return v > 0 ? 'sink' : 'source';
}

export function VerdictTag({ value, tolerance }: { value: number; tolerance?: number }) {
  const v = verdict(value, tolerance);
  const text = v === 'sink' ? 'net uptake from the air' : v === 'source' ? 'net release to the air' : 'about neutral';
  return <span className={`pl-tag pl-tag--${v}`}>{text}</span>;
}

export function Readout({ label, value, unit, sub, explain }: { label: ReactNode; value: ReactNode; unit?: string; sub?: ReactNode; explain?: GlossaryEntry }) {
  return (
    <div className="pl-readout">
      <div className="pl-readout__value">{value}</div>
      <div className="pl-readout__label">
        {label}
        {unit ? <span className="pl-readout__unit"> {unit}</span> : null}
        {explain ? <Explain entry={explain} /> : null}
      </div>
      {sub != null ? <div className="pl-readout__sub">{sub}</div> : null}
    </div>
  );
}

export function Flag({ kind, children }: { kind: 'missing' | 'assumed' | 'note'; children: ReactNode }) {
  const label = kind === 'missing' ? 'MISSING' : kind === 'assumed' ? 'ASSUMED' : 'NOTE';
  return (
    <li className={`pl-flag pl-flag--${kind}`}>
      <span className="pl-flag__kind">{label}</span>
      <span className="pl-flag__text">{children}</span>
    </li>
  );
}

/** Source line (synthesis section + paper) and the MISSING inputs / caveats of a preset. */
export function PresetSource({ preset, extraMissing = [] }: { preset: WaterPreset; extraMissing?: string[] }) {
  return (
    <div className="pl-source">
      <p className="pl-source__ref">
        <span className="pl-source__k">Source</span> {preset.source.paper}; synthesis {preset.source.synthesis}.
      </p>
      {preset.missing.length + preset.caveats.length + extraMissing.length > 0 ? (
        <ul className="pl-flags" aria-label="Missing inputs and caveats">
          {[...preset.missing, ...extraMissing].map((m) => (
            <Flag key={m} kind="missing">
              {m}
            </Flag>
          ))}
          {preset.caveats.map((c) => (
            <Flag key={c} kind="note">
              {c}
            </Flag>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Module-local definitions for the "?" affordance (the shared glossary is not edited). */
export const TERMS = {
  committed: {
    term: 'Committed exchange',
    definition:
      'CO₂ already exchanged with the air (realised) plus what the current water would exchange if it re-equilibrated with the lab atmosphere now, at its present temperature, at constant TA. Release happens over weeks to months and may occur downstream (synthesis B3, B6).',
    reference: 'docs/SCIENCE_SYNTHESIS.md B6 (ledger rows L3–L4); Halloran et al. (2025) Frontiers in Climate 7:1487138.',
  },
  fout: {
    term: 'F_out = ΔDIC − β·ΔTA',
    definition:
      'Linearised CO₂ released to the air (positive) or taken up (negative) per unit of a closed-system step once the water re-equilibrates, with β = (∂DIC/∂TA) at constant pCO₂ evaluated at the air-equilibrated state. Counts TA and DIC only; the exact engine value also includes nutrient acid–base effects and curvature.',
    reference: 'docs/SCIENCE_SYNTHESIS.md A2; Frankignoulle et al. (1994) Limnol. Oceanogr. 39:458–462; Humphreys et al. (2018) Mar. Chem. 199:1–11.',
  },
  neutral: {
    term: 'pCO₂-neutral slope s = 1/β',
    definition:
      'Slope dTA/dDIC of the pCO₂ isoline through a state. A step ending to the right of (below) the line raises pCO₂; to the left of (above) it lowers pCO₂. For committed exchange the slope at the air-equilibrated state applies.',
    reference: 'docs/SCIENCE_SYNTHESIS.md F2 (item 1); Humphreys et al. (2018) Mar. Chem. 199:1–11.',
  },
  stored: {
    term: 'Stored carbon',
    definition:
      'Carbon moved out of the water’s DIC into CaCO₃, organic matter or a captured gas stream (and reduced sulfur buried). These are stocks: storing carbon in shell is not the same as removing CO₂ from the atmosphere, which is booked separately.',
    reference: 'docs/SCIENCE_SYNTHESIS.md A3 rule 2, B6 row L1; F1.',
  },
  closedDeltaCO2: {
    term: 'Closed-system Δ[CO₂*] per CaCO₃',
    definition:
      'Rise of dissolved CO₂* per mol CaCO₃ precipitated before any gas exchange (Zeebe 2012 p.146 gives ≈0.03 at his reference state). It is not the CO₂ released to the air, which is ψ once the water re-equilibrates.',
    reference: 'Zeebe (2012) Annu. Rev. Earth Planet. Sci. 40:141–165, p.146; docs/SCIENCE_SYNTHESIS.md E12 and claim F3 (table F1).',
  },
} satisfies Record<string, GlossaryEntry>;
