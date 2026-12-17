// Frenzies (sim/frenzy.js; Moss 2026-12-17): now and then a small pack of ferals shows up and sprints at the cafe.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { gladeOf } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const F = CONTENT.balance.frenzy, SP = CONTENT.balance.spirits;
// no groups and no waves: only frenzies
const quiet = { balance: { crowds: { group: { first: 9999 } }, waves: { on: false }, glow: { start: 5000, max: 5000 } }, route: { patrons: { count: 0 } } };
const parked = g => Object.assign(g.S.beetle, { x: 0, z: 120, h: 0, speed: 0 });

test('a frenzy appears now and then: a small feral pack a little way off, running for the cafe faster than any feral', () => {
  const g = setup({ over: quiet }); parked(g);
  let ev = null; for (let i = 0; i < g.secs(F.first[1] + 1) && !ev; i++) ev = g.run(1).find(e => e.type === 'frenzy');
  assert.ok(ev, 'one came'); assert.equal(ev.n, 1);
  assert.ok(g.S.time >= F.first[0] - 1, 'not straight away');
  const pack = g.S.spirits.filter(s => s.frenzy === 1), B = g.S.beetle;
  assert.equal(pack.length, ev.count); assert.ok(ev.count >= F.size[0] && ev.count <= F.size[1]);
  assert.ok(pack.every(s => s.state === 'feral' && s.hunt && s.boost === F.speed));
  const d = Math.hypot(ev.x - B.x, ev.z - B.z); assert.ok(d > F.dist[0] - 4 && d < F.dist[1] + 1, `appeared ${d.toFixed(1)} away`);
  assert.ok(['ahead', 'behind', 'left', 'right'].includes(ev.side));
  // they close in fast: in 3 s they cover more than a feral's 3 s
  const before = pack.map(s => Math.hypot(s.x - B.x, s.z - B.z));
  g.run(g.secs(3));
  const ran = pack.map((s, i) => before[i] - Math.hypot(s.x - B.x, s.z - B.z));
  const pace = s => { const K = g.world.patrons[s.kind]?.sim; return !K ? 1 : s.kind === 'pillbug' ? K.rollPace : K.pace; };   // each kind's own feral pace
  pack.forEach((s, i) => assert.ok(ran[i] > Math.min(before[i] - F.near, SP.feralSpeed * pace(s) * 3 * 1.3), `${s.kind} ran ${ran[i].toFixed(1)}`));
  // at the cafe they are ordinary ferals (no more boost) and they hit it
  const hits = g.run(g.secs(10));
  assert.ok(pack.every(s => !s.boost || s.state !== 'feral'));
  assert.ok(types(hits).includes('feralHit'));
});

test('calming the whole pack pays a bounty; the next one comes later', () => {
  const g = setup({ over: quiet }); parked(g);
  g.run(g.secs(F.first[1] + 1));
  const glow = g.S.cafe.glow;
  for (const s of g.S.spirits) if (s.frenzy === 1) { s.state = 'content'; s.fade = 0.99; }
  const ev = g.run(2).find(e => e.type === 'frenzyCalmed');
  assert.ok(ev); assert.equal(ev.bounty, F.bounty);
  assert.ok(g.S.cafe.glow >= glow + F.bounty - 0.01);
  assert.equal(g.S.frenzy.active, null); assert.ok(g.S.frenzy.t >= F.every[0] - 3);
});

test('no frenzies in the glade, before the run sets off, near town, or during a swarm wave', () => {
  const g = setup({ glade: true, over: quiet });
  assert.ok(!types(g.run(g.secs(F.first[1] * 2))).includes('frenzy'), 'none in the glade');
  const G = gladeOf(g.world); Object.assign(g.S.beetle, { x: 0, z: G.z + G.r + 10 });
  assert.ok(types(g.run(g.secs(F.first[1] + 1))).includes('frenzy'), 'off into the night: they come');
  // near town
  const t = setup({ over: quiet }); Object.assign(t.S.beetle, { x: 0, z: t.world.route.town.z - 10 });
  assert.ok(!types(t.run(t.secs(F.first[1] + 5))).includes('frenzy'));
  // during a wave: the clock waits at zero, and the pack comes once the wave is over
  const w = setup({ over: { ...quiet, balance: { ...quiet.balance, waves: { on: true } } } }); parked(w);
  w.S.frenzy.t = 0.1; w.S.waves.warn = { n: 1, side: 'ahead', a: 0, x: 0, z: 150, nest: -1 }; w.S.waves.t = 999;
  assert.ok(!types(w.run(w.secs(5))).includes('frenzy'));
  w.S.waves.warn = null; assert.ok(types(w.run(2)).includes('frenzy'));
});
