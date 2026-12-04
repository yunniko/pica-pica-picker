// Seeded random numbers for reproducible fuzz tests. FUZZ_SEED=<n> replays a run; failures print the seed.
export const SEED = Number(process.env.FUZZ_SEED ?? 20261204) >>> 0;

/** mulberry32: small, fast, good enough for test inputs. */
export function rng(seed = SEED) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random "#RRGGBB" from `rand`. */
export const randomHex = (rand) =>
  "#" +
  [0, 0, 0]
    .map(() =>
      Math.floor(rand() * 256)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")
    .toUpperCase();
