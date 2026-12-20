// Dev mode (Moss, 2026-12-16; a whole panel of tools 2026-12-19): a way for a tester to switch on things the game
// wouldn't allow yet, or skip to the part being tested. Force a station the cafe keeps locked open for this run. Forcing Automate open also makes every bot switchable, without the
// evolutions that normally give them (bots are upgrades: growth.js hasBot), so the bots can be tried on any cafe. The client shows the dev panel only in dev mode (?dev, game/dev.js); the sim takes the commands from anyone.
// Dev commands that belong to one feature live in that feature's file (devWave: sim/waves.js, devReveal: sim/map.js,
// devLevel: sim/levels.js, devFerry: sim/ferry.js, bossCall: sim/bosses.js); these here are the cafe as a whole.
//
//   S.dev   { unlock: [station ids forced open], keepGlow: Glow held full }   for the run only, never in the save
//
// Command: dev { unlock: station id, on: bool }: force that station open (on) or back to what the stage allows (off).
// Event:   dev { unlock, on, pid }
// Command: devReset (Moss, 2026-12-18): the cafe starts over: back to the first life stage (the larva), no evolutions,
//          no Growth, no molt or cocoon under way. Pebbles, town upgrades and the regulars the family knows stay.
//          The family's save follows it (sim/progress.js saveMoment 'reset'), in the practice lobby too.
// Event:   devReset { pid, stage }
//
// Commands (each answers devDone { what, pid }, a line for the tester's toast):
//   devGlow { fill?, keep? }   fill the Glow sac now; keep: hold it full every tick (on/off)
//   devRack                    fill the rack's free places with drinks, each kind in turn
//   devPantry                  fill the pantry shelves, each ingredient in turn
//   devGrowth                  enough Growth for the next evolution (the card can pick one at once)
//   devStage                   the next life stage now (the larva as the beetle), without the cocoon; the save follows
//   devPebbles { n }           n pebbles for the run (1..100, default 10); in town, into the tester's own purse
//   devSkip { d }              the cafe jumps d (default 50, 5..200) along the Navigator's path, never into town;
//                              avatars outside come along, keeping their place round it
//   devClear                   every spirit about (not the bosses themselves) goes home content
//
// growth.js applyStats leaves forced stations out of S.cafe.stats.locked, so a molt keeps them open.
// Pure: plain data in, plain data out, no three.js or DOM.
import { applyStats, newGrowth, startStage, nextCost, addPebbles } from './growth.js';
import { newPantry, pantryCount } from './forage.js';
import { pathXAt } from './tracks.js';
import { clamp } from './math.js';
import { addToPurse } from './purses.js';

export const newDev = () => ({ unlock: [], keepGlow: false });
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

const done = (ev, p, what) => ev.push({ type: 'devDone', what, pid: p.id });

export function devGlowCommand(S, world, p, c, ev) {
  if (!S.dev) return;
  if (c.keep !== undefined) { S.dev.keepGlow = !!c.keep; done(ev, p, S.dev.keepGlow ? 'Glow stays full' : 'Glow runs as usual'); }
  if (c.fill || S.dev.keepGlow) { S.cafe.glow = S.cafe.max; if (c.fill) done(ev, p, 'Glow full'); }
}
export function devRackCommand(S, world, p, c, ev) {
  const C = S.cafe, max = C.stats?.rack ?? world.content.balance.rack.max, n = world.content.drinks.length;
  let k = 0; while (C.rack.length < max) C.rack.push(k++ % n);
  done(ev, p, k ? `+${k} drinks` : 'rack already full');
}
export function devPantryCommand(S, world, p, c, ev) {
  const C = S.cafe, max = C.stats?.pantry ?? world.content.balance.forage?.pantry ?? 0;
  C.pantry ??= newPantry(world);
  let k = 0; while (pantryCount(S) < max && C.pantry.length) C.pantry[k++ % C.pantry.length]++;
  done(ev, p, k ? `+${k} in the pantry` : 'pantry already full');
}
export function devGrowthCommand(S, world, p, c, ev) {
  if (!S.grow || !S.prog) return;
  S.grow.pts = Math.max(S.grow.pts, nextCost(S, world)); done(ev, p, 'Growth ready');
}
export function devStageCommand(S, world, p, c, ev) {
  const to = world.content.balance.metamorph?.stages?.[S.prog?.stage];
  if (!to || !world.content.stages?.[to]) { done(ev, p, 'already fully grown'); return; }
  S.prog.stage = to; if (S.metamorph) S.metamorph = { ...S.metamorph, t: 0, told: false };
  applyStats(S, world);
  ev.push({ type: 'metamorphosed', stage: to });   // the views, the toast and the save take it like the real thing
}
export function devPebblesCommand(S, world, p, c, ev) {
  const n = clamp(Math.round(+c.n || 10), 1, 100);
  if (S.phase === 'town') addToPurse(S, p, n, 'dev', ev); else addPebbles(S, n, 'dev', ev);   // in town: into the tester's own purse (sim/purses.js)
  done(ev, p, `+${n} pebbles`);
}
export function devSkipCommand(S, world, p, c, ev) {
  const R = world.route, B = S.beetle, d = clamp(+c.d || 50, 5, 200);
  const z = Math.min(B.z + d, R.town.z - 12); if (z <= B.z + 1) { done(ev, p, 'nearly in town already'); return; }
  const x = pathXAt(R.path, z), dx = x - B.x, dz = z - B.z;
  B.x = x; B.z = z; B.speed = 0; B.h = Math.atan2(pathXAt(R.path, z + 6) - x, 6);
  B.y = Math.max(world.hgt(x, z), world.WATER_Y - 0.7);
  for (const q of Object.values(S.players)) if (q.av) {   // (a flier keeps its height over the ground)
    const g0 = world.hgt(q.av.x, q.av.z); q.av.x += dx; q.av.z += dz;
    if (Number.isFinite(q.av.y)) q.av.y += world.hgt(q.av.x, q.av.z) - g0;
  }
  done(ev, p, `skipped ${Math.round(dz)} m`);
}
export function devClearCommand(S, world, p, c, ev) {
  let n = 0;
  for (const s of S.spirits) if (!s.decor && s.state !== 'content' && s.state !== 'leave') { s.state = 'content'; s.fade = 0; s.sleep = 0; n++; }
  done(ev, p, n ? `${n} spirit${n > 1 ? 's' : ''} sent home` : 'nobody about');
}

const cmd = (doc, run) => ({ doc, run, frozen: true });
export const feature = {
  id: 'dev', version: 1, order: 95, live: true,
  init: () => newDev(),
  // Glow held full (devGlow keep): after everything else has spent it this tick
  step(S) { if (S.dev?.keepGlow) S.cafe.glow = S.cafe.max; },
  commands: {
    devGlow: cmd('fill, keep: a tester fills the Glow now, or holds it full (sim/dev.js)', devGlowCommand),
    devRack: cmd('a tester fills the rack with drinks (sim/dev.js)', devRackCommand),
    devPantry: cmd('a tester fills the pantry shelves (sim/dev.js)', devPantryCommand),
    devGrowth: cmd('a tester gives enough Growth for the next evolution (sim/dev.js)', devGrowthCommand),
    devStage: cmd('a tester moves the cafe on to its next life stage now (sim/dev.js)', devStageCommand),
    devPebbles: { ...cmd('n: a tester gives the run n pebbles, or in town puts n in their own purse (sim/dev.js)', devPebblesCommand), phases: ['town'] },
    devSkip: cmd('d: a tester jumps the cafe d metres along the path (sim/dev.js)', devSkipCommand),
    devClear: cmd('a tester sends every spirit about home content (sim/dev.js)', devClearCommand),
    dev: { doc: 'unlock, on: a tester forces a station the stage keeps locked (e.g. Automate on the larva) open, or not (sim/dev.js)',
      run: devCommand },
    devReset: { doc: 'a tester starts the cafe over: first life stage, no evolutions or Growth; the save follows (sim/dev.js)',
      phases: ['title', 'town', 'won', 'lost'], frozen: true, run: devResetCommand },
  },
};
