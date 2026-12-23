/** A small seeded random source (mulberry32). The same seed gives the same level. */
export type Rnd = { (): number; range(lo: number, hi: number): number; pick<T>(list: readonly T[]): T };

export function createRnd(seed: number): Rnd {
  let a = (seed * 2654435761) >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, {
    range: (lo: number, hi: number) => lo + (hi - lo) * next(),
    pick: <T>(list: readonly T[]) => list[Math.min(list.length - 1, Math.floor(next() * list.length))],
  });
}
