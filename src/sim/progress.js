// The family's save (Moss, 2026-12-16: "save on server"): what lasts from run to run. The Room Durable Object keeps
// one per room (worker/room.js); solo play keeps it in the browser (src/game/save-store.js). Plain JSON:
//
//   { v, stage, evo: [evolution ids], pebbles, runs, won, lost }
//
// A run starts from it (newGame(world, { progress: save }) -> S.prog), and saveAfter() folds a run back in: after
// each molt (the new evolution), and when the run is won or lost (the pebbles: all of them on a win, a share on a loss).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { defaultStage } from './growth.js';

export const SAVE_VERSION = 1;
export function newSave(world) { return { v: SAVE_VERSION, stage: defaultStage(world), evo: [], pebbles: 0, runs: 0, won: 0, lost: 0 }; }

// whatever comes back from storage (or a browser) becomes a valid save: unknown evolutions and stages are dropped
export function cleanSave(raw, world) {
  const s = newSave(world); if (!raw || typeof raw !== 'object') return s;
  const ids = new Set((world.content.evolutions || []).map(e => e.id));
  if (typeof raw.stage === 'string' && world.content.stages?.[raw.stage]) s.stage = raw.stage;
  if (Array.isArray(raw.evo)) s.evo = [...new Set(raw.evo.filter(id => typeof id === 'string' && ids.has(id)))];
  for (const k of ['pebbles', 'runs', 'won', 'lost']) { const n = Math.floor(+raw[k]); if (Number.isFinite(n) && n > 0) s[k] = Math.min(n, 1e9); }
  return s;
}

// the save after a moment of the run in S: why = 'molted' | 'won' | 'lost'
export function saveAfter(save, S, why, world) {
  const out = { ...save, stage: S.prog.stage, evo: [...S.prog.evo] };
  if (why === 'won' || why === 'lost') {
    out.pebbles = (save.pebbles | 0) + runPebbles(S, world, why === 'won');
    out.runs = (save.runs | 0) + 1; out[why] = (save[why] | 0) + 1;
  }
  return out;
}
// the pebbles a run banks: all it earned on a win, balance.pebbles.lostKeep of them on a loss
export const runPebbles = (S, world, won) => Math.floor((S.prog?.got || 0) * (won ? 1 : world.content.balance.pebbles.lostKeep));
// the save events in a tick's events: the moments the save changes
export const saveMoment = ev => { for (const e of ev) if (e.type === 'won' || e.type === 'lost' || e.type === 'molted') return e.type; return null; };
