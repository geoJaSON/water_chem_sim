/**
 * Definitions for the "explain" buttons of the Validation tab (module-local so the shared glossary is not edited
 * concurrently). Each entry names where the term is defined.
 */
import type { GlossaryEntry } from '../../glossary';

export const VAL_GLOSSARY = {
  status: {
    term: 'Target status R / P / X',
    definition:
      'R: a published (or independently reproduced) number that the simulator reproduces with the stated constants. P: a published number whose constants the source does not state, so the tolerance is loose. X: a cross-check or diagnostic; its result is reported but it is not a pass/fail target.',
    reference: 'docs/SCIENCE_SYNTHESIS.md section E (ground rules).',
  },
  tolerance: {
    term: 'Tolerance',
    definition:
      'How far the computed value may be from the expected one, in the units of the quantity (absolute) or as a fraction of the expected value (relative). It comes from the synthesis; where a value is printed with fewer digits than the stated tolerance, the tolerance is half the last printed digit. Boundaries are inclusive.',
    reference: 'docs/SCIENCE_SYNTHESIS.md E; src/validation/engineTargets.ts (header).',
  },
  ratio: {
    term: 'Error ÷ tolerance',
    definition:
      'The difference between computed and expected value divided by the tolerance: ≤ 1 is inside the tolerance. On the chart it is shown as log₁₀: −2 means the worst check of a target used 1 % of its tolerance; exact matches are drawn at −16.',
    reference: 'This tab.',
  },
  expectedSource: {
    term: 'Expected value: published or recomputed',
    definition:
      'Published numbers (tables, text, figures) are used as printed. Numbers that the synthesis computed itself with seacarb, or that an extractor derived, are replaced by a PyCO2SYS 1.8.3.4 recomputation with the same constants; each check’s note gives the other value.',
    reference: 'src/validation/engineTargets.ts; validation/pyco2sys_extra.py; docs/VALIDATION.md "Published-value targets".',
  },
  harmonized: {
    term: 'Harmonized seacarb',
    definition:
      'seacarb with each documented convention difference (boron coefficient rounding, Ca and F atomic weights, fugacity term, gas constant and option-specific causes) switched to the engine’s convention inside seacarb’s own code. The engine must equal it to round-off; stock seacarb may differ only by the documented causes.',
    reference: 'validation/seacarb_reference.R; tests/engine.seacarb.test.ts; docs/VALIDATION.md "seacarb".',
  },
  headroom: {
    term: 'Largest error ÷ tolerance by group',
    definition:
      'For each group of compared quantities (constants, pH, state quantities, buffer factors, uncertainties), the largest error found over all rows divided by the group’s tolerance (row by row where the tolerance differs between rows, as for seacarb’s errors()); at most 1 inside the tolerance. The PyCO2SYS chart shows it on a log₁₀ scale: −5 means the worst row was 100 000 times inside the tolerance.',
    reference: 'validation/report_pyco2sys.json; validation/fixtures/pyco2sys_extra_report.json; validation/report_seacarb.json.',
  },
} satisfies Record<string, GlossaryEntry>;
