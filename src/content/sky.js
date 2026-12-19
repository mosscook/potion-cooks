// Sky treasures (Moss, 2026-12-16: "floating treasures that only the Overseer can collect"; sim/sky.js). Seed-borne
// treasures drift high over the route, far above anything that walks or jumps, so only the Overseer's balloon can
// sweep through them. Each run they are all back. count: how many along the route; height: how high over the ground
// they drift (the balloon floats at about 6.5); drift: how far each sways on the breeze; pick: how close (across the
// ground) the balloon must pass to catch one. kinds (weight: how often it is that kind):
//   puff    a dandelion puff carrying a bead of Glow: `glow` to the cafe
//   pebble  a winged maple seed carrying a pebble: `pebbles` for the family save
//   seed    a tower seed in a bubble: a free level 1 tower of its kind in the kit, to drop anywhere
// The sim reads them as balance.sky (merged into BALANCE through content/features.js).
export const SKY = {
  count: 19, height: [6.4, 8.4], drift: 0.9, pick: 2.1,
  kinds: { puff: { weight: 7, glow: 10 }, pebble: { weight: 3, pebbles: 2 }, seed: { weight: 4 } },
};
