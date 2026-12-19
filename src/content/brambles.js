// Bramble mazes and their shadow spirits (sim/brambles.js; Moss 2026-12-16). First guesses.
// The sim reads them as balance.bramble (merged into BALANCE through content/features.js).
export const BRAMBLE = {
  hedge: 0.3, pad: 0.35, fence: 2.3,               // hedge thickness, a body's radius against it, the beetle's distance from a thicket
  linger: 6, rise: 1.4, sink: 1.2,                 // shadows stay up this long after the last avatar leaves; rising / sinking take this long
  patrolSpeed: 1, searchSpeed: 1.8, chaseSpeed: 3.2, turn: 3,   // slowed down (Moss 2026-12-16): a Waiter (top 5) outruns a chase; the Beast easily, but loudly
  sight: { range: 7, half: 0.55 },                 // the cone in front: how far, and half its angle (radians); hedges block it
  feel: 1.2,                                       // right up close a shadow finds you whichever way it faces
  hear: { range: 5, fast: 0.55 },                  // hears an avatar moving faster than this share of its top speed, through hedges
  search: 4,                                       // seconds it looks round where it heard you, or lost sight of you
  reach: 0.6, reachUp: 1.2,                        // the catch: this close (inside the Waiter's mace lunge), and not more than reachUp above it (jump over one!)
  sapGlow: 5, spill: true, sated: 4,               // a catch saps this much Glow, spills the pack, then the shadow rests this long
  door: 0.6,                                       // a caught avatar is thrown out this far past its nearest entrance (which is half a cell outside the fence)
  stun: 2.5,                                       // a white-brew hit (the Waiter's mace or an arrow) dazzles a shadow this long
  heart: { glow: 12, regrow: 120, reach: 1.1 },    // the bramble heart in each maze's deepest cell
};
