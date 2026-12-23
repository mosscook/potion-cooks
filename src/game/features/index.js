// The client side of each feature, one file each in src/game/features/: toasts for its events, its part of the
// forest view, and what main.js draws between ticks. One line per feature, sorted by file name, so features added
// in parallel touch different lines. A new feature adds its file and one line here instead of editing ui.js,
// world-view.js and main.js. The client feature shape:
//
//   export const client = {
//     id: 'brambles',
//     toasts: { sapped(e, me, ui) { ui.toast('Sapped', '#c08aff'); } },   // sim event type -> toast (ui.js); events
//                                                                        // with someone else's pid never get here
//     positions(S, put) { put('h', shadow); },     // things to interpolate between ticks: put(kind letter, { id, x, y, z })
//                                                 // (main.js); views read them back with I.pos(kind, obj)
//     chart({ scene, world, over }) { return { lens, sync(S, time, view), count(S) }; },   // marks on the Map chart and
//                                                 // minimap (map-view.js). No icons unless asked: see game/symbols.js
//                                                 // (lens = the bag's layer they belong to; view = { local, lens(id) };
//                                                 // count = how many the lens would show)
//     dev: [control, ...],                         // its tools in the ?dev panel (game/dev.js has the control shape)
//     view(ctx) { return { sync, onEvent, spiritAt }; },   // its part of the forest view (world-view.js), made once:
//       sync(S, I, dt, time, cam)                  every frame (I.beetle = the interpolated beetle)
//       onEvent(e)                                 a sim event: return true if it was yours (no one else sees it then)
//       spiritAt(S, I, id, out)                    where a Waiter target id of yours is drawn (out set), null if gone,
//                                                  undefined if the id isn't yours
//   }
//   ctx = { scene, world, hgt, looks, near, inkStep, pop(color, x, y, z, size?), avatarView(pid), avatarArt(pid),
//           spiritPoint(sid, out), mine() (whose screen this is: a player's id), inkOf(look) (a spirit's colour) }: see world-view.js
export { client as asks } from './asks.js';
export { client as bar } from './bar.js';
export { client as bird } from './bird.js';
export { client as bosskit } from './boss-kit.js';
export { client as bosses } from './bosses.js';
export { client as brambles } from './brambles.js';
export { client as caches } from './caches.js';
export { client as calls } from './calls.js';
export { client as crew } from './crew.js';
export { client as dev } from './dev.js';
export { client as favours } from './favours.js';
export { client as fen } from './fen.js';
export { client as ferry } from './ferry.js';
export { client as forage } from './forage.js';
export { client as foragor } from './foragor.js';
export { client as frenzy } from './frenzy.js';
export { client as glade } from './glade.js';
export { client as grow } from './grow.js';
export { client as hatch } from './hatch.js';
export { client as kite } from './kite.js';
export { client as levels } from './levels.js';
export { client as lobby } from './lobby.js';
export { client as map } from './map.js';
export { client as metamorph } from './metamorph.js';
export { client as mines } from './mines.js';
export { client as orb } from './orb.js';
export { client as pause } from './pause.js';
export { client as pets } from './pets.js';
export { client as pounce } from './pounce.js';
export { client as prep } from './prep.js';
export { client as puddles } from './puddles.js';
export { client as quests } from './quests.js';
export { client as rest } from './rest.js';
export { client as serve } from './serve.js';
export { client as sky } from './sky.js';
export { client as sleepy } from './sleepy.js';
export { client as towers } from './towers.js';
export { client as tracks } from './tracks.js';
export { client as traps } from './traps.js';
export { client as travel } from './travel.js';
export { client as waiterKit } from './waiter-kit.js';
export { client as waves } from './waves.js';
export { client as weather } from './weather.js';
export { client as wisps } from './wisps.js';
