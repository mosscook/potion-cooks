// The balance test (the unified design's PR 4, "Balance targets"): a whole road driven headless with a scripted person
// in each filled seat (test/sim/seats.js) and the cafe's bots on the rest, as a family of 1, 2 or 4 would play it,
// tallying the Glow each source pays out: the Bar (to order and rounds, a person's or the Brewor's), the launcher and
// the avatars (the Launchor, the Launcher, the Waiter, the Bird's towers), the window (the Servor's rack drinks), wave
// bounties (with their savings bonus) and guests. Tips are counted as paid (the served events), so a full Glow sac
// doesn't hide what a seat earns.
//
// The old bosses (Thornback, Old Hollow, the Lantern Matriarch) stay off the road here: they move onto the boss kit with
// boss recipes (the design's PR 6 and 7), and their share joins the test then.
//
// What must hold now: the harder serve pays more (a bottle from a person at the Bar tips at least twice what a drink
// thrown from the launcher earns), every seat a family fills earns, and groups are served as rounds. (Glow a minute at
// each seat is reported too: it also counts the time a seat waits for patrons, which is about how many come, not tips.) The design's share bands for a
// road are first guesses that playtests tune; the last test reports how far each is from its band (a to-do, so it shows
// in the run without failing it). Run `node --test test/sim/balance.test.js` to see the table.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, ALL_BOTS } from './helpers.js';
import { seatDrivers } from './seats.js';
import { CONTENT } from '../../src/content/index.js';
import { TICK } from '../../src/sim/index.js';

const SEEDS = [1, 2, 3], LIMIT = 2400;
// the design's share of a road's Glow for each source (percent): Balance targets in the unified design
export const BANDS = { bar: [35, 45], rack: [15, 20], bounty: [20, 25], guests: [0, 10] };

// one road for a family of n (seats: the Bar, then the ground, the Launcher, the air), from the glade to the town
export function road(n, seed) {
  const players = Array.from({ length: n }, (_, k) => `p${k + 1}`);
  const patrons = CONTENT.patrons.map(p => p.id === 'hollow' ? { ...p, sim: { ...p.sim, boss: { ...p.sim.boss, at: 9 } } } : p);   // (Old Hollow's walk-in)
  const g = setup({ seed, progress: ALL_BOTS, players, glade: true, over: { bosses: { list: [] }, patrons } });
  const ds = seatDrivers(g.world, n), BOT_SEAT = { lob: 'launch' };   // a bot whose seat a person fills is switched off (it would only stand back, at a cost)
  for (const b of CONTENT.bots) g.S.cafe.bots[b.id] = !ds.some(d => d.seat === BOT_SEAT[b.id]);
  const seatOf = Object.fromEntries(ds.map(d => [d.pid, d.seat]));
  const paid = { bar: 0, rack: 0, window: 0, bounty: 0, guests: 0 }, bySeat = {}, at = {}, rounds = { n: 0, bottles: 0 }, serves = {}, thrown = {};
  let ledger = {};
  const tally = L => { for (const [k, v] of Object.entries(L || {})) ledger[k] = (ledger[k] || 0) + v; };
  for (let i = 0; i < g.secs(LIMIT) && g.S.phase === 'play'; i++) {
    const cmds = []; for (const d of ds) for (const c of d.step(g.S, TICK)) cmds.push({ pid: d.pid, ...c });
    for (const p of Object.values(g.S.players)) { const k = `${seatOf[p.id]}@${p.mode}`; at[k] = (at[k] || 0) + TICK; }
    for (const e of g.run(1, cmds)) {
      if (e.type === 'served') {
        const src = e.how === 'bar' ? 'bar' : e.by === 'serv' || ['quick', 'counter', 'servor'].includes(e.how) ? 'window' : 'rack';
        paid[src] += e.tip; const who = seatOf[e.by] ?? e.by; bySeat[who] = (bySeat[who] || 0) + e.tip; serves[who] = (serves[who] || 0) + 1;
        if (e.round && !e.k) { rounds.n++; rounds.bottles += e.round; }
      }
      if (e.type === 'waveCleared') { paid.bounty += e.bounty + e.savings; tally(e.ledger); }
      if (e.type === 'launched') { const who = seatOf[e.by] ?? e.by; thrown[who] = (thrown[who] || 0) + 1; }
    }
  }
  tally(g.S.ledger); paid.guests = Math.max(0, ledger.guests || 0);
  const total = Object.values(paid).reduce((a, b) => a + b, 0);
  return { n, seed, phase: g.S.phase, time: g.S.time, paid, total, bySeat, at, rounds, ledger, serves, thrown };
}
// what a seat's person earned per minute at it
export const perMin = (r, seat, mode) => (r.bySeat[seat] || 0) / Math.max(1, (r.at[`${seat}@${mode}`] || 0) / 60);
const share = (runs, k) => 100 * runs.reduce((a, r) => a + r.paid[k], 0) / runs.reduce((a, r) => a + r.total, 0);

const RUNS = {};
const runsFor = n => (RUNS[n] ??= SEEDS.map(seed => road(n, seed)));

test('a family of 1, 2 or 4 plays a whole road: every seat it fills earns, and groups come as rounds', t => {
  for (const n of [1, 2, 4]) {
    const runs = runsFor(n);
    for (const r of runs) {
      const seats = ['bar', 'ground', 'launch', 'air'].slice(0, n);
      for (const s of seats) assert.ok((r.bySeat[s] || 0) > 0 || (s === 'air' && r.paid.rack > 0), `${n} seats, seed ${r.seed}: the ${s} seat earned nothing`);
      assert.ok(r.rounds.n > 0, `${n} seats, seed ${r.seed}: no rounds`);
    }
    t.diagnostic(`${n} seat${n > 1 ? 's' : ''}: ` + runs.map(r => `seed ${r.seed} ${r.phase} at ${(r.time / 60).toFixed(1)} min`).join(', '));
  }
});

test('the harder serve pays more: a bottle from a person at the Bar tips about twice a drink from the launcher', t => {
  const runs = runsFor(4), sum = (f) => runs.reduce((a, r) => a + f(r), 0);
  const bar = sum(r => r.bySeat.bar || 0) / Math.max(1, sum(r => r.serves.bar || 0));          // per bottle (to order and rounds)
  const launch = sum(r => r.bySeat.launch || 0) / Math.max(1, sum(r => r.thrown.launch || 0)); // per drink thrown (misses too)
  const min = (seat, mode) => sum(r => perMin(r, seat, mode)) / runs.length;
  t.diagnostic(`Glow a bottle at the Bar ${bar.toFixed(1)}, a drink thrown from the launcher ${launch.toFixed(1)}`);
  t.diagnostic(`Glow a minute at the seat (waiting for patrons too): Bar ${min('bar', 'bar').toFixed(0)}, Launcher ${min('launch', 'launch').toFixed(0)}, Waiter ${min('ground', 'exit').toFixed(0)}`);
  assert.ok(bar >= launch * 2, `a Bar bottle ${bar.toFixed(1)} against a launched drink's ${launch.toFixed(1)}: the design wants about twice`);
});

test('the road\'s Glow by source is in the design\'s bands', { todo: 'first guesses that playtests tune (unified design, Balance targets)' }, t => {
  const off = [];
  for (const n of [1, 2, 4]) {
    const runs = runsFor(n), row = Object.fromEntries(['bar', 'rack', 'window', 'bounty', 'guests'].map(k => [k, share(runs, k)]));
    t.diagnostic(`${n} seat${n > 1 ? 's' : ''}: ` + Object.entries(row).map(([k, v]) => `${k} ${v.toFixed(0)}%${BANDS[k] ? ` (${BANDS[k].join('-')})` : ''}`).join(', '));
    for (const [k, [lo, hi]] of Object.entries(BANDS)) if (row[k] < lo || row[k] > hi) off.push(`${n} seats ${k} ${row[k].toFixed(0)}%`);
  }
  assert.deepEqual(off, [], 'outside the bands');
});
