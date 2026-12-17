// Vine climbing (Moss, 2026-12-17): the Beast-only high places have a patch of vines, and the Waiter climbs them hand
// over hand: push into the vines to grab and climb, pull away to climb down, Jump to kick off, over the lip at the top.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { makeWorld, addVines } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const PC = CONTENT.balance.perch, CL = CONTENT.balance.climb;
const acts = ev => ev.filter(e => e.type === 'av').map(e => e.act);

// step out as `kind` and stand `gap` out from perch o's wall at angle `ang` round it (the middle of its vines by default)
function standBy(g, kind, i, gap = 0.6, ang = null) {
  const o = g.world.perches[i]; ang ??= o.vine.a;
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1, d = o.r + PC.pad + gap, x = o.x + Math.sin(ang) * d, z = o.z + Math.cos(ang) * d;
  Object.assign(p.av, { x, z, y: g.world.surfaceAt(x, z, g.world.hgt(x, z) + 10), vx: 0, vz: 0, vy: 0, speed: 0, heading: ang + Math.PI, ground: true });
  g.S.beetle.x = o.x - 20; g.S.beetle.z = o.z;   // the cafe parks nearby (inside the leash)
  return { p, o, in: { x: -Math.sin(ang), z: -Math.cos(ang) } };
}
const runUntil = (g, f, secs = 6) => { const ev = []; for (let n = 0; n < g.secs(secs) && !f(); n++) ev.push(...g.run(1)); return ev; };

test('every Beast-only high place has a patch of vines, and only those', () => {
  const w = makeWorld(CONTENT);
  assert.deepEqual(makeWorld(CONTENT).perches, w.perches, 'the same on every machine');
  for (const o of w.perches) {
    assert.equal(!!o.vine, o.beastOnly, `perch at ${o.x}, ${o.z}`);
    if (o.vine) assert.ok(o.vine.half > 0 && o.vine.half <= CL.maxHalf && Number.isFinite(o.vine.a));
  }
  // on a climb, the vines face the lower perch next to it (the way up)
  const top = w.perches.find(o => o.beastOnly && o.peak && w.perches.some(q => q !== o && q.top < o.top && Math.hypot(q.x - o.x, q.z - o.z) < q.r + o.r + 0.5));
  const low = w.perches.filter(q => q !== top && q.top < top.top && Math.hypot(q.x - top.x, q.z - top.z) < q.r + top.r + 0.5).sort((a, b) => b.top - a.top)[0];
  assert.ok(Math.abs(Math.atan2(low.x - top.x, low.z - top.z) - top.vine.a) < 1e-3);
  assert.equal(addVines([{ x: 0, z: 0, r: 1, top: 1, beastOnly: false }], CL)[0].vine, undefined);
});

test('the Waiter walks into the vines, climbs the old stump and pulls itself over the top', () => {
  const g = setup(), s = standBy(g, 'waiter', 0);
  const ev = g.cmd('avatar', s.in);
  ev.push(...runUntil(g, () => s.p.av.cling));
  assert.ok(acts(ev).includes('grab'), 'grabbed the vines');
  assert.ok(Math.abs(s.p.av.heading - Math.atan2(s.in.x, s.in.z)) < 1e-6, 'facing the wall');
  const y0 = s.p.av.y; g.run(g.secs(0.5));
  assert.ok(s.p.av.y > y0 + CL.speed * 0.4, `climbing (${y0.toFixed(2)} -> ${s.p.av.y.toFixed(2)})`);
  assert.ok(Math.abs(Math.hypot(s.p.av.x - s.o.x, s.p.av.z - s.o.z) - (s.o.r + PC.pad)) < 1e-6, 'on the wall');
  ev.push(...runUntil(g, () => s.p.av.ground && Math.abs(s.p.av.y - s.o.top) < 1e-6));
  assert.ok(acts(ev).includes('mantle') && acts(ev).includes('climbed'), 'over the lip');
  assert.ok(Math.hypot(s.p.av.x - s.o.x, s.p.av.z - s.o.z) < s.o.r, 'standing on the top');
  assert.ok(g.events.some(e => e.type === 'found'), 'a Beast-only top counts as found for the Waiter too');
});

test('away from the vines the wall stays bare', () => {
  const g = setup(), o = g.world.perches[0], s = standBy(g, 'waiter', 0, 0.6, o.vine.a + Math.PI);
  g.cmd('avatar', s.in); g.run(g.secs(2));
  assert.ok(!s.p.av.cling, 'nothing to hold');
  assert.ok(s.p.av.y < o.top - 1, 'still at the foot');
});

test('pulling away climbs down and lets go at the foot; sideways shimmies along the patch only', () => {
  const g = setup(), s = standBy(g, 'waiter', 0);
  g.cmd('avatar', s.in); runUntil(g, () => s.p.av.cling); g.run(g.secs(0.6));
  const c = s.p.av.cling, a0 = c.a, v = s.o.vine;
  const side = { x: Math.cos(a0), z: -Math.sin(a0) };   // along the wall
  g.cmd('avatar', side); g.run(g.secs(3));
  assert.ok(s.p.av.cling, 'still holding on');
  assert.ok(Math.abs(Math.abs(s.p.av.cling.a - v.a) - v.half) < 1e-3, 'stopped at the end of the patch');
  const ev = g.cmd('avatar', { x: -s.in.x, z: -s.in.z });
  ev.push(...runUntil(g, () => !s.p.av.cling));
  assert.ok(acts(ev).includes('letGo'), 'let go at the bottom');
  assert.ok(s.p.av.ground && s.p.av.y < s.o.top - 1, 'standing at the foot');
  g.run(g.secs(0.3));
  assert.ok(!s.p.av.cling, 'and walks away without grabbing again');
});

test('Jump kicks off the wall, and the air jump is still there', () => {
  const g = setup(), s = standBy(g, 'waiter', 0);
  g.cmd('avatar', s.in); runUntil(g, () => s.p.av.cling); g.run(g.secs(0.5));
  g.cmd('avatar', { x: 0, z: 0 });
  const ev = g.cmd('avatar', { x: 0, z: 0, jump: true });
  assert.ok(ev.some(e => e.act === 'jump' && e.kick), 'kicked off');
  assert.ok(!s.p.av.cling && !s.p.av.ground);
  const out = (s.p.av.vx * -s.in.x + s.p.av.vz * -s.in.z);
  assert.ok(out > CL.kickOut * 0.5 && s.p.av.vy > 0, 'out and up');
  g.run(g.secs(0.15));
  const ev2 = g.cmd('avatarTap', { act: 'jump' });
  assert.ok(ev2.some(e => e.act === 'jump' && e.n === 1), 'double jump after the kick');
});

test('the Waiter climbs the stump stair and the vines up the crag to the very top', () => {
  const g = setup(), i = g.world.perches.findIndex(o => o.beastOnly && o.kind === 'crag' && o.x < 0);
  const o = g.world.perches[i], s = standBy(g, 'waiter', i, 0.1);
  assert.ok(s.p.av.y > o.base + 2, 'starts up on the stump beside it');
  const ev = g.cmd('avatar', s.in);
  ev.push(...runUntil(g, () => s.p.av.ground && Math.abs(s.p.av.y - o.top) < 1e-6, 8));
  assert.ok(acts(ev).includes('grab') && acts(ev).includes('climbed'), 'up the vines and over');
  assert.ok(Math.abs(s.p.av.y - o.top) < 1e-6, 'on the crag top');
});

test('the Beast still scrambles: it never grabs the vines', () => {
  const g = setup(), s = standBy(g, 'beast', 0, 0.05);
  const ev = g.cmd('avatar', { ...s.in, jump: true });
  ev.push(...runUntil(g, () => acts(ev).includes('climbed'), 2));
  assert.ok(!s.p.av.cling);
  assert.ok(acts(ev).includes('scramble') && !acts(ev).includes('grab'));
});
