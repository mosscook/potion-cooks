// Sleepy brew drops (Moss, 2026-12-18: "Drop soothing sleepy white potion brews to stun patrons"; sim/sleepy.js).
// The Overseer carries a few bottles of soothing white brew and lets one fall from its carriage: where it splashes,
// every patron within `radius` dozes off for `sleep` seconds (ferals too: a dozing feral doesn't chase or bite).
// A dozing patron stays put and its wants and patience wait for it. Waking up, it can't be put back to sleep for
// `resist` seconds, so a swarm can be slowed but not held forever. Shadow spirits in the brambles are stunned like
// a Waiter's hit; a boss is slowed for `boss` seconds.
//   carry: bottles the Overseer holds; refill: seconds to brew the next one (one at a time, also while outside)
//   gravity: how fast a bottle falls (from about 6.5 up, it lands in under a second); sleepK: per patron kind, a
//   factor on `sleep` (big ones shrug it off sooner)
// The sim reads them as balance.sleepy (merged into BALANCE through content/features.js). First guesses.
export const SLEEPY = {
  carry: 3, refill: 8, gravity: 14, radius: 3.2, sleep: 6, resist: 4, boss: 2.5,
  sleepK: { hollow: 0.5, strider: 0.7 },
};
