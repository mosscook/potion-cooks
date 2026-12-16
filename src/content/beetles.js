// Beetle cafe body presets for makeBeetle(style) in src/art/assets.js. Every part is placed from these numbers,
// so a new preset (or a metamorphosis stage) is just another entry. The viewer's Beetle page cycles them.
export const BEETLE_STYLES = {
  // The Cozy beetle (Moss, 2026-12-15): chibi and squat, ellipsoid head the pilot becomes, energy-sac abdomen,
  // swivel launcher with a gunner seat, single-line legs that tuck under while serving, and a little ecosystem
  // riding along. Built by makeCafeBeetle in src/art/cafe-beetle.js (kind: 'cozy'); its own knobs are COZY_DEFAULTS.
  // sim: what the sim needs from the body (beetle-local): keep it in step with cozyGeometry() there.
  cozy:   { name: 'Cozy', kind: 'cozy', desc: 'Chibi, squat and lived in: a round wing-cover dome, a head the pilot becomes, an energy sac that swells with Glow, a swivel launcher with a gunner seat.',
            sim: { shellTop: 1.93, launcher: { y: 2.74, z: -0.33, reach: 0.52 } } },
  sleek:  { name: 'Sleek', desc: 'The long, low anime dung beetle: tapered wing covers, lantern horn, spindly legs.',
            E: [1.6, 0.92, 1.7], eTaper: [0.2, 0.25], P: [1.5, 0.72, 0.84], y: 1.3, head: 1, horn: [0.8, 0.55], prongs: 0, legReach: 1, legThick: 1, facets: [14, 8], grooves: 2, ball: 0, gun: 1 },
  chibi:  { name: 'Chibi', desc: 'Short and domed, a big head and stubby thick legs. Toy-like but still a dung beetle.',
            E: [1.5, 1.22, 1.32], eTaper: [0.08, 0.12], P: [1.42, 0.86, 0.72], y: 1.08, head: 1.25, horn: [0.5, 0.35], prongs: 0, legReach: 0.84, legThick: 1.7, facets: [10, 6], grooves: 1, ball: 0, gun: 0.8 },
  bun:    { name: 'Bun', desc: 'Nearly round, like a steamed bun on tiny legs. The most chibi of the set.',
            E: [1.48, 1.5, 1.22], eTaper: [0, 0.04], P: [1.2, 0.78, 0.58], y: 0.98, head: 1.05, horn: [0.32, 0.15], prongs: 0, legReach: 0.74, legThick: 2.1, facets: [9, 6], grooves: 0, ball: 0, gun: 0.72 },
  roller: { name: 'Roller', desc: 'Pushes a glowing glass brew ball with its hind legs: the cafe keeps its stock in the ball.',
            E: [1.5, 1.05, 1.45], eTaper: [0.12, 0.18], P: [1.4, 0.78, 0.76], y: 1.18, head: 1.12, horn: [0.55, 0.45], prongs: 0, legReach: 0.92, legThick: 1.35, facets: [11, 7], grooves: 1, ball: 1.45, gun: 0.82 },
  knight: { name: 'Knight', desc: 'A long sweeping horn and two forward prongs on a flared shield. Proud, a little dramatic.',
            E: [1.55, 0.98, 1.75], eTaper: [0.22, 0.28], P: [1.72, 0.86, 0.96], y: 1.42, head: 1.05, horn: [1.75, 0.3], prongs: 0.62, legReach: 1.08, legThick: 1.05, facets: [14, 8], grooves: 2, ball: 0, gun: 1 },
};
