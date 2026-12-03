/**
 * Chemical-formula markup used by the process registry: parsing (element counts, charge, phase), balance
 * bookkeeping and pretty printing. Pure TS, no dependencies.
 *
 * Markup (ASCII, unambiguous, machine-checkable):
 *   - element symbols with optional subscripts (integer or decimal): CH2O, Fe2O3, C106H263O110N16P
 *   - parenthesised groups with multipliers: (CH2O)106(NH3)16(H3PO4), Ca(OH)2, CO(NH2)2
 *   - charge suffix: "+", "-", "^2+", "^2-", "^3-"          e.g. Ca^2+, HCO3-, PO4^3-
 *   - phase suffix (last): "(s)", "(g)", "(aq)", "(l)"        e.g. CaCO3(s), CO2(g)
 * Reactions: "a A + b B -> c C + d D" (coefficients optional, decimals allowed; "->" separates the sides).
 */

export type Phase = 's' | 'g' | 'aq' | 'l';

export interface ParsedFormula {
  /** formula as written (markup, without surrounding spaces) */
  formula: string;
  /** element symbol → atom count (may be fractional for normalised organic matter) */
  elements: Record<string, number>;
  /** net charge (elementary charges) */
  charge: number;
  /** phase tag, undefined = dissolved (aqueous) */
  phase?: Phase;
}

/**
 * One species with its stoichiometric coefficient (> 0). `organic` marks particulate/dissolved organic matter (no TA
 * contribution, amine N); `display` optionally replaces the formula in pretty output (e.g. "organic N").
 */
export interface Term {
  coef: number;
  formula: string;
  organic?: boolean;
  display?: string;
}

/** A balanced reaction written for `per` units of reaction extent (see ProcessDef.extentUnit). */
export interface Equation {
  reactants: Term[];
  products: Term[];
  /** number of extent units this equation represents (e.g. 106 for a Redfield equation written per 106 mol C) */
  per: number;
}

const PHASE_RE = /\((s|g|aq|l)\)$/;
const CHARGE_RE = /(\^(\d+))?([+-])$/;

/** Parse one formula in the markup described above. Throws on malformed input. */
export function parseFormula(input: string): ParsedFormula {
  let rest = input.trim();
  if (rest.length === 0) throw new Error('Empty chemical formula.');
  let phase: Phase | undefined;
  const pm = PHASE_RE.exec(rest);
  if (pm) {
    phase = pm[1] as Phase;
    rest = rest.slice(0, pm.index);
  }
  let charge = 0;
  const cm = CHARGE_RE.exec(rest);
  if (cm) {
    const magnitude = cm[2] ? Number(cm[2]) : 1;
    charge = cm[3] === '+' ? magnitude : -magnitude;
    rest = rest.slice(0, cm.index);
  }
  let pos = 0;
  const readNumber = (): number => {
    const m = /^\d+(\.\d+)?/.exec(rest.slice(pos));
    if (!m) return 1;
    pos += m[0].length;
    return Number(m[0]);
  };
  const parseGroup = (closing: boolean): Record<string, number> => {
    const counts: Record<string, number> = {};
    while (pos < rest.length) {
      const ch = rest[pos];
      if (ch === '(') {
        pos++;
        const inner = parseGroup(true);
        const mult = readNumber();
        for (const [el, n] of Object.entries(inner)) counts[el] = (counts[el] ?? 0) + n * mult;
      } else if (ch === ')') {
        if (!closing) throw new Error(`Unbalanced ")" in formula "${input}".`);
        pos++;
        return counts;
      } else if (/[A-Z]/.test(ch)) {
        let sym = ch;
        pos++;
        if (pos < rest.length && /[a-z]/.test(rest[pos])) {
          sym += rest[pos];
          pos++;
        }
        const n = readNumber();
        counts[sym] = (counts[sym] ?? 0) + n;
      } else {
        throw new Error(`Unexpected character "${ch}" in formula "${input}".`);
      }
    }
    if (closing) throw new Error(`Missing ")" in formula "${input}".`);
    return counts;
  };
  const elements = parseGroup(false);
  if (Object.keys(elements).length === 0) throw new Error(`No elements in formula "${input}".`);
  return { formula: input.trim(), elements, charge, phase };
}

/** Parse a reaction "a A + b B -> c C" into an Equation (per = 1). */
export function parseReaction(text: string): Equation {
  const sides = text.split('->');
  if (sides.length !== 2) throw new Error(`Reaction must contain exactly one "->": "${text}".`);
  const parseSide = (side: string): Term[] =>
    side
      .split(/\s\+\s/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0)
      .map((tok) => {
        const m = /^(\d+(?:\.\d+)?)\s+(.+)$/.exec(tok);
        return m ? { coef: Number(m[1]), formula: m[2].trim() } : { coef: 1, formula: tok };
      });
  return { reactants: parseSide(sides[0]), products: parseSide(sides[1]), per: 1 };
}

/** Element and charge totals (products − reactants). A balanced reaction gives zeros everywhere. */
export function imbalance(eq: Equation): { elements: Record<string, number>; charge: number } {
  const elements: Record<string, number> = {};
  let charge = 0;
  const add = (terms: Term[], sign: number) => {
    for (const t of terms) {
      const p = parseFormula(t.formula);
      for (const [el, n] of Object.entries(p.elements)) elements[el] = (elements[el] ?? 0) + sign * t.coef * n;
      charge += sign * t.coef * p.charge;
    }
  };
  add(eq.products, 1);
  add(eq.reactants, -1);
  return { elements, charge };
}

/**
 * Close the oxygen balance with H2O and then the charge balance with H+ (either side), merging with H2O/H+ terms
 * already present. The hydrogen balance is NOT forced: it remains an independent check of the redox stoichiometry
 * (with O closed by water and charge by protons, H balances only if electrons balance).
 */
export function closeWithWaterAndProtons(reactants: Term[], products: Term[], per: number): Equation {
  const r = reactants.map((t) => ({ ...t }));
  const p = products.map((t) => ({ ...t }));
  const addTerm = (side: Term[], formula: string, coef: number) => {
    const existing = side.find((t) => t.formula === formula);
    if (existing) existing.coef += coef;
    else side.push({ coef, formula });
  };
  const net = (formula: string) => imbalance({ reactants: r, products: p, per }).elements[formula] ?? 0;
  const dO = net('O');
  if (dO > 0) addTerm(r, 'H2O', dO);
  else if (dO < 0) addTerm(p, 'H2O', -dO);
  const dz = imbalance({ reactants: r, products: p, per }).charge;
  if (dz > 0) addTerm(r, 'H+', dz);
  else if (dz < 0) addTerm(p, 'H+', -dz);
  const clean = (terms: Term[]) => terms.filter((t) => Math.abs(t.coef) > 1e-12);
  return simplify({ reactants: clean(r), products: clean(p), per });
}

/** Move negative coefficients to the other side and cancel species that appear on both sides. */
export function simplify(eq: Equation): Equation {
  // organic and inorganic species with the same formula (e.g. organic N written as NH3) are kept apart
  const keyOf = (t: Term) => (t.organic ? `org:${t.formula}` : t.formula);
  const net = new Map<string, { coef: number; formula: string; organic?: boolean; display?: string }>();
  const order: string[] = [];
  const add = (t: Term, sign: number) => {
    const key = keyOf(t);
    const cur = net.get(key);
    if (cur) cur.coef += sign * t.coef;
    else {
      net.set(key, { coef: sign * t.coef, formula: t.formula, organic: t.organic, display: t.display });
      order.push(key);
    }
  };
  for (const t of eq.reactants) add(t, -1);
  for (const t of eq.products) add(t, 1);
  const reactants: Term[] = [];
  const products: Term[] = [];
  for (const key of order) {
    const { coef, formula, organic, display } = net.get(key)!;
    if (Math.abs(coef) < 1e-12) continue;
    const term: Term = { coef: Math.abs(coef), formula };
    if (organic) term.organic = true;
    if (display) term.display = display;
    (coef < 0 ? reactants : products).push(term);
  }
  return { reactants, products, per: eq.per };
}

/** Multiply every coefficient (and `per`) by `factor` > 0. */
export function scaleEquation(eq: Equation, factor: number): Equation {
  return {
    reactants: eq.reactants.map((t) => ({ ...t, coef: t.coef * factor })),
    products: eq.products.map((t) => ({ ...t, coef: t.coef * factor })),
    per: eq.per * factor,
  };
}

/** Format a coefficient: integers as integers, others with up to 6 significant digits (trailing zeros trimmed). */
export function formatCoefficient(x: number): string {
  if (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x))) return String(Math.round(x));
  return String(Number(x.toPrecision(6)));
}

/**
 * Format a number for use as a subscript inside a formula: integers exactly, others with 9 significant digits (so
 * that element balances of parameterised formulas stay exact to ~1e-9 relative).
 */
export function formatCount(x: number): string {
  if (Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x))) return String(Math.round(x));
  return String(Number(x.toPrecision(9)));
}

/**
 * ASCII markup of an equation, e.g. "Ca^2+ + 2 HCO3- -> CaCO3(s) + CO2 + H2O". Non-integer coefficients keep 10
 * significant digits so that the string can be parsed back and checked for balance (use prettyEquation for display).
 */
export function equationToMarkup(eq: Equation): string {
  const coef = (x: number) =>
    Math.abs(x - Math.round(x)) < 1e-9 * Math.max(1, Math.abs(x)) ? String(Math.round(x)) : String(Number(x.toPrecision(10)));
  const side = (terms: Term[]) =>
    terms.map((t) => (Math.abs(t.coef - 1) < 1e-12 ? t.formula : `${coef(t.coef)} ${t.formula}`)).join(' + ');
  return `${side(eq.reactants)} -> ${side(eq.products)}`;
}

const SUB: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '.': '.',
};
const SUP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
};

/** Pretty (Unicode) form of one formula in markup: subscripts, superscript charges, phase kept as "(s)". */
export function prettyFormula(formula: string): string {
  let rest = formula.trim();
  let phase = '';
  const pm = PHASE_RE.exec(rest);
  if (pm) {
    phase = pm[0];
    rest = rest.slice(0, pm.index);
  }
  let charge = '';
  const cm = CHARGE_RE.exec(rest);
  if (cm) {
    charge = ((cm[2] ?? '') + cm[3])
      .split('')
      .map((c) => SUP[c] ?? c)
      .join('');
    rest = rest.slice(0, cm.index);
  }
  // digits (and decimal points between digits) following a letter or ")" are subscripts; non-integer subscripts are
  // shown with 4 significant digits (display only: the markup keeps full precision)
  const body = rest.replace(/([A-Za-z)])(\d+(?:\.\d+)?)/g, (_m, lead: string, num: string) => {
    const shown = num.includes('.') ? String(Number(Number(num).toPrecision(4))) : num;
    return lead + shown.split('').map((c) => SUB[c] ?? c).join('');
  });
  return body + charge + phase;
}

/** Pretty (Unicode) equation, e.g. "Ca²⁺ + 2 HCO₃⁻ → CaCO₃(s) + CO₂ + H₂O". */
export function prettyEquation(eq: Equation | string): string {
  const e = typeof eq === 'string' ? parseReaction(eq) : eq;
  const side = (terms: Term[]) =>
    terms
      .map((t) => {
        const name = t.display ?? prettyFormula(t.formula);
        return Math.abs(t.coef - 1) < 1e-12 ? name : `${formatCoefficient(t.coef)} ${name}`;
      })
      .join(' + ');
  return `${side(e.reactants)} → ${side(e.products)}`;
}
