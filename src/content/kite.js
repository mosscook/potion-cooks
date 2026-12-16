// The Kite station's numbers (sim/kite.js; Moss 2026-12-16): the player's spirit floats up on a string tied to the
// cafe's back, to look around in safety. Nothing out there can reach it. First guesses, to tune on the iPad.
// The sim reads them as balance.kite (merged into BALANCE through content/features.js); the client reads `light`.
export const KITE = {
  anchor: [0, 2.35, -2.1],     // where the string is tied: beetle-local x, y (over the beetle's feet), z (the back of the shell)
  string: 30,                  // how far the kite can drift from the tie point, measured along the ground: a bit past the cafe's light
  altitude: 7,                 // height over the ground it floats at
  rise: 1.4,                   // how fast it settles to that height (higher: snappier)
  bob: 0.25,                   // the slow up-and-down of a kite on the breeze
  maxSpeed: 5.5,               // drift speed with the stick all the way over
  accel: 2.2, drag: 1.3,       // easing into a drift, and drifting to a stop when let go
  turn: 2.6,                   // how fast it turns to face its drift (radians a second)
  breeze: 0.35,                // a lazy sideways wander, so it never hangs dead still
  launch: 3,                   // the speed it drifts out behind the cafe as it goes up
  // light (client only): inside a, fully lit; past b, black. Distances along the ground from the cafe; for the kite,
  // straight-line distance from the kite (so from its height it lights a small circle of ground under it).
  light: { cafe: [14, 24], kite: [6, 13] },
};
