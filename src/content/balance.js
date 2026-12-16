// Balance numbers for the cafe run. First guesses unless a note says Moss set them.
// Times are seconds, distances are world units (the beetle is about 3 long), Glow is the shared fuel/health meter.
export const BALANCE = {
  glow: { start: 100, max: 150, low: 25 },
  rack: { max: 18, start: [0, 1, 2] },              // max tripled from 6 (Moss, 2026-12-15); start = drink indices
  beetle: {
    steerSpeed: 2.4,                                 // slowed from 5, then 3 (Moss, 2026-12-15)
    accel: 3, turnRate: 1.5, rockPad: 2.3, sideMargin: 4,
    sandSlow: 0.5, waterSlow: 0.55,
    glowPerSec: 0.42,                                // at full steer speed, x(1 + sand + 1.2 water)
  },
  cafe: { openAfter: 2.5, openAfterAtCounter: 0.3 }, // still seconds before the beetle opens for service
  deck: { walkSpeed: 6.5, padRadius: 1.5, rx: 6.2, rz: 9.2, start: [0, 0.3] },   // roomier cabin (Moss, 2026-12-15); start clear of the Map table and its pad
  avatar: { kind: 'beast', out: [3.2, 0, -1.5], leash: 60, returnReach: 4, reach: 14, targetR: 0.3, targetH: 0.42 },   // kind: the default avatar (players pick Beast or Waiter at the Exit); reach: how far the Waiter looks for spirits; targetR/H: a patron's hit sphere (radius, height of its middle). Exit: out = where the avatar steps out (beetle-local x, y, z), leash = how far it may roam, returnReach = how close to the hatch it must be to climb back in (Leave)
  spirits: {
    need: [55, 100], drain: [0.9, 1.8], craveBelow: 45,
    wanderSpeed: 0.8, activeAhead: 60,
    craveRadius: 50, craveRadiusOpen: 75, craveSpeed: 4.6, craveSpeedOpen: 5.6,
    queueRadius: 2.4, queueSpacing: 1.5, patience: 22, impatientSipPerSec: 1.8, impatientRefill: 6,
    feralChase: 70, feralSpeed: 4.6, feralReach: 2.9, feralReachTower: 1.3, feralHitEvery: 2.4, feralHit: 5, feralHitOpen: 2, feralCalmAt: 36,
    // cafe-mode modifiers (Moss, 2026-12-15): patrons calmer while the cafe is open
    openDrain: 0.5, openPatience: 0.4, openSip: 0.5,
    // patron kinds (content/patrons.js) spawn next to the plain patron by weight; this is the plain one's weight
    plainWeight: 3,
  },
  // occasional groups and 'rush hour' swarms of craving spirits (Moss, 2026-12-15); first guesses
  crowds: {
    notWithin: 45,                                   // no crowds this close to town
    dropBehind: 90,                                  // crowd spirits this far behind the beetle leave
    group: { first: 35, every: [45, 75], size: [3, 5], ahead: [28, 44], spread: 3.5, need: [30, 44], sameWant: 0.6 },
    rush: { first: 110, every: [140, 200], size: [10, 14], over: 14, linger: 12, ahead: [-8, 48], need: [26, 44] },
  },
  tips: { quick: 16, served: 12, impatient: 5, launch: 9, launchFeral: 5, wrongDrinkGlow: 1, quickAbove: 12 },
  launch: { range: 30, splash: 3.4, cooldown: 0.45, gravity: -20, flightPerUnit: 1 / 15, flight: [0.55, 1.7], stun: 1.2, wrongDrinkNeed: 30,
    // basic white brew (Moss, 2026-12-15: "drains smaller amounts of energy", 3 hits fulfil a spirit; balance later)
    white: { glow: 1, minGlowAfter: 2, hits: 3, needPerHit: 20, tip: 3 } },
  // the Counter (and Servor) can only serve while the cafe is open (Moss, 2026-12-15)
  counter: { onlyWhenOpen: true },
  // high places (sim/perches.js): stepUp = the highest ledge you walk up without jumping (and how far above a top you
  // must be before it counts as floor); edge = how far past the rim you still stand on a top; pad = a body's radius
  // against the walls (the same as against rocks)
  perch: { stepUp: 0.3, edge: 0.15, pad: 0.35 },
  // foraging (Moss, 2026-12-16): plants along the route, the Beast's cargo pack, the cabin pantry. First guesses.
  forage: {
    night: 420,                                      // seconds from dusk (0) to the small hours (1): ripe windows use this clock
    moonbeam: { period: 40, on: 0.45 },              // a moonlit plant is lit for this share of each period (its own phase)
    pickReach: 1.3,                                  // how close the Beast must be to a plant to harvest it
    high: 2.5,                                       // a perch top this far over everything around it is Beast-only: habitat 'high' grows there
    avatars: ['beast', 'waiter'],                    // who forages: the Beast (panniers) and the Waiter (a sling under its tank), Moss 2026-12-16
    pack: 4, slowPerItem: 0.06,                      // pack slots (towns sell bigger ones later); each full slot slows the carrier
    pantry: 24,                                      // cabin shelves
    unloadReach: 3.5,                                // the pack empties into the pantry this close to the hatch (or on Leave)
    brewBonus: 1,                                    // extra drinks when a brew uses its matching ingredient
  },
  // bramble mazes and their shadow spirits (Moss, 2026-12-16; sim/brambles.js). First guesses.
  bramble: {
    hedge: 0.3, pad: 0.35, fence: 2.3,               // hedge thickness, a body's radius against it, the beetle's distance from a thicket
    linger: 6, rise: 1.4, sink: 1.2,                 // shadows stay up this long after the last avatar leaves; rising / sinking take this long
    patrolSpeed: 1.5, searchSpeed: 2.6, chaseSpeed: 4.3, turn: 4,   // a Waiter (top 5) just outruns a chase; the Beast easily, but loudly
    sight: { range: 7, half: 0.55 },                 // the cone in front: how far, and half its angle (radians); hedges block it
    feel: 1.2,                                       // right up close a shadow finds you whichever way it faces
    hear: { range: 5, fast: 0.55 },                  // hears an avatar moving faster than this share of its top speed, through hedges
    search: 4,                                       // seconds it looks round where it heard you, or lost sight of you
    reach: 0.6, reachUp: 1.2,                        // the catch: this close (inside the Waiter's mace lunge), and not more than reachUp above it (jump over one!)
    sapGlow: 5, spill: true, sated: 4,               // a catch saps this much Glow, spills the pack, then the shadow rests this long
    stun: 2.5,                                       // a white-brew hit (the Waiter's mace or an arrow) dazzles a shadow this long
    heart: { glow: 12, regrow: 120, reach: 1.1 },    // the bramble heart in each maze's deepest cell
  },
  // the Map station (sim/map.js, Moss 2026-12-16): fog of visitation and navigation markers. First guesses.
  map: {
    cell: 3,                                         // fog grid cell size (world units)
    beetleSight: 9,                                  // the beetle uncovers this far around itself as it walks
    beastSight: 16,                                  // a Beast out scouting uncovers this far around itself
    marks: 6,                                        // markers waiting at once
    reach: 6,                                        // the beetle this close to the next marker reaches it
    near: 2.5,                                       // a tap this close to a marker takes it away
  },
  brew: {
    cost: 6, minGlowAfter: 2, yields: [1, 2, 2, 3],  // drinks made by 0..3 good actions
    stir: { speed: 2.3, speedUp: 1.18, width: 1.15, narrow: 0.1, minWidth: 0.8 },
    pour: { start: 0.12, rate: 0.3, rateUp: 1.15, bands: [0.22, 0.48, 0.74], bandJitter: 0.06, bandAbove: 0.14, bandW: 0.13, bandShrink: 0.015 },
    pick: { slots: [0.55, 1.1, 1.65, 2.2, 2.75], first: 0.35, every: 1.05, grow: 0.9, ripe: 0.8, ripeShrink: 0.1, wilt: 0.6 },
  },
  // tower defense (Moss 2026-12-16): towers the Overseer drops around the stopped cafe. First guesses; see the plan's
  // "Tower swarms" and "Energy economy". Levels are 1..3: per-level numbers are arrays [lvl 1, lvl 2, lvl 3].
  //   max: towers on the ground at once; reach: how close under the Overseer a tower must be to pour into or salvage;
  //   minFromCafe / spacing: where a tower may stand; packDist: towers this far behind the beetle fold into the kit
  //   (keeping their level) and drop again for free; pour: Glow per pour, what a pour repairs; ups: pours from each
  //   level to the next; salvage: share of what you put in that comes back.
  towers: {
    max: 6, reach: 2.6, minFromCafe: 4.5, spacing: 2.4, packDist: 40, minGlowAfter: 2,
    pour: { glow: 4, repair: 25 }, ups: [3, 5], salvage: 0.5,
    kinds: {
      // a small stone golem with a spout: mists white brew at the nearest spirits that want something (a white-brew hit each)
      sprinkler: { cost: 15, hp: [30, 45, 60], range: [6, 7.5, 8.5], every: [1.4, 1.15, 0.95], targets: [1, 2, 2], tank: [12, 18, 24] },
      // a spittlebug's foam patch: spirits wading through it slow right down
      snare: { cost: 10, hp: [40, 60, 80], radius: [2.4, 3, 3.5], slow: [0.45, 0.35, 0.28] },
    },
  },
  // swarm waves (Moss 2026-12-16): each map runs numbered waves, slowly harder, instead of rush hour.
  //   wave n spends a budget of b0 x growth^(n-1) on spirits (cost per kind below; kinds unlock as the waves go on);
  //   first / every: seconds to the first wave and from one wave's start to the next (never less than `breather` after
  //   a clear); warn: seconds of warning, with the side it comes from; over: seconds it takes to arrive; dist / spread:
  //   where it gathers; need: hunger on arrival, minus needDrop per wave (they turn feral sooner); maxTime: a wave not
  //   cleared by then just passes (no bounty); bounty + perWave x n is paid on a clear, plus a savings bonus of
  //   `interest` x the Glow you hold (at most interestMax). unlock: wave count x this = the route progress that picks
  //   the kinds (patrons' sim.from), so tougher kinds join as the waves go on.
  waves: {
    on: true, count: 8, first: 90, every: [75, 90], breather: 25, warn: 12, over: 9, dist: 30, spread: 5,
    b0: 6, growth: 1.3, unlock: 0.4, need: [26, 42], needDrop: 3, needMin: 12, maxTime: 95,
    bounty: 6, perWave: 3, interest: 0.05, interestMax: 8,
    cost: { spirit: 1, drifter: 1, hopper: 1.5, strider: 2, inchling: 2.5, pillbug: 3, duskwing: 3 },
    sides: ['ahead', 'ahead', 'left', 'right', 'behind'],
  },
  // the cafe grows (Moss 2026-12-16; src/sim/growth.js): Growth earned in a map fills toward the next molt; each molt
  // is one evolution (content/evolutions.js), kept for good. First guesses, aimed at 1 or 2 molts in a normal run.
  //   costs: Growth for the family's 1st, 2nd... evolution ever (after the list, x costUp each); content: per content
  //   patron; ingredient: per brew that used an ingredient; wave: per cleared wave; find: the first time an avatar stands
  //   on a Beast-only top. molt: seconds it takes (standing still), how still the beetle must be and for how long
  //   before it starts, and how much harder feral hits land on the soft new skin.
  growth: {
    costs: [40, 65, 100, 150, 220], costUp: 1.4,
    content: 1, ingredient: 1, wave: 3, find: 3,
    molt: { time: 12, still: 0.2, after: 1.5, soft: 1.5 },
  },
  // pebbles, the lasting currency (Moss 2026-12-16): earned in a map, kept in the family's save, spent in towns.
  //   content: per content patron; wave: x the wave's number on a clear; glowPer: Glow left on arrival per pebble;
  //   lostKeep: share of the run's pebbles kept when the run is lost
  pebbles: { content: 1, wave: 1, glowPer: 10, lostKeep: 0.5 },
};
