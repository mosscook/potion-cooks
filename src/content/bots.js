// Bots the players switch on at the Automate station. Each costs `glowPerSec` while on.
// `station` is the station it works (it stands at that station's bot spot in the cabin, art/cabin.js posts),
// `deck` is a rough spot near it (deck coordinates), `bay` is its parking spot.
// `evo`: every bot is an upgrade (Moss, 2026-12-16): the cafe has it once the family owns that evolution
// (content/evolutions.js, Crew branch). A tester can switch them all on without it (?dev, sim/dev.js).
// `icon`: its button at Automate (default: its station's icon).
export const BOTS = [
  { id: 'nav', evo: 'navigator', station: 'steer', name: 'Navigator', color: 0x7fe0d0, css: '#7fe0d0', glowPerSec: 0.22, deck: [1.6, 7.9], bay: [-6.0, -3.6],
    desc: 'Walks the beetle along the safe path when nobody steers',
    speed: 2,              // slowed from 3.2 (Moss, 2026-12-15)
    waypointReach: 4.5,
    // stops to open the cafe when a line builds up, or now and then
    open: { line: 3, nearCraving: 4, nearRadius: 35, randomEvery: 50, minHold: 8, maxHold: 24, cooldown: 16, firstCooldown: 12, minGlow: 12, notWithin: 25,
      // crowds (Moss, 2026-12-15): it opens for most groups and for every rush hour, holding open until the rush thins out
      groupChance: 0.7, rushMaxHold: 45 } },
  { id: 'serv', evo: 'servor', station: 'counter', name: 'Servor', color: 0xffc070, css: '#ffc070', glowPerSec: 0.22, deck: [-4.6, 1.7], bay: [-5.3, -5.4],
    desc: 'Serves spirits at the window from the rack',
    every: 1.6 },
  { id: 'brew', evo: 'brewor', station: 'brew', name: 'Brewor', color: 0xc49bff, css: '#c49bff', glowPerSec: 0.22, deck: [3.6, -3.4], bay: [-4.3, -6.9],
    desc: 'Brews 2 of whatever spirits want most when the rack is low',
    rackBelow: 8, batch: 2, time: 4.5, glowReserve: 10, lookAhead: 60, weights: { wait: 3, impatient: 3, crave: 2, feral: 1 } },
  { id: 'lob', evo: 'launchor', station: 'launch', name: 'Launchor', color: 0xff6f91, css: '#ff6f91', glowPerSec: 0.22, deck: [1.4, 3.8], bay: [-3.0, -8.0],
    desc: 'Lobs drinks at craving and feral spirits beyond the window, ferals first',
    minRange: 6, maxRange: 28, every: 2.2, retry: 0.4, aimTime: 0.9 },
  // the Foragor (sim/foragor.js, numbers in content/foragor.js): it works outside, so it has no cabin spot. Instead of a
  // cost per second it costs Glow per trip (foragor.tripGlow).
  { id: 'forage', evo: 'foragor', station: 'pantry', icon: 'pantry', name: 'Foragor', color: 0x9ff5e6, css: '#9ff5e6', glowPerSec: 0, deck: [0, 0], bay: [0, 0],
    desc: 'Picks scouted plants near the stopped cafe and brings them to the pantry' },
];
