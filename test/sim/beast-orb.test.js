// The Beast's rolling orb (Moss, 2026-12-17): a big white brew orb rolls a medium distance in a straight line, hits
// every patron in its path once, bursts on rocks, and reloads (10 seconds, 5 since Moss asked for a shorter cooldown,
// 2026-12-20). It rolls the way the Beast faces, not where the camera looks (Moss, 2026-12-20). Also foraging on the move: a Harvest
// tap just before a plant comes into reach waits for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit } from './helpers.js';
import { ripe, orbSpeed } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const O = CONTENT.avatars.beast.orb, F = CONTENT.balance.forage;

// a Beast out on open ground, facing +z, with nothing (or only `rocks`) in its way
function beastOut(g, { rocks = [] } = {}) {
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1, B = g.S.beetle;
  Object.assign(p.av, { x: B.x + 3, z: B.z + 2, heading: 0, vx: 0, vz: 0, speed: 0 }); p.av.y = g.world.hgt(p.av.x, p.av.z);
  g.world.colliders = g.world.rockColliders = rocks;
  for (const s of g.S.spirits) { s.x = 999; s.z = 999; }   // everyone else well away
  return p;
}

test('the Beast curls up in the orb and rolls with it in a straight line the way it faces, then pops out with a hop', () => {
  const g = setup(), p = beastOut(g); p.av.heading = Math.PI / 2;   // facing +x
  const x0 = p.av.x, z0 = p.av.z;
  const ev = g.cmd('orb', { dx: 0, dz: -1 });   // an old client's camera direction (-z) plays no part
  const e = ev.find(o => o.type === 'orb');
  assert.ok(e, 'rolled');
  assert.ok(Math.abs(e.x - x0) < 1e-3 && Math.abs(e.z - z0) < 1e-3, 'starts round the Beast');
  assert.ok(p.av.ride && p.av.ride.dx === 1 && p.av.ride.dz === 0, 'the Beast is inside, rolling the way it faces');
  assert.equal(g.S.orb.list.length, 1);
  let end = null, t = 0, wobble = 0;
  for (; t < 10 && !end; t += 1 / 30) {
    p.avIn = { x: 0, z: 1 };   // the stick does nothing on the way
    end = g.run(1).find(o => o.type === 'orbEnd');
    if (g.S.orb.list[0]) { const o = g.S.orb.list[0]; assert.ok(Math.abs(o.x - p.av.x) < 1e-3 && Math.abs(o.z - p.av.z) < 1e-3, 'the orb is where the Beast is'); }
    wobble = Math.max(wobble, Math.abs(p.av.z - z0));
  }
  assert.ok(end && !end.rock, 'burst at the end of its roll');
  assert.ok(Math.abs(p.av.x - x0 - O.dist) < 0.4, `rolled ${(p.av.x - x0).toFixed(2)} units (${O.dist})`);
  assert.ok(wobble < 0.05, 'dead straight');
  const full = O.dist * (1 - O.ease) / O.speed;
  assert.ok(t > full && t < full + O.dist * O.ease / (O.speed * 0.3) + 0.2, `took ${t.toFixed(2)} s`);
  assert.ok(!p.av.ride && !p.av.ground && p.av.vy > 0, 'out, with a little hop');
  assert.ok(p.av.vx > 0.5, 'keeping some of its speed');
  assert.ok(O.speed > CONTENT.avatars.beast.maxSpeed * CONTENT.avatars.beast.speedScale, 'faster than a gallop');
  assert.ok(orbSpeed(O, 0.95) < orbSpeed(O, 0.5), 'eases off at the end');
});

test('a jump press pops the Beast out early', () => {
  const g = setup(), p = beastOut(g), z0 = p.av.z;
  g.cmd('orb');
  g.run(g.secs(0.3));
  p.avIn = { x: 0, z: 0, jump: true };
  let end = null; for (let i = 0; i < 4 && !end; i++) end = g.run(1).find(o => o.type === 'orbEnd');
  assert.ok(end, 'burst');
  assert.ok(!p.av.ride && p.av.vy > 0, 'hopped out');
  assert.ok(p.av.z - z0 < O.dist * 0.6, 'well short of the full roll');
});

test('every patron in its path takes the hits once; those off to the side are missed', () => {
  const g = setup(), p = beastOut(g);
  const pick = () => { const s = plainSpirit(g.S, o => !o.decor && !o.picked); s.picked = true; return s; };
  const on = [pick(), pick(), pick()], off = pick();
  for (const s of [...on, off]) Object.assign(s, { state: 'crave', whiteHits: 0 });
  const ev = [], x0 = p.av.x, z0 = p.av.z;
  ev.push(...g.cmd('orb'));   // no direction given: the way the Beast faces (+z)
  for (let i = 0; i < g.secs(3); i++) { for (const [k, s] of on.entries()) if (s.state !== 'content') { s.x = x0 + 0.15 * (k - 1); s.z = z0 + 1.5 + k * 2; s.y = g.world.hgt(s.x, s.z); } off.x = x0 + 3; off.z = z0 + 4; off.y = g.world.hgt(off.x, off.z); ev.push(...g.run(1)); }
  const hits = ev.filter(e => e.type === 'orbHit');
  assert.deepEqual(hits.map(e => e.sid).sort(), on.map(s => s.id).sort(), 'each patron in the path, once');
  for (const s of on) assert.ok(s.whiteHits >= O.hits || s.state === 'content', `spirit ${s.id} took ${s.whiteHits} white hits`);
  assert.equal(off.whiteHits, 0, 'the one off to the side is missed');
  assert.ok(ev.some(e => e.type === 'av' && e.act === 'hit' && e.by === 'orb'), 'the hits go out like the Waiter\'s');
});

test('a rock stops it; it reloads in 5 seconds (sooner with Spark), and only the Beast rolls one', () => {
  const g = setup(), p = beastOut(g, { rocks: [] }), rz = p.av.z + 4;
  g.world.colliders = g.world.rockColliders = [{ x: p.av.x, z: rz, r: 0.8 }];
  g.cmd('orb');
  let end = null; for (let i = 0; i < g.secs(3) && !end; i++) end = g.run(1).find(e => e.type === 'orbEnd');
  assert.ok(end?.rock, 'burst on the rock');
  assert.ok(end.z < rz && p.av.z < rz, 'before it');
  assert.ok(!p.av.ride && p.av.vz <= 0, 'the Beast bounces back off');
  assert.ok(p.orbCD > 0, 'reloading');
  assert.ok(!types(g.cmd('orb')).includes('orb'), 'not again yet');
  let ready = null, t = 0; for (; t < 15 && !ready; t += 1 / 30) ready = g.run(1).find(e => e.type === 'orbReady');
  assert.ok(ready, 'ready again');
  assert.equal(O.reload, 5, 'the shorter cooldown (Moss, 2026-12-20)');
  assert.ok(Math.abs(t - O.reload) < 1.5, `reloaded in ${t.toFixed(1)} s`);
  // back inside and out again does not reload it early
  g.cmd('orb'); g.cmd('leave'); g.cmd('enter', { station: 'exit', kind: 'beast' });
  assert.ok(g.S.players.p1.orbCD > O.reload - 1, 'the reload is kept on the player');
  // the Waiter has no orb
  const w = setup(); w.cmd('enter', { station: 'exit', kind: 'waiter' });
  assert.ok(!types(w.cmd('orb')).includes('orb'));
  // Spark shortens the reload (sim/levels.js)
  const s = setup(); s.S.levels.lvl = 3; s.cmd('train', { stat: 'spark' }); const sp = beastOut(s); s.cmd('orb');
  assert.ok(sp.orbCD < O.reload, `Spark: ${sp.orbCD.toFixed(2)} s`);
});

test('foraging on the move: a Harvest tap just before a plant comes into reach picks it as the Beast gets there', () => {
  const g = setup();
  let k = -1; for (let n = 0; n < 2000 && k < 0; n++) { k = g.world.plants.findIndex((pl, i) => !pl.yard && ripe(g.S, g.world, i) && g.world.content.ingredients[pl.g].habitat !== 'high'); if (k < 0) g.run(1); }
  const pl = g.world.plants[k];
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1; g.S.beetle.x = pl.x + (pl.x > 0 ? -14 : 14); g.S.beetle.z = pl.z - 6;
  g.world.colliders = [];
  // trotting toward it, a little short of reach: the tap waits, then picks
  const v = 4, start = () => Object.assign(p.av, { x: pl.x, z: pl.z - 1.3 - F.pickReach - 1.2, y: pl.y, vx: 0, vz: v, speed: v, heading: 0 });
  start();
  const ev = g.run(1, [{ pid: 'p1', type: 'harvest' }]);
  assert.ok(!types(ev).includes('harvested') && !types(ev).includes('notRipe'), 'not yet');
  assert.ok(p.snatch > g.S.time, 'waiting for it');
  const later = [];
  for (let i = 0; i < g.secs(F.snatch) && !later.some(e => e.type === 'harvested'); i++) later.push(...g.run(1, [{ pid: 'p1', type: 'avatar', x: 0, z: 0.9 }]));   // (a lope: about the trot it started at before the speed curve gave the slow gaits more stick, 2026-12-19)
  assert.ok(later.some(e => e.type === 'harvested'), 'picked on the way past');
  assert.equal(p.snatch, undefined);
  // a tap with nothing coming: it gives up after a moment
  const h = setup(); h.cmd('enter', { station: 'exit', kind: 'beast' }); const q = h.S.players.p1;
  Object.assign(q.av, { vx: 0, vz: v, speed: v }); h.world.plants = [];
  h.run(1, [{ pid: 'p1', type: 'harvest' }]);
  h.run(h.secs(F.snatch + 0.2));
  assert.equal(q.snatch, undefined);
  assert.equal(q.pack?.length || 0, 0);
});
