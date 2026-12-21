// Calls across the room (the unified design's PR 5, "Calls across the room"): what the Bar needs and what is coming,
// shown on every iPad as small pictures, so a child who can't shout across the room still gets the message. Rules in
// sim/calls.js; the pictures in game/calls.js (bubbles), game/features/calls.js (the Map, the minimaps and a light
// over the plant). Everything here is a first guess for playtesting.
//
//   every     seconds between the sim's looks at what the Bar needs (a pin comes or goes at most this late)
//   pins      forage pins at once, at most (the design: 3)
//   reach     a pin points at the nearest ripe plant of its ingredient within this far of the cafe, on ground the Map
//             has seen (fog hides the rest: scouting still matters). With none, the pin still calls, with no spot
//   ahead     the road-ahead calls, while the cafe walks (its shutters shut): every (seconds between looks at the road
//             ahead: sim/prep.js roadAhead), again (seconds before the same tell is called again), min (patrons of
//             one mood ahead before it is worth a call)
export const CALLS = {
  every: 0.5,
  pins: 3,
  reach: 140,
  ahead: { every: 1, again: 30, min: 1 },
};
