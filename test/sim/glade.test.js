// The Lantern Glade (sim/glade.js): the safe ring round the start of the run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { inGlade, gladeOf, tick } from '../../src/sim/index.js';

const quietOver = { route: { patrons: { count: 0 } } };
const outsideZ = world => gladeOf(world).z + gladeOf(world).r + 6;

test('the cafe wakes up inside the glade, and leaving it says so once as the run sets off', () => {
  const g = setup({ glade: true, over: quietOver });
  assert.ok(g.S.glade.in, 'starts inside');
  assert.ok(inGlade(g.world, g.S.beetle.x, g.S.beetle.z));
  g.S.beetle.z = outsideZ(g.world);
  const out = g.run(1).filter(e => e.type === 'gladeOut');
  assert.deepEqual(out, [{ type: 'gladeOut', first: true }]);
  g.S.beetle.z = gladeOf(g.world).z;
  assert.ok(types(g.run(1)).includes('gladeIn'));
  g.S.beetle.z = outsideZ(g.world);
  assert.deepEqual(g.run(1).filter(e => e.type === 'gladeOut'), [{ type: 'gladeOut', first: false }]);
});

test('the night waits in the glade: no groups, rush hour or waves while the cafe stands in it', () => {
  const g = setup({ glade: true, over: quietOver });
  const W = g.content.balance.waves, K = g.content.balance.crowds;
  const t0 = { group: g.S.crowd.groupT, rush: g.S.crowd.rushT, wave: g.S.waves.t };
  const evs = g.run(g.secs(Math.max(W.first, K.group.first, K.rush.first) + 30));
  assert.ok(!types(evs).some(t => ['group', 'rush', 'waveWarn', 'wave'].includes(t)), types(evs).join());
  assert.ok(Math.abs(g.S.crowd.groupT - t0.group) < 1e-6 && Math.abs(g.S.waves.t - t0.wave) < 1e-6);
  // out of the glade the clocks run again
  g.S.beetle.z = outsideZ(g.world); g.run(g.secs(2));
  assert.ok(g.S.waves.t < t0.wave - 1.5 && g.S.crowd.groupT < t0.group - 1.5);
});

test('spirits are kept outside the lanterns, and a feral that gets in calms down', () => {
  const g = setup({ glade: true, over: quietOver }), G = gladeOf(g.world), K = g.content.balance.glade;
  g.run(1);
  // drop a feral right beside the cafe and a wanderer in the middle of the glade
  const sp = (x, z, state) => { const s = { ...structuredClone(g.S.spirits.find(o => o.decor)), id: g.S.nextId++, decor: false, kind: 'spirit', state, x, z, need: 0, hitCD: 0, cling: 0 }; g.S.spirits.push(s); return s; };
  const f = sp(G.x + 1, G.z + 2, 'feral'), w = sp(G.x - 3, G.z, 'wander');
  const evs = g.run(1);
  assert.ok(evs.some(e => e.type === 'calmed' && e.sid === f.id && e.by === 'glade'));
  assert.notEqual(f.state, 'feral');
  for (const s of [f, w]) assert.ok(Math.hypot(s.x - G.x, s.z - G.z) >= G.r + K.ward - 1e-6, 'pushed out past the ring');
  // and nothing hits the cafe while it stands in the glade
  const glow = g.S.cafe.glow; g.run(g.secs(10));
  assert.ok(!types(g.events).includes('feralHit')); assert.ok(g.S.cafe.glow >= glow - 1e-6);
});

test('the glow spring tops the sac back up to the starting Glow after the cafe stands still, never past it', () => {
  const g = setup({ glade: true, over: quietOver }), start = g.content.balance.glow.start, K = g.content.balance.glade;
  g.S.cafe.glow = start - 30;
  g.run(g.secs(K.settle * 0.5));
  assert.equal(g.S.cafe.glow, start - 30, 'not before it settles');
  const evs = g.run(g.secs(K.settle + 30 / K.regen + 1));
  assert.ok(Math.abs(g.S.cafe.glow - start) < 1e-6);
  assert.equal(evs.filter(e => e.type === 'gladeFull').length, 1);
  g.run(g.secs(10)); assert.ok(g.S.cafe.glow <= start + 1e-6, 'never past the start');
  // outside the glade: no spring
  g.S.beetle.z = outsideZ(g.world); g.S.cafe.glow = start - 30; g.run(g.secs(5));
  assert.ok(g.S.cafe.glow <= start - 30 + 1e-6);
});

test('a route without a glade runs as before', () => {
  const g = setup({ over: quietOver });
  assert.equal(gladeOf(g.world), null);
  assert.ok(!inGlade(g.world, g.S.beetle.x, g.S.beetle.z));
  for (let i = 0; i < 30; i++) tick(g.S, g.world);
});
