// Tower defense (Moss 2026-12-16): towers the Overseer drops around the stopped cafe. First guesses; see the plan's
// "Tower swarms" and "Energy economy". Levels are 1..3: per-level numbers are arrays [lvl 1, lvl 2, lvl 3].
//   max: towers on the ground at once; reach: how close under the Overseer a tower must be to pour into or salvage;
//   minFromCafe / spacing: where a tower may stand; packDist: towers this far behind the beetle fold into the kit
//   (keeping their level) and drop again for free; pour: Glow per pour, what a pour repairs; ups: pours from each
//   level to the next; salvage: share of what you put in that comes back.
// The sim reads them as balance.towers (merged into BALANCE through content/features.js).
export const TOWERS = {
  max: 6, reach: 2.6, minFromCafe: 4.5, spacing: 2.4, packDist: 40, minGlowAfter: 2,
  pour: { glow: 4, repair: 25 }, ups: [3, 5], salvage: 0.5,
  kinds: {
    // a small stone golem with a spout: mists white brew at the nearest spirits that want something (a white-brew hit each)
    sprinkler: { cost: 15, hp: [30, 45, 60], range: [6, 7.5, 8.5], every: [1.4, 1.15, 0.95], targets: [1, 2, 2], tank: [12, 18, 24] },
    // a spittlebug's foam patch: spirits wading through it slow right down
    snare: { cost: 10, hp: [40, 60, 80], radius: [2.4, 3, 3.5], slow: [0.45, 0.35, 0.28] },
  },
};
