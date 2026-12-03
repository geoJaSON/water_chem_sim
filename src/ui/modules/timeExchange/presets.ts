/**
 * Scenario presets for the Time & exchange tab. Each preset documents every input with its source and provenance tag
 * (docs/SCIENCE_SYNTHESIS.md §0.2: P printed, D derived from printed values, F read from a figure, A assumption,
 * MISSING not in the corpus — a placeholder the user must set) and lists its MISSING inputs as visible flags.
 *
 * Derived inputs are computed here from the printed values (never typed in as results): e.g. the areal calcification
 * rate from kg CaCO₃ m⁻² yr⁻¹, a depth from ind m⁻² ÷ ind m⁻³, an e-folding time from a half-exchange time, and the
 * hydroxide or DIC removal that brings L4 water to pH 9.5 (engine, with the active constants).
 */
import { solve, type EngineOptions } from '../../../engine';
import { fastChemistry, makeWaterState } from '../../../processes';
import { formatNumber } from '../../lib/format';
import { constantForm, forcingForm } from './forcingForm';
import { BLANK_SCENARIO, newProcess, structuredCloneScenario, type ProcessForm, type ScenarioForm } from './model';
import { DEFAULT_WATER, findWaterPreset, inputNumber, waterFromPreset, type WaterForm } from './waterForm';

export type ProvenanceTag = 'P' | 'D' | 'F' | 'A' | 'MISSING';

export const TAG_LABEL: Record<ProvenanceTag, string> = {
  P: 'printed in the source',
  D: 'derived from printed values',
  F: 'read from a figure (approximate)',
  A: 'assumption',
  MISSING: 'not in the corpus: placeholder, set it yourself',
};

export interface ProvenanceItem {
  input: string;
  value: string;
  tag: ProvenanceTag;
  source: string;
  note?: string;
  /** part of the scenario this item describes (to flag later edits) */
  pick?: (f: ScenarioForm) => unknown;
}

export interface PresetContext {
  options: EngineOptions;
}

export interface PresetBuild {
  form: ScenarioForm;
  provenance: ProvenanceItem[];
  /** derivations shown with the preset */
  derivations: string[];
  /** problems computing derived inputs (the preset still loads) */
  problems: string[];
}

export interface ScenarioPreset {
  id: string;
  title: string;
  /** what the preset demonstrates (one sentence) */
  purpose: string;
  /** synthesis sections */
  synthesis: string;
  /** papers with pages */
  sources: string[];
  /** constant set the source used (src/engine/presets.ts id) */
  constantsPresetId: string;
  /** MISSING inputs, shown as flags */
  missing: string[];
  caveats: string[];
  /** also run the flushing comparison after loading */
  sweep?: boolean;
  build(ctx: PresetContext): PresetBuild;
}

/** Molar mass of CaCO₃ from IUPAC conventional atomic weights (Ca 40.078, C 12.011, O 15.999), g mol⁻¹. */
export const M_CACO3 = 40.078 + 12.011 + 3 * 15.999;

const DAYS_PER_YEAR = 365.25;

/** kg CaCO₃ m⁻² yr⁻¹ → mmol CaCO₃ m⁻² d⁻¹. */
export function kgPerYearToMmolPerDay(kgPerM2PerYear: number): number {
  return ((kgPerM2PerYear * 1000) / M_CACO3 / DAYS_PER_YEAR) * 1000;
}

/** individuals m⁻² × g CaCO₃ per individual over `days` → mmol CaCO₃ m⁻² d⁻¹. */
export function perCapitaToMmolPerDay(individualsPerM2: number, gramsPerIndividual: number, days: number): number {
  return ((individualsPerM2 * gramsPerIndividual) / M_CACO3 / days) * 1000;
}

/** e-folding time from a half-exchange (half-life) time. */
export function eFoldingFromHalfTime(halfTime: number): number {
  return halfTime / Math.LN2;
}

const fmt = (x: number, sig = 4) => formatNumber(x, { sig });

function water(id: string, patch: Partial<WaterForm> = {}): WaterForm {
  const p = findWaterPreset(id);
  const base = p ? waterFromPreset(p, DEFAULT_WATER) : DEFAULT_WATER;
  return { ...base, ...patch, values: { ...base.values, ...(patch.values ?? {}) } };
}

function scenario(patch: Partial<ScenarioForm>): ScenarioForm {
  return { ...structuredCloneScenario(BLANK_SCENARIO), ...patch };
}

/** A pulse delivering `extent` (µmol/kg) over `duration` days from day `start`. */
function pulseProcess(uid: string, processId: ProcessForm['processId'], extent: number, start: number, duration: number, label: string): ProcessForm {
  return newProcess(processId, {
    uid,
    label,
    unit: 'umol/kg/d',
    rate: forcingForm({ kind: 'pulse', value: inputNumber(extent / duration), start: String(start), duration: String(duration) }),
  });
}

const O2_ITEM: ProvenanceItem = {
  input: 'Dissolved O₂',
  value: 'saturation (Garcia & Gordon 1992)',
  tag: 'A',
  source: 'not given; only matters for O₂-consuming processes',
  pick: (f) => [f.initial.oxygenMode, f.initial.oxygen],
};

const W14_ITEM: ProvenanceItem = {
  input: 'Gas-transfer parameterisation',
  value: 'Wanninkhof (2014)',
  tag: 'A',
  source: 'synthesis B1 (named by HE24; coefficients from the primary paper)',
  pick: (f) => f.gas,
};

// ---------------------------------------------------------------------------------------------------------------
// D4 / B5: calcification pulse in Pernet water
// ---------------------------------------------------------------------------------------------------------------

const PERNET_SOURCES = ['Pernet et al. 2025, Rev. Aquaculture 17:e12954, App. A (PER p.12): 15 °C, S 35, TA 2300, DIC 2080 µmol kg⁻¹, air 397 µatm, 100 µmol kg⁻¹ CaCO₃ step'];
const PULSE_EXTENT = 100; // µmol kg⁻¹ CaCO₃ (PER p.12)
const PULSE_START = 1;
const PULSE_DURATION = 0.1;

function pernetPulse(closed: boolean): PresetBuild {
  const form = scenario({
    name: closed ? 'Calcification pulse, closed 2 m column (Pernet water)' : 'Calcification pulse, flushed 2 m column (Pernet water)',
    depth: '2',
    area: '1',
    closed,
    residenceTime: '7',
    duration: '120',
    outputStep: '0.25',
    initial: water('pernet2025'),
    inflowMode: 'initial',
    atmosphere: { mode: 'pCO2', xCO2: '425', pCO2: '397', pressureAtm: '1' },
    wind: constantForm(5),
    temperatureMode: 'water',
    salinityMode: 'flushing',
    processes: [pulseProcess('pulse1', 'caco3_precipitation', PULSE_EXTENT, PULSE_START, PULSE_DURATION, 'Calcification pulse')],
    receiving: { ...BLANK_SCENARIO.receiving, enabled: true, depth: '20', windSpeed: '7', timeAtSurface: '90', infinite: false },
    sweep: '1, 7, 30, 90',
  });
  const provenance: ProvenanceItem[] = [
    { input: 'Water (TA, DIC, T, S)', value: 'TA 2300, DIC 2080 µmol kg⁻¹, 15 °C, S 35', tag: 'P', source: 'PER p.12 (synthesis D4)', pick: (f) => f.initial },
    { input: 'Air pCO₂', value: '397 µatm at the sea surface', tag: 'P', source: 'PER p.12; PER does not say how it converted xCO₂ (synthesis C1)', pick: (f) => f.atmosphere },
    {
      input: 'Calcification',
      value: `${PULSE_EXTENT} µmol kg⁻¹ CaCO₃, delivered from day ${PULSE_START} over ${PULSE_DURATION} d`,
      tag: 'P',
      source: 'PER p.12 (the 100 µmol kg⁻¹ step); timing is an assumption [A]',
      pick: (f) => f.processes,
    },
    { input: 'Depth', value: '2 m', tag: 'A', source: 'the synthesis worked examples use a 2 m column (B3, B5)', pick: (f) => f.depth },
    { input: 'Wind speed', value: '5 m s⁻¹ (placeholder)', tag: 'MISSING', source: 'PER gives only closed and open end-states, no kinetics', pick: (f) => f.wind },
    W14_ITEM,
    O2_ITEM,
    { input: 'Nutrients', value: '0', tag: 'A', source: 'not stated by PER', pick: (f) => [f.initial.phosphate, f.initial.silicate, f.initial.ammonium] },
  ];
  if (!closed) {
    provenance.push(
      { input: 'Residence times compared', value: '1, 7, 30, 90 d (single run: 7 d)', tag: 'A', source: 'the τ_res values of the synthesis B5 table', pick: (f) => [f.residenceTime, f.sweep] },
      { input: 'Inflow water', value: 'same as the initial water', tag: 'A', source: 'unperturbed ambient water', pick: (f) => f.inflowMode },
      {
        input: 'Receiving water',
        value: '20 m deep, U₁₀ 7 m s⁻¹, 90 d at the surface (placeholders)',
        tag: 'MISSING',
        source: 'Halloran et al. 2025: removal typically takes several months while the water travels far (HAL p.5)',
        pick: (f) => f.receiving,
      },
    );
  }
  return {
    form,
    provenance,
    derivations: [
      `Pulse rate = ${PULSE_EXTENT} µmol kg⁻¹ ÷ ${PULSE_DURATION} d = ${fmt(PULSE_EXTENT / PULSE_DURATION)} µmol kg⁻¹ d⁻¹.`,
      'Air given as pCO₂: the tab converts it to a dry-air xCO₂ with the engine’s water-vapour pressure at the box’s starting T and S.',
    ],
    problems: [],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D1: Shinnecock-like lagoon in summer (box = water over a reef footprint; receiving water = the lagoon)
// ---------------------------------------------------------------------------------------------------------------

const T23_SR1_KG = 22.2; // kg CaCO₃ m⁻² yr⁻¹, SR1 areal gross calcification (T23 p.6)
const T23_CONTACT_HOURS = 1.15; // h, middle of the 1.1–1.2 h implied by the mean T23 anomaly (synthesis C1, B2)
/**
 * Contact times at which the constant SR1 rate over 2 m stays chemically consistent with the preset's water and
 * constants (box model, tests/ui.timeExchange.presets.test.ts): Ω_aragonite of the run water falls below 1 beyond
 * τ_res ≈ 0.135 d and its TA below 0 beyond ≈ 3.5 d.
 */
const T23_SWEEP = '0.02, 0.05, 0.1';

function shinnecock(): PresetBuild {
  const rate = kgPerYearToMmolPerDay(T23_SR1_KG);
  const contact = T23_CONTACT_HOURS / 24;
  const form = scenario({
    name: 'Shinnecock-like lagoon, summer: water over a reef footprint',
    depth: '2',
    area: '50',
    closed: false,
    residenceTime: inputNumber(contact),
    duration: '90',
    outputStep: '0.25',
    initial: water('t23_sc_mean'),
    inflowMode: 'initial',
    atmosphere: { mode: 'pCO2', xCO2: '425', pCO2: '420', pressureAtm: '1' },
    wind: constantForm(4),
    temperatureMode: 'water',
    salinityMode: 'flushing',
    processes: [
      newProcess('caco3_precipitation', {
        uid: 'reef1',
        label: 'Reef calcification (SR1 annual mean)',
        unit: 'mmol/m2/d',
        rate: constantForm(inputNumber(rate)),
      }),
    ],
    receiving: { ...BLANK_SCENARIO.receiving, enabled: true, depth: '2', windSpeed: '4', timeAtSurface: '', infinite: true, background: 'inSitu' },
    sweep: T23_SWEEP,
  });
  return {
    form,
    provenance: [
      {
        input: 'Water (TA, DIC, T, S)',
        value: 'mean of the 9 SC samples',
        tag: 'D',
        source: 'T23 Table 5 p.11 (synthesis D1; ext:tomasetti A3.5)',
        pick: (f) => f.initial,
      },
      { input: 'Depth', value: '2 m', tag: 'P', source: 'T23 p.3 (about 2 m); reef columns were shallower at sampling (CRIT G1-1)', pick: (f) => f.depth },
      { input: 'Area', value: '50 m² (one 5 × 10 m reef footprint)', tag: 'P', source: 'T23 p.3; only scales whole-box totals', pick: (f) => f.area },
      {
        input: 'Calcification',
        value: `${fmt(rate)} mmol m⁻² d⁻¹ (SR1 ${T23_SR1_KG} kg CaCO₃ m⁻² yr⁻¹, constant)`,
        tag: 'D',
        source: 'T23 p.6 (areal gross calcification per m² of reef); f_live and the summer multiplier are MISSING (synthesis C1, C2)',
        pick: (f) => f.processes,
      },
      {
        input: 'Residence time over the reef',
        value: `${T23_CONTACT_HOURS} h (placeholder)`,
        tag: 'MISSING',
        source: 'no currents or residence measured; 1.1–1.2 h is the contact time that would explain the mean T23 anomaly (ext:tomasetti A6 M3.3 [D]), a diagnostic not a measurement',
        pick: (f) => f.residenceTime,
      },
      {
        input: 'Residence times compared',
        value: `${T23_SWEEP} d`,
        tag: 'A',
        source:
          'brackets the 1.1–1.2 h contact time (0.046–0.05 d). With the constant SR1 rate over 2 m the run water falls below Ω_aragonite = 1 beyond about 0.135 d and below TA = 0 beyond about 3.5 d (this model, the preset’s constants), so longer contact times are not compared',
        pick: (f) => f.sweep,
      },
      { input: 'Inflow water', value: 'same as the initial water (ambient SC water)', tag: 'A', source: 'synthesis D1', pick: (f) => f.inflowMode },
      { input: 'Air pCO₂', value: '420 µatm', tag: 'A', source: 'illustration value of the synthesis (C1, ext:tomasetti A6)', pick: (f) => f.atmosphere },
      { input: 'Wind speed', value: '4 m s⁻¹ (placeholder)', tag: 'MISSING', source: 'not reported (synthesis C1, H-B 2)', pick: (f) => f.wind },
      { ...W14_ITEM, note: 'k is MISSING; the critique assumed 2–5 cm h⁻¹ (CRIT G5b-5)' },
      { input: 'Temperature', value: 'SC summer mean, constant', tag: 'D', source: 'T23 Table 5; no annual cycle in the corpus', pick: (f) => [f.temperatureMode, f.initial.temperature] },
      {
        input: 'Receiving water (the lagoon)',
        value: '2 m deep, U₁₀ 4 m s⁻¹, stays at the surface',
        tag: 'MISSING',
        source: 'bay flushing and wind not reported (synthesis C1); no subduction in a shallow lagoon (synthesis B6 L6 default)',
        pick: (f) => [f.receiving.enabled, f.receiving.depth, f.receiving.windSpeed, f.receiving.infinite, f.receiving.timeAtSurface, f.receiving.gasMode, f.receiving.gas],
      },
      {
        input: 'Receiving-water background (for its τ_eq)',
        value: 'the counterfactual water in situ (≈1060 µatm, the SC mean)',
        tag: 'A',
        source:
          'the SC samples are biased to night and dawn (synthesis D1), so the in-situ pCO₂ may overstate the lagoon’s mean. In situ τ_eq ≈ 7.6 d; with the same water at air equilibrium ≈ 26 d. Seen by the air: 35 % vs 13 % at 1 week, 75 % vs 41 % at 30 days (this model, preset as loaded). Exports are valued at air equilibrium either way; the committed exchange is the same',
        pick: (f) => f.receiving.background,
      },
      O2_ITEM,
    ],
    derivations: [
      `Calcification: ${T23_SR1_KG} kg m⁻² yr⁻¹ × 1000 ÷ ${fmt(M_CACO3, 6)} g mol⁻¹ ÷ ${DAYS_PER_YEAR} d = ${fmt(rate)} mmol CaCO₃ m⁻² d⁻¹.`,
      `Residence: ${T23_CONTACT_HOURS} h = ${fmt(contact)} d.`,
    ],
    problems: [],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D3: Chen et al. 2025 mesocosm, closed
// ---------------------------------------------------------------------------------------------------------------

const CHEN_DAYS = [0, 20, 40, 60, 80, 100, 120];
const CHEN_T = [25.9, 26.0, 29.2, 27.9, 24.8, 23.3, 20.6]; // °C [F] CHEN Fig. 1A
const CHEN_TA_END_CONTROL = 2755; // µmol kg⁻¹ [F]
const CHEN_TA_END_OY2 = 2520; // µmol kg⁻¹ [F] (Oy2.0)
const CHEN_SHELL_TA_DROP_OY2 = 559.2; // µmol L⁻¹ implied by shell growth, Oy2.0 (synthesis E20 [D; C])

function chen(): PresetBuild {
  const dTA = CHEN_TA_END_CONTROL - CHEN_TA_END_OY2;
  const rate = dTA / 2 / 120;
  const form = scenario({
    name: 'Chen et al. 2025 mesocosm (Oy2.0), closed',
    depth: '1.5',
    area: '100',
    closed: true,
    duration: '120',
    outputStep: '0.5',
    initial: water('chen2025'),
    atmosphere: { mode: 'pCO2', xCO2: '425', pCO2: '420', pressureAtm: '1' },
    wind: constantForm(3),
    temperatureMode: 'forcing',
    temperature: forcingForm({
      kind: 'series',
      series: CHEN_DAYS.map((d, i) => `${d} ${CHEN_T[i]}`).join('\n'),
      interpolation: 'linear',
      outside: 'hold',
    }),
    salinityMode: 'flushing',
    processes: [
      newProcess('caco3_precipitation', {
        uid: 'chen1',
        label: 'Net calcification (Oy2.0, from the TA difference)',
        unit: 'umol/kg/d',
        rate: constantForm(inputNumber(rate)),
      }),
    ],
  });
  return {
    form,
    provenance: [
      { input: 'Water (TA, DIC)', value: 'TA 2750, DIC 2455 µmol kg⁻¹', tag: 'P', source: 'CHEN p.2 (synthesis D3)', pick: (f) => [f.initial.values, f.initial.pair] },
      { input: 'Initial T and S', value: '25.9 °C, S 29.0', tag: 'F', source: 'CHEN Fig. 1A', pick: (f) => [f.initial.temperature, f.initial.salinity] },
      { input: 'Geometry', value: '10 × 10 × 1.5 m, closed (top-ups only)', tag: 'P', source: 'CHEN p.6–7', pick: (f) => [f.depth, f.area, f.closed] },
      { input: 'Temperature path', value: CHEN_T.join(', ') + ' °C every 20 d', tag: 'F', source: 'CHEN Fig. 1A (synthesis D3)', pick: (f) => f.temperature },
      {
        input: 'Salinity',
        value: 'constant 29.0 (the 29.0–30.7 path is not applied)',
        tag: 'A',
        source: 'the control TA (≈2750 → 2755 [F]) did not scale with S, so the S path is not treated as evaporation here',
        pick: (f) => [f.salinityMode, f.salinity],
      },
      {
        input: 'Net calcification',
        value: `${fmt(rate)} µmol kg⁻¹ d⁻¹ (constant)`,
        tag: 'D',
        source: `end TA ≈${CHEN_TA_END_CONTROL} (control) vs ≈${CHEN_TA_END_OY2} (Oy2.0) [F] (synthesis D3, E20), all attributed to CaCO₃`,
        pick: (f) => f.processes,
      },
      { input: 'Air pCO₂', value: '420 µatm', tag: 'A', source: 'not stated by CHEN; synthesis ψ illustrations use 420 µatm (D3)', pick: (f) => f.atmosphere },
      { input: 'Wind speed', value: '3 m s⁻¹ (placeholder)', tag: 'MISSING', source: 'not reported (mesocosms inside a pond)', pick: (f) => f.wind },
      W14_ITEM,
      O2_ITEM,
    ],
    derivations: [
      `Net calcification = (${CHEN_TA_END_CONTROL} − ${CHEN_TA_END_OY2}) µmol kg⁻¹ ÷ 2 ÷ 120 d = ${fmt(rate)} µmol kg⁻¹ d⁻¹.`,
      `Alternative (sensitivity): shell growth implies a TA drop of ${CHEN_SHELL_TA_DROP_OY2} µmol L⁻¹ for Oy2.0 (synthesis E20 [D; C]), ${fmt(CHEN_SHELL_TA_DROP_OY2 / dTA, 2)}× the observed difference: the TA budget does not close (D3).`,
    ],
    problems: [],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D9: Sanggou Bay-like (raft-cultured oysters) and Zhangzidao-like (bottom-sown Japanese scallops) farms, CHEN p.6
// ---------------------------------------------------------------------------------------------------------------

const G_IND_RANGE: [number, number] = [15.1, 23.7]; // g CaCO₃ per oyster per 120 d, C. gigas (synthesis C2 [D from CHEN Table 1])

function farm(kind: 'sanggou' | 'zhangzidao'): PresetBuild {
  const oyster = kind === 'sanggou';
  const perM2 = oyster ? 59 : 9.6;
  const perM3 = oyster ? 3.9 : 0.63;
  const depth = perM2 / perM3;
  const residence = oyster ? eFoldingFromHalfTime(33) : 8.45;
  const g = (G_IND_RANGE[0] + G_IND_RANGE[1]) / 2;
  const rate = perCapitaToMmolPerDay(perM2, g, 120);
  const name = oyster ? 'Sanggou Bay-like farm' : 'Zhangzidao-like scallop farm';
  const form = scenario({
    name,
    depth: inputNumber(depth),
    area: '1',
    closed: false,
    residenceTime: inputNumber(residence),
    duration: '120',
    outputStep: '0.5',
    initial: water('chen2025', { equilibrate: true }),
    inflowMode: 'initial',
    atmosphere: { mode: 'pCO2', xCO2: '425', pCO2: '420', pressureAtm: '1' },
    wind: constantForm(6),
    temperatureMode: 'water',
    salinityMode: 'flushing',
    processes: [
      newProcess('caco3_precipitation', {
        uid: `${kind}1`,
        label: oyster ? `Oyster calcification (${perM2} ind m⁻²)` : `Scallop calcification (${perM2} ind m⁻², placeholder per-individual rate)`,
        unit: 'mmol/m2/d',
        rate: constantForm(inputNumber(rate)),
      }),
    ],
    receiving: { ...BLANK_SCENARIO.receiving, enabled: true, depth: '20', windSpeed: '7', timeAtSurface: '90', infinite: false },
    sweep: [1, 7, 30, residence, 90].map((x) => String(Number(x.toPrecision(4)))).join(', '),
  });
  return {
    form,
    provenance: [
      {
        input: oyster ? 'Oyster density (raft culture)' : 'Scallop density (bottom-sown Patinopecten yessoensis)',
        value: `${perM2} ind m⁻² (${perM3} ind m⁻³)`,
        tag: 'P',
        source: 'CHEN p.6 (synthesis D9)',
        pick: (f) => f.processes,
      },
      { input: 'Depth', value: `${fmt(depth)} m = ${perM2} ÷ ${perM3}`, tag: 'D', source: 'synthesis D9', pick: (f) => f.depth },
      {
        input: 'Residence time',
        value: oyster ? `${fmt(residence)} d (e-folding of a 33 d half-exchange)` : '8.45 d (flushing time)',
        tag: oyster ? 'D' : 'P',
        source: 'CHEN p.6 (synthesis D9, C1)',
        pick: (f) => f.residenceTime,
      },
      oyster
        ? {
            input: 'Calcification per oyster',
            value: `${fmt(g)} g CaCO₃ per 120 d (midpoint of ${G_IND_RANGE[0]}–${G_IND_RANGE[1]})`,
            tag: 'A',
            source: 'C. gigas in Chen’s fertilised mesocosms (synthesis C2 [D from CHEN Table 1]); growth in the open bay is MISSING',
            pick: (f) => f.processes,
          }
        : {
            input: 'Calcification per scallop',
            value: `${fmt(g)} g CaCO₃ per 120 d: the C. gigas (oyster) value, used only as a placeholder`,
            tag: 'MISSING',
            source: 'no P. yessoensis shell growth in the corpus; synthesis C2 is C. gigas in Chen’s mesocosms (genus, culture method and shell mass differ)',
            pick: (f) => f.processes,
          },
      {
        input: 'Water chemistry',
        value: 'Chen mesocosm TA and S at 25.9 °C, DIC at air equilibrium (analogue)',
        tag: 'MISSING',
        source: 'no water chemistry for either bay in the corpus',
        pick: (f) => f.initial,
      },
      { input: 'Air pCO₂', value: '420 µatm', tag: 'A', source: 'synthesis illustration value', pick: (f) => f.atmosphere },
      { input: 'Wind speed', value: '6 m s⁻¹ (placeholder)', tag: 'MISSING', source: 'not in the corpus', pick: (f) => f.wind },
      W14_ITEM,
      {
        input: 'Receiving water',
        value: '20 m deep, U₁₀ 7 m s⁻¹, 90 d at the surface (placeholders)',
        tag: 'MISSING',
        source: 'not in the corpus',
        pick: (f) => f.receiving,
      },
      O2_ITEM,
    ],
    derivations: [
      `Calcification = ${perM2} ind m⁻² × ${fmt(g)} g ÷ ${fmt(M_CACO3, 6)} g mol⁻¹ ÷ 120 d = ${fmt(rate)} mmol CaCO₃ m⁻² d⁻¹ (per m² of farm, over ${fmt(depth)} m)${oyster ? '' : '; the per-individual value is the C. gigas placeholder, not a scallop rate'}.`,
      oyster ? `Residence = 33 d ÷ ln 2 = ${fmt(residence)} d.` : 'Residence = the printed 8.45 d flushing time, used as an e-folding time.',
    ],
    problems: [],
  };
}

// ---------------------------------------------------------------------------------------------------------------
// D5: OAE and DOCCS releases to pH 9.5 in L4 water (Halloran et al. 2025 Fig. 2 stand-in)
// ---------------------------------------------------------------------------------------------------------------

const RELEASE_PH = 9.5;
const RELEASE_START = 1;
const RELEASE_DURATION = 0.05;

function release(kind: 'oae' | 'doccs', ctx: PresetContext): PresetBuild {
  const l4 = findWaterPreset('hooper_l4')!;
  const problems: string[] = [];
  const opts: EngineOptions = { ...ctx.options, pHScale: 'total' };
  const cond = { temperature: l4.temperature, salinity: l4.salinity, pressure: 0 };
  let extent = Number.NaN;
  let pCO2 = Number.NaN;
  try {
    pCO2 = fastChemistry(
      makeWaterState({ temperature: l4.temperature, salinity: l4.salinity, alkalinity: l4.alkalinity, dic: l4.dic }),
      ctx.options,
    ).pCO2;
    if (kind === 'oae') {
      const ta = solve({ ...cond, par1: { type: 'pH', value: RELEASE_PH }, par2: { type: 'dic', value: l4.dic } }, opts).input.alkalinity;
      extent = ta - l4.alkalinity;
    } else {
      const dic = solve({ ...cond, par1: { type: 'pH', value: RELEASE_PH }, par2: { type: 'alkalinity', value: l4.alkalinity } }, opts).input.dic;
      extent = l4.dic - dic;
    }
  } catch (e) {
    problems.push(`Could not compute the pH ${RELEASE_PH} release with the active constants: ${e instanceof Error ? e.message : String(e)}`);
  }
  const processId = kind === 'oae' ? 'naoh_addition' : 'dic_removal';
  const label = kind === 'oae' ? `NaOH to pH ${RELEASE_PH}` : `DOCCS DIC removal to pH ${RELEASE_PH}`;
  const form = scenario({
    name: kind === 'oae' ? `OAE (hydroxide) release to pH ${RELEASE_PH}, L4 water` : `DOCCS release to pH ${RELEASE_PH}, L4 water`,
    depth: '10',
    area: '1',
    closed: false,
    residenceTime: '30',
    duration: '365',
    outputStep: '1',
    initial: water('hooper_l4'),
    inflowMode: 'initial',
    atmosphere: { mode: 'pCO2', xCO2: '425', pCO2: Number.isFinite(pCO2) ? inputNumber(pCO2) : '347', pressureAtm: '1' },
    wind: constantForm(7),
    temperatureMode: 'water',
    salinityMode: 'flushing',
    processes: [pulseProcess(`${kind}1`, processId, Number.isFinite(extent) ? extent : 0, RELEASE_START, RELEASE_DURATION, label)],
    receiving: { ...BLANK_SCENARIO.receiving, enabled: true, depth: '50', windSpeed: '7', timeAtSurface: '180', infinite: false },
    sweep: '7, 30, 90, 365',
  });
  const what = kind === 'oae' ? 'hydroxide added' : 'DIC removed';
  return {
    form,
    provenance: [
      { input: 'Water (TA, DIC, T, S)', value: 'L4 annual mean: TA 2325.17, DIC 2095.78, 12.53 °C, S 35.03', tag: 'P', source: 'HOO p.4 Table 1 (synthesis D5)', pick: (f) => f.initial },
      {
        input: `Release (${what})`,
        value: Number.isFinite(extent) ? `${fmt(extent)} µmol kg⁻¹, from day ${RELEASE_START} over ${RELEASE_DURATION} d` : 'not computed',
        tag: 'D',
        source: `brings L4 water to pH ${RELEASE_PH} (total scale) with the active constants; Halloran’s own inputs are unstated, L4 is the stand-in (ext:cdr_mrv A3b; synthesis E10)`,
        pick: (f) => f.processes,
      },
      {
        input: 'Air pCO₂',
        value: Number.isFinite(pCO2) ? `${fmt(pCO2)} µatm = the L4 water’s own pCO₂` : 'not computed',
        tag: 'D',
        source: 'Halloran’s Fig. 2 re-equilibrates to the inflow pCO₂ (synthesis E10); the counterfactual starts at equilibrium',
        pick: (f) => f.atmosphere,
      },
      { input: 'Box depth and residence', value: '10 m, 30 d (placeholders)', tag: 'MISSING', source: 'release geometry and dilution not specified (HAL is conceptual)', pick: (f) => [f.depth, f.residenceTime] },
      { input: 'Wind speed', value: '7 m s⁻¹ (placeholder)', tag: 'MISSING', source: 'not in the corpus', pick: (f) => f.wind },
      W14_ITEM,
      {
        input: 'Receiving water',
        value: '50 m deep, U₁₀ 7 m s⁻¹, 180 d at the surface (placeholders)',
        tag: 'MISSING',
        source: 'removal takes several months (HAL p.5), months to years (HOO p.2)',
        pick: (f) => f.receiving,
      },
      O2_ITEM,
    ],
    derivations: [
      kind === 'oae'
        ? `ΔTA = TA(pH ${RELEASE_PH}, DIC 2095.78) − 2325.17 = ${fmt(extent)} µmol kg⁻¹ (engine, active constants on the total scale).`
        : `ΔDIC = 2095.78 − DIC(pH ${RELEASE_PH}, TA 2325.17) = ${fmt(extent)} µmol kg⁻¹ (engine, active constants on the total scale).`,
      `Delivered as ${fmt(extent / RELEASE_DURATION)} µmol kg⁻¹ d⁻¹ for ${RELEASE_DURATION} d: the whole box is treated (a stand-in for Halloran’s per-kg equilibration, not a plume).`,
    ],
    problems,
  };
}

// ---------------------------------------------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------------------------------------------

export const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'pulse_closed',
    title: 'Calcification pulse, closed 2 m column (Pernet water)',
    purpose: 'pCO₂ rises at once; the CO₂ is released to the air only as gas exchange proceeds, over weeks (ψ·G in total).',
    synthesis: 'Synthesis D4, B3, B5; claim F5',
    sources: PERNET_SOURCES,
    constantsPresetId: 'seacarb_default',
    missing: ['Wind speed and gas-transfer velocity (PER gives end-states only)'],
    caveats: ['The pulse is short compared with τ_eq; real calcification is spread over a growing season (WAL p.898; T23 p.13).'],
    build: () => pernetPulse(true),
  },
  {
    id: 'pulse_flushing',
    title: 'Same pulse with flushing: τ_res 1, 7, 30, 90 d (B5 table)',
    purpose: 'How the committed exchange splits between local release and export when the box is flushed; compared with τ_res/(τ_res + τ_eq).',
    synthesis: 'Synthesis B5 (table), B6, D4; claims F5, F20',
    sources: [...PERNET_SOURCES, 'Halloran et al. 2025, Frontiers in Climate 7:1487138 (HAL p.5, p.7)'],
    constantsPresetId: 'seacarb_default',
    missing: ['Wind speed and gas-transfer velocity', 'Receiving water: depth, wind, time at the surface before subduction'],
    caveats: [
      'The B5 table uses τ_eq = 20 and 50 d as examples; here τ_eq is computed for this water, depth and wind.',
      'A 100 µmol kg⁻¹ pulse raises pCO₂ strongly (397 → 638 µatm closed-system in PER Table A1), so τ_eq is shorter while the anomaly is large: the modelled split can differ from the linear expectation.',
    ],
    sweep: true,
    build: () => pernetPulse(false),
  },
  {
    id: 'shinnecock_summer',
    title: 'Shinnecock-like lagoon, summer (Tomasetti et al. 2023)',
    purpose:
      'Water passing over a reef footprint carries almost all of the calcification ψ away before it equilibrates; the lagoon water was already a CO₂ source, so only the incremental flux is attributable.',
    synthesis: 'Synthesis D1, C1, B2, B6 (L8); claims F16, F20',
    sources: [
      'Tomasetti et al. 2023, Global Change Biology 29:6572–6590: site p.3, Table 5 p.11, calcification p.6 (T23)',
      'Team critique of T23 (CRIT G4-1, G5b-5)',
    ],
    constantsPresetId: 'tomasetti2023',
    missing: [
      'Residence time over the reef (currents not measured)',
      'Bay flushing time',
      'Wind speed and gas-transfer velocity k',
      'Fraction of the footprint with live oysters (f_live) and the summer calcification multiplier',
      'Respiration, macroalgae, sediment fluxes and nutrients',
    ],
    caveats: [
      'Samples are biased to night/dawn and to summer: anomalies must not be annualised (synthesis D1).',
      'The reef effect is not partitioned among oysters, macroalgae, sediment and structure (CRIT L851).',
      'Every SC sample had pCO₂ ≥ 445 µatm: the counterfactual twin is itself a CO₂ source; read the attributable (run − twin) flux (synthesis B6 L8).',
      'Because that background is not at air equilibrium, the local share differs from τ_res/(τ_res + τ_eq) by ψ_in/ψ_eq ≈ 1.22 (synthesis B4), and the receiving water’s τ_eq depends on whether its in-situ pCO₂ or air equilibrium is used (see the provenance).',
      'The constant SR1 rate over 2 m is chemically consistent only for contact times up to about 0.1 d (Ω_aragonite < 1 beyond ≈0.135 d, TA < 0 beyond ≈3.5 d); longer residence times need a footprint-averaged rate, so the comparison list stops at 0.1 d.',
    ],
    build: () => shinnecock(),
  },
  {
    id: 'chen_mesocosm',
    title: 'Chen et al. 2025 mesocosm, closed (Oy2.0)',
    purpose: 'In a closed mesocosm all of the committed exchange is eventually realised locally; the time course follows τ_eq and the temperature path.',
    synthesis: 'Synthesis D3, E20, E26; claim F17',
    sources: ['Chen et al. 2025, PNAS 122:e2504004122: water p.2, design p.6–7, Fig. 1A, Fig. 1G (CHEN)'],
    constantsPresetId: 'seacarb_default',
    missing: [
      'Wind speed and gas-transfer velocity',
      'Atmospheric CO₂',
      'Fertiliser additions (NH₄Cl, KH₂PO₄ every 20 d) and production: not modelled (no registry process for salt additions)',
      'Sediment exchange (bottoms may be open) and O₂',
    ],
    caveats: [
      'Chen measured stronger CO₂ influx in the oyster treatments than in the control (about −13 to −14 vs −9 mmol m⁻² d⁻¹ in Chen’s sign, i.e. into the water; Fig. 1G [F]). Calcification alone (this preset) releases CO₂; any difference must come from processes not included here.',
      'TA budget does not close (shell growth vs observed TA); no CRMs; NBS-type pH; morning-only sampling (synthesis D3 known issues).',
    ],
    build: () => chen(),
  },
  {
    id: 'sanggou_farm',
    title: 'Sanggou Bay-like farm (59 ind m⁻², half-exchange 33 d)',
    purpose: 'A deep, slowly flushed bay: τ_eq is long (15 m), so much of the calcification signal leaves before equilibrating.',
    synthesis: 'Synthesis D9, C1, C2',
    sources: ['Chen et al. 2025, PNAS 122:e2504004122, p.6 (densities, exchange times)'],
    constantsPresetId: 'seacarb_default',
    missing: ['Water chemistry of the bay', 'Per-oyster calcification in the bay', 'Wind and k', 'Receiving water'],
    caveats: ['The density basis (cultured area vs whole bay) is not stated; the per-oyster rate comes from fertilised mesocosm oysters.'],
    sweep: true,
    build: () => farm('sanggou'),
  },
  {
    id: 'zhangzidao_farm',
    title: 'Zhangzidao-like scallop farm (9.6 ind m⁻², flushing 8.45 d)',
    purpose: 'A rapidly flushed bay: almost all of the committed exchange is exported before it equilibrates.',
    synthesis: 'Synthesis D9, C1, C2',
    sources: ['Chen et al. 2025, PNAS 122:e2504004122, p.6 (densities, exchange times)'],
    constantsPresetId: 'seacarb_default',
    missing: ['Water chemistry of the bay', 'Per-scallop (P. yessoensis) calcification', 'Wind and k', 'Receiving water'],
    caveats: [
      'Zhangzidao is a bottom-sown Japanese scallop (Patinopecten yessoensis) farm (CHEN p.6), not an oyster farm; the C. gigas rate is a placeholder of unknown transferability.',
      'The density basis (cultured area vs whole bay) is not stated.',
    ],
    sweep: true,
    build: () => farm('zhangzidao'),
  },
  {
    id: 'oae_release',
    title: 'OAE release to pH 9.5 (L4 water; Halloran stand-in)',
    purpose: 'Claimed uptake is delayed and displaced exactly like calcification release: the same ledger applies (symmetric treatment).',
    synthesis: 'Synthesis D5, E10, B6; claims F20 (symmetry)',
    sources: [
      'Halloran et al. 2025, Frontiers in Climate 7:1487138 (HAL p.2–7, Fig. 2)',
      'Hooper et al. 2025, Frontiers in Climate 7:1528951, Table 1 (HOO p.4)',
    ],
    constantsPresetId: 'seacarb_default',
    missing: ['Release geometry, dilution and box depth', 'Residence time', 'Wind and k', 'Receiving water'],
    caveats: [
      'Chemically enhanced CO₂ transfer at pH ≳ 10 is not modelled (synthesis B1).',
      'Mineral precipitation (artinite above pH ≈ 9.1, hydromagnesite ≈ 9.3, brucite ≈ 9.6; SHA Fig. 2 [F]) is not modelled (synthesis D5).',
      'Halloran is abiotic in scope (HAL p.2).',
    ],
    build: (ctx) => release('oae', ctx),
  },
  {
    id: 'doccs_release',
    title: 'DOCCS release to pH 9.5 (L4 water)',
    purpose: 'Electrochemical DIC removal: the atmospheric benefit is realised only as the water re-equilibrates, much of it downstream.',
    synthesis: 'Synthesis D5, E10, B6, F3',
    sources: [
      'Halloran et al. 2025, Frontiers in Climate 7:1487138 (HAL p.4–7, Fig. 2)',
      'Hooper et al. 2025, Frontiers in Climate 7:1528951, Table 1 (HOO p.4)',
    ],
    constantsPresetId: 'seacarb_default',
    missing: ['Release geometry, dilution and box depth', 'Residence time', 'Wind and k', 'Receiving water'],
    caveats: [
      'The removed CO₂ goes to a captured gas stream (a stored-carbon pool, not an atmospheric removal by itself).',
      'Mineral precipitation and chemical enhancement are not modelled (synthesis B1, D5).',
    ],
    build: (ctx) => release('doccs', ctx),
  },
];

export function findScenarioPreset(id: string | null | undefined): ScenarioPreset | undefined {
  return id ? SCENARIO_PRESETS.find((p) => p.id === id) : undefined;
}

/** Load a preset: its scenario (tagged with the preset id) and its provenance. */
export function loadPreset(preset: ScenarioPreset, ctx: PresetContext): PresetBuild {
  const b = preset.build(ctx);
  return { ...b, form: { ...b.form, presetId: preset.id } };
}

/** Provenance items whose part of the scenario differs from the preset as loaded. */
export function editedItems(items: ProvenanceItem[], current: ScenarioForm, loaded: ScenarioForm): Set<number> {
  const out = new Set<number>();
  items.forEach((it, i) => {
    if (it.pick && JSON.stringify(it.pick(current)) !== JSON.stringify(it.pick(loaded))) out.add(i);
  });
  return out;
}
