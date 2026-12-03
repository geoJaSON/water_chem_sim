import type { ParamType } from '../../../engine';
import { PARAM_INFO, PARAM_ORDER, pairAllowed } from './model';

/**
 * Choose the two known parameters. Exactly two are always selected: picking a third replaces the older choice
 * (or its incompatible partner: pCO2 and fCO2 cannot form a pair).
 */
export function nextPair(pair: [ParamType, ParamType], pick: ParamType): [ParamType, ParamType] {
  if (pair.includes(pick)) return pair;
  const [older, newer] = pair;
  if (!pairAllowed(newer, pick)) return [older, pick];
  return [newer, pick];
}

export function PairPicker({
  pair,
  onChange,
  idPrefix,
}: {
  pair: [ParamType, ParamType];
  onChange: (pair: [ParamType, ParamType], added: ParamType | null) => void;
  idPrefix: string;
}) {
  return (
    <div className="pair">
      <div className="pair__chips" role="group" aria-labelledby={`${idPrefix}-pair-label`}>
        {PARAM_ORDER.map((p) => {
          const selected = pair.includes(p);
          return (
            <button
              key={p}
              type="button"
              className="chip"
              aria-pressed={selected}
              title={selected ? `${PARAM_INFO[p].long} is one of the known pair` : `Use ${PARAM_INFO[p].long} as a known parameter`}
              onClick={() => {
                if (selected) return;
                onChange(nextPair(pair, p), p);
              }}
            >
              {PARAM_INFO[p].short}
            </button>
          );
        })}
      </div>
      <p className="field__hint">Pick any two. pCO₂ and fCO₂ cannot be paired: one follows from the other.</p>
    </div>
  );
}
