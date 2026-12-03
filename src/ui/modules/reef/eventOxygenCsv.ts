import { TOMASETTI_TABLE5, tomasettiPairs, type TomasettiSample } from '../../../data/tomasetti2023';
import { seawaterDensity } from '../../../engine';
import { oxygenSaturation } from '../../../processes';
import { parseDelimited, parseNumberCell } from '../../lib/csv';
import { pairKey } from './anomalyModel';

export interface ImportedEventOxygen {
  deltaAOU: number;
  controlOxygen: number | null;
}

export interface EventOxygenImport {
  pairs: Record<string, ImportedEventOxygen>;
  issues: string[];
}

const columns = {
  datetime: ['datetimeutc'],
  site: ['site'],
  aou: ['aou', 'aouumolkg1', 'aouumolkg'],
  oxygen: ['domgl', 'domgl1'],
  ta: ['ta', 'taumolkg1', 'taumolkg'],
  dic: ['dic', 'dicumolkg1', 'dicumolkg'],
};
const numericOptions = { fillValues: [-999, -9999] };
const bottles = TOMASETTI_TABLE5.map(sample => ({ sample, start: Date.parse(sample.utc) }));
const windowMs = 15 * 60 * 1000; // Authors' reported 15-minute bottle sampling windows.

/** The file column is explicitly UTC. Accept unambiguous year-first dates and US month/day/year, without locale parsing. */
function utcTime(raw: string): number | null {
  const text = raw.trim().replace(/\s*(?:UTC|Z|\+00:?00)$/i, '').trim();
  const timestamp = /^(\d{1,4})([-/])(\d{1,2})\2(\d{1,4})[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?\s*(AM|PM)?$/i.exec(text);
  if (!timestamp) return null;
  const [, first, sep, middle, last, h, m, s, fraction, meridiem] = timestamp;
  const yearFirst = first.length === 4;
  if (!yearFirst && (sep !== '/' || last.length !== 4 && last.length !== 2)) return null;
  // Two-digit years in the US export format refer to this 2021 field campaign.
  const year = yearFirst ? Number(first) : Number(last) + (last.length === 2 ? 2000 : 0);
  const month = Number(yearFirst ? middle : first);
  const day = Number(yearFirst ? last : middle);
  let hour = Number(h);
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (meridiem.toUpperCase() === 'PM' ? 12 : 0);
  }
  if (hour > 23 || Number(m) > 59 || Number(s ?? 0) > 59) return null;
  const ms = Date.UTC(year, month - 1, day, hour, Number(m), Number(s ?? 0), Number((fraction ?? '').padEnd(3, '0').slice(0, 3)));
  const date = new Date(ms);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? ms : null;
}

/** The table reports TA/DIC to at least the nearest tenth. Allow rounding on either side, up to whole-unit file precision. */
function chemistryAgrees(raw: string | undefined, known: number): boolean {
  const cell = parseNumberCell(raw, numericOptions);
  if (cell.kind === 'missing') return true;
  if (cell.kind !== 'number') return false;
  const [mantissa, exponent] = raw!.trim().toLowerCase().split('e');
  const decimals = mantissa.split('.')[1]?.length ?? 0;
  const fileStep = Math.min(1, 10 ** (Number(exponent ?? 0) - decimals));
  return Math.abs(cell.value - known) <= 0.05 + fileStep / 2 + 1e-9;
}

/** Read a local discrete carbchem.csv-style file. Any pair with ambiguous or incomplete AOU is withheld. */
export function parseEventOxygenCsv(text: string): EventOxygenImport {
  const { rows, lines } = parseDelimited(text);
  const result: EventOxygenImport = { pairs: {}, issues: [] };
  const headers = (rows[0] ?? []).map(raw => raw.trim().toLowerCase().replace(/[µμ]/g, 'u').replace(/[^a-z0-9]/g, ''));
  const indices = {} as Record<keyof typeof columns, number>;
  for (const key of Object.keys(columns) as (keyof typeof columns)[]) {
    const matching = headers.flatMap((header, i) => columns[key].includes(header) ? [i] : []);
    if (matching.length > 1) result.issues.push(`More than one column matches ${key}. Keep one column per quantity.`);
    indices[key] = matching[0] ?? -1;
  }
  if ([indices.site, indices.datetime, indices.aou].includes(-1)) result.issues.push('The file needs datetime_utc, site and aou (µmol/kg) column headers.');
  if (result.issues.length) return result;

  const readings = new Map<TomasettiSample, { aou: number; oxygen: number | null } | null>();
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const site = row[indices.site]?.trim().toUpperCase();
    const utc = utcTime(row[indices.datetime] ?? '');
    const line = `Line ${lines[i]}`;
    if (utc === null) {
      result.issues.push(`${line}: use a UTC date and time such as 2021-07-27 06:30.`);
      continue;
    }
    const matches = bottles.filter(({ sample, start }) => sample.site === site && utc >= start && utc <= start + windowMs);
    if (matches.length !== 1) {
      result.issues.push(`${line}: expected one SC, SR1 or SR2 bottle within a Table 5 event’s 15-minute UTC sampling window.`);
      continue;
    }
    const { sample } = matches[0];
    const label = `${line} (${sample.event} ${sample.site})`;
    if (readings.has(sample)) {
      readings.set(sample, null);
      result.issues.push(`${label}: duplicate bottle. Keep one row for this site and event.`);
      continue;
    }
    readings.set(sample, null); // Even a rejected row makes a later row for this bottle ambiguous.
    if (row.length !== headers.length) {
      result.issues.push(`${label}: the number of cells differs from the header. Check delimiters and leave empty cells in place.`);
      continue;
    }
    if (!chemistryAgrees(row[indices.ta], sample.alkalinity) || !chemistryAgrees(row[indices.dic], sample.dic)) {
      result.issues.push(`${label}: check the bottle identity. TA or DIC differs from Table 5 beyond reporting precision.`);
      continue;
    }
    const aou = parseNumberCell(row[indices.aou], numericOptions);
    if (aou.kind !== 'number') {
      result.issues.push(`${label}: enter a measured AOU in µmol/kg.`);
      continue;
    }
    // Negative AOU is valid (supersaturation); excess over saturation implies negative dissolved O₂.
    // Allow whole-unit reporting precision at the upper boundary.
    if (aou.value > oxygenSaturation(sample.temperature, sample.salinity) + 0.5) {
      result.issues.push(`${label}: AOU exceeds O₂ saturation at the bottle’s temperature and salinity at 1 atm. Check units.`);
      continue;
    }
    const doMgL = parseNumberCell(row[indices.oxygen], numericOptions);
    let oxygen: number | null = null;
    if (doMgL.kind === 'number' && doMgL.value >= 0) {
      oxygen = (doMgL.value * 1e6) / (31.998 * seawaterDensity(sample.temperature, sample.salinity));
      if (!Number.isFinite(oxygen)) oxygen = null;
    }
    if (doMgL.kind !== 'missing' && oxygen === null) result.issues.push(`${label}: do_mgl must be nonnegative mg/L. Only AOU was retained.`);
    readings.set(sample, { aou: aou.value, oxygen });
  }

  for (const { event, reef, control } of tomasettiPairs()) {
    const reefReading = readings.get(reef);
    const controlReading = readings.get(control);
    if (reefReading && controlReading) {
      result.pairs[pairKey({ event, reef: reef.site })] = { deltaAOU: reefReading.aou - controlReading.aou, controlOxygen: controlReading.oxygen };
    } else if (reefReading && !readings.has(control)) {
      result.issues.push(`${event} ${reef.site} needs an SC bottle from the same event.`);
    }
  }
  for (const [sample, reading] of readings) {
    if (reading && sample.site === 'SC' && !TOMASETTI_TABLE5.some(s => s.event === sample.event && s.site !== 'SC' && readings.has(s))) {
      result.issues.push(`${sample.event} SC needs a reef bottle from the same event.`);
    }
  }
  if (!Object.keys(result.pairs).length) result.issues.push('No complete pairs. Provide one SC and at least one reef bottle with AOU for the same sampling event.');
  return result;
}
