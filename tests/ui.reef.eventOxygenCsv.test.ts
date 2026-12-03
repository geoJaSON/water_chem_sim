import { describe, expect, it } from 'vitest';
import { seawaterDensity } from '../src/engine';
import { parseEventOxygenCsv } from '../src/ui/modules/reef/eventOxygenCsv';

const head = 'datetime_utc,site,aou,do_mgl,ta_µmolkg-1,dic_µmolkg-1';
const sc = '2021-07-27 06:30,sc,-2,6,2146.1,1996.69';
const sr1 = '2021-07-27T06:38:30Z,sr1,4.7,7,2063.8,2000.75';
const sr2 = '7/27/2021 6:45:00 AM,sr2,-2,6.5,2094,1994.97';
const pair1 = '7/27 02:30 SR1';
const pair2 = '7/27 02:30 SR2';
const read = (...lines: string[]) => parseEventOxygenCsv(lines.join('\n'));

describe('local event oxygen CSV', () => {
  it('pairs a shared control once for each reef in its UTC sampling window and retains real zeroes', () => {
    const r = read(head, sr2, sc, sr1);
    expect(r.issues).toEqual([]);
    expect(r.pairs[pair1].deltaAOU).toBeCloseTo(6.7);
    expect(r.pairs[pair1].controlOxygen).toBeCloseTo(6 * 1e6 / (31.998 * seawaterDensity(24.986, 29.6)));
    expect(r.pairs[pair2].deltaAOU).toBe(0);
    expect(r.pairs[pair2].controlOxygen).toBe(r.pairs[pair1].controlOxygen);
    expect(read(head, sc.replace('-2,6,', '-2,0,'), sr1).pairs[pair1].controlOxygen).toBe(0);
  });

  it('accepts the minimal header, a BOM, TSV, common US UTC formats and negative AOU', () => {
    const r = read('\uFEFFsite\tdatetime_utc\taou', 'SC\t7/27/21 06:35 UTC\t0', 'SR1\t2021-07-27T06:43:00.123+00:00\t-7');
    expect(r.issues).toEqual([]);
    expect(r.pairs[pair1]).toEqual({ deltaAOU: -7, controlOxygen: null });
  });

  it('counts duplicate, invalid or missing AOU readings as ambiguous or unavailable only for affected contrasts', () => {
    const r = read(head, sc, sr1, sr1, sr2);
    expect(Object.keys(r.pairs)).toEqual([pair2]);
    expect(r.issues.join(' ')).toMatch(/duplicate bottle/);
    expect(read(head, sc, sc, sr1, sr2).pairs).toEqual({});
    for (const v of ['NaN', '', 'bad', '-999', 'Infinity', '1000']) {
      const mixed = read(head, sc, sr1.replace('4.7,', v + ','), sr2);
      expect(Object.keys(mixed.pairs)).toEqual([pair2]);
      expect(mixed.issues.length).toBeGreaterThan(0);
    }
    expect(read(head, sc, sr1.replace('4.7,', 'NaN,'), sr1).pairs).toEqual({});
  });

  it('rejects contradictory chemistry and accepts ordinary rounding or missing optional observations', () => {
    const bad = read(head, sc, sr1.replace('2063.8', '2080'));
    expect(bad.pairs).toEqual({});
    expect(bad.issues.join(' ')).toMatch(/TA or DIC differs/);
    const rounded = read(head, sc, sr1.replace('2063.8,2000.75', '2064,2001'));
    expect(rounded.pairs[pair1].deltaAOU).toBeCloseTo(6.7);
    const absent = read(head, sc.replace(',6,2146.1,1996.69', ',-1,nan,nan'), sr1);
    expect(absent.pairs[pair1].controlOxygen).toBeNull();
    expect(absent.issues.join(' ')).toMatch(/do_mgl/);
  });

  it('requires an actual control match, valid timestamps and an unambiguous column for each observed quantity', () => {
    for (const t of ['2021-07-27 06:29:59', '2021-07-27 06:45:01', '2021-07-27 06:36 EDT', '2021-06-57 06:35', '2021-07-26 30:35']) {
      const r = read(head, sc, sr1.replace('2021-07-27T06:38:30Z', t));
      expect(r.pairs).toEqual({});
      expect(r.issues.length).toBeGreaterThan(0);
    }
    expect(read(head, sr1).issues.join(' ')).toMatch(/needs an SC bottle/);
    expect(read(head, sc).issues.join(' ')).toMatch(/needs a reef bottle/);
    expect(read(head, sc, sr1 + ',0').issues.join(' ')).toMatch(/number of cells/);
    expect(read(head.replace('datetime_utc', 'time'), sc, sr1).issues.join(' ')).toMatch(/headers/);
    expect(read(head + ',aou', sc + ',0', sr1 + ',6').pairs).toEqual({});
    expect(read(head, sc, sr1.replace('sr1', 'other')).pairs).toEqual({});
  });
});
