// Each player's own pebbles (Moss 2026-12-20: "For the pebbles, split the amount evenly between the players at the end
// of run when entering town"). A run's pebbles are still earned together (sim/growth.js addPebbles: S.prog.got), but
// when the run ends they are shared out evenly between the spirits who played it, into a purse each, and in town
// everyone spends their own (sim/town.js buy).
//
//   save.purses / S.prog.purses   { who: pebbles }: every player's purse, by whoOf (below)
//   save.pebbles / S.prog.pebbles the family's pot: pebbles not shared out yet. What doesn't divide evenly waits there
//                                 (7 pebbles for 3 spirits: 2 each, 1 in the pot) and joins the next share-out; so do
//                                 the family pebbles of a save from before purses.
//
// When: at the end of every run, won or lost (sim/progress.js saveAfter banks the run and shares the pot out among
// S.players), and once when a town visit begins, if the pot holds enough for everyone there to get one (an old save's
// pebbles; this feature's step). The practice lobby never changes the save, so it shares nothing out.
//
// Who: a player's `who` is set by the online room from the TOKEN its device connects with (worker/room-core.js
// whoFromToken: a hash, so the state everyone gets never carries a token), so a purse follows the iPad from run to run
// and over reconnects. A player without one (playing alone; tests) is known by its player id.
//
//   S.purses  { done } in a town visit (the visit's share-out has been looked at); null in a run
// Events: pebblesShared { each, n, left, pids } (save moment), purse { pid, v, why } (a tester's pebbles, save moment).
//
// Pure: plain data in, plain data out, no three.js or DOM.
const TOWN_PHASE = 'town';   // (sim/town.js TOWN_PHASE; not imported: town.js spends from here)

export const MAX_PURSES = 32;   // purses a save keeps (the fullest; a family's iPads over the years)
export const WHO_RE = /^[A-Za-z0-9_-]{1,24}$/;
export const whoOf = p => (typeof p?.who === 'string' && WHO_RE.test(p.who) ? p.who : p?.id || '');
// the pebbles in player p's purse
export const purseOf = (prog, p) => Math.max(0, prog?.purses?.[whoOf(p)] | 0);
// the pebbles to show as yours: your purse, or the family's pot while nothing has been shared out to you yet (a save
// from before purses, or a spirit new to the family)
export const myPebbles = (prog, p) => (p && prog?.purses && Object.hasOwn(prog.purses, whoOf(p)) ? purseOf(prog, p) : Math.max(0, prog?.pebbles | 0));
// the players a share-out is for: everyone but watchers' kites (one share per purse)
export function sharers(S) {
  const seen = new Set(), out = [];
  for (const p of Object.values(S.players || {})) { const w = whoOf(p); if (p.watcher || !w || seen.has(w)) continue; seen.add(w); out.push(p); }
  return out;
}
// share `total` pebbles evenly between `players`: the new purses, each one's share, and what is left for the pot
export function shareOut(purses, total, players) {
  const n = players.length, t = Math.max(0, Math.floor(total) || 0);
  if (!n) return { purses: { ...purses }, each: 0, n: 0, left: t };
  const each = Math.floor(t / n), out = { ...purses };
  if (each) for (const p of players) { const w = whoOf(p); out[w] = Math.min(1e9, Math.max(0, out[w] | 0) + each); }
  return { purses: out, each, n, left: t - each * n };
}
// the most purses a save keeps: the fullest MAX_PURSES (empty ones go)
export function trimPurses(purses) {
  const e = Object.entries(purses || {}).filter(([w, v]) => WHO_RE.test(w) && v > 0);
  if (e.length > MAX_PURSES) e.sort((a, b) => b[1] - a[1]).length = MAX_PURSES;
  return Object.fromEntries(e);
}

// a town visit begins: the pot is shared out between everyone there, once, if it gives each at least one pebble
function shareInTown(S, ev) {
  const ps = sharers(S); if (!ps.length || !S.prog) return;
  S.purses.done = true;
  const pot = Math.max(0, S.prog.pebbles | 0); if (pot < ps.length) return;
  const sh = shareOut(S.prog.purses || {}, pot, ps);
  S.prog.purses = sh.purses; S.prog.pebbles = sh.left;
  ev.push({ type: 'pebblesShared', each: sh.each, n: sh.n, left: sh.left, pids: ps.map(p => p.id) });
}
// a tester's pebbles in town go straight into their own purse (sim/dev.js devPebbles)
export function addToPurse(S, p, v, why, ev) {
  if (!S.prog || !v) return;
  const w = whoOf(p); S.prog.purses = { ...S.prog.purses, [w]: purseOf(S.prog, p) + v };
  ev.push({ type: 'purse', pid: p.id, v, why });
}
// spend from player p's purse (sim/town.js buy): false if it holds too few
export function spend(S, p, price) {
  const have = purseOf(S.prog, p); if (have < price) return false;
  S.prog.purses = { ...S.prog.purses, [whoOf(p)]: have - price }; return true;
}

export const feature = {
  id: 'purses', version: 1, order: 96.5,
  init: (world, S) => (S.phase === TOWN_PHASE ? { done: false } : null),
  step(S, world, dt, ev) { if (S.phase === TOWN_PHASE && S.purses && !S.purses.done) shareInTown(S, ev); },
};
