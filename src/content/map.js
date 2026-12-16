// The Map station's numbers (sim/map.js; Moss 2026-12-16): fog of visitation and navigation markers. First guesses.
// The sim reads them as balance.map (merged into BALANCE through content/features.js).
export const MAP = {
  cell: 3,                                         // fog grid cell size (world units)
  beetleSight: 9,                                  // the beetle uncovers this far around itself as it walks
  beastSight: 16,                                  // a Beast out scouting uncovers this far around itself
  marks: 6,                                        // markers waiting at once
  reach: 6,                                        // the beetle this close to the next marker reaches it
  near: 2.5,                                       // a tap this close to a marker takes it away
};
