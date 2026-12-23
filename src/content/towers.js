// The Bird's towers (Moss, 2026-12-23: "only have one of each to deploy"; sim/towers.js). First guesses. A tower's
// level is its player's rank in it (content/levels.js), 1..3: per-level numbers are arrays [lvl 1, lvl 2, lvl 3].
//   sink: how fast a seed spins down (units a second), falls: [shortest, longest] fall in seconds; drift: seconds of
//     the Bird's own speed a seed is carried on by; open: seconds it takes to open up once it has landed
//   minFromCafe / spacing: where a tower may stand; packDist: a kettle or net this far from the cafe (a beacon or
//     scout: this far behind it, or farDist away) flies home to its Bird as a seed
//   mend: seconds before a seed can be dropped again: home (fetched by the claw), broken (fetched in pieces)
// The sim reads them as balance.towers (merged into BALANCE through content/features.js).
export const TOWERS = {
  sink: 6.5, falls: [0.5, 2.2], drift: 0.3, open: 0.8, minFromCafe: 4.5, spacing: 2.4, packDist: 45, farDist: 120,
  mend: { home: 1.5, broken: 18 },
  kinds: {
    // a kettle that squirts white brew at the `targets` nearest patrons in `range` that want something, every `every`
    // seconds: a white-brew hit each. A tank of `tank` squirts; a potion drop, or a trip home, fills it again
    kettle: { name: 'Kettle', hp: [45, 65, 90], range: [7, 8.5, 10], every: [1.2, 1, 0.8], targets: [1, 2, 3], tank: [18, 26, 36] },
    // a fractal net on low posts: holds up to `holds` spirits that come in under it (radius) until it is picked up
    // (skip: kinds too big for it)
    net: { name: 'Net', hp: [60, 90, 130], radius: [2.6, 3.2, 3.9], holds: [3, 5, 8], skip: ['hollow'] },
    // a beam of light everyone outside sees; the fog lifts within `sight`; met: how close the cafe comes to have reached it
    beacon: { name: 'Beacon', hp: [50, 80, 120], sight: [11, 15, 20], met: 6 },
    // floats ahead for `time` seconds at `speed`, `height` over the ground, clearing the fog within `sight`. Its
    // wayfinding: every `think` seconds it looks `looks` ways within `fan` radians either side, `ahead` far, and turns
    // (turn: radians a second) to the darkest; straight: how much it minds keeping to the way it was sent
    scout: { name: 'Scout', hp: 1, time: [18, 26, 36], speed: [4.5, 5.2, 6], sight: [8, 10, 12], height: 3.4, think: 0.5, looks: 9, fan: 1.9, ahead: 16, turn: 1.6, straight: 2.2 },
  },
};
