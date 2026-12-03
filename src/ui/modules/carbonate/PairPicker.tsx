import type { ReactNode } from 'react';
import type { ParamType } from '../../../engine';
import { PARAM_INFO, PARAM_ORDER, pairAllowed } from './model';

export function PairPicker({
  pair,
  onChange,
  children,
}: {
  pair: [ParamType, ParamType];
  onChange: (pair: [ParamType, ParamType], added: ParamType) => void;
  children: (type: ParamType) => ReactNode;
}) {
  return (
    <div className="pair">
      {pair.map((type, slot) => {
        const other = pair[1 - slot];
        return (
          <div className="pair__measurement" key={slot}>
            <label className="field">
              <span className="field__label">Measurement {slot + 1}</span>
              <select
                className="select"
                value={type}
                onChange={(event) => {
                  const picked = event.target.value as ParamType;
                  onChange(slot === 0 ? [picked, other] : [other, picked], picked);
                }}
              >
                {PARAM_ORDER.map((candidate) => (
                  <option key={candidate} value={candidate} disabled={!pairAllowed(candidate, other)} title={PARAM_INFO[candidate].long}>
                    {PARAM_INFO[candidate].short}
                  </option>
                ))}
              </select>
            </label>
            {children(type)}
          </div>
        );
      })}
      {(pair.includes('pCO2') || pair.includes('fCO2')) && (
        <p className="field__hint">pCO₂ and fCO₂ cannot be paired because one follows from the other.</p>
      )}
    </div>
  );
}
