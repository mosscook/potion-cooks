// The Bird's claw (Moss, 2026-12-23; sim/claw.js): it lowers on a cable to pick up its own towers, pull up spotted
// boobytraps and, with the Carry upgrade, carry other players.
//   reach: how far from straight under the Bird a thing may be (across the ground); slack: how much farther it may
//     drift off while the claw is on its way
//   lower: [shortest, longest] seconds to lower it; perUnit: seconds more per unit of height; it reels in a little faster
//   grip: seconds it grips a trap before it comes loose; hang: how far under the Bird a carried player hangs
// The sim reads it as balance.claw (merged into BALANCE through content/features.js). First guesses.
export const CLAW = { reach: 3.4, slack: 2.6, lower: [0.35, 1.3], perUnit: 0.06, grip: 0.6, hang: 1.1 };
