// Sky treasures (Moss, 2026-12-16: "floating treasures that only the Overseer can collect", now the Bird; sim/sky.js). Seed-borne
// treasures drift high over the route, far above anything that walks or jumps, so only the Bird can
// fly through them. Each run they are all back. count: how many along the route; height: how high over the ground
// they drift (the Bird flies from just over the ground to 26 up); drift: how far each sways on the breeze; pick: how close (across the
// ground) the Bird must pass to catch one, pickY: and how close up or down. kinds (weight: how often it is that kind):
//   puff    a dandelion puff carrying a bead of Glow: `glow` to the cafe
//   pebble  a winged maple seed carrying a pebble: `pebbles` for the family save
//   bottle  a bottle of white brew in a bubble: fills up all the Bird's bottles at once
// The sim reads them as balance.sky (merged into BALANCE through content/features.js).
export const SKY = {
  count: 19, height: [6.4, 8.4], drift: 0.9, pick: 2.1, pickY: 2.2,
  kinds: { puff: { weight: 7, glow: 10 }, pebble: { weight: 3, pebbles: 2 }, bottle: { weight: 4 } },
};
