/**
 * Seeded pseudo-random numbers for the reef Monte Carlo (documented, reproducible, platform-independent).
 *
 * Generator: xoshiro128** 1.0 (Blackman & Vigna 2021, "Scrambled linear pseudorandom number generators", ACM Trans.
 * Math. Softw. 47(4):36; reference C code xoshiro128starstar.c at prng.di.unimi.it): 128-bit state, period 2¹²⁸ − 1,
 * 32-bit outputs, all arithmetic in exact 32-bit integer operations (Math.imul, >>>), so the stream is identical on
 * every JavaScript engine.
 *
 * Seeding: the four 32-bit state words are the halves of two consecutive outputs of SplitMix64 (Steele, Lea & Flood
 * 2014; Vigna's splitmix64.c) started from the user seed (any integer 0 … 2⁵³ − 1), computed exactly with BigInt.
 * This is the seeding Vigna recommends; it never produces the all-zero state.
 *
 * Doubles: 53 random bits from two outputs (27 + 26 bits, as MT19937's genrand_res53), shifted by half an ulp so the
 * result lies strictly inside (0, 1): u = (k + ½)/2⁵³. Every distribution in the reef model is sampled by inversion
 * (quantile function applied to one u), so each scalar parameter consumes exactly one u per draw.
 */

const MASK64 = (1n << 64n) - 1n;

function splitmix64(state: bigint): { next: bigint; out: bigint } {
  const next = (state + 0x9e3779b97f4a7c15n) & MASK64;
  let z = next;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK64;
  z = z ^ (z >> 31n);
  return { next, out: z };
}

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

export interface Rng {
  /** next 32-bit unsigned integer */
  nextUint32(): number;
  /** uniform double strictly inside (0, 1), 53-bit resolution */
  uniform(): number;
  /** the seed this stream was created with */
  readonly seed: number;
}

/** Create a xoshiro128** stream from an integer seed (0 ≤ seed < 2⁵³). */
export function createRng(seed: number): Rng {
  if (!Number.isInteger(seed) || seed < 0 || seed > Number.MAX_SAFE_INTEGER) {
    throw new Error(`Seed must be an integer between 0 and 2^53 − 1 (got ${seed}).`);
  }
  let sm = BigInt(seed);
  const a = splitmix64(sm);
  sm = a.next;
  const b = splitmix64(sm);
  const s = new Uint32Array(4);
  s[0] = Number(a.out & 0xffffffffn);
  s[1] = Number(a.out >> 32n);
  s[2] = Number(b.out & 0xffffffffn);
  s[3] = Number(b.out >> 32n);
  if ((s[0] | s[1] | s[2] | s[3]) === 0) s[0] = 1; // cannot happen with SplitMix64, kept as a guard

  const nextUint32 = (): number => {
    const result = Math.imul(rotl(Math.imul(s[1], 5) >>> 0, 7), 9) >>> 0;
    const t = (s[1] << 9) >>> 0;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = rotl(s[3], 11);
    return result;
  };
  return {
    seed,
    nextUint32,
    uniform(): number {
      const hi = nextUint32() >>> 5; // 27 bits
      const lo = nextUint32() >>> 6; // 26 bits
      return (hi * 67108864 + lo + 0.5) / 9007199254740992; // (k + ½) / 2^53
    },
  };
}

/** Documentation string for reports and the UI. */
export const RNG_DESCRIPTION =
  'xoshiro128** 1.0 (Blackman & Vigna 2021) seeded by SplitMix64; 53-bit uniforms in (0, 1); every parameter sampled by inversion of its distribution function (one uniform per scalar parameter per draw).';
