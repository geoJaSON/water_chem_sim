import type { ReactNode } from 'react';
import { tomasettiPairs } from '../../../data/tomasetti2023';
import type { PairAnomaly, TransitKernelResult } from '../../../models/reef';
import { NumberField, parseInputNumber } from '../../components';
import { formatNumber } from '../../lib/format';
import { Card } from './common';
import { compareEventBudgets, type EventBudgetRow } from './eventBudgets';
import type { EventBudgetSettings } from './eventBudgetSettings';
import { pct } from './units';

export interface EventBudgetComparisonProps {
  pair: PairAnomaly;
  aou: number | null;
  aouSource: 'file' | 'reference' | 'entered' | 'missing';
  controlOxygen?: number | null;
  rq: number | null;
  transit: Pick<TransitKernelResult, 'rate' | 'residenceHours'> | null;
  settings: EventBudgetSettings;
  onSettings: (next: EventBudgetSettings) => void;
  children?: ReactNode;
}

const titles = {
  respiration: 'Calcification + respiration',
  production: 'Calcification + production',
  mixing: 'Conservative mixing',
};
const statusText: Record<EventBudgetRow['status'], string> = {
  fit: 'Matches TA and DIC by construction',
  closest: 'Closest fit with forward reactions',
  prediction: 'Predicted from salinity',
  incompatible: 'Endmember cannot explain this pair',
  missing: 'Mixing fraction unresolved',
};
const tracers = [
  { key: 'dTA', label: 'ΔTA' },
  { key: 'dDIC', label: 'ΔDIC' },
  { key: 'dAOU', label: 'ΔAOU' },
] as const;

function signed(value: number | null | undefined) {
  if (value == null) return '—';
  const text = formatNumber(value, { decimals: 2 });
  return value > 0 && text !== '0.00' ? `+${text}` : text;
}

function amount(value: number | null) {
  return formatNumber(value, { sig: 4 });
}

function optionalNumber(text: string, min = -Infinity) {
  const n = parseInputNumber(text);
  return Number.isFinite(n) && n >= min ? n : null;
}

function BudgetInput({ label, value, onChange, unit, min }: {
  label: string; value: string; onChange: (value: string) => void; unit?: string; min?: number;
}) {
  const valid = !value.trim() || optionalNumber(value, min) !== null;
  return (
    <NumberField label={label} value={value} unit={unit} onChange={onChange}
      error={valid ? null : min === 0 ? 'Enter zero or a positive number.' : 'Enter a number.'} />
  );
}

function BudgetTable({ row }: { row: EventBudgetRow }) {
  return (
    <table className="data-table rf-budget__table">
      <caption className="visually-hidden">{titles[row.id]} predictions and residuals in micromoles per kilogram</caption>
      <thead>
        <tr><th scope="col">Tracer</th><th scope="col" className="n">Predicted</th><th scope="col" className="n">Residual</th></tr>
      </thead>
      <tbody>
        {tracers.map(({ key, label }) => (
          <tr key={key}>
            <th scope="row">{label}</th>
            <td className="n">{signed(row.predicted?.[key])}</td>
            <td className="n">{signed(row.residual?.[key])}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function SupplyCheck({ row, nutrientName }: { row: EventBudgetRow; nutrientName: string }) {
  const supplies = [
    { name: nutrientName, demand: row.nitrogenDemand, shortfall: row.nitrogenShortfall },
    { name: 'phosphate', demand: row.phosphateDemand, shortfall: row.phosphateShortfall },
  ];
  if (!supplies.some(s => s.demand !== null && s.demand > 0)) return null;
  return (
    <ul className="rf-budget__supply">
      {supplies.map(s => (
        <li key={s.name}>
          {amount(s.demand)} µmol/kg {s.name} required.{' '}
          {s.shortfall == null ? 'Supply unknown.' : s.shortfall > 0 ? `Short by ${amount(s.shortfall)} µmol/kg.` : 'Entered supply covers demand.'}
        </li>
      ))}
    </ul>
  );
}

export function EventBudgetComparison({ pair, aou, aouSource, controlOxygen, rq, transit, settings, onSettings, children }: EventBudgetComparisonProps) {
  const bottles = tomasettiPairs().find(bottles => bottles.event === pair.event && bottles.reef.site === pair.reef);
  if (!bottles) return null;
  const set = (patch: Partial<EventBudgetSettings>) => onSettings({ ...settings, ...patch });
  const salinity = optionalNumber(settings.mixSalinity, 0);
  const alkalinity = optionalNumber(settings.mixTA);
  const dic = optionalNumber(settings.mixDIC, 0);
  const measured = { dTA: pair.dTA, dDIC: pair.dDIC, dAOU: aou };
  const oxygenLabel = { file: 'from file', reference: 'figure estimate', entered: 'entered', missing: 'missing' }[aouSource];
  const supplyKey = settings.nitrogen === 'nitrate' ? 'nitrateSupply' : 'ammoniumSupply';
  const rows = compareEventBudgets(bottles, {
    observedAOU: aou, rq, nitrogen: settings.nitrogen,
    endmember: salinity === null || alkalinity === null || dic === null ? null : { salinity, alkalinity, dic, oxygen: optionalNumber(settings.mixOxygen, 0) },
    controlOxygen: controlOxygen ?? optionalNumber(settings.controlOxygen, 0),
    calcificationRate: transit ? transit.rate / 2 : null,
    nitrogenSupply: optionalNumber(settings[supplyKey], 0),
    phosphateSupply: optionalNumber(settings.phosphateSupply, 0),
  });
  const nutrient = settings.nitrogen === 'nitrate' ? 'Nitrate' : 'Ammonium';

  return (
    <Card id="rf-event-budgets" title="Compare event explanations"
      lede="Compare reef and control water from the same sampling event. Fit the reaction amounts to TA and DIC, then check the oxygen prediction.">
      {children}
      <dl className="rf-budget__observed" aria-label="Selected reef minus control contrast in micromoles per kilogram">
        {tracers.map(({ key, label }) => (
          <div key={key}>
            <dt>{key === 'dAOU' ? `ΔAOU (${oxygenLabel})` : `${label} (measured)`}</dt>
            <dd>{key === 'dAOU' && aouSource === 'reference' && aou !== null
              ? `≈ ${aou > 0 ? '+' : ''}${formatNumber(aou, { decimals: 1 })}`
              : signed(measured[key])}<span>µmol/kg</span></dd>
          </div>
        ))}
      </dl>
      <p className="rf-card__lede">
        Residual = observed − predicted, in µmol/kg. Positive ΔAOU means greater apparent oxygen utilization at the reef.
      </p>
      <div className="rf-budget__cases">
        {rows.map(row => (
          <section className="rf-budget__case" key={row.id} aria-labelledby={`rf-event-case-${row.id}`}>
            <header>
              <h4 id={`rf-event-case-${row.id}`}>{titles[row.id]}</h4>
              <p className="rf-budget__status">{statusText[row.status]}</p>
            </header>
            {row.predicted && <BudgetTable row={row} />}
            {row.reason && <p className="rf-budget__reason">{row.reason}</p>}
            {row.id === 'mixing' ? (
              <>
                {row.fraction !== null && (
                  <p>Source water accounts for {pct(row.fraction)} of the parcel. {row.predicted?.dAOU == null && 'Enter dissolved O₂ for both source waters to predict ΔAOU.'}</p>
                )}
                <details className="rf-details">
                  <summary>Mixing endmember</summary>
                  <div className="rf-budget__fields">
                    <p className="field__hint">
                      Enter an independent source water to mix with the control. Salinity is {amount(bottles.control.salinity)} at the control and {amount(bottles.reef.salinity)} at the reef.
                    </p>
                    <BudgetInput label="Endmember salinity" value={settings.mixSalinity} onChange={v => set({ mixSalinity: v })} min={0} />
                    <BudgetInput label="Endmember TA" unit="µmol/kg" value={settings.mixTA} onChange={v => set({ mixTA: v })} />
                    <BudgetInput label="Endmember DIC" unit="µmol/kg" value={settings.mixDIC} onChange={v => set({ mixDIC: v })} min={0} />
                    <BudgetInput label="Endmember dissolved O₂ (optional)" unit="µmol/kg" value={settings.mixOxygen} onChange={v => set({ mixOxygen: v })} min={0} />
                    {controlOxygen != null
                      ? <p className="field__hint">Control dissolved O₂ is {amount(controlOxygen)} µmol/kg.</p>
                      : <BudgetInput label="Control dissolved O₂ (optional)" unit="µmol/kg" value={settings.controlOxygen} onChange={v => set({ controlOxygen: v })} min={0} />}
                  </div>
                </details>
              </>
            ) : (
              <>
                {row.calcification !== null && (
                  <dl className="rf-budget__requirements">
                    <div><dt>Shell formed</dt><dd>{amount(row.calcification)} µmol CaCO₃/kg</dd></div>
                    <div><dt>{row.id === 'respiration' ? 'Carbon respired' : 'Carbon fixed'}</dt><dd>{amount(row.organic)} µmol C/kg</dd></div>
                    <div>
                      <dt>Time to form shell</dt>
                      <dd>
                        {row.contactHours !== null ? `${amount(row.contactHours)} h` : transit?.rate === 0 ? 'No finite time at zero rate' : 'Rate needed'}
                        {row.contactHours !== null && transit && transit.residenceHours > 0 &&
                          ` (${formatNumber(row.contactHours / transit.residenceHours, { sig: 3 })}× transit)`}
                      </dd>
                    </div>
                  </dl>
                )}
                {row.id === 'production' && (
                  <>
                    <label className="field rf-budget__nitrogen">
                      <span className="field__label">Production nitrogen source</span>
                      <select className="select" value={settings.nitrogen} onChange={e => set({ nitrogen: e.target.value as EventBudgetSettings['nitrogen'] })}>
                        <option value="nitrate">Nitrate</option><option value="ammonium">Ammonium</option>
                      </select>
                    </label>
                    <SupplyCheck row={row} nutrientName={nutrient.toLowerCase()} />
                    <details className="rf-details">
                      <summary>Nutrient supply</summary>
                      <div className="rf-budget__fields">
                        <p className="field__hint">Enter the amount available per kg of water over its time at the reef, including delivery during transit.</p>
                        <BudgetInput label={`${nutrient} available`} value={settings[supplyKey]} onChange={v => set({ [supplyKey]: v })} unit="µmol/kg" min={0} />
                        <BudgetInput label="Phosphate available" value={settings.phosphateSupply} onChange={v => set({ phosphateSupply: v })} unit="µmol/kg" min={0} />
                      </div>
                    </details>
                  </>
                )}
              </>
            )}
          </section>
        ))}
      </div>
      <p className="rf-budget__contact">
        {transit
          ? <>Transit-time kernel estimates <strong>{amount(transit.residenceHours)} h</strong> over the reef at <strong>{amount(transit.rate / 2)} µmol CaCO₃/kg/h</strong>. Compare with the time each reaction budget requires.</>
          : 'Enter valid transit-time kernel settings to compare the time needed for shell formation with the transit time.'}
      </p>
      <details className="rf-details">
        <summary>How the budgets are compared</summary>
        <div className="rf-budget__fields">
          <p>Both reaction budgets use nonnegative shell formation and carbon turnover. When an exact match requires a negative amount, the closest feasible budget minimizes the sum of squared TA and DIC residuals with equal weight.</p>
          <p>Respiration releases DIC at constant TA and uses the selected respiratory quotient. Production uses Redfield C:N:P of 106:16:1 and the selected nitrogen source. Oxygen predictions include the change in oxygen saturation at the two bottle temperatures and salinities, at 1 atm, and assume no air–water oxygen exchange during transit.</p>
          <p>Conservative mixing uses the salinity difference to determine the fraction of source water. Its TA and DIC predictions use independently supplied endmember chemistry. The two reefs share a control for each event.</p>
        </div>
      </details>
    </Card>
  );
}
