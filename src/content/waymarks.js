// The Overseer's waymarks (sim/waymarks.js; Moss 2026-12-18): stars, warnings and trails it lays on the map from
// above, which also show on the ground for the steerer. First guesses. The sim reads them as balance.waymarks
// (merged into BALANCE through content/features.js).
export const WAYMARKS = {
  spots: 10,                                       // stars and warnings out at once (one more drops the oldest)
  trails: 3,                                       // trails out at once (one more drops the oldest)
  points: 40,                                      // points in one trail (a full trail finishes itself)
  spacing: 3,                                      // the Overseer lays a trail point every this far as it glides
  near: 3,                                         // a spot this close to where you mark is the same spot (tap again to take it away)
  reach: 6,                                        // the beetle this close to a trail point walks it (and every point before it)
  reveal: 6,                                       // a pin the Overseer drops uncovers this much fog round it (it looked there)
};
