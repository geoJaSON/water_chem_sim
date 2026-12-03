/**
 * Process palette of the lab bench: one card per registry process (src/processes/registry.ts), grouped by the
 * registry categories, plus the physical operations (equilibration, mixing, evaporation/dilution, temperature).
 * Cards that differ only by a switch share one card: primary production (N source: NO₃⁻ or NH₄⁺), aerobic
 * respiration (N released as NH₄⁺ or nitrified), sulfate reduction (reduced sulfur dissolved, buried as FeS₂ or FeS,
 * or split by a pyrite fraction), sulfide re-oxidation (dissolved H₂S, or re-exposed buried FeS₂ or FeS). Every
 * vector still comes from the registry. Pure TS (no DOM).
 */
import {
  CATEGORY_LABELS,
  getProcess,
  ORGANIC_MATTER_PRESETS,
  resolveParams,
  type ParamDef,
  type ParamValues,
  type ProcessCategory,
  type ProcessId,
} from '../../../../processes';
import { formatNumber } from '../../../lib/format';
import { isRecord } from '../../../lib/storage';
import { TEMPERATURE_RANGE, type LabAction, type LabContext } from './lab';
import { findEndMemberPreset, type WaterPresetValues } from './presets';
import { parseNum } from './util';
import { waterFromValues } from './water';

export type PaletteCategory = ProcessCategory | 'physical';

export const PALETTE_CATEGORIES: { id: PaletteCategory; label: string }[] = [
  { id: 'carbonate', label: CATEGORY_LABELS.carbonate },
  { id: 'organic', label: CATEGORY_LABELS.organic },
  { id: 'nitrogen', label: CATEGORY_LABELS.nitrogen },
  { id: 'sulfur', label: CATEGORY_LABELS.sulfur },
  { id: 'gas', label: CATEGORY_LABELS.gas },
  { id: 'intervention', label: CATEGORY_LABELS.intervention },
  { id: 'physical', label: 'Mixing, dilution, temperature' },
];

export type CardKind = 'process' | 'equilibrate' | 'mix' | 'scale' | 'temperature';

export interface VariantOption {
  value: string;
  label: string;
  /** registry process applied for this option (absent for the split option of sulfate reduction) */
  processId?: ProcessId;
  /** registry parameter values fixed by this option (not shown as fields) */
  params?: ParamValues;
}

export interface CardDef {
  id: string;
  category: PaletteCategory;
  kind: CardKind;
  title: string;
  /** registry processes the card can apply (first = default); used for references */
  processIds: ProcessId[];
  variant?: { label: string; options: VariantOption[]; default: string };
  defaultExtent?: number;
  /** show the organic-matter (C:N:P) preset selector for the C, N, P, zC parameters */
  usesOM?: boolean;
  /** rows of synthesis §A1 that the card implements */
  synthesisRows: string;
  /** flags for parameters that are assumptions or MISSING in the corpus, keyed by parameter key */
  paramFlags?: Record<string, string>;
}

export const OM_KEYS = ['C', 'N', 'P', 'zC', 'O'] as const;

export const CARD_DEFS: CardDef[] = [
  { id: 'calcification', category: 'carbonate', kind: 'process', title: 'CaCO₃ precipitation (calcification)', processIds: ['caco3_precipitation'], defaultExtent: 50, synthesisRows: 'P1' },
  { id: 'dissolution', category: 'carbonate', kind: 'process', title: 'CaCO₃ dissolution', processIds: ['caco3_dissolution'], defaultExtent: 50, synthesisRows: 'P2' },
  {
    id: 'production',
    category: 'organic',
    kind: 'process',
    title: 'Primary production',
    processIds: ['photosynthesis_nitrate', 'photosynthesis_ammonium'],
    variant: {
      label: 'Nitrogen source',
      default: 'nitrate',
      options: [
        { value: 'nitrate', label: 'NO₃⁻', processId: 'photosynthesis_nitrate' },
        { value: 'ammonium', label: 'NH₄⁺', processId: 'photosynthesis_ammonium' },
      ],
    },
    defaultExtent: 50,
    usesOM: true,
    synthesisRows: 'P3, P4, P7, P27',
  },
  {
    id: 'respiration',
    category: 'organic',
    kind: 'process',
    title: 'Aerobic respiration (remineralisation)',
    processIds: ['respiration_ammonium', 'respiration_nitrate'],
    variant: {
      label: 'Organic N released as',
      default: 'ammonium',
      options: [
        { value: 'ammonium', label: 'NH₄⁺', processId: 'respiration_ammonium' },
        { value: 'nitrate', label: 'NO₃⁻ (nitrified)', processId: 'respiration_nitrate' },
      ],
    },
    defaultExtent: 50,
    usesOM: true,
    synthesisRows: 'P5, P6, P7',
  },
  {
    id: 'bivalve_respiration',
    category: 'organic',
    kind: 'process',
    title: 'Bivalve respiration with NH₄⁺ excretion',
    processIds: ['bivalve_respiration'],
    defaultExtent: 20,
    synthesisRows: 'P17 (+ P7)',
    paramFlags: {
      ON: 'MISSING in the corpus (synthesis A1 P17, C3): the default O:N is a placeholder assumption.',
      RQ: 'Assumption: midpoint of the 0.7–1 range used by the team critique (CRIT G4-2).',
    },
  },
  { id: 'ammonification', category: 'nitrogen', kind: 'process', title: 'Ammonification / NH₄⁺ excretion', processIds: ['ammonification'], defaultExtent: 5, synthesisRows: 'P8, P17' },
  { id: 'nitrification', category: 'nitrogen', kind: 'process', title: 'Nitrification', processIds: ['nitrification'], defaultExtent: 5, synthesisRows: 'P9' },
  { id: 'denitrification', category: 'nitrogen', kind: 'process', title: 'Denitrification', processIds: ['denitrification'], defaultExtent: 10, usesOM: true, synthesisRows: 'P10, P10b' },
  { id: 'dnra', category: 'nitrogen', kind: 'process', title: 'DNRA (nitrate → ammonium)', processIds: ['dnra'], defaultExtent: 10, usesOM: true, synthesisRows: 'P12' },
  { id: 'urea_hydrolysis', category: 'nitrogen', kind: 'process', title: 'Urea hydrolysis', processIds: ['urea_hydrolysis'], defaultExtent: 5, synthesisRows: 'P18' },
  {
    id: 'sulfate_reduction',
    category: 'sulfur',
    kind: 'process',
    title: 'Sulfate reduction',
    processIds: ['sulfate_reduction', 'sulfate_reduction_pyrite', 'sulfate_reduction_fes'],
    variant: {
      label: 'Reduced sulfur',
      default: 'dissolved',
      options: [
        { value: 'dissolved', label: 'stays dissolved (H₂S)', processId: 'sulfate_reduction' },
        { value: 'pyrite', label: 'buried as pyrite FeS₂', processId: 'sulfate_reduction_pyrite' },
        { value: 'fes', label: 'buried as FeS', processId: 'sulfate_reduction_fes' },
        { value: 'split', label: 'split: pyrite fraction' },
      ],
    },
    defaultExtent: 20,
    usesOM: true,
    synthesisRows: 'P13, P15, P16',
    paramFlags: {
      pyriteFraction: 'The fraction of reduced S permanently buried is MISSING in the corpus (synthesis C4): set it explicitly.',
    },
  },
  {
    id: 'sulfide_oxidation',
    category: 'sulfur',
    kind: 'process',
    title: 'Sulfide re-oxidation',
    processIds: ['sulfide_oxidation', 'buried_sulfide_reoxidation'],
    variant: {
      label: 'Reduced sulfur re-oxidised',
      default: 'dissolved',
      options: [
        { value: 'dissolved', label: 'dissolved H₂S', processId: 'sulfide_oxidation' },
        { value: 'pyrite', label: 'buried pyrite FeS₂, re-exposed', processId: 'buried_sulfide_reoxidation', params: { fFeS2: 1 } },
        { value: 'fes', label: 'buried FeS, re-exposed', processId: 'buried_sulfide_reoxidation', params: { fFeS2: 0 } },
      ],
    },
    defaultExtent: 5,
    synthesisRows: 'P14 (P15, P16 re-exposed)',
  },
  { id: 'equilibrate', category: 'gas', kind: 'equilibrate', title: 'Equilibrate with the air', processIds: ['airsea_co2'], synthesisRows: 'P19' },
  { id: 'airsea', category: 'gas', kind: 'process', title: 'Air–sea CO₂ (set amount)', processIds: ['airsea_co2'], defaultExtent: 10, synthesisRows: 'P19' },
  { id: 'naoh', category: 'intervention', kind: 'process', title: 'Alkalinity addition (NaOH)', processIds: ['naoh_addition'], defaultExtent: 50, synthesisRows: 'P20' },
  { id: 'caoh2', category: 'intervention', kind: 'process', title: 'Alkalinity addition (Ca(OH)₂)', processIds: ['caoh2_addition'], defaultExtent: 25, synthesisRows: '—' },
  { id: 'acid', category: 'intervention', kind: 'process', title: 'Acid addition (HCl)', processIds: ['acid_addition'], defaultExtent: 50, synthesisRows: '—' },
  { id: 'dic_removal', category: 'intervention', kind: 'process', title: 'Electrochemical DIC removal (DOCCS)', processIds: ['dic_removal'], defaultExtent: 50, synthesisRows: 'P21' },
  { id: 'base_assisted', category: 'intervention', kind: 'process', title: 'Base-assisted CaCO₃ precipitation', processIds: ['base_assisted_precipitation'], defaultExtent: 50, synthesisRows: 'P22' },
  { id: 'mix', category: 'physical', kind: 'mix', title: 'Mix with another water', processIds: [], synthesisRows: 'P24' },
  { id: 'scale', category: 'physical', kind: 'scale', title: 'Evaporation or dilution with pure water', processIds: [], synthesisRows: 'P25' },
  { id: 'temperature', category: 'physical', kind: 'temperature', title: 'Temperature change', processIds: [], synthesisRows: 'P26' },
];

export function findCard(id: string): CardDef | undefined {
  return CARD_DEFS.find((c) => c.id === id);
}

// ---------------------------------------------------------------------------------------------------------------
// Card settings (text, persisted)
// ---------------------------------------------------------------------------------------------------------------

export const OM_PRESET_OPTIONS = [...ORGANIC_MATTER_PRESETS.map((p) => ({ id: p.id, label: p.label })), { id: 'custom', label: 'Custom C:N:P' }];

export interface CustomEndMember {
  temperature: string;
  salinity: string;
  alkalinity: string;
  dic: string;
  nitrate: string;
  ammonium: string;
  phosphate: string;
  silicate: string;
  /** total calcium, µmol/kg; blank = proportional to salinity (Riley & Tongudai 1967) */
  calcium: string;
}

export interface CardSettings {
  extent: string;
  variant: string;
  omPreset: string;
  /** registry parameter values as text (non-OM keys, and OM keys when omPreset = custom) */
  params: Record<string, string>;
  pyriteFraction: string;
  /** equilibration fraction or mixing fraction of the current water */
  fraction: string;
  factor: string;
  temperature: string;
  endMemberId: string;
  endMemberAtEquilibrium: boolean;
  custom: CustomEndMember;
}

const num = (v: number) => String(Number(v.toPrecision(10)));

export function defaultCardSettings(def: CardDef): CardSettings {
  const params: Record<string, string> = {};
  for (const pid of def.processIds) {
    // optional parameters start blank (the process derives them from the others)
    for (const p of getProcess(pid).params) params[p.key] = p.optional ? '' : num(p.default);
  }
  return {
    extent: def.defaultExtent != null ? num(def.defaultExtent) : '',
    variant: def.variant?.default ?? '',
    omPreset: 'redfield',
    params,
    pyriteFraction: '0.5',
    fraction: def.kind === 'mix' ? '0.5' : '1',
    factor: '0.97',
    temperature: '15',
    endMemberId: 'hooper_l4',
    endMemberAtEquilibrium: false,
    custom: { temperature: '15', salinity: '0', alkalinity: '500', dic: '550', nitrate: '0', ammonium: '0', phosphate: '0', silicate: '0', calcium: '' },
  };
}

const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.length < 64 ? v : fallback);

export function sanitizeCardSettings(def: CardDef, raw: unknown): CardSettings {
  const d = defaultCardSettings(def);
  if (!isRecord(raw)) return d;
  const params: Record<string, string> = { ...d.params };
  if (isRecord(raw.params)) {
    for (const k of Object.keys(d.params)) params[k] = str(raw.params[k], d.params[k]);
  }
  const variants = def.variant?.options.map((o) => o.value) ?? [];
  const c = isRecord(raw.custom) ? raw.custom : {};
  return {
    extent: str(raw.extent, d.extent),
    variant: typeof raw.variant === 'string' && variants.includes(raw.variant) ? raw.variant : d.variant,
    omPreset: typeof raw.omPreset === 'string' && OM_PRESET_OPTIONS.some((o) => o.id === raw.omPreset) ? raw.omPreset : d.omPreset,
    params,
    pyriteFraction: str(raw.pyriteFraction, d.pyriteFraction),
    fraction: str(raw.fraction, d.fraction),
    factor: str(raw.factor, d.factor),
    temperature: str(raw.temperature, d.temperature),
    endMemberId: str(raw.endMemberId, d.endMemberId),
    endMemberAtEquilibrium: typeof raw.endMemberAtEquilibrium === 'boolean' ? raw.endMemberAtEquilibrium : d.endMemberAtEquilibrium,
    custom: {
      temperature: str(c.temperature, d.custom.temperature),
      salinity: str(c.salinity, d.custom.salinity),
      alkalinity: str(c.alkalinity, d.custom.alkalinity),
      dic: str(c.dic, d.custom.dic),
      nitrate: str(c.nitrate, d.custom.nitrate),
      ammonium: str(c.ammonium, d.custom.ammonium),
      phosphate: str(c.phosphate, d.custom.phosphate),
      silicate: str(c.silicate, d.custom.silicate),
      calcium: str(c.calcium, d.custom.calcium),
    },
  };
}

export function defaultAllCardSettings(): Record<string, CardSettings> {
  const out: Record<string, CardSettings> = {};
  for (const d of CARD_DEFS) out[d.id] = defaultCardSettings(d);
  return out;
}

export function sanitizeAllCardSettings(raw: unknown): Record<string, CardSettings> {
  const out: Record<string, CardSettings> = {};
  const r = isRecord(raw) ? raw : {};
  for (const d of CARD_DEFS) out[d.id] = sanitizeCardSettings(d, r[d.id]);
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// From settings to registry parameters and actions
// ---------------------------------------------------------------------------------------------------------------

export type Parsed<T> = { ok: true; value: T } | { ok: false; error: string };

function cardVariantOption(def: CardDef, s: CardSettings): VariantOption | undefined {
  if (!def.variant) return undefined;
  return def.variant.options.find((o) => o.value === s.variant) ?? def.variant.options[0];
}

/** The registry process a process card applies with its current variant (undefined for the split option). */
export function cardProcessId(def: CardDef, s: CardSettings): ProcessId | undefined {
  if (!def.variant) return def.processIds[0];
  return cardVariantOption(def, s)?.processId;
}

/** Registry parameter values fixed by the card's current variant for this process (e.g. the mineral re-oxidised). */
export function cardFixedParams(def: CardDef, s: CardSettings, processId: ProcessId): ParamValues {
  const opt = cardVariantOption(def, s);
  return opt?.processId === processId && opt.params ? opt.params : {};
}

/**
 * Parameters shown for a card's process (registry ParamDefs): OM keys separated out (they have their own selector)
 * and the parameters a variant fixes left out.
 */
export function cardParamDefs(processId: ProcessId, usesOM: boolean, fixed: readonly string[] = []): ParamDef[] {
  const defs = getProcess(processId).params.filter((p) => !fixed.includes(p.key));
  return usesOM ? defs.filter((p) => !(OM_KEYS as readonly string[]).includes(p.key)) : defs;
}

/** Registry parameter values for a process from card settings (validated by the registry's hard limits). */
export function cardParams(def: CardDef, s: CardSettings, processId: ProcessId): Parsed<ParamValues> {
  const pdef = getProcess(processId);
  const values: Partial<ParamValues> = {};
  const omPreset = ORGANIC_MATTER_PRESETS.find((p) => p.id === s.omPreset);
  const fixed = cardFixedParams(def, s, processId);
  for (const p of pdef.params) {
    if (p.key in fixed) {
      values[p.key] = fixed[p.key];
      continue;
    }
    const isOM = (OM_KEYS as readonly string[]).includes(p.key);
    if (def.usesOM && isOM && omPreset) {
      values[p.key] = omPreset.values[p.key];
      continue;
    }
    const text = s.params[p.key];
    if (text == null || text.trim() === '') {
      // blank: the registry default, or for an optional parameter the value the process derives
      if (!p.optional) values[p.key] = p.default;
      continue;
    }
    const v = parseNum(text);
    if (!Number.isFinite(v)) return { ok: false, error: `${p.label}: enter a number.` };
    values[p.key] = v;
  }
  try {
    return { ok: true, value: resolveParams(pdef, values) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

const fmt = (v: number) => formatNumber(v, { sig: 6 });

/**
 * The action a PROCESS card would apply (mix, scale, temperature and equilibrate cards are built by the UI, which
 * owns the end-member water). Errors are short and meant for display next to the field.
 */
export function processCardAction(def: CardDef, s: CardSettings): Parsed<LabAction> {
  const extent = parseNum(s.extent);
  if (!Number.isFinite(extent)) return { ok: false, error: 'Enter the extent (µmol/kg).' };
  if (def.id === 'sulfate_reduction' && s.variant === 'split') {
    const f = parseNum(s.pyriteFraction);
    if (!(f >= 0 && f <= 1)) return { ok: false, error: 'Pyrite fraction must be between 0 and 1.' };
    const pp = cardParams(def, s, 'sulfate_reduction_pyrite');
    const pd = cardParams(def, s, 'sulfate_reduction');
    if (!pp.ok) return pp;
    if (!pd.ok) return pd;
    return {
      ok: true,
      value: {
        kind: 'composite',
        title: `Sulfate reduction: ${fmt(extent)} µmol/kg C oxidised, ${fmt(f * 100)}% with pyrite burial, rest sulfide dissolved`,
        parts: [
          { processId: 'sulfate_reduction_pyrite', extent: extent * f, params: pp.value },
          { processId: 'sulfate_reduction', extent: extent * (1 - f), params: pd.value },
        ],
      },
    };
  }
  const processId = cardProcessId(def, s);
  if (!processId) return { ok: false, error: 'Choose an option.' };
  const params = cardParams(def, s, processId);
  if (!params.ok) return params;
  return { ok: true, value: { kind: 'process', processId, extent, params: params.value } };
}

/** "µmol/kg CaCO₃" from the registry extent unit "mol CaCO₃". */
export function extentUnitLabel(processId: ProcessId): string {
  return `µmol/kg ${getProcess(processId).extentUnit.replace(/^mol\s+/, '')}`;
}

export const CUSTOM_END_MEMBER = 'custom';

/** End-member values from card settings: a preset's published values, or the custom fields. */
export function endMemberValues(s: CardSettings): Parsed<{ values: WaterPresetValues; label: string }> {
  if (s.endMemberId === CUSTOM_END_MEMBER) {
    const c = s.custom;
    const read = (t: string, name: string, min?: number): number | string => {
      const v = parseNum(t);
      if (!Number.isFinite(v)) return `${name}: enter a number.`;
      if (min != null && v < min) return `${name} must be at least ${min}.`;
      return v;
    };
    const fields = {
      temperature: read(c.temperature, 'Temperature', -2),
      salinity: read(c.salinity, 'Salinity', 0),
      alkalinity: read(c.alkalinity, 'TA'),
      dic: read(c.dic, 'DIC', 0),
      nitrate: read(c.nitrate, 'Nitrate', 0),
      ammonium: read(c.ammonium, 'Ammonium', 0),
      phosphate: read(c.phosphate, 'Phosphate', 0),
      silicate: read(c.silicate, 'Silicate', 0),
    };
    for (const v of Object.values(fields)) if (typeof v === 'string') return { ok: false, error: v };
    const f = fields as Record<keyof typeof fields, number>;
    if (!(f.dic > 0)) return { ok: false, error: 'DIC must be greater than 0.' };
    const caText = (c.calcium ?? '').trim();
    let calcium: number | undefined;
    if (caText !== '') {
      const ca = read(caText, 'Total calcium', 0);
      if (typeof ca === 'string') return { ok: false, error: ca };
      calcium = ca;
    }
    const values: WaterPresetValues = calcium === undefined ? { ...f } : { ...f, calcium };
    const caLabel = calcium === undefined ? '' : `, Ca ${fmt(calcium)}`;
    return {
      ok: true,
      value: {
        values,
        label: `custom water (T ${fmt(f.temperature)} °C, S ${fmt(f.salinity)}, TA ${fmt(f.alkalinity)}, DIC ${fmt(f.dic)}${caLabel})`,
      },
    };
  }
  const p = findEndMemberPreset(s.endMemberId);
  if (!p) return { ok: false, error: 'Choose an end-member.' };
  return { ok: true, value: { values: p.values, label: p.label } };
}

/**
 * The action any card would apply to the current water (processes, equilibration, mixing, evaporation/dilution,
 * temperature). The mixing end-member is resolved to a WaterState now (O₂ at saturation when not given; total Ca as
 * given, else proportional to S). When it is asked to be at air equilibrium the step is flagged so that its DIC is
 * re-equilibrated with the lab atmosphere and constants on every replay (lab.ts mixEndMember); otherwise the stored
 * water replays as it is.
 */
export function cardAction(def: CardDef, s: CardSettings, ctx: LabContext): Parsed<LabAction> {
  switch (def.kind) {
    case 'process':
      return processCardAction(def, s);
    case 'equilibrate': {
      const f = parseNum(s.fraction);
      if (!(f >= 0 && f <= 1)) return { ok: false, error: 'Fraction must be between 0 and 1.' };
      return { ok: true, value: { kind: 'equilibrate', fraction: f } };
    }
    case 'scale': {
      const f = parseNum(s.factor);
      if (!(f > 0)) return { ok: false, error: 'The concentration factor must be greater than 0.' };
      if (f > 10) return { ok: false, error: 'The concentration factor must be 10 or less.' };
      return { ok: true, value: { kind: 'scale', factor: f } };
    }
    case 'temperature': {
      const t = parseNum(s.temperature);
      if (!Number.isFinite(t)) return { ok: false, error: 'Enter a temperature.' };
      if (t < TEMPERATURE_RANGE[0] || t > TEMPERATURE_RANGE[1]) {
        return { ok: false, error: `Temperature must be between ${TEMPERATURE_RANGE[0]} and ${TEMPERATURE_RANGE[1]} °C.` };
      }
      return { ok: true, value: { kind: 'temperature', temperature: t } };
    }
    case 'mix': {
      const f = parseNum(s.fraction);
      if (!(f > 0 && f <= 1)) return { ok: false, error: 'Fraction of the current water must be above 0 and at most 1.' };
      const em = endMemberValues(s);
      if (!em.ok) return em;
      try {
        const endMember = waterFromValues(em.value.values, ctx.options, ctx.atmosphere, s.endMemberAtEquilibrium);
        const label = s.endMemberAtEquilibrium ? `${em.value.label} at air equilibrium` : em.value.label;
        const value: LabAction = s.endMemberAtEquilibrium
          ? { kind: 'mix', endMember, endMemberLabel: label, fractionCurrent: f, endMemberAtEquilibrium: true }
          : { kind: 'mix', endMember, endMemberLabel: label, fractionCurrent: f };
        return { ok: true, value };
      } catch (e) {
        return { ok: false, error: e instanceof Error ? e.message : String(e) };
      }
    }
  }
}

export const DOCCS_OUTFLOW_ID = 'hooper_doccs_outflow';

/**
 * Hint under the mixing fraction: parts end-member per part current water, by mass. Only with the Hooper et al.
 * (2025) DOCCS outflow as the end-member is Hooper's Table 2 dilution factor (parts ambient seawater per part
 * discharge) added: it is then f/(1 − f), the reciprocal of the generic ratio.
 */
export function mixFractionHint(s: CardSettings): string {
  const f = parseNum(s.fraction);
  if (!(f > 0 && f <= 1)) return 'By mass, above 0 and at most 1.';
  let text = `By mass: ${formatNumber((1 - f) / f, { sig: 4 })} parts end-member per part current water.`;
  if (s.endMemberId === DOCCS_OUTFLOW_ID && f < 1) {
    text += ` With the current water as the ambient seawater, Hooper et al. (2025) Table 2 dilution factor (parts ambient seawater per part discharge) = ${formatNumber(f / (1 - f), { sig: 4 })}.`;
  }
  return text;
}

/** Short label used on preview vectors. */
export function shortCardLabel(def: CardDef, s: CardSettings): string {
  switch (def.id) {
    case 'calcification':
      return 'calcification';
    case 'dissolution':
      return 'dissolution';
    case 'production':
      return s.variant === 'ammonium' ? 'production (NH₄⁺)' : 'production (NO₃⁻)';
    case 'respiration':
      return s.variant === 'nitrate' ? 'respiration (→NO₃⁻)' : 'respiration (→NH₄⁺)';
    case 'bivalve_respiration':
      return 'bivalve resp.';
    case 'sulfate_reduction':
      return s.variant === 'pyrite' ? 'SR + FeS₂' : s.variant === 'fes' ? 'SR + FeS' : s.variant === 'split' ? 'SR (split)' : 'SR (H₂S)';
    case 'sulfide_oxidation':
      return s.variant === 'pyrite' ? 'FeS₂ re-oxidation' : s.variant === 'fes' ? 'FeS re-oxidation' : 'H₂S oxidation';
    case 'airsea':
      return 'air–sea CO₂';
    case 'base_assisted':
      return 'base-assisted';
    case 'dic_removal':
      return 'DOCCS';
    default:
      return def.title.split(' (')[0].toLowerCase();
  }
}
