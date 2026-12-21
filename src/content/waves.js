// Swarm waves (Moss 2026-12-16): each map runs numbered waves, slowly harder, instead of rush hour.
//   wave n spends a budget of b0 x growth^(n-1) on spirits (cost per kind below; kinds unlock as the waves go on);
//   first / every: seconds to the first wave and from one wave's start to the next (never less than `breather` after
//   a clear); warn: seconds of warning, with the side it comes from; over: seconds it takes to arrive; dist / spread:
//   where it gathers; need: hunger on arrival, minus needDrop per wave (they turn feral sooner); maxTime: a wave not
//   cleared by then just passes (no bounty); bounty + perWave x n is paid on a clear, plus a savings bonus of
//   `interest` x the Glow you hold (at most interestMax). unlock: wave count x this = the route progress that picks
//   the kinds (patrons' sim.from), so tougher kinds join as the waves go on.
//
// Swarm nests (Moss 2026-12-17: "preplace swarms/waves or have an indication where they will start, so they can
// better scout, anticipate and avoid until ready, while not filling up the map with lots of idle entities"). Each map
// has a few nests along the route: plain spots, nobody in them until their wave hatches. The next wave always comes out
// of one nest you can see (and find on the Map), its pods showing how many are coming and the drink each wants.
//   nests.count: nests per map (a couple more than waves, so passing one by still leaves one ahead); from / gap: the
//   first nest's z and the z steps between them; side: how far off the Navigator's path (alternating sides); r: size;
//   behind: a nest this far behind the cafe is passed by (the next ahead takes its turn); reach: once the wave is due,
//   a nest farther than this from the cafe holds it (ripe) until the cafe comes this close, or `hold` seconds pass;
//   poke: the cafe this close to the next nest wakes its wave early (avatars never do) (the warning starts); its spirits come
//   out at the nest and go straight for the cafe (they don't wait to notice it).
// Bounty raised about 3x (Moss 2026-12-21, from 6 + 3 x n): the balance test (test/sim/balance.test.js) found clears
//   were only 3 to 6% of a road's Glow, far under the unified design's 20 to 25% band for wave bounties.
// seatCheck (the unified design: "waves get every seat a target"): each wave's kinds give at least n of these seats a
//   target, by their best seat (content/patrons.js seat), swapping a spirit or two for a kind that does if not
//   (sim/waves.js seatCheck). The Bar keeps the rack full in a wave, so it is not one of them.
// The sim reads them as balance.waves (merged into BALANCE through content/features.js).
export const WAVES = {
  on: true, count: 8, first: 90, every: [75, 90], breather: 25, warn: 12, over: 9, dist: 30, spread: 5,
  b0: 6, growth: 1.3, unlock: 0.4, need: [26, 42], needDrop: 3, needMin: 12, maxTime: 95,
  bounty: 20, perWave: 10, interest: 0.05, interestMax: 8,
  cost: { spirit: 1, drifter: 1, hopper: 1.5, strider: 2, inchling: 2.5, pillbug: 3, duskwing: 3 },
  sides: ['ahead', 'ahead', 'left', 'right', 'behind'],
  seatCheck: { n: 2, seats: ['launch', 'ground', 'air'] },
  nests: { count: 12, from: 58, gap: [27, 34], side: [10, 19], r: 3, behind: 12, reach: 46, hold: 45, poke: 5 },
};
