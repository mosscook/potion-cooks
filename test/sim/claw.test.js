// The Bird's claw (Moss, 2026-12-23): fetches towers, pulls up spotted traps, and with the upgrade carries players.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { clawTarget, trapsOf, trapCatches, trainProblem } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const quiet = { balance: { glow: { start: 300, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, mines: { count: 0 } }, route: { patrons: { count: 0 } } };
function pair(ranks = { carry: 1 }) {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }); g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.levels.by.p1 = ranks;
  g.cmd('enter', { station: 'exit', kind: 'overseer' }); g.cmd('enter', { station: 'exit', kind: 'waiter' }, 'p2');
  const b = g.S.players.p1, w = g.S.players.p2;
  g.over = (x, z, up = 5) => Object.assign(b.av, { x, z, y: g.world.hgt(x, z) + up, vx: 0, vy: 0, vz: 0 });
  return { g, b, w };
}

test('it pulls up a spotted trap, not one nobody has seen, nor the one laid for the Bird', () => {
  const { g, b } = pair({}); const L = trapsOf(g.world), k = L.findIndex((c, i) => trapCatches(g.world, i) === 'waiter');
  g.S.players.p2.av.x = -20; g.S.beetle.z = L[k].z; g.over(L[k].x + 0.5, L[k].z); assert.equal(clawTarget(g.S, g.world, b), null);
  g.run(1); assert.equal(g.S.traps[k].s, 1, 'the Bird spots it from above'); assert.equal(clawTarget(g.S, g.world, b).what, 'trap');
  const glow = g.S.cafe.glow; g.cmd('claw'); g.run(g.secs(2.2)); assert.equal(g.S.traps[k].t, -1); assert.ok(g.S.cafe.glow > glow - 1);
  assert.ok(g.events.some(e => e.type === 'trapCleared' && e.by === 'p1'));
  const m = L.findIndex((c, i) => trapCatches(g.world, i) === 'overseer'); g.S.traps[m].s = 1; g.S.beetle.z = L[m].z; g.over(L[m].x, L[m].z, 14); assert.notEqual(clawTarget(g.S, g.world, b)?.id, m);
});

test('flying off pulls the claw away, and a pressed claw with nothing under it says so', () => {
  const { g, b } = pair({ net: 1 }); g.over(9, 60); g.cmd('tower', { kind: 'net' }); g.run(g.secs(3.2)); g.S.players.p2.av.x = -15;
  g.over(9, 60, 14); g.cmd('claw'); assert.ok(b.av.claw); g.over(20, 60, 14); g.run(g.secs(3)); assert.equal(g.S.towers.length, 1); assert.ok(!b.av.claw);
  assert.equal(g.cmd('claw').find(e => e.type.startsWith('claw')).type, 'clawNo');
});

test('carrying: only with the upgrade, a late one; the player rides along, is set down, or hops off', () => {
  const none = pair({}); none.g.over(12, 60); Object.assign(none.w.av, { x: 12, z: 60 }); assert.equal(clawTarget(none.g.S, none.g.world, none.b), null);
  none.g.S.levels.lvl = 3; assert.equal(trainProblem(none.g.S, none.g.world, 'p1', 'carry'), 'level'); none.g.S.levels.lvl = 8; assert.equal(trainProblem(none.g.S, none.g.world, 'p1', 'carry'), null);
  const { g, b, w } = pair(); Object.assign(w.av, { x: 12, z: 60, y: g.world.hgt(12, 60) }); g.over(12, 60); g.cmd('claw'); g.run(g.secs(1.5));
  assert.equal(b.av.carry, 'p2'); assert.equal(w.av.lift.by, 'p1');
  g.cmd('avatar', { x: 0, z: 1, y: 0.4 }); g.run(g.secs(3)); assert.ok(b.av.z > 70); assert.ok(Math.hypot(w.av.x - b.av.x, w.av.z - b.av.z) < 0.6); assert.ok(b.av.y - w.av.y > 0.8);
  g.cmd('avatar', { x: 0, z: 0, y: 0 }); g.run(g.secs(3)); g.cmd('claw'); g.run(g.secs(1.6)); assert.ok(!b.av.carry && !w.av.lift);
  assert.ok(Math.abs(w.av.y - g.world.hgt(w.av.x, w.av.z)) < 0.05, 'set down on the ground');
  g.run(g.secs(1.2)); g.over(w.av.x, w.av.z); g.cmd('claw'); g.run(g.secs(1.5)); assert.equal(b.av.carry, 'p2');
  g.cmd('avatarTap', { act: 'jump' }, 'p2'); g.run(1); assert.ok(!w.av.lift && !b.av.carry, 'hopped off'); g.run(g.secs(3)); assert.ok(Math.abs(w.av.y - g.world.hgt(w.av.x, w.av.z)) < 0.05, 'and landed');
});

test('the Bird going in, or its passenger leaving the game, leaves nobody stuck', () => {
  const { g, b, w } = pair(); const lift = () => { Object.assign(w.av, { x: 4, z: 60, y: g.world.hgt(4, 60) }); g.over(4, 60); g.cmd('claw'); g.run(g.secs(1.5)); assert.equal(b.av.carry, 'p2'); };
  lift(); g.cmd('leave'); assert.equal(b.mode, 'deck'); g.run(1); assert.ok(!w.av.lift);
  g.cmd('enter', { station: 'exit' }); lift(); delete g.S.players.p2; g.run(1); assert.ok(!b.av.carry);
  assert.equal(CONTENT.balance.levels.stats.find(d => d.id === 'carry').max, 1);
});
