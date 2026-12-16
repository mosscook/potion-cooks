// High places: stumps and crags with flat tops; the low ones anyone hops onto, the tall ones only the Beast scrambles up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { makeWorld, ripe, nearestPlant } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const PC = CONTENT.balance.perch, BEAST = CONTENT.avatars.beast, WAITER = CONTENT.avatars.waiter;
const THORN = CONTENT.ingredients.findIndex(g => g.id === 'thornrose');
const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// the highest ground just outside a perch's rim: where you stand to jump at it
const rimGround = (w, o) => { let m = -1e9; for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; m = Math.max(m, w.hgt(o.x + Math.sin(a) * (o.r + 0.6), o.z + Math.cos(a) * (o.r + 0.6))); } return m; };

// step outside as `kind` and stand at distance `gap` from perch o's wall, facing it (on whatever surface is there)
function standBy(g, kind, o, gap = 0.05, ang = Math.PI) {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1, d = o.r + PC.pad + gap, x = o.x + Math.sin(ang) * d, z = o.z + Math.cos(ang) * d;
  Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, vy: 0, speed: 0, heading: Math.atan2(o.x - x, o.z - z), ground: true });
  g.S.beetle.x = o.x - 20; g.S.beetle.z = o.z;   // the cafe parks nearby (inside the leash)
  return p;
}
const toward = (p, o) => { const dx = o.x - p.av.x, dz = o.z - p.av.z, d = Math.hypot(dx, dz); return { x: dx / d, z: dz / d }; };

test('perches are static world data: tops, footprints, and the beetle walks round them', () => {
  const a = makeWorld(CONTENT), b = makeWorld(CONTENT);
  assert.deepEqual(a.perches, b.perches);
  assert.equal(a.perches.length, CONTENT.route.perches.length);
  for (const o of a.perches) {
    assert.ok(o.top > o.base, 'the top stands over the ground');
    assert.ok(a.colliders.some(c => c.x === o.x && c.z === o.z), 'the beetle collides with it');
    assert.ok(!a.rockColliders.some(c => c.x === o.x && c.z === o.z), 'avatars use their own perch rules');
    assert.ok(a.pathDist(o.x, o.z) > o.r + 4, 'off the cafe path');
  }
});

test('a top is only floor once you are up there', () => {
  const w = makeWorld(CONTENT), o = w.perches[0];
  assert.equal(w.surfaceAt(o.x, o.z, w.hgt(o.x, o.z)), w.hgt(o.x, o.z), 'from the ground below it is a wall');
  assert.equal(w.surfaceAt(o.x, o.z, o.top - 0.1), o.top, 'just under the lip you step up');
  assert.equal(w.surfaceAt(o.x, o.z, o.top + 3), o.top, 'from above you land on it');
  assert.equal(w.surfaceAt(o.x + o.r + 1, o.z, o.top), w.hgt(o.x + o.r + 1, o.z), 'past the rim it is the ground again');
});

test('walking into a perch is like walking into a rock', () => {
  const g = setup(), o = g.world.perches[0], p = standBy(g, 'beast', o, 1.5);
  g.cmd('avatar', { ...toward(p, o) }); g.run(g.secs(2));
  assert.ok(near(p.av, o) >= o.r + PC.pad - 1e-6, 'held at the wall');
  assert.ok(p.av.y < o.top - 1, 'still on the ground');
});

test('the Beast jumps at the old stump from a stand and scrambles up onto the top', () => {
  const g = setup(), o = g.world.perches[0], p = standBy(g, 'beast', o);
  assert.ok(o.top - p.av.y > WAITER.jumpHeightRun + WAITER.airJumpHeight + 0.2, 'taller than the Waiter can jump');
  const ev = g.cmd('avatar', { ...toward(p, o), jump: true });
  for (let n = 0; n < g.secs(1.5) && !ev.some(e => e.act === 'climbed'); n++) ev.push(...g.run(1));
  g.cmd('avatar', { x: 0, z: 0 });
  assert.ok(ev.some(e => e.type === 'av' && e.act === 'scramble'), 'scrambled');
  assert.ok(ev.some(e => e.type === 'av' && e.act === 'climbed'), 'climbed over the lip');
  g.cmd('avatar', { x: 0, z: 0 }); g.run(g.secs(1));
  assert.ok(Math.abs(p.av.y - o.top) < 1e-6 && p.av.ground, 'standing on the top');
  assert.ok(near(p.av, o) < o.r + PC.edge, 'on the footprint');
  // and it can walk off the edge and drop back down
  g.cmd('avatar', { x: -toward(p, o).x, z: -toward(p, o).z }); g.run(g.secs(3));
  assert.ok(p.av.y < o.top - 1 && p.av.ground, 'back on the ground');
});

test('the Waiter cannot reach the old stump top, even with a double jump', () => {
  const g = setup(), o = g.world.perches[0], p = standBy(g, 'waiter', o);
  let best = -1e9;
  const dir = toward(p, o);
  for (let tries = 0; tries < 3; tries++) {
    g.cmd('avatar', { ...dir, jump: true });   // the press (held for full height)
    for (let n = 0; n < g.secs(1.2); n++) {
      if (n === g.secs(0.3)) g.cmd('avatarTap', { act: 'jump' });   // the air jump near the apex
      else g.run(1);
      best = Math.max(best, p.av.y);
    }
    g.cmd('avatar', { ...dir, jump: false }); g.run(g.secs(0.4));
  }
  assert.ok(best < o.top - PC.stepUp, `peaked at ${best.toFixed(2)} under the top ${o.top.toFixed(2)}`);
  assert.ok(near(p.av, o) >= o.r + PC.pad - 1e-6 && p.av.y < o.top - 1, 'still at the foot of the wall');
});

test('everyone can hop up the low steps', () => {
  const w = makeWorld(CONTENT), W = WAITER.jumpHeightRun + WAITER.airJumpHeight;
  const low = w.perches.filter(o => o.top - rimGround(w, o) < W - 0.4);
  assert.ok(low.length >= 2, 'some low perches');
  for (const kind of ['waiter', 'beast']) {
    const g = setup(), o = low[0], p = standBy(g, kind, o);
    g.cmd('avatar', { ...toward(p, o), jump: true });
    for (let n = 0; n < g.secs(1) && !(p.av.ground && Math.abs(p.av.y - o.top) < 1e-6); n++) { if (kind === 'waiter' && n === g.secs(0.3)) g.cmd('avatarTap', { act: 'jump' }); else g.run(1); }
    g.cmd('avatar', { x: 0, z: 0 }); g.run(g.secs(1.2));
    assert.ok(Math.abs(p.av.y - o.top) < 1e-6, `${kind} stands on the step (at ${p.av.y.toFixed(2)}, top ${o.top.toFixed(2)})`);
  }
});

test('the bluff by the sand needs a running leap', () => {
  const g = setup(), o = g.world.perches.at(-1);
  // from a stand: not high enough
  const p = standBy(g, 'beast', o);
  g.cmd('avatar', { ...toward(p, o), jump: true }); g.run(g.secs(1.5));
  assert.ok(p.av.y < o.top - 1, 'a standing jump falls short');
  // at a lope, jumping a stride from the wall: up it goes
  const h = setup(), q = standBy(h, 'beast', o, 9, -Math.PI / 2), dir = toward(q, o);   // from the path side
  h.cmd('avatar', { ...dir });
  let jumped = false;
  for (let n = 0; n < h.secs(5) && !q.av.climb && q.av.y < o.top - 0.01; n++) {
    if (!jumped && near(q.av, o) < o.r + PC.pad + 1.6) { h.cmd('avatar', { ...dir, jump: true }); jumped = true; } else h.run(1);
  }
  h.cmd('avatar', { x: 0, z: 0 }); h.run(h.secs(1.5));
  assert.ok(Math.abs(q.av.y - o.top) < 1e-6, `ended at ${q.av.y.toFixed(2)}, top ${o.top.toFixed(2)}`);
});

// Which tops each avatar can get to, from the numbers: the Waiter climbs a rise up to its double jump (2.25) from any
// surface near enough to leap from; the Beast up to jumpHeight + reach from a stand next to it, or jumpHeightRun +
// reach from the open ground (a run-up).
function reachable(w, rise) {
  const can = new Set();
  for (let changed = true; changed;) {
    changed = false;
    for (const [i, o] of w.perches.entries()) {
      if (can.has(i)) continue;
      const from = [rimGround(w, o) + rise.ground, ...w.perches.map((q, k) => can.has(k) && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + 8 ? q.top + rise.perch : -1e9)];
      if (Math.max(...from) >= o.top) { can.add(i); changed = true; }
    }
  }
  return can;
}
test('the thornrose tops are Beast-only: the Waiter cannot get up there, the Beast can', () => {
  const w = makeWorld(CONTENT), S = BEAST.scramble;
  const W = WAITER.jumpHeightRun + WAITER.airJumpHeight;
  const waiter = reachable(w, { ground: W, perch: W });
  const beast = reachable(w, { ground: BEAST.jumpHeightRun + S.reach, perch: BEAST.jumpHeight + S.reach });
  const thorns = w.plants.filter(p => p.g === THORN);
  assert.equal(thorns.length, CONTENT.ingredients[THORN].count);
  for (const t of thorns) {
    const i = w.perches.findIndex(o => Math.abs(o.top - t.y) < 1e-6 && near(o, t) < o.r);
    assert.ok(i >= 0, 'grows on a perch top');
    assert.ok(!waiter.has(i), `perch ${i}: out of the Waiter's reach`);
    assert.ok(beast.has(i), `perch ${i}: the Beast can get there`);
  }
  assert.equal(beast.size, w.perches.length, 'the Beast can get onto every perch');
  assert.ok(waiter.size >= 2, 'the Waiter still has some steps');
});

test('a thornrose is picked from up on its perch, not from the ground beside it', () => {
  const g = setup(), w = g.world, k = w.plants.findIndex(p => p.g === THORN), pl = w.plants[k];
  for (let n = 0; n < 2000 && !ripe(g.S, w, k); n++) g.run(1);
  g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; g.S.beetle.x = pl.x - 30; g.S.beetle.z = pl.z;
  const o = w.perches.find(q => Math.abs(q.top - pl.y) < 1e-6), bx = o.x + o.r + PC.pad + 0.01;
  Object.assign(p.av, { x: bx, z: o.z, y: w.hgt(bx, o.z) });   // at the foot of its wall
  assert.ok(Math.hypot(bx - pl.x, o.z - pl.z) > 0, 'the plant is up there');
  assert.deepEqual(types(g.cmd('harvest')).filter(t => t === 'harvested'), []);
  assert.equal(nearestPlant(g.S, w, pl.x, pl.z, 1.3, false, w.hgt(pl.x, pl.z)), -1, 'not from right underneath');
  assert.equal(nearestPlant(g.S, w, pl.x, pl.z, 1.3, false, pl.y), k);
  Object.assign(p.av, { x: pl.x + 0.3, z: pl.z, y: pl.y, vy: 0, ground: true });   // up on the top
  const ev = g.cmd('harvest').find(e => e.type === 'harvested');
  assert.ok(ev); assert.equal(ev.ing, THORN); assert.deepEqual(p.pack, [THORN]);
});
