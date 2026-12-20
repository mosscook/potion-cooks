// The family's save (Moss, 2026-12-16: "save on server"): what lasts from run to run. The Room Durable Object keeps
// one per room (worker/room.js); solo play keeps it in the browser (src/game/save-store.js). Plain JSON:
//
//   { v, stage, evo: [evolution ids], pebbles, runs, won, lost, regs: { regular's name: times served full },
//     town: { shop item id: levels bought } (sim/town.js), at: the town the cafe is parked in (content/towns.js; none =
//     the first town, the Lantern Glade): where the family's game opens, and where the next road sets off from
//     (sim/travel.js); a won run moves it to the town at the road's end }
//
// A run starts from it (newGame(world, { progress: save }) -> S.prog), and saveAfter() folds a run back in: after
// each molt (the new evolution) and metamorphosis (the new stage), and when the run is won or lost (the pebbles: all of them on a win, a share on a loss).
// In town (sim/town.js) each purchase is folded in at once: the pebbles left and the levels owned.
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { startStage } from './growth.js';
import { itemDef } from './town.js';

// 2: a new family starts as the larva (version 1 saves, from before the larva, start over as one and keep the rest)
// 3: every cafe starts over (Moss, 2026-12-18: "reset the cafe level and growth"): saves from before come back as the
//    larva with no evolutions, and keep their pebbles, town upgrades and regulars
export const SAVE_VERSION = 3;
export function newSave(world) { return { v: SAVE_VERSION, stage: startStage(world), evo: [], pebbles: 0, runs: 0, won: 0, lost: 0 }; }

// whatever comes back from storage (or a browser) becomes a valid save: unknown evolutions and stages are dropped
export function cleanSave(raw, world) {
  const s = newSave(world); if (!raw || typeof raw !== 'object') return s;
  const ids = new Set((world.content.evolutions || []).map(e => e.id));
  const grown = raw.v >= 3;   // the stage and evolutions of an older save are dropped (see SAVE_VERSION)
  if (typeof raw.stage === 'string' && world.content.stages?.[raw.stage] && grown) s.stage = raw.stage;
  if (Array.isArray(raw.evo) && grown) s.evo = [...new Set(raw.evo.filter(id => typeof id === 'string' && ids.has(id)))];
  for (const k of ['pebbles', 'runs', 'won', 'lost']) { const n = Math.floor(+raw[k]); if (Number.isFinite(n) && n > 0) s[k] = Math.min(n, 1e9); }
  // the regulars the family knows (content/serve.js REGULARS cast), by name
  const names = new Set((world.content.balance.regulars?.cast || []).map(c => c.name));
  if (raw.regs && typeof raw.regs === 'object') for (const [k, v] of Object.entries(raw.regs)) { const n = Math.floor(+v); if (names.has(k) && Number.isFinite(n) && n > 0) (s.regs ??= {})[k] = Math.min(n, 1e6); }
  // town upgrades (content/town.js shop items), by id, up to the levels each item has
  if (raw.town && typeof raw.town === 'object') for (const [k, v] of Object.entries(raw.town)) { const it = itemDef(world, k), n = Math.floor(+v); if (it && Number.isFinite(n) && n > 0) (s.town ??= {})[k] = Math.min(n, it.levels.length); }
  if (typeof raw.at === 'string' && Object.hasOwn(world.content.balance.towns || {}, raw.at)) s.at = raw.at;   // (an unknown town: back to the first)
  return s;
}

// the save after a moment of the run in S: why = 'molted' | 'metamorphosed' | 'won' | 'lost' | 'bought' (in town) |
// 'reset' (a tester started the cafe over: S.prog's stage and evolutions are already the fresh ones)
export function saveAfter(save, S, why, world) {
  const out = { ...save, stage: S.prog.stage, evo: [...S.prog.evo] };
  if (S.prog.regs && Object.keys(S.prog.regs).length) out.regs = { ...S.prog.regs };   // the regulars served (sim/regulars.js)
  if (why === 'bought') { out.pebbles = Math.max(0, S.prog.pebbles | 0); out.town = { ...S.prog.town }; }   // spent in town (sim/town.js)
  if (why === 'won' || why === 'lost') {
    out.pebbles = (save.pebbles | 0) + runPebbles(S, world, why === 'won');
    out.runs = (save.runs | 0) + 1; out[why] = (save[why] | 0) + 1;
  }
  if (why === 'won' && Object.hasOwn(world.content.balance.towns || {}, world.route.to)) out.at = world.route.to;   // arrived: the cafe is parked there now
  return out;
}
// the pebbles a run banks: on a win all it earned plus one per balance.pebbles.glowPer Glow left on arrival (saving
// pays), on a loss balance.pebbles.lostKeep of what it earned
export function runPebbles(S, world, won) {
  const PB = world.content.balance.pebbles, got = S.prog?.got || 0;
  return won ? got + Math.floor(Math.max(0, S.cafe.glow) / PB.glowPer) : Math.floor(got * PB.lostKeep);
}
// the save events in a tick's events: the moments the save changes. lobby: the run is the practice lobby, which never
// changes the save, except a tester's reset (sim/dev.js devReset: the save starts the cafe over with the run)
export const saveMoment = (ev, lobby = false) => {
  for (const e of ev) {
    if (e.type === 'devReset') return 'reset';
    if (!lobby && (e.type === 'won' || e.type === 'lost' || e.type === 'molted' || e.type === 'metamorphosed' || e.type === 'bought')) return e.type;
  }
  return null;
};
