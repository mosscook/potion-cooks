// Dev toggles (Moss, 2026-12-16): a way for a tester to switch on things the game wouldn't allow yet. Today: force a
// station the cafe keeps locked open for this run. Forcing Automate open also makes every bot switchable, without the
// evolutions that normally give them (bots are upgrades: growth.js hasBot), so the bots can be tried on any cafe. The client shows its toggle only on pages opened with ?dev (game/dev.js); the sim takes the command from anyone.
//
//   S.dev   { unlock: [station ids forced open] }   kept for the run only, never in the family's save
//
// Command: dev { unlock: station id, on: bool }: force that station open (on) or back to what the stage allows (off).
// Event:   dev { unlock, on, pid }
// Command: devReset (Moss, 2026-12-18): the cafe starts over: back to the first life stage (the larva), no evolutions,
//          no Growth, no molt or cocoon under way. Pebbles, town upgrades and the regulars the family knows stay.
//          The family's save follows it (sim/progress.js saveMoment 'reset'), in the practice lobby too.
// Event:   devReset { pid, stage }
//
// growth.js applyStats leaves forced stations out of S.cafe.stats.locked, so a molt keeps them open.
// Pure: plain data in, plain data out, no three.js or DOM.
import { applyStats, newGrowth, startStage } from './growth.js';

export const newDev = () => ({ unlock: [] });
export const devUnlocked = (S, id) => !!S.dev?.unlock?.includes(id);

export function devCommand(S, world, p, c, ev, api) {
  const id = c.unlock, on = !!c.on;
  if (!S.dev || typeof id !== 'string' || !world.content.stations.some(s => s.id === id) || devUnlocked(S, id) === on) return;
  S.dev.unlock = on ? [...S.dev.unlock, id] : S.dev.unlock.filter(k => k !== id);
  applyStats(S, world);
  // locked again: whoever is working it goes back to the deck (applyStats already switched off the bots the cafe doesn't own)
  if (!on && S.cafe.stats.locked.includes(id)) for (const q of Object.values(S.players)) if (q.mode === id) api.leave(S, q.id, world, ev);
  ev.push({ type: 'dev', unlock: id, on, pid: p.id });
}

export function devResetCommand(S, world, p, c, ev, api) {
  if (!S.prog) return;
  S.prog.stage = startStage(world); S.prog.evo = []; S.prog.molts = 0;
  if (S.grow) S.grow = newGrowth();
  if (S.metamorph) S.metamorph = { ...S.metamorph, t: 0, told: false };
  applyStats(S, world);
  // a station the first stage lacks (the larva has no launcher): whoever is working it goes back to the deck
  for (const q of Object.values(S.players)) if (S.cafe.stats.locked.includes(q.mode)) api.leave(S, q.id, world, ev);
  ev.push({ type: 'devReset', pid: p.id, stage: S.prog.stage });
}

export const feature = {
  id: 'dev', version: 1, order: 95,
  init: () => newDev(),
  commands: {
    dev: { doc: 'unlock, on: a tester forces a station the stage keeps locked (e.g. Automate on the larva) open, or not (sim/dev.js)',
      run: devCommand },
    devReset: { doc: 'a tester starts the cafe over: first life stage, no evolutions or Growth; the save follows (sim/dev.js)',
      phases: ['title', 'town', 'won', 'lost'], frozen: true, run: devResetCommand },
  },
};
