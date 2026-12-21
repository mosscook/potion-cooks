// The sim's feature modules. A feature keeps its rules, its slice of the state and its glue to the rest of the game in
// its own file, and exports `feature`; sim.js runs every feature listed here. One line per feature, sorted by file
// name, so features built in parallel touch different lines. A new feature adds its file, one line here, and its
// numbers through content/features.js; it shouldn't need to edit sim.js.
//
//   export const feature = {
//     id: 'map',                       S[id] holds its state (when it has init)
//     version: 1,                      bump when its state's shape changes (newGame records it in S.fv[id])
//     order: 54,                       where its step runs in the tick, among the core steps (STEPS in sim.js:
//                                      crowds 10, beetle 20, spirits 30, bots 40, projectiles 50, players 60, brew 70)
//                                      (glade 9, waves 15, frenzy 16, crew 17, rest 18, metamorph 19, towers 25, lobby 31, sleepy 32, orb 51, forage 52, caches 53, map 54, sky 55, mines 55.5, foragor 56, tracks 57, bosses 58, bosskit 58.2, traps 59, waiterKit 59.5, beast 61, ferry 62, ufo 63 (no step), waymarks 64, brambles 65,
//                                      asks 71, bar 72, prep 73, orders 75, regulars 76, linger 77, favours 78, calls 79, grow 90, levels 91, book 94, dev 95, pets 96 (no step), purses 96.5, town 97; pause 1 has no step; travel 98 and puddles 58.5 have none either, wisps 55.2)
//     live: true,                      step only while a run is on (default: every tick, even on the title card)
//     init(world, S) { return ... },   its starting state, S[id]; may also add fields elsewhere (forage: S.cafe.pantry)
//     step(S, world, dt, ev, api) {},  one tick
//     commands: { mark: { doc: 'x, z: ...', run(S, world, p, c, ev, api) {} } },   run only while a run is on, unless
//                                      the command lists other phases it runs in (phases: ['town']: sim/town.js)
//                                      (and, with frozen: true, also while the game is paused)
//
//     hooks into the core's steps (all optional):
//     beetleMoved(S, world, B, api)              after rocks push the walking beetle
//     avatarMoved(S, world, av, api)             each avatar sub-step, after rocks (walls, fences)
//     airMoved(S, world, av, api)                each Overseer sub-step (it floats over walls, so avatarMoved skips it)
//     avatarStepped(S, world, p, ev, api)        after a player's avatar has stepped this tick (not when predicting)
//     targets(S, world, av, R, A, out)           push { id, x, y, z, r, h, nolock } the Waiter can lock on to and hit
//     hit(S, world, e, p, ev, api)               a Waiter hit on e.id: return true if it was one of yours, or 'silent'
//                                                if it was and no 'av' hit event should go out for it
//   Hooks run in feature order (by `order`).
//     leftOutside(S, world, p, ev, api)          the player came back in through the hatch (before p.av goes)
//     hold(S, world)                             truthy holds the beetle still this tick; 'hide' also keeps the cafe
//                                                shut (no patrons come to a hidden cafe)
//     notice(S, world)                           x how far patrons and ferals notice the cafe (1 = no change)
//     canServe(S, world, s)                      false: patron s won't take a drink at the window right now
//     serveBonus(S, world, s, info, ev, api)     extra tip for a drink served at the window (info: i, by, how, aimed,
//                                                tip); called once per serve, before the served event
//     landed(S, world, pr, ev, api)              a launched drink pr landed at (pr.tx, pr.tz) (pr.i: drink index, pr.by):
//                                                return true if it hit something of yours (no 'miss' event then)
//     freeze(S, world)                           truthy holds the whole game still: the tick runs no steps and S.tick
//                                                stays put; only movement input and commands marked frozen: true
//                                                are taken (the shared pause, sim/pause.js)
//     brewDone(S, world, b, ev, api)             a brew game b finished; return true if it was yours (made to order
//                                                at the Bar, b.order: sim/bar.js) and its bottles don't go on the rack
//     tipScale(S, world, s, how, by)             x the tip of any drink that goes down (patron s, served `how` by
//                                                `by`), before the served event (fussy kinds, best seats: sim/favours.js)
//     patience(S, world, s)                      x how fast patron s, waiting in line, loses patience this tick (1 = no
//                                                change; walking beside the moving cafe: sim/prep.js)
//   }
//
// api (from sim.js) is what a feature may call back into: addGlow(S, v, why), leave(S, pid), whiteHit(S, world, s, by, ev),
// spawn(S, world, x, z, o), opened(S, world, ev), isLive, beetleToWorld, workerAt, queue, drinkHit(S, world, s, i, by, ev),
// takeDrink(S, i), targets(S, world, at), avatarHits(S, world, p, evs, ev). Add to it when a feature
// needs more. Features never import sim.js (that would be an import cycle).
export { feature as asks } from './asks.js';
export { feature as bar } from './bar.js';
export { feature as beast } from './beast.js';
export { feature as book } from './book.js';
export { feature as bosskit } from './boss-kit.js';
export { feature as bosses } from './bosses.js';
export { feature as brambles } from './brambles.js';
export { feature as caches } from './caches.js';
export { feature as calls } from './calls.js';
export { feature as crew } from './crew.js';
export { feature as dev } from './dev.js';
export { feature as favours } from './favours.js';
export { feature as ferry } from './ferry.js';
export { feature as forage } from './forage.js';
export { feature as foragor } from './foragor.js';
export { feature as frenzy } from './frenzy.js';
export { feature as glade } from './glade.js';
export { feature as grow } from './growth.js';
export { feature as levels } from './levels.js';
export { feature as linger } from './linger.js';
export { feature as lobby } from './lobby.js';
export { feature as map } from './map.js';
export { feature as metamorph } from './metamorph.js';
export { feature as mines } from './mines.js';
export { feature as orb } from './orb.js';
export { feature as orders } from './orders.js';
export { feature as ufo } from './overseer.js';
export { feature as pause } from './pause.js';
export { feature as pets } from './pets.js';
export { feature as prep } from './prep.js';
export { feature as puddles } from './puddles.js';
export { feature as purses } from './purses.js';
export { feature as quests } from './quests.js';
export { feature as regulars } from './regulars.js';
export { feature as rest } from './rest.js';
export { feature as sky } from './sky.js';
export { feature as sleepy } from './sleepy.js';
export { feature as towers } from './towers.js';
export { feature as town } from './town.js';
export { feature as tracks } from './tracks.js';
export { feature as traps } from './traps.js';
export { feature as travel } from './travel.js';
export { feature as waiterKit } from './waiter-kit.js';
export { feature as waves } from './waves.js';
export { feature as waymarks } from './waymarks.js';
export { feature as wisps } from './wisps.js';
