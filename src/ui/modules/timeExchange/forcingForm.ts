/**
 * Editable (text) description of a time-dependent forcing and its conversion to the box model's `Forcing`
 * (src/models/forcing.ts). Values stay as text while editing; `parseForcing` returns the Forcing or field errors.
 * The model's own `validateForcing` is always run on the result, so the UI never accepts what the model rejects.
 *
 * Kinds offered here: constant, pulse (optionally repeated), diel cycle (hour of the maximum, t = 0 is midnight),
 * seasonal cycle (day of the maximum, period) and a user time series (days, linear or step, held or periodic).
 * Any kind except a pulse can be clipped at ≥ 0 (e.g. light-driven production that must not reverse at night).
 *
 * A time series is limited to MAX_SERIES_CHARS characters wherever its text comes from (typed or pasted, a scenario
 * file, browser storage): a longer series is kept as it is, never cut or replaced, and reported as a field error
 * wherever it is used, so the scenario does not run until the series is shortened.
 */
import { validateForcing, type Forcing } from '../../../models/forcing';
import { parseInputNumber } from '../../components/NumberField';
import { formatNumber } from '../../lib/format';
import { isRecord } from '../../lib/storage';
import { reportNotRecord, reportReplaced, textValue } from './sanitize';

export type ForcingKind = 'constant' | 'pulse' | 'diel' | 'seasonal' | 'series';

export const FORCING_KINDS: readonly ForcingKind[] = ['constant', 'pulse', 'diel', 'seasonal', 'series'];

export const FORCING_KIND_LABEL: Record<ForcingKind, string> = {
  constant: 'Constant',
  pulse: 'Pulse',
  diel: 'Diel',
  seasonal: 'Seasonal',
  series: 'Series',
};

export interface ForcingForm {
  kind: ForcingKind;
  /** constant value, or the value during a pulse */
  value: string;
  /** value outside a pulse (blank = 0) */
  base: string;
  /** pulse start, days */
  start: string;
  /** pulse duration, days */
  duration: string;
  /** pulse repeat interval, days (blank = single pulse) */
  every: string;
  /** number of pulses when repeated (blank = unlimited) */
  count: string;
  /** diel / seasonal mean */
  mean: string;
  /** diel / seasonal amplitude (half the peak-to-trough range) */
  amplitude: string;
  /** diel: hour of the maximum, 0–24 (t = 0 is midnight) */
  peakHour: string;
  /** seasonal: day of the run at which the maximum occurs */
  peakDay: string;
  /** seasonal period, days (blank = 365.25) */
  period: string;
  /** clip at ≥ 0 */
  clipZero: boolean;
  /** time series text: one "time value" pair per line (days), comma, tab or space separated */
  series: string;
  interpolation: 'linear' | 'step';
  outside: 'hold' | 'periodic';
  /** period of a periodic series, days */
  seriesPeriod: string;
}

export const EMPTY_FORCING: ForcingForm = {
  kind: 'constant',
  value: '0',
  base: '0',
  start: '0',
  duration: '1',
  every: '',
  count: '',
  mean: '0',
  amplitude: '0',
  peakHour: '12',
  peakDay: '0',
  period: '365.25',
  clipZero: false,
  series: '0 0\n10 0',
  interpolation: 'linear',
  outside: 'hold',
  seriesPeriod: '',
};

export function forcingForm(patch: Partial<ForcingForm>): ForcingForm {
  return { ...EMPTY_FORCING, ...patch };
}

/** A constant forcing form. */
export function constantForm(value: number | string): ForcingForm {
  return forcingForm({ kind: 'constant', value: String(value) });
}

export type ForcingErrors = Partial<Record<keyof ForcingForm, string>>;

export interface ForcingSpec {
  /** used in messages, e.g. "Wind speed" */
  name: string;
  kinds: readonly ForcingKind[];
  /** smallest value the forcing may take anywhere (e.g. 0 for wind) */
  min?: number;
  /** the forcing must stay > 0 (e.g. salinity) */
  positive?: boolean;
  /** no jumps allowed (pulses or step series), e.g. a prescribed salinity */
  continuous?: boolean;
}

export interface ParsedSeries {
  times: number[];
  values: number[];
  error?: string;
}

/**
 * Longest series text that is read and run, in characters: at about 15 characters a line, some 13,000 "time value"
 * lines (hourly values for about a year and a half). It bounds the parsing done on every edit.
 */
export const MAX_SERIES_CHARS = 200_000;

const count = (n: number) => n.toLocaleString('en-US');

/** Field error for a series over MAX_SERIES_CHARS (its text is kept as it is). */
export function seriesTooLongText(length: number): string {
  return `This series has ${count(length)} characters, more than the ${count(MAX_SERIES_CHARS)} that can be used: use fewer points or fewer digits.`;
}

/**
 * Parse "time value" lines (days). Blank lines and lines starting with # are ignored; a text header line is skipped.
 * A line with more than two numbers is rejected (never truncated): a decimal comma ("12,5") would otherwise split
 * into two numbers and be read as 12. A text over MAX_SERIES_CHARS is not parsed: it is reported as an error.
 */
export function parseSeriesText(text: string): ParsedSeries {
  if (text.length > MAX_SERIES_CHARS) return { times: [], values: [], error: seriesTooLongText(text.length) };
  const times: number[] = [];
  const values: number[] = [];
  const lines = text.split(/\r\n|\n|\r/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === '' || line.startsWith('#')) continue;
    const parts = line.split(/[\s,;]+/).filter((p) => p !== '');
    if (parts.length < 2) return { times, values, error: `Line ${i + 1}: expected "time value".` };
    const t = parseInputNumber(parts[0]);
    const v = parseInputNumber(parts[1]);
    if (!Number.isFinite(t) || !Number.isFinite(v)) {
      if (times.length === 0 && /[a-z]/i.test(line)) continue; // header
      return { times, values, error: `Line ${i + 1}: "${line}" is not two numbers.` };
    }
    if (parts.length > 2) {
      return {
        times,
        values,
        error: `Line ${i + 1}: expected two numbers (time value), found ${parts.length} in "${line}". Use a point as the decimal mark (12.5, not 12,5).`,
      };
    }
    if (times.length > 0 && !(t > times[times.length - 1])) {
      return { times, values, error: `Line ${i + 1}: times must increase strictly (${t} after ${times[times.length - 1]}).` };
    }
    times.push(t);
    values.push(v);
  }
  if (times.length === 0) return { times, values, error: 'Enter at least one "time value" line.' };
  return { times, values };
}

function num(text: string, errors: ForcingErrors, key: keyof ForcingForm, label: string, blank?: number): number {
  const s = text.trim();
  if (s === '' && blank !== undefined) return blank;
  const v = parseInputNumber(s);
  if (!Number.isFinite(v)) errors[key] = `${label}: enter a number.`;
  return v;
}

/** Lowest value the forcing can take (exact for every kind offered here). */
export function lowestValue(f: Forcing): number {
  if (typeof f === 'number') return f;
  switch (f.kind) {
    case 'constant':
      return f.value;
    case 'pulse':
      return Math.min(f.value, f.base ?? 0);
    case 'diel':
    case 'seasonal':
      return f.mean - Math.abs(f.amplitude);
    case 'series':
      return Math.min(...f.values);
    case 'clip':
      return Math.max(lowestValue(f.forcing), f.min ?? -Infinity);
    default:
      return Number.NaN;
  }
}

/** Convert the form to a Forcing; returns field errors (and null) when it is not valid. */
export function parseForcing(form: ForcingForm, spec: ForcingSpec): { forcing: Forcing | null; errors: ForcingErrors } {
  const errors: ForcingErrors = {};
  if (!spec.kinds.includes(form.kind)) {
    errors.kind = `${spec.name}: a ${FORCING_KIND_LABEL[form.kind].toLowerCase()} forcing is not available here.`;
    return { forcing: null, errors };
  }
  let f: Forcing | null = null;
  switch (form.kind) {
    case 'constant': {
      const v = num(form.value, errors, 'value', 'Value');
      f = v;
      break;
    }
    case 'pulse': {
      const value = num(form.value, errors, 'value', 'Pulse value');
      const start = num(form.start, errors, 'start', 'Start');
      const duration = num(form.duration, errors, 'duration', 'Duration');
      const base = num(form.base, errors, 'base', 'Value outside the pulse', 0);
      const every = num(form.every, errors, 'every', 'Repeat interval', Number.NaN);
      const count = num(form.count, errors, 'count', 'Number of pulses', Number.NaN);
      if (Number.isFinite(duration) && !(duration > 0)) errors.duration = 'Duration must be > 0 d.';
      if (form.every.trim() !== '' && Number.isFinite(every) && !(every > duration)) {
        errors.every = 'The repeat interval must be longer than the pulse.';
      }
      if (form.count.trim() !== '' && Number.isFinite(count) && !(Number.isInteger(count) && count >= 1)) {
        errors.count = 'Enter a whole number ≥ 1.';
      }
      if (form.count.trim() !== '' && form.every.trim() === '') errors.count = 'A pulse count needs a repeat interval.';
      f = {
        kind: 'pulse',
        value,
        start,
        duration,
        ...(base !== 0 ? { base } : {}),
        ...(form.every.trim() !== '' ? { every } : {}),
        ...(form.count.trim() !== '' ? { count } : {}),
      };
      break;
    }
    case 'diel': {
      const mean = num(form.mean, errors, 'mean', 'Mean');
      const amplitude = num(form.amplitude, errors, 'amplitude', 'Amplitude');
      const hour = num(form.peakHour, errors, 'peakHour', 'Hour of the maximum');
      if (Number.isFinite(hour) && !(hour >= 0 && hour <= 24)) errors.peakHour = 'Hour of the maximum must be between 0 and 24.';
      f = { kind: 'diel', mean, amplitude, peak: hour / 24 };
      break;
    }
    case 'seasonal': {
      const mean = num(form.mean, errors, 'mean', 'Mean');
      const amplitude = num(form.amplitude, errors, 'amplitude', 'Amplitude');
      const peak = num(form.peakDay, errors, 'peakDay', 'Day of the maximum');
      const period = num(form.period, errors, 'period', 'Period', 365.25);
      if (Number.isFinite(period) && !(period > 0)) errors.period = 'Period must be > 0 d.';
      f = { kind: 'seasonal', mean, amplitude, peak, ...(period !== 365.25 ? { period } : {}) };
      break;
    }
    case 'series': {
      const s = parseSeriesText(form.series);
      if (s.error) errors.series = s.error;
      let period: number | undefined;
      if (form.outside === 'periodic') {
        period = num(form.seriesPeriod, errors, 'seriesPeriod', 'Period');
        if (Number.isFinite(period) && !(period > 0)) errors.seriesPeriod = 'Period must be > 0 d.';
        else if (Number.isFinite(period) && s.times.length > 0 && s.times[s.times.length - 1] - s.times[0] >= period) {
          errors.seriesPeriod = 'A periodic series must span less than one period.';
        }
      }
      f = {
        kind: 'series',
        times: s.times,
        values: s.values,
        interpolation: form.interpolation,
        outside: form.outside,
        ...(period !== undefined ? { period } : {}),
      };
      break;
    }
  }
  if (Object.keys(errors).length > 0 || f === null) return { forcing: null, errors };
  if (form.clipZero && form.kind !== 'pulse' && form.kind !== 'constant') f = { kind: 'clip', forcing: f, min: 0 };
  try {
    validateForcing(f, spec.name);
  } catch (e) {
    errors.kind = e instanceof Error ? e.message : String(e);
    return { forcing: null, errors };
  }
  if (spec.continuous && (form.kind === 'pulse' || (form.kind === 'series' && form.interpolation === 'step'))) {
    errors.kind = `${spec.name} must change continuously: use a constant, seasonal or linearly interpolated series.`;
    return { forcing: null, errors };
  }
  const lo = lowestValue(f);
  if (spec.positive && !(lo > 0)) {
    errors.kind = `${spec.name} must stay above 0 (lowest value ${formatNumber(lo, { sig: 4 })}).`;
    return { forcing: null, errors };
  }
  if (spec.min !== undefined && lo < spec.min) {
    errors.kind = `${spec.name} must stay ≥ ${spec.min} (lowest value ${formatNumber(lo, { sig: 4 })}).`;
    return { forcing: null, errors };
  }
  return { forcing: f, errors };
}

/** Echo of a parsed series, e.g. "3 points, t = 0–30 d, values 12.5–18.7", or null when it does not parse. */
export function describeSeries(text: string, unit = ''): string | null {
  const s = parseSeriesText(text);
  if (s.error || s.times.length === 0) return null;
  const n = s.times.length;
  const lo = s.values.reduce((m, x) => Math.min(m, x), Infinity);
  const hi = s.values.reduce((m, x) => Math.max(m, x), -Infinity);
  const f = (x: number) => formatNumber(x, { sig: 6 });
  const u = unit ? ` ${unit}` : '';
  return `${n} point${n === 1 ? '' : 's'} read, t = ${f(s.times[0])}–${f(s.times[n - 1])} d, values ${lo === hi ? f(lo) : `${f(lo)}–${f(hi)}`}${u}`;
}

/** One-line description of a forcing form, e.g. "pulse: 1000 µmol/kg/d from day 1 for 0.1 d". */
export function describeForcing(form: ForcingForm, unit = ''): string {
  const u = unit ? ` ${unit}` : '';
  const clip = form.clipZero && form.kind !== 'pulse' && form.kind !== 'constant' ? ', clipped at ≥ 0' : '';
  switch (form.kind) {
    case 'constant':
      return `constant ${form.value}${u}`;
    case 'pulse': {
      const rep = form.every.trim() !== '' ? `, every ${form.every} d${form.count.trim() !== '' ? ` × ${form.count}` : ''}` : '';
      const base = form.base.trim() !== '' && form.base.trim() !== '0' ? `, ${form.base}${u} otherwise` : '';
      return `pulse ${form.value}${u} from day ${form.start} for ${form.duration} d${rep}${base}`;
    }
    case 'diel':
      return `diel ${form.mean} ± ${form.amplitude}${u}, maximum at ${form.peakHour} h${clip}`;
    case 'seasonal':
      return `seasonal ${form.mean} ± ${form.amplitude}${u}, maximum on day ${form.peakDay}${form.period.trim() !== '' && form.period.trim() !== '365.25' ? `, period ${form.period} d` : ''}${clip}`;
    case 'series': {
      const s = parseSeriesText(form.series);
      const what = s.error ? 'series that cannot be read' : `series of ${s.times.length} point${s.times.length === 1 ? '' : 's'}`;
      return `${what} (${form.interpolation}, ${form.outside === 'periodic' ? `periodic ${form.seriesPeriod} d` : 'held outside'})${clip}`;
    }
  }
}

/**
 * Accept a stored/imported forcing form. A field present but unusable falls back to `fallback` and is listed in
 * `warnings` under `path` (e.g. "wind.kind"). The series text is kept whatever its length: one over MAX_SERIES_CHARS
 * is reported where it is parsed, exactly as when it is typed.
 */
export function sanitizeForcing(raw: unknown, fallback: ForcingForm, warnings?: string[], path = ''): ForcingForm {
  if (!isRecord(raw)) {
    reportNotRecord(raw, path, warnings);
    return { ...fallback };
  }
  const kind = FORCING_KINDS.includes(raw.kind as ForcingKind) ? (raw.kind as ForcingKind) : fallback.kind;
  const out: ForcingForm = {
    kind,
    value: textValue(raw.value, fallback.value),
    base: textValue(raw.base, fallback.base),
    start: textValue(raw.start, fallback.start),
    duration: textValue(raw.duration, fallback.duration),
    every: textValue(raw.every, fallback.every),
    count: textValue(raw.count, fallback.count),
    mean: textValue(raw.mean, fallback.mean),
    amplitude: textValue(raw.amplitude, fallback.amplitude),
    peakHour: textValue(raw.peakHour, fallback.peakHour),
    peakDay: textValue(raw.peakDay, fallback.peakDay),
    period: textValue(raw.period, fallback.period),
    clipZero: typeof raw.clipZero === 'boolean' ? raw.clipZero : fallback.clipZero,
    series: typeof raw.series === 'string' ? raw.series : fallback.series,
    interpolation: raw.interpolation === 'step' || raw.interpolation === 'linear' ? raw.interpolation : fallback.interpolation,
    outside: raw.outside === 'periodic' || raw.outside === 'hold' ? raw.outside : fallback.outside,
    seriesPeriod: textValue(raw.seriesPeriod, fallback.seriesPeriod),
  };
  reportReplaced(raw, out, path, warnings);
  return out;
}
