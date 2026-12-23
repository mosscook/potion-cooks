// The Bird's potion drop (Moss, 2026-12-23: "Potion drop is their primary/basic ability, make potion dropping more
// interesting and challenging"; sim/sleepy.js). A bottle of soothing white brew keeps the speed the Bird had, so you
// lead your target; every patron in the splash dozes off for `sleep` seconds (ferals too). A dozing patron stays put and
// its wants and patience wait for it. Waking up, it can't be put back to sleep for `resist` seconds, so a swarm can be
// slowed but not held forever. Shadow spirits in the brambles are stunned like a Waiter's hit; a boss is slowed for
// `boss` seconds; a tower is mended and filled.
//   carry: bottles in hand; refill: seconds to brew the next one (one at a time, also while inside); perch: x how much
//     quicker while the Bird sits on the cafe's perch
//   gravity: how fast a bottle falls
//   radius: the splash, [from low down, from high up], heights: what counts as low and high
//   bullseye: r: this close to a patron is right on it: `hits` white-brew hits, and the bottle comes back
//   streak: splashes in a row that catch somebody widen the next by `wider` each, up to `max` steps
//   sleepK: per patron kind, a factor on `sleep` (big ones shrug it off sooner)
// The sim reads them as balance.sleepy (merged into BALANCE through content/features.js). First guesses.
export const SLEEPY = {
  carry: 4, refill: 5.5, perch: 2.5, gravity: 14, radius: [2.6, 4.4], heights: [3, 16], sleep: 6, resist: 4, boss: 2.5,
  bullseye: { r: 1, hits: 2 }, streak: { max: 4, wider: 0.3 },
  sleepK: { hollow: 0.5, strider: 0.7 },
};
