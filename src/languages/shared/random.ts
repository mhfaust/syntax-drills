/** Seeded randomness, so an exercise can be generated again from its seed. */
export type Rng = {
  /** An integer from lo to hi, both included. */
  int(lo: number, hi: number): number;
  pick<T>(items: readonly T[]): T;
  /** `count` different items, in random order. */
  sample<T>(items: readonly T[], count: number): T[];
};

export function createRng(seed: number): Rng {
  /* mulberry32: small, fast and well mixed even for consecutive seeds. */
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const int = (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1));
  return {
    int,
    pick: (items) => {
      if (items.length === 0) {
        throw new Error('Nothing to pick from');
      }
      return items[int(0, items.length - 1)]!;
    },
    sample: (items, count) => {
      if (count > items.length) {
        throw new Error(`Can't sample ${count} of ${items.length} items`);
      }
      const rest = [...items];
      return Array.from({ length: count }, () => rest.splice(int(0, rest.length - 1), 1)[0]!);
    },
  };
}
