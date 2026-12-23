// The Bird's towers (Moss, 2026-12-23): the start token, one of each, seeds that fall and open, the kettle, net,
// beacon and scout, breaking and mending, and flying home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit } from './helpers.js';
import { towerStat, seedOf, TOWER_KINDS, towerToken, pointsLeft, isSeen, navigate, towerUp } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const TW = CONTENT.balance.towers, KT = TW.kinds;
const quiet = { balance: { glow: { start: 300, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, mines: { count: 0 }, traps: { kinds: { burrshot: { count: 0 } } } }, route: { patrons: { count: 0 } } };
// out as the Bird with these ranks, the cafe parked in the open
function bird(ranks = { kettle: 1, net: 1, beacon: 1, scout: 1 }, over = quiet) {
  const g = setup({ over });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0; g.S.levels.by.p1 = { ...ranks };
  g.cmd('avatarKind', { kind: 'overseer' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1;
  g.hover = (dx, dz, up = 6) => { const x = g.S.beetle.x + dx, z = g.S.beetle.z + dz; Object.assign(p.av, { x, z, y: g.world.hgt(x, z) + up, vx: 0, vy: 0, vz: 0 }); };
  g.drop = kind => g.cmd('tower', { kind });
  // dropped, landed and open
  g.plant = (kind, dx, dz) => { g.hover(dx, dz); g.drop(kind); g.run(g.secs(TW.falls[1] + TW.open + 0.1)); return g.S.towers.find(t => t.kind === kind); };
  return { g, p };
}
function spirit(g, o) {
  const d = g.S.spirits.find(q => q.decor), s = { ...structuredClone(d), id: g.S.nextId++, decor: false, state: 'crave', need: 30, whiteHits: 0, hitCD: 0, stun: 0 };
  g.S.spirits.push(s); plainSpirit(g.S, q => q === s); return Object.assign(s, o);
}

test('a run starts with one free token for a first tower; the others, and stronger ones, take level points', () => {
  const { g } = bird({});
  assert.deepEqual(TOWER_KINDS, ['kettle', 'net', 'beacon', 'scout']);
  assert.ok(towerToken(g.S, g.world, 'p1')); assert.equal(pointsLeft(g.S, g.world, 'p1'), 0);
  g.hover(8, 0); assert.equal(g.drop('net').at(-1).why, 'locked');
  g.cmd('train', { stat: 'swift' }); assert.equal(g.S.levels.by.p1.swift, undefined, 'the token is for towers');
  g.cmd('train', { stat: 'net' }); assert.equal(g.S.levels.by.p1.net, 1); assert.ok(!towerToken(g.S, g.world, 'p1'));
  g.cmd('train', { stat: 'kettle' }); assert.ok(!g.S.levels.by.p1.kettle, 'no second one free');
  g.S.levels.lvl = 3; assert.equal(pointsLeft(g.S, g.world, 'p1'), 2, 'and the token cost no point');
  g.cmd('train', { stat: 'kettle' }); g.cmd('train', { stat: 'net' });
  assert.equal(g.S.levels.by.p1.kettle, 1); assert.equal(g.S.levels.by.p1.net, 2); assert.equal(pointsLeft(g.S, g.world, 'p1'), 0);
});

test('dropping one costs no Glow: it falls, roots, opens, and there is only one of each', () => {
  const { g } = bird(); const glow = g.S.cafe.glow; g.S.cafe.bots.nav = false;
  g.hover(0, 1); assert.equal(g.drop('kettle').at(-1).why, 'spot', 'not on the cafe');
  g.hover(8, 0, 6.5); const e = g.drop('kettle').find(e => e.type === 'towerDrop'); assert.ok(Math.abs(e.T - 6.5 / TW.sink) < 0.1);
  const t = g.S.towers[0]; assert.ok(!towerUp(t)); assert.equal(seedOf(g.S, 'p1', 'kettle').st, 'out');
  g.hover(-8, 0); assert.equal(g.drop('kettle').at(-1).why, 'out');
  const ev = g.run(g.secs(e.T + 0.1)); assert.ok(types(ev).includes('towerRooted')); assert.ok(!towerUp(t), 'still opening');
  g.run(g.secs(TW.open)); assert.ok(towerUp(t)); assert.equal(g.S.cafe.glow, glow);
  g.cmd('avatarKind', { kind: 'beast' }); g.hover(8.4, 0.3); assert.equal(g.drop('net').at(-1).why, 'spot', 'not on another tower');
});

test('a seed is carried on by the Bird’s speed', () => {
  const { g, p } = bird(); g.hover(8, 0); p.av.vz = 10; g.drop('beacon');
  assert.ok(Math.abs(g.S.towers[0].z - (g.S.beetle.z + 10 * TW.drift)) < 0.05);
});

test('the kettle squirts white brew at patrons nearby until its tank is dry; a potion fills it again', () => {
  const { g } = bird(); const t = g.plant('kettle', -8, 0), s = spirit(g, { x: t.x + 3, z: t.z }), tank = t.tank;
  g.run(g.secs(KT.kettle.every[0] * CONTENT.balance.launch.white.hits + 0.3));
  assert.equal(s.state, 'content', 'a few squirts satisfy it'); assert.ok(t.tank < tank);
  t.tank = 0; const b = spirit(g, { x: t.x + 2, z: t.z }); g.run(g.secs(3)); assert.notEqual(b.state, 'content', 'dry');
  g.S.spirits.splice(g.S.spirits.indexOf(b), 1);
  g.hover(-8, 0); g.cmd('sleepyDrop'); const ev = g.run(g.secs(1.5)); assert.ok(types(ev).includes('towerSoaked')); assert.equal(t.tank, KT.kettle.tank[0]);
});

test('the net holds whoever walks in under it, up to its room, until it is picked up', () => {
  const { g } = bird(); const t = g.plant('net', 9, 0), in1 = [0, 1, 2, 3].map(i => spirit(g, { x: t.x + (i - 1.5) * 0.5, z: t.z, state: i ? 'crave' : 'feral', need: 20 }));
  g.run(2); const held = in1.filter(s => s.net === t.id); assert.equal(held.length, KT.net.holds[0]);
  const free = in1.find(s => !s.net); g.S.spirits.splice(g.S.spirits.indexOf(free), 1);
  const at = held.map(s => [s.x, s.z]); g.run(g.secs(20));
  held.forEach((s, i) => { assert.equal(s.x, at[i][0]); assert.equal(s.z, at[i][1]); assert.equal(s.need, held[i].need); });
  assert.equal(g.events.filter(e => e.type === 'feralHit').length, 0, 'a held feral bites nobody');
  g.hover(9, 0); g.cmd('claw'); g.run(g.secs(2)); assert.equal(g.S.towers.length, 0); assert.ok(held.every(s => !s.net), 'let go'); g.run(g.secs(2));
  assert.ok(held.some((s, i) => Math.hypot(s.x - at[i][0], s.z - at[i][1]) > 0.5), 'and off they go');
});

test('ferals chew a tower nearer than the cafe; broken, it lets go of everything, until a potion mends it', () => {
  const { g } = bird(); const t = g.plant('net', 9, 0), a = spirit(g, { x: t.x, z: t.z }); g.run(2); assert.equal(a.net, t.id);
  t.hp = 1; const f = spirit(g, { x: t.x + KT.net.radius[0] + 0.4, z: t.z, state: 'feral', need: -50 }); f.kind = 'spirit';
  g.S.balance = 0; const room = towerStat(g.world, t, 'holds'); for (let i = 1; i < room; i++) spirit(g, { x: t.x, z: t.z + 0.1 * i });   // (full, so the feral isn't caught too)
  g.run(2); const ev = g.run(g.secs(6)); assert.ok(types(ev).includes('towerHit')); assert.ok(types(ev).includes('towerBroken')); assert.ok(t.broken); assert.ok(!a.net);
  g.S.spirits = g.S.spirits.filter(s => s.decor);
  g.hover(9, 0); g.cmd('sleepyDrop'); g.run(g.secs(1.5)); assert.ok(!t.broken); assert.equal(t.hp, KT.net.hp[0]);
});

test('the beacon lifts the fog, and the Navigator walks to it when there are no markers', () => {
  const { g } = bird(); g.S.cafe.bots.nav = true; const x = 6, z = g.S.beetle.z + 35;
  assert.ok(!isSeen(g.S, g.world, x, z + 6)); g.hover(6, 35); g.drop('beacon'); g.hover(4, 0); g.run(g.secs(4));
  assert.ok(isSeen(g.S, g.world, x, z + 6)); assert.equal(g.S.crew.goal?.kind, 'beacon'); assert.ok(navigate(g.S, g.world));
  const t = g.S.towers[0]; Object.assign(g.S.beetle, { x: t.x + 3, z: t.z - 3 }); g.run(g.secs(1)); assert.ok(t.met); assert.notEqual(g.S.crew.goal?.kind, 'beacon', 'reached: on down the road');
});

test('the scout floats off ahead, uncovering the dark, then waits to be fetched', () => {
  const { g, p } = bird(); g.hover(0, 6); p.av.heading = 0; const seen = () => g.S.map.seen.reduce((n, r) => { for (; r; r &= r - 1) n++; return n; }, 0), n0 = seen();
  g.drop('scout'); const t = g.S.towers[0], z0 = t.z; g.hover(0, 0); g.run(g.secs(KT.scout.time[0] + 1));
  assert.ok(g.events.some(e => e.type === 'scoutDone')); assert.ok(t.z - z0 > 30, `went ahead (${(t.z - z0).toFixed(1)})`); assert.ok(seen() - n0 > 80, `uncovered ${seen() - n0} cells`);
  assert.ok(Math.abs(t.y - g.world.hgt(t.x, t.z) - KT.scout.height) < 0.3);
  const x = t.x, z = t.z; g.run(g.secs(3)); assert.equal(t.x, x); assert.equal(t.z, z);
  Object.assign(p.av, { x, z, y: t.y + 3 }); g.cmd('claw'); g.run(g.secs(2)); assert.equal(g.S.towers.length, 0);
});

test('left far behind, a tower flies home as a seed; broken ones need a while to mend; a player’s go with them', () => {
  const { g } = bird(); g.plant('kettle', 8, 0); g.S.beetle.z += TW.packDist + 5; const ev = g.run(1);
  assert.ok(ev.some(e => e.type === 'towerBack' && e.why === 'far')); assert.equal(seedOf(g.S, 'p1', 'kettle').st, 'ready');
  const t = g.plant('kettle', 8, 0); t.hp = 0; t.broken = true; g.hover(8, 0); g.cmd('claw'); g.run(g.secs(1.6));
  assert.equal(seedOf(g.S, 'p1', 'kettle').st, 'mend'); g.run(g.secs(TW.mend.broken)); assert.equal(seedOf(g.S, 'p1', 'kettle').st, 'ready');
  g.plant('beacon', 8, 0); assert.equal(g.S.towers.length, 1); delete g.S.players.p1; g.run(1); assert.equal(g.S.towers.length, 0);
});

test('an upgrade reaches a tower that is already out', () => {
  const { g } = bird(); const t = g.plant('kettle', 8, 0); g.S.levels.by.p1.kettle = 3; g.run(1); assert.equal(t.lvl, 3); assert.equal(t.hp, KT.kettle.hp[2]);
});
