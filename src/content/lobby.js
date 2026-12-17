// The practice lobby (Moss, 2026-12-17): potioncooks.com opens on a practice run in the Lantern Glade instead of a
// title page. Full daylight, nothing can go wrong, and a run starts when everyone stands on the start pad beside the
// cafe for a few seconds. Rules in sim/lobby.js; the yard's plants, shrubs and puffs are placed by sim/yard.js.
// Places are world units (the glade's middle is route.glade, x 0, z 7; the cafe wakes at x 0, z 8 facing north, its
// serving window on the west (x < 0) and the hatch on the east). First guesses.
//
//   leash       the cafe may walk this far from where it woke (a little steering practice, never out of the glade)
//   roam        avatars (and patrons) stay this close to the glade's middle
//   patrons     the trickle: at most `max` at once, one every `every` seconds (the first after `first`), appearing on a
//               ring `ring` out, already craving (need), of these kinds (plain 'spirit' and the gentle common ones;
//               the Strider only comes once the cafe has its launcher). They never turn feral and never give up.
//   pads.start  the start pad: when every player stands on it for `count` seconds, the run begins
//   pads.wardrobe   the customise station: standing on it opens the spirit maker (game/lobby.js)
//   renew       seconds until a picked plant, a spent shrub or hive, or a caught sky puff is back (they all renew)
//   yard        what grows round the glade for practice (sim/yard.js adds them to the world, so they are there in
//               every run, a little garden round the start; only the lobby renews them this fast and keeps them all
//               ripe): plants [ingredient id, x, z] (no thornrose: it only grows up where the Beast climbs), caches ['shrub', x, z] | ['hive', x, z, stalk x, stalk z],
//               sky [x, z, height over the ground] (sky puffs, Glow only: no pebbles or tower seeds at the start)
// The sim reads them as balance.lobby (merged into BALANCE through content/features.js).
export const LOBBY = {
  leash: 3.5, roam: 26,
  patrons: { max: 4, every: [6, 11], first: 2.5, ring: [19, 23], need: [18, 40],
    kinds: ['spirit', 'drifter', 'hopper', 'inchling', 'pillbug', 'duskwing', 'strider'] },
  pads: { start: { x: 6.6, z: 12.6, r: 1.8 }, wardrobe: { x: 5.8, z: 1.2, r: 1.3 } },
  count: 3,
  renew: 6,
  yard: {
    plants: [['emberberry', -12.4, 3.2], ['emberberry', -9.6, -3.4], ['dewdrop', -12.2, 12.6], ['dewdrop', 13.4, 10.2],
      ['mossbulb', -5.2, -5.6], ['mossbulb', 12.8, 0.4], ['moonpetal', 9.2, -4.6], ['puffcap', 9.6, 16.4], ['ambersap', -8.6, 17.2]],
    caches: [['shrub', -14.6, 7.4], ['shrub', 14.8, 5.6], ['shrub', -3.6, -7.8], ['hive', 13.2, 15.8, 14.4, 16.6], ['hive', -14.2, -1.6, -15.4, -2.2]],
    sky: [[-6.5, 1.5, 6.6], [7.5, 17, 7.2], [12.5, -2.5, 6.8], [-11, 14.5, 7]],
  },
};
