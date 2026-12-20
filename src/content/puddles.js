// Puddles on the Mistfen road (Moss 2026-12-20: "some other simple new elements"; sim/puddles.js). Where they are is
// route data (route.puddles [x, z, r]); these are their numbers. First guesses.
//
//   slow     an avatar on foot in a puddle moves at this share of its speed (the Wader boots from Dewmere lift it to 1)
//   splash   seconds between splashes while you keep moving through one (a splash event: a sound, a ring)
//   moving   how fast you have to be going to splash
export const PUDDLES = { slow: 0.72, splash: 0.45, moving: 1.2 };
