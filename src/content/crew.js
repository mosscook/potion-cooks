// The bots as a team (Moss, 2026-12-16: "play more as a team and take advantage of the things we've added since they
// were created"; sim/crew.js). First guesses; the sim reads them as balance.crew (merged through content/features.js).
export const CREW = {
  think: 0.5,              // seconds between the Navigator's rethinks of its plan
  // Navigator
  nav: {
    stuck: 8, stuckMove: 1.5, detour: 6,   // a goal it gets no closer to than stuckMove in `stuck` seconds is skipped for `detour` seconds (back to the path)
    markTries: 2,                           // a marker it gets stuck on this many times is taken off the map
    look: 9, pad: 1.6,                      // steering round rocks: how far ahead it looks, and the room it gives them
    arrive: 2.5,                            // this close to a stop spot it halts
    // rest and hide: low on Glow (or a swarm warned with the cafe weak), it heads for a hollow and beds down there
    restBelow: 0.3,                         // x the sac: heads for a hollow below this
    restOpenBelow: 0.15,                    // x the sac: no hollow in reach, it rests where it is below this
    restUntil: 0.9,                         // x the sac: gets up again (or when the hollow has filled it: rested)
    hideBelow: 0.5,                         // a swarm warning with the sac under this: it hides in a hollow
    hideReach: 18,                          // ...but only one this close (with a swarm coming or on, it never walks far to rest)
    hollowAhead: 45, hollowBehind: 12,      // how far ahead (and back) along the route it goes for a hollow
    // waiting for the family: an avatar out farther than this from the hatch, or the Overseer out at all, holds it
    waitFar: 9, waitMax: 60,               // ...for at most waitMax seconds, then it moves on (and says so)
    // forage stops: with the Foragor, when the pantry holds fewer than forageBelow (or a ticket wants a topping the
    // shelf lacks), scouted ripe ground plants in reach make it stop until they are picked
    forageBelow: 6,
    forageAhead: 24,                        // looks this far ahead of the cafe for a stop spot
    forageMax: 30, forageCooldown: 15,      // longest forage stop, and the gap before the next
  },
  // Servor
  serv: {
    rescueBelow: 4,        // with a person at the Counter, it only serves patrons this close to running out of patience (or sipping on the shell)
    orders: true,          // writes a ticket for a patron whose drink isn't on the rack, so the Brewor (and Brew) see what's coming
  },
  // Brewor
  brew: {
    ticket: 4,             // weight of each drink still owed on the rail that the rack doesn't hold
    lowGlow: 0.25,         // x the sac: below this it only brews a drink somebody in line is waiting for
  },
  // Foragor (sim/foragor.js)
  forage: {
    wanted: 8,             // a topping a ticket is waiting for counts as this much nearer
    danger: 7,             // it won't go for a plant with a feral this close, and turns back if one comes this close
  },
  // Launchor
  lob: {
    guard: 9,              // ferals this close to a family avatar outside or a tower come first
    skipNear: 20,          // with the cafe open and the window staffed, craving patrons nearer than this are left to walk up to it
    whiteAbove: 0.4,       // x the sac: above this it lobs white brew at a feral when the rack has nothing for it
  },
};
