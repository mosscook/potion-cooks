// Energy the Waiter can win out on the route (Moss, 2026-12-16; sim/caches.js). Each gives `glow` to the cafe and
// `brew` to the Waiter's tank. shrub: leafy glowing bushes to whack with the mace (a bomb counts too); a whack pays
// out with `chance`, then it needs `regrow` s. hive: glowing nectar hives hanging from bent stalks, `hang` above the
// ground; shoot one down (an arrow, a bomb, or a mace on a double jump) and a new one grows in `regrow` s. crack:
// cracked plugs of rubble in big stones and the border walls; only a bomb breaks one, once per run.
// The sim reads them as balance.caches (merged into BALANCE through content/features.js).
export const CACHES = {
  shrub: { count: 22, r: 0.42, h: 0.32, chance: 0.4, glow: 3, brew: 0.15, regrow: 25 },
  hive: { count: 11, r: 0.32, hang: 2.1, glow: 8, brew: 0.35, regrow: 90 },
  crack: { count: 10, r: 0.7, h: 0.45, glow: 18, brew: 0.5 },
};
