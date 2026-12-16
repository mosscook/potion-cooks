// Swarm waves (Moss 2026-12-16): each map runs numbered waves, slowly harder, instead of rush hour.
//   wave n spends a budget of b0 x growth^(n-1) on spirits (cost per kind below; kinds unlock as the waves go on);
//   first / every: seconds to the first wave and from one wave's start to the next (never less than `breather` after
//   a clear); warn: seconds of warning, with the side it comes from; over: seconds it takes to arrive; dist / spread:
//   where it gathers; need: hunger on arrival, minus needDrop per wave (they turn feral sooner); maxTime: a wave not
//   cleared by then just passes (no bounty); bounty + perWave x n is paid on a clear, plus a savings bonus of
//   `interest` x the Glow you hold (at most interestMax). unlock: wave count x this = the route progress that picks
//   the kinds (patrons' sim.from), so tougher kinds join as the waves go on.
// The sim reads them as balance.waves (merged into BALANCE through content/features.js).
export const WAVES = {
  on: true, count: 8, first: 90, every: [75, 90], breather: 25, warn: 12, over: 9, dist: 30, spread: 5,
  b0: 6, growth: 1.3, unlock: 0.4, need: [26, 42], needDrop: 3, needMin: 12, maxTime: 95,
  bounty: 6, perWave: 3, interest: 0.05, interestMax: 8,
  cost: { spirit: 1, drifter: 1, hopper: 1.5, strider: 2, inchling: 2.5, pillbug: 3, duskwing: 3 },
  sides: ['ahead', 'ahead', 'left', 'right', 'behind'],
};
