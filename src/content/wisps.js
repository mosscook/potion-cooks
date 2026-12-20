// Will-o'-wisps over the Mistfen (Moss 2026-12-20: "some other simple new elements"; sim/wisps.js): little lost lights
// drifting low over the fen. Walk an avatar into one to catch it: it is Glow for the cafe, and it drifts back a while
// later. How many and where come from the route (route.wisps { count, seed }); these are their numbers. First guesses.
//
//   reach    how close an avatar on foot (or the Overseer, low enough) must come, and up to what height (up)
//   glow     Glow a caught wisp gives (the Wisp jar from Dewmere adds its wispGlow on top)
//   back     seconds until a caught wisp drifts back
//   drift    how far it wanders from its spot (a slow loop), and how high it floats (y: [low, high])
//   clear    no wisp closer than this to the path's start (the glade) or the town at the end
export const WISPS = { reach: 1.3, up: 2.4, glow: 3, back: 50, drift: 2.2, y: [0.8, 1.6], clear: 30 };
