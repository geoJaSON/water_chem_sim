import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { solve, type CarbonateState, type ParamType } from '../../../engine';
import { Callout } from '../../components';
import { attempt, isNotImplemented } from '../../lib/errors';
import { readStored, writeStored } from '../../lib/storage';
import { K1K2_INFO, PH_SCALE_LABEL } from '../../settings/optionInfo';
import { useSettings } from '../../settings/SettingsContext';
import { computeAirSea } from './airSea';
import { FORM_STORAGE_KEY, parseSample, sanitizeForm, type SampleForm } from './model';
import { Results } from './Results';
import { SampleDiagram } from './SampleDiagram';
import { SampleInputs } from './SampleInputs';
import { UncertaintyPanel } from './UncertaintyPanel';

/** Value of a parameter in a solved state, rounded for an input field (keeps the state within display precision). */
function prefillValue(type: ParamType, s: CarbonateState): string | null {
  const v = type === 'alkalinity' ? s.alkalinity : type === 'dic' ? s.dic : type === 'pH' ? s.pH : type === 'pCO2' ? s.pCO2 : s.fCO2;
  if (!Number.isFinite(v)) return null;
  const decimals = type === 'pH' ? 4 : 2;
  return String(Number(v.toFixed(decimals)));
}

export function SingleSample() {
  const { options, atmosphere, activePreset, setWorkingConditions, openSettings } = useSettings();
  const [form, setForm] = useState<SampleForm>(() => sanitizeForm(readStored(FORM_STORAGE_KEY)));
  const [prefilled, setPrefilled] = useState<ParamType | null>(null);

  useEffect(() => {
    writeStored(FORM_STORAGE_KEY, form);
  }, [form]);

  // Typing stays responsive: the solve runs on a deferred copy of the form.
  const deferredForm = useDeferredValue(form);
  const parsed = useMemo(() => parseSample(deferredForm), [deferredForm]);
  const solved = useMemo(() => (parsed.input ? attempt(() => solve(parsed.input!, options)) : null), [parsed, options]);

  const cond = parsed.conditions;
  useEffect(() => {
    if (cond) setWorkingConditions(cond);
  }, [cond?.temperature, cond?.salinity, cond?.pressure, setWorkingConditions]); // keyed by values

  const airIn = useMemo(
    () => (solved?.ok ? computeAirSea(solved.value.input, parsed.nutrients, options, atmosphere) : null),
    [solved, parsed.nutrients, options, atmosphere],
  );
  const airOut = useMemo(
    () => (solved?.ok && solved.value.output ? computeAirSea(solved.value.output, parsed.nutrients, options, atmosphere) : null),
    [solved, parsed.nutrients, options, atmosphere],
  );

  const update = (patch: Partial<SampleForm>) => {
    setPrefilled(null);
    setForm((f) => ({ ...f, ...patch }));
  };
  const setValue = (type: ParamType, value: string) => {
    setPrefilled(null);
    setForm((f) => ({ ...f, values: { ...f.values, [type]: value } }));
  };
  const onPairChange = (pair: [ParamType, ParamType], added: ParamType) => {
    // The visible form can be ahead of the deferred readouts when changing a measurement just after typing.
    const { input } = parseSample(form);
    const previous = input && attempt(() => solve(input, options));
    const value = previous?.ok ? prefillValue(added, previous.value.input) : null;
    setPrefilled(value === null ? null : added);
    setForm((f) => ({ ...f, pair, values: value === null ? f.values : { ...f.values, [added]: value } }));
  };

  const pairIsTaDic = form.pair.includes('alkalinity') && form.pair.includes('dic');
  const onPick = pairIsTaDic
    ? (ta: number, dic: number) => {
        setPrefilled(null);
        setForm((f) => ({ ...f, values: { ...f.values, alkalinity: ta.toFixed(1), dic: dic.toFixed(1) } }));
      }
    : undefined;

  const hasFieldErrors = Object.keys(parsed.errors).length > 0;
  const salinityCalcium = solved?.ok && !form.calciumOverride ? solved.value.input.totals.calcium : null;

  return (
    <div className="carbonate">
      <aside className="carbonate__inputs">
        <SampleInputs
          form={form}
          update={update}
          setValue={setValue}
          onPairChange={onPairChange}
          prefilled={prefilled}
          errors={parsed.errors}
          scale={options.pHScale}
          salinityCalcium={salinityCalcium}
          liveSample={form === deferredForm && solved?.ok ? solved.value.input : null}
        />
      </aside>

      <div className="carbonate__main">
        <div className="carbonate__constants">
          <span>
            Constants: <strong>{activePreset ? activePreset.label : 'custom set'}</strong> (K1, K2 {K1K2_INFO[options.k1k2].short};
            pH on the {PH_SCALE_LABEL[options.pHScale]})
          </span>
          <button type="button" className="btn btn--small" onClick={openSettings}>
            Change constants
          </button>
        </div>

        {hasFieldErrors ? (
          <Callout tone="info" title="Fix the highlighted inputs to see results" />
        ) : solved && !solved.ok ? (
          <Callout tone="error" title={isNotImplemented(solved.error) ? 'The chemistry engine is not available yet' : 'The engine could not solve this sample'}>
            {solved.error}
            {isNotImplemented(solved.error)
              ? ' Results appear here as soon as the engine module is implemented.'
              : ' Check that the two known parameters are consistent with each other and with the conditions.'}
          </Callout>
        ) : solved && solved.ok && parsed.input ? (
          <Results
            input={parsed.input}
            result={solved.value}
            options={options}
            preset={activePreset}
            atmosphere={atmosphere}
            airIn={airIn}
            airOut={airOut}
            aside={
              <SampleDiagram
                state={solved.value.input}
                outputState={solved.value.output}
                nutrients={parsed.nutrients}
                options={options}
                airIn={airIn}
                airOut={airOut}
                onPick={onPick}
              />
            }
          />
        ) : null}

        <UncertaintyPanel input={parsed.input} options={options} />
      </div>
    </div>
  );
}
