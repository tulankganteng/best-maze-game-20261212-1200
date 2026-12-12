// A tiny seeded random generator (mulberry32) so every garden is
// reproducible from its seed: the same seed always grows the same maze,
// which is what makes the screenshot scenes and daily runs comparable.
export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (lo, hi) => lo + next() * (hi - lo),
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
    shuffle(list) {
      const copy = list.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    },
  };
}

// The seed for a garden: the run seed folded with the level number, so a
// whole five-garden run is one number a player can share and replay.
export function levelSeed(runSeed, levelIndex) {
  return (runSeed ^ Math.imul(levelIndex + 1, 0x9e3779b1)) >>> 0;
}
