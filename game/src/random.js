// Seeded random numbers (mulberry32). The same seed always builds the same
// canyon, rings and weather, so a screenshot staged from seed 1 is the same
// frame every time it is taken.
export function createRandom(seed) {
  let state = seed >>> 0;
  function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next,
    range(min, max) {
      return min + next() * (max - min);
    },
    pick(list) {
      return list[Math.floor(next() * list.length)];
    },
    // Smooth 1-D noise in [0, 1): a few sine octaves hashed from the seed.
    noise1(x) {
      const a = Math.sin(x * 0.31 + seed * 0.017) * 0.55;
      const b = Math.sin(x * 0.83 + seed * 0.043) * 0.3;
      const c = Math.sin(x * 2.17 + seed * 0.101) * 0.15;
      return 0.5 + (a + b + c) / 2;
    },
  };
}
