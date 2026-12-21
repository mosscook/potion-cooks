// Balance numbers for the cafe run. First guesses unless a note says Moss set them.
// Numbers that belong to one feature live in that feature's own file (content/features.js lists them).
// Times are seconds, distances are world units (the beetle is about 3 long), Glow is the shared fuel/health meter.
import * as FEATURES from './features.js';
import { BREW_GAMES } from './brew-games.js';
import { DRINKS } from './drinks.js';

export const BALANCE = {
  ...FEATURES,                                       // each feature's own numbers, kept in its own file (content/features.js)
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
  avatar: { kind: 'beast', out: [3.2, 0, -1.5], leash: 90, returnReach: 5, reach: 14, targetR: 0.3, targetH: 0.42 },   // kind: the default avatar (players pick Beast or Waiter at the Exit); reach: how far the Waiter looks for spirits; targetR/H: a patron's hit sphere (radius, height of its middle). Exit: out = where the avatar steps out (beetle-local x, y, z), leash = how far it may roam from the cafe (60 until Moss 2026-12-17: "extend the limit a good but safe amount"; 90 lets the slowest walker, the Waiter at 5 a second, get home in 18 s, inside a swarm's 12 s warning + 9 s arrival; route.bounds keeps it in the valley), returnReach = how close to the hatch it must be to climb back in (Leave; 4 until Moss 2026-12-18 asked to make getting back in easier: the ring of the hatch halo, features/hatch.js)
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
    group: { first: 35, every: [45, 75], size: [3, 5], ahead: [28, 44], spread: 3.5, need: [30, 44] },   // a group: one kind, one drink, one mood (sim.js stepCrowds, sim/bar.js)
    rush: { first: 110, every: [140, 200], size: [10, 14], over: 14, linger: 12, ahead: [-8, 48], need: [26, 44] },
  },
  // a rack drink (no garnish, no stars): quick (still patient at the window), served (waited a while), impatient (sipping
  // on the shell), launch (landed on a craving one), launchFeral (calming a feral). The Bar's bottles brewed to order
  // tip more (content/bar.js tip: about twice a quick rack drink at three stars). The unified design proposed rack 5
  // and Bar 5 + 3 a star; those were relative, and at 5 a bot-only run went broke in a minute or two (the bots and
  // brewing cost what they did), so the rack keeps these and the Bar's ladder is scaled up to them instead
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
  brew: {
    cost: 6, minGlowAfter: 2, yields: [1, 2, 2, 3],  // drinks made by 0..3 good actions
    // the brew games (content/brew-games.js, by id: stir, pour, pick) and which one each drink is brewed with
    ...Object.fromEntries(BREW_GAMES.map(g => [g.id, g])), game: DRINKS.map(d => d.game),
  },
};
