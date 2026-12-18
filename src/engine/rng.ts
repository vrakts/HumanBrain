// Seeded pseudo-random generator (mulberry32). Its whole state is one
// 32-bit integer, so it can be saved and restored exactly.

export interface RngState {
  s: number;
}

export function seedRng(seed: number): RngState {
  return { s: seed >>> 0 };
}

/** Next float in [0, 1). Mutates the state. */
export function nextFloat(r: RngState): number {
  r.s = (r.s + 0x6d2b79f5) >>> 0;
  let t = r.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Next unsigned 32-bit integer. */
export function nextUint(r: RngState): number {
  return Math.floor(nextFloat(r) * 4294967296) >>> 0;
}

export function nextInt(r: RngState, n: number): number {
  return Math.floor(nextFloat(r) * n);
}

/** A standalone generator function, for code that expects Math.random. */
export function rngFunction(seed: number): () => number {
  const st = seedRng(seed);
  return () => nextFloat(st);
}
