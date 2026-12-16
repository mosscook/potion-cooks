// The cafe grows (Moss 2026-12-16; src/sim/growth.js): Growth earned in a map fills toward the next molt; each molt
// is one evolution (content/evolutions.js), kept for good. First guesses, aimed at 1 or 2 molts in a normal run.
//   costs: Growth for the family's 1st, 2nd... evolution ever (after the list, x costUp each); content: per content
//   patron; ingredient: per brew that used an ingredient; wave: per cleared wave; find: the first time an avatar stands
//   on a Beast-only top. molt: seconds it takes (standing still), how still the beetle must be and for how long
//   before it starts, and how much harder feral hits land on the soft new skin.
// The sim reads them as balance.growth (merged into BALANCE through content/features.js).
export const GROWTH = {
  costs: [40, 65, 100, 150, 220], costUp: 1.4,
  content: 1, ingredient: 1, wave: 3, find: 3,
  molt: { time: 12, still: 0.2, after: 1.5, soft: 1.5 },
};
// Pebbles, the lasting currency (Moss 2026-12-16): earned in a map, kept in the family's save, spent in towns.
//   content: per content patron; wave: x the wave's number on a clear; glowPer: Glow left on arrival per pebble;
//   lostKeep: share of the run's pebbles kept when the run is lost. Read as balance.pebbles.
export const PEBBLES = { content: 1, wave: 1, glowPer: 10, lostKeep: 0.5 };
