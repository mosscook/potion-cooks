// Foraging (sim/forage.js; Moss 2026-12-16): plants along the route, the Beast's cargo pack, the cabin pantry. First guesses.
// The sim reads them as balance.forage (merged into BALANCE through content/features.js).
export const FORAGE = {
  night: 420,                                      // seconds from dusk (0) to the small hours (1): ripe windows use this clock
  moonbeam: { period: 40, on: 0.45 },              // a moonlit plant is lit for this share of each period (its own phase)
  pickReach: 1.3,                                  // how close the Beast must be to a plant to harvest it
  runReach: { beast: 2.2 },                        // extra reach at full speed, by avatar (fly-by harvesting, Moss 2026-12-16): grows with speed
  snatch: 0.6,                                     // a Harvest tap on the move with no ripe plant in reach yet waits this long for one (Moss 2026-12-17)
  ahead: 0.35,                                     // the Harvest button shows this many seconds of running early (it shows the plant ahead)
  high: 2.5,                                       // a perch top this far over everything around it is Beast-only: habitat 'high' grows there
  avatars: ['beast', 'waiter'],                    // who forages: the Beast (panniers) and the Waiter (a sling under its tank), Moss 2026-12-16
  pack: 4, slowPerItem: 0.06,                      // pack slots (towns sell bigger ones later); each full slot slows the carrier
  pantry: 24,                                      // cabin shelves
  unloadReach: 3.5,                                // the pack empties into the pantry this close to the hatch (or on Leave)
  brewBonus: 1,                                    // extra drinks when a brew uses its matching ingredient
};
