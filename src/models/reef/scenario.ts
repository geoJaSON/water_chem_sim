/**
 * Reef scenario: everything a reef-model run needs besides the engine constants and the atmosphere, as one
 * JSON-serialisable object (so it can be exported/imported and sent to the Web Worker unchanged).
 */
import type { GasTransferMethod } from '../../processes';
import type { AllometryId, ReefParam } from './params';

/** mechanistic: biology → fluxes (REEF_MODEL.md §3–4); core: measured accumulation B_inorg, B_org → fluxes (§2). */
export type ReefMode = 'mechanistic' | 'core';

/** Provenance of the planted shell (cultch) for the "cycle" view of shell dissolution (REEF_MODEL.md §3). */
export type CultchProvenance = 'imported' | 'reef-formed';

/** Provenance options of the inorganic C credited by the team algorithm (synthesis F21 a–d). */
export type TeamProvenance = 'reef-formed' | 'imported' | 'avoided-calcination' | 'authigenic';

/** Shell-to-carbon factor used for core inorganic C (synthesis H6; FOD p.3). */
export type ShellToCFactorId = 'fodrie' | 'whole-shell' | 'stoichiometric';

/** A series over the year: `days` = days since 1 Jan 00:00 (0 … 365.25), linear interpolation between samples. */
export interface SeriesSpec {
  days: number[];
  values: number[];
  source: string;
  /**
   * Outside the sampled span [first, last day]: 'periodic' (default) interpolates across the gap from the last sample
   * to the first sample of the next year (period 365.25 d); 'hold' keeps the last measured value until the first
   * sample of the next year (for data covering only part of the year, e.g. a 120-day experiment). Either way, months
   * whose time falls outside the span are flagged in ReefMonth.outsideData (not measured).
   */
  outside?: 'periodic' | 'hold';
}

export interface ReefSwitches {
  /** 'direct': G_ind given; 'allometry': G_ind = f_CaCO₃·f_allom·a·(H^b − (H − dH/dt)^b) */
  calcificationInput: 'direct' | 'allometry';
  /** shell mass–height allometry (also sets the live-shell stock) */
  allometry: AllometryId;
  /** 'k600': k₆₀₀ parameter (Schmidt-corrected); 'wind': U₁₀ with a parameterisation from src/processes/airsea */
  gasTransfer: { mode: 'k600' } | { mode: 'wind'; method: GasTransferMethod };
  cultchProvenance: CultchProvenance;
  /** stock-based view: include the team's credit for part of the elevated inorganic C (TW2; synthesis F21) */
  teamAlgorithm: boolean;
  teamProvenance: TeamProvenance;
  /** Fodrie-style view: ψ fixed at 0.6 (Fodrie) or the ψ computed at the equilibration state */
  psiFodrie: 'fixed' | 'computed';
  /** core mode: organic burial valued by avoided aerobic remineralisation of biodeposit-like matter (C:N_dep) or as CH₂O (Fodrie's TA-neutral 1:1) */
  coreOrganicVector: 'aerobic' | 'carbohydrate';
  shellToC: ShellToCFactorId;
}

export interface ReefScenario {
  id: string;
  label: string;
  description: string;
  mode: ReefMode;
  /** id of the recommended engine constant set (src/engine/presets.ts CONSTANT_PRESETS) */
  constantsPresetId: string;
  /** suggested atmosphere (the UI may use the app settings instead) */
  atmosphere: { xCO2: number; pressureAtm: number };
  params: ReefParam[];
  /** Gaussian-copula correlations between parameters (rho = id of the parameter holding the correlation) */
  correlations: { a: string; b: string; rho: string }[];
  switches: ReefSwitches;
  water: {
    temperature: { kind: 'cosine' } | ({ kind: 'series' } & SeriesSpec);
    salinity: { kind: 'param' } | ({ kind: 'series' } & SeriesSpec);
    /** in-situ ambient carbonate state (for τ_eq): pCO₂ offset from the atmosphere (param dpCO2_amb) or a fixed DIC */
    carbonate: { kind: 'pco2Offset' } | { kind: 'dic'; dic: number; source: string };
  };
  /** seasonal shape of calcification and macroalgal production: temperature weights or monthly weights (12) */
  season: { kind: 'temperature' } | { kind: 'weights'; weights: number[]; source: string };
  /**
   * Fraction of each month (12 values in [0, 1]) with oysters present (respiration, biodeposition, live-shell loss).
   * Default: present all year. Used for experiments shorter than a year (Chen mesocosms).
   */
  presence?: number[];
  /** parameters that do not apply to this scenario (excluded from sampling, sensitivity and the model; may be NaN) */
  inactive?: string[];
  /** core mode: which reefs feed the empirical bootstrap (B_inorg, B_org are 'empirical' params, group 'coreReef') */
  core?: { reefIds: string[]; analogue: string; source: string };
  /** box-model run: reef footprint ÷ receiving-box area (dilution of the reef fluxes in the box) */
  box: { areaFraction: number; note: string };
  /** MISSING inputs and extrapolations to display with every result */
  flags: string[];
  caveats: string[];
  sources: string[];
}

export const DEFAULT_SWITCHES: ReefSwitches = {
  calcificationInput: 'direct',
  allometry: 'tomasetti2023',
  gasTransfer: { mode: 'k600' },
  cultchProvenance: 'imported',
  teamAlgorithm: false,
  teamProvenance: 'reef-formed',
  psiFodrie: 'fixed',
  coreOrganicVector: 'aerobic',
  shellToC: 'fodrie',
};
