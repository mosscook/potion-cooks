// Burrower tracks (Moss, 2026-12-17: "Tracks to find and follow. Lead to buried glow and ingredients. They can't be
// seen from a distance so you have to notice them when you run close by them and then follow them closely. Markings
// of tracks show the direction. Tracks go in fun winding paths of various lengths."; sim/tracks.js).
//
// A little burrower has carried its finds off the path and buried them. Its three-toed prints wind from beside the
// path out into the forest, every toe pointing the way it went, and end at a small mound of turned earth. The prints
// only show close to an avatar on foot (`see`, fading out from `fade`), so you spot them by running near and keep
// them in sight by following closely. Standing on the mound digs it up (the Beast's claws are quicker than the
// Waiter's hands): Glow for the cafe and ingredients for your pack. A dug stash is buried again after `renew` s.
//
//   count      how many trails along the route (between the glade and the town)
//   kinds      trail lengths (m), how often each comes up (weight), what the stash holds: glow, items (ingredients),
//              rare (chance that one item is a rare one: Thornrose or Starmoth dust)
//   step       spacing of the trail's points (m); stride = spacing of the prints, gait = how far each print sits to
//              the left or right of the line
//   meander    how hard the trail swings about: [slow swing, quick wiggle] in radians, and their wavelengths (m)
//   curl       chance a trail ties a little loop somewhere along it (curlLen m long)
//   edge       trails keep within |x| < edge; apart = how far two trails keep from each other (m)
//   see/fade   prints show within `see` of an avatar on foot, at full strength within `fade`; linger = seconds a
//              print you have seen takes to fade again once you move on
//   digReach   how close to the mound you stand to dig; dig = seconds to dig it up, by avatar; decay = how fast
//              half-dug earth falls back in (share per second) when nobody digs
// The sim reads them as balance.tracks (merged into BALANCE through content/features.js).
export const TRACKS = {
  count: 17,
  kinds: {
    short: { len: [14, 20], weight: 5, glow: 10, items: 1, rare: 0 },
    winding: { len: [26, 36], weight: 4, glow: 18, items: 2, rare: 0.25 },
    long: { len: [44, 60], weight: 3, glow: 30, items: 3, rare: 0.7 },
  },
  step: 0.5, stride: 0.46, gait: 0.11,
  meander: { swing: 1.1, wiggle: 0.35, swingLen: [16, 26], wiggleLen: [4, 7] },
  curl: 0.45, curlLen: 9,
  edge: 25, apart: 4,
  see: 5, fade: 3.4, linger: 7,
  digReach: 1.1, dig: { beast: 1.2, waiter: 2.2 }, decay: 0.6,
  renew: 300,
};
