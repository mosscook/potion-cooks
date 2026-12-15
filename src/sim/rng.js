// Seeded random numbers (mulberry32). The sim keeps its generator state as a plain number in the game state
// (state.rng), so a saved or sent state resumes the exact same random sequence.
export function nextRandom(seed) {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return [seed, ((t ^ t >>> 14) >>> 0) / 4294967296];
}
// draw from the state's generator: 0 <= r < 1
export function rand(S) { const [s, r] = nextRandom(S.rng); S.rng = s; return r; }
export const range = (S, a, b) => a + (b - a) * rand(S);
export const pick = (S, n) => Math.floor(rand(S) * n);
// a standalone generator (for world building and decoration, which are not part of the game state)
export function makeRandom(seed) { const box = { rng: seed }; const r = () => rand(box); r.box = box; return r; }
