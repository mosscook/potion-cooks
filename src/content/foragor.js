// The Foragor, the cafe's foraging bot (Moss, 2026-12-16; sim/foragor.js). First guesses.
//   reach: how far from the cafe it goes for a plant; after: seconds the cafe must stand still before it goes out
//   (below stillSpeed); rest: seconds between trips; speed / hurry: walking, and running home when the cafe moves on;
//   pickReach / pickTime: how close it gets and how long picking takes; boardReach: how close to the hatch it climbs in;
//   tripGlow: Glow each trip costs (x the Tireless evolution's bot discount)
// The sim reads them as balance.foragor (merged into BALANCE through content/features.js).
export const FORAGOR = {
  reach: 20, after: 2, stillSpeed: 0.2, rest: 1.5,
  speed: 2.6, hurry: 6, pickReach: 0.9, pickTime: 1.6, boardReach: 0.8,
  tripGlow: 1,
};
