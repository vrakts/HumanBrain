/** A fresh seed for a new life. Lives outside the engine on purpose. */
export function randomSeed(): number {
  const c = (globalThis as { crypto?: Crypto }).crypto;
  if (c?.getRandomValues) return c.getRandomValues(new Uint32Array(1))[0]!;
  return (Date.now() ^ 0x9e3779b9) >>> 0;
}
