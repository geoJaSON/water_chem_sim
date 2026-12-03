import { describe, expect, it } from 'vitest';
import { tomasettiFigureDeltaAou, tomasettiPairs } from '../src/data/tomasetti2023';

describe('Tomasetti Fig. 8b oxygen contrasts', () => {
  it('preserves the published distribution across the nine paired events', () => {
    const pairs = tomasettiPairs();
    const values = pairs.map(({ event, reef }) => tomasettiFigureDeltaAou(event, reef.site));
    expect(values).toHaveLength(18);
    expect(values.every((v) => v !== null)).toBe(true);
    const sorted = values.filter((v): v is number => v !== null).sort((a, b) => a - b);
    expect(sorted.filter((v) => v < 0)).toHaveLength(7);
    expect((sorted[8] + sorted[9]) / 2).toBeCloseTo(1.2);
    expect(sorted[0]).toBeCloseTo(-30.4, 0);
    expect(sorted.at(-1)).toBeCloseTo(55.2, 0);
  });

  it('retains reef identity and does not turn a difference into an absolute control observation', () => {
    expect(tomasettiFigureDeltaAou('7/27 02:30', 'SR1')).toBe(6.7);
    expect(tomasettiFigureDeltaAou('7/16 14:45', 'SR2')).toBe(3);
    expect(tomasettiFigureDeltaAou('7/27 06:15', 'SR2')).toBe(0.5);
    expect(tomasettiFigureDeltaAou('7/27 02:30', 'SC')).toBeNull();
    expect(tomasettiFigureDeltaAou('unknown event', 'SR1')).toBeNull();
  });
});
