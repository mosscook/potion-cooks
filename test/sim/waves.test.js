// Swarm waves: warning, gathering, clearing with a bounty and savings bonus, the ledger, and the difficulty curve that
// makes towers worth growing (the plan's "Tower swarms" and "Energy economy").
import test from 'node:test';
import assert from 'node:assert/strict';
import { birdSeat } from './seats.js';
import { setup, types, withBots } from './helpers.js';
import { waveBudget, waveQueue, kindSeat, TICK } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const W = CONTENT.balance.waves;
// a quiet route (no roadside patrons, no groups), the cafe parked in the open: only the waves come
// (no frenzies, and the cafe parked by a nest doesn't wake it: the nests have their own tests, wave-nests.test.js)
const quiet = (extra = {}) => ({ balance: { glow: { start: 100, max: 150 }, crowds: { group: { first: 9999 } }, frenzy: { on: false }, ...extra.balance,
  waves: { nests: { poke: -99 }, ...extra.balance?.waves } }, route: { patrons: { count: 0 } }, ...(extra.patrons && { patrons: extra.patrons }) });
function parked(over) { const g = setup({ over }); g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0; return g; }

test('the budget grows wave by wave, and later waves bring tougher kinds', () => {
  for (let n = 2; n <= W.count; n++) assert.ok(waveBudget({ content: CONTENT }, n) > waveBudget({ content: CONTENT }, n - 1));
  const g = parked(quiet());
  const first = waveQueue(g.S, g.world, 1), last = waveQueue(g.S, g.world, W.count);
  const cost = q => q.reduce((a, k) => a + (W.cost[k] ?? 1), 0);
  assert.ok(Math.abs(cost(first) - W.b0) <= 1, 'wave 1 spends about b0');
  assert.ok(cost(last) > cost(first) * 4, 'the last wave is several times the first');
  const tough = ['pillbug', 'duskwing'];
  assert.ok(!first.some(k => tough.includes(k)), 'no armoured or flying spirits in wave 1');
  let seen = false; for (let i = 0; i < 20 && !seen; i++) seen = waveQueue(g.S, g.world, W.count).some(k => tough.includes(k));
  assert.ok(seen, 'they turn up in the last waves');
});

test('every wave gives at least two of the launcher, ground and air seats a target (and no Strider for a larva)', () => {
  const C = W.seatCheck, seats = (world, q) => new Set(q.map(k => kindSeat(world, k)).filter(se => C.seats.includes(se)));
  for (const progress of [undefined, { stage: 'larva', evo: [] }]) for (let seed = 1; seed <= 40; seed++) {
    const g = setup({ seed, progress, over: quiet() }), larva = progress?.stage === 'larva';
    for (let n = 1; n <= W.count; n++) {
      const q = waveQueue(g.S, g.world, n);
      assert.ok(seats(g.world, q).size >= C.n, `seed ${seed} wave ${n}${larva ? ' (larva)' : ''}: ${q.join(',')}`);
      if (larva) assert.ok(!q.includes('strider'), 'a larva has no launcher to serve a Strider');
    }
  }
});

test('a wave is announced with its side, comes out of its nest already craving, and replaces rush hour', () => {
  const g = parked(quiet());
  g.run(g.secs(W.first - 1));
  const warn = g.events.find(e => e.type === 'waveWarn');
  assert.ok(warn); assert.equal(warn.n, 1); assert.ok(W.sides.includes(warn.side));
  assert.ok(warn.nest >= 0, 'from a nest');
  let first = null; for (let i = 0; i < g.secs(5) && !first; i++) { g.run(1); first = g.S.spirits.find(s => s.wave === 1); }
  const wave = g.events.find(e => e.type === 'wave');
  assert.ok(wave && first); assert.ok(g.events.indexOf(warn) < g.events.indexOf(wave));
  assert.ok(Math.hypot(first.x - warn.x, first.z - warn.z) < W.nests.r * 1.5 + 0.5, 'hatched at the nest it was announced at');
  assert.ok(first.hunt, 'and heads for the cafe');
  g.run(g.secs(W.over + 1));
  const ws = g.S.spirits.filter(s => s.wave === 1);
  assert.equal(ws.length, wave.count, 'all of them came out');
  assert.ok(ws.every(s => s.crowd === 'wave'));
  assert.ok(!types(g.events).includes('rush'), 'no rush hour while waves are on');
});

test('clearing a wave pays the bounty, a savings bonus on Glow held, and the tally of where the Glow went', () => {
  const g = parked(quiet());
  g.run(g.secs(W.first + W.over + 0.5));
  const glow = 120; g.S.cafe.glow = glow;
  for (const s of g.S.spirits) if (s.wave === 1) { s.state = 'content'; s.fade = 0.99; }
  const ev = g.run(2).find(e => e.type === 'waveCleared');
  assert.ok(ev); assert.equal(ev.n, 1);
  assert.equal(ev.bounty, W.bounty + W.perWave);
  assert.equal(ev.savings, Math.min(W.interestMax, Math.floor(glow * W.interest)));
  assert.equal(typeof ev.ledger, 'object');
  assert.deepEqual(g.S.ledger, {}, 'the tally starts again');
  assert.equal(g.S.waves.active, null);
  assert.ok(g.S.waves.t >= W.breather, 'a breather before the next');
});

test('a wave nobody clears passes without a bounty, and the waves stop after the map\'s last one', () => {
  const g = parked(quiet({ balance: { waves: { count: 2, maxTime: 5, first: 13 } } }));
  const ev = g.run(g.secs(13 + 6));
  assert.ok(types(ev).includes('wavePassed')); assert.ok(!types(ev).includes('waveCleared'));
  g.run(g.secs(400));
  assert.equal(g.S.waves.n, 2); assert.equal(g.events.filter(e => e.type === 'wave').length, 2);
});

test('the Navigator holds the cafe open while a wave is on', () => {
  const g = parked(quiet({ balance: { glow: { start: 5000, max: 5000 } } }));
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 0 }); g.cmd('leave');
  g.S.beetle.z = 60;
  const ev = g.run(g.secs(W.first + 2));
  assert.ok(ev.some(e => e.type === 'navStop' && e.crowd === 'rush'));
  g.run(g.secs(W.over + 3));
  assert.ok(g.S.cafe.navOpen && g.S.cafe.open, 'still open while the wave is on');
});

// ---------------------------------------------------------------- the difficulty curve (plan: "How we tune it")
// A scripted Bird (seats.js birdSeat) plays one map's waves with the cafe parked and nothing else to earn from (no
// roadside patrons, no groups, no striders, who need the launcher). 'none': nobody does anything; 'flat': its Kettle
// stays at level 1 and it throws no potions but the ones the Kettle needs; 'grow': it spends its level points on its
// towers and throws its potions at the swarm.
// The parked cafe never walks up to the later nests, so here a due wave never waits in its nest (reach 999): the waves
// keep their clock and march in from wherever their nest is.
function play(strategy, seed = 7) {
  const over = quiet({ patrons: CONTENT.patrons.map(p => p.id === 'strider' ? { ...p, sim: { ...p.sim, weight: 0 } } : p), balance: { waves: { nests: { poke: -99, reach: 999 } } } });
  const g = setup({ over, seed });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0;
  const d = strategy === 'none' ? null : birdSeat(g.world, 'p1', { side: 'window', ...(strategy === 'flat' && { train: ['kettle'], potions: 'tower' }) });
  const waves = {};
  for (let k = 0; k < 900 * 30 && g.S.phase === 'play'; k++) {
    for (const e of g.run(1, d ? d.step(g.S, TICK).map(c => ({ pid: 'p1', ...c })) : [])) {
      if (e.type === 'waveCleared') waves[e.n] = { cleared: true, losses: e.ledger.losses || 0 };
      if (e.type === 'wavePassed') waves[e.n] = { cleared: false };
    }
  }
  return { phase: g.S.phase, n: g.S.waves.n, glow: g.S.cafe.glow, waves };
}

test('difficulty curve: with nobody out it falls early; an untrained Kettle loses the late waves; a trained Bird holds nearly to the end', () => {
  const none = play('none'), flat = play('flat'), grow = play('grow', 8);
  assert.equal(none.phase, 'lost'); assert.ok(none.n <= 4, `nobody out lasts ${none.n} waves`);
  const late = (r, from, to = 99) => Object.entries(r.waves).filter(([n]) => +n >= from && +n <= to);
  assert.equal(flat.phase, 'play', 'the Kettle alone survives the map...');
  assert.ok(late(flat, 6).some(([, w]) => !w.cleared || w.losses < -20), '...but takes real losses or loses a wave late on');
  assert.ok(late(flat, 1, 4).every(([, w]) => w.cleared && (w.losses || 0) > -10), 'early waves are easy for it');
  assert.equal(grow.phase, 'play');
  assert.ok(late(grow, 1, 7).every(([, w]) => w.cleared && (w.losses || 0) > -10), 'trained, with potions, it clears seven of the eight all by itself');
});
