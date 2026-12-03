/**
 * Module 1: carbonate system. Give any two of TA, DIC, pH, pCO2, fCO2 (plus T, S, P and nutrients) and the engine
 * returns the full CO2SYS-style state: speciation on all pH scales, saturation states, buffer factors (Revelle,
 * Egleston et al. 2010, isocapnic quotient and ψ), alkalinity contributions, constants and totals; optionally at
 * output conditions. Single-sample and batch modes; first-order uncertainty propagation.
 */
import { useState } from 'react';
import { Segmented } from '../../components';
import '../../styles/carbonate.css';
import { BatchMode } from './BatchMode';
import { SingleSample } from './SingleSample';

type Mode = 'single' | 'batch';

export default function CarbonateModule() {
  const [mode, setMode] = useState<Mode>('single');
  return (
    <div className="module module--carbonate">
      <div className="module__head">
        <div>
          <h2 className="module__title">Carbonate system</h2>
          <p className="module__lede">
            Enter any two of TA, DIC, pH, pCO₂ or fCO₂ with temperature, salinity and pressure. Every value below is
            computed by the engine with the constants chosen in Constants.
          </p>
        </div>
        <Segmented<Mode>
          ariaLabel="Mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'single', label: 'Single sample' },
            { value: 'batch', label: 'Batch' },
          ]}
        />
      </div>
      {/* Both modes stay mounted so switching keeps their inputs. */}
      <div hidden={mode !== 'single'}>
        <SingleSample />
      </div>
      <div hidden={mode !== 'batch'}>
        <BatchMode />
      </div>
    </div>
  );
}
