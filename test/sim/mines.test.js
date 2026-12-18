// Floating mines (Moss, 2026-12-18): mines the Overseer must avoid, that the Waiter can shoot down.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { minesOf, minePos, mineTargets, MINE_BODY } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const MN = CONTENT.balance.mines;
const quiet = { balance: { glow: { start: 200, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } }, route: { patrons: { count: 0 } } };

// put player p1 out as `kind`, with mine k `dx` across the ground from it (the cafe parked nearby)
function near(g, kind, k, dx = 0) {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1, m = minesOf(g.world)[k];
  g.S.beetle.x = m.x * 0.5; g.S.beetle.z = m.z - 6;
  const at = minePos(g.world, m, g.S.mines[k], g.S.time);
  Object.assign(p.av, { x: at.x + dx, z: at.z, vx: 0, vz: 0 });
  if (kind === 'overseer') p.av.y = at.y - MINE_BODY;
  return p;
}

test('mines float high over the route, the same on every machine, some guarding sky treasures', () => {
  const a = setup({ over: quiet }), b = setup({ over: quiet, seed: 99 });
  const L = minesOf(a.world);
  assert.equal(L.length, MN.count);
  assert.deepEqual(L, minesOf(b.world), 'placed from the route, not the run');
  assert.equal(L.filter(m => m.guard).length, MN.guard);
  for (const m of L) {
    const p = minePos(a.world, m, null, 3.3);
    assert.ok(p.y - a.world.hgt(p.x, p.z) > MN.height[0] - 0.3, 'up where the Overseer floats');
    assert.ok(Math.abs(m.x) < a.world.route.halfWidth);
  }
  assert.deepEqual(a.S.mines, L.map(() => ({ a: 1, s: 0, dx: 0, dz: 0 })));
});

test('the Overseer gliding into a mine sets it off: Glow lost, sent reeling, then it steers again', () => {
  const g = setup({ over: quiet }), p = near(g, 'overseer', 0, 0.4);
  const glow0 = g.S.cafe.glow, ev = g.run(2).filter(e => e.type === 'mineBoom');
  assert.equal(ev.length, 1); assert.equal(ev[0].who, 'p1');
  assert.equal(g.S.mines[0].a, 0, 'gone');
  assert.ok(Math.abs(g.S.cafe.glow - (glow0 - MN.glow)) < 0.5);
  assert.ok(g.S.ledger.mines < 0, 'the ledger shows it');
  assert.ok(p.av.daze, 'reeling');
  const x0 = p.av.x, y0 = p.av.y;
  g.cmd('avatar', { x: -1, z: 0 });   // tries to steer back the other way: it can't yet
  g.run(g.secs(0.5));
  assert.ok(p.av.x > x0 + 1, 'thrown away from the blast');
  assert.ok(p.av.y < y0 - 0.2, 'sinking');
  g.run(g.secs(MN.daze));
  assert.ok(!p.av.daze, 'the daze wears off');
  const x1 = p.av.x; g.run(g.secs(1));
  assert.ok(p.av.x < x1, 'steers again');
  assert.equal(g.run(g.secs(1)).filter(e => e.type === 'mineBoom').length, 0, 'once');
});

test('a mine creeps toward a hovering Overseer, slower than it glides, and back to its spot when it leaves', () => {
  const g = setup({ over: quiet }), p = near(g, 'overseer', 0, 6);
  g.run(g.secs(1));
  const st = g.S.mines[0];
  assert.ok(st.dx > 0.5, 'creeping toward it');
  assert.ok(st.dx < MN.creep * 1.2, 'slowly');
  p.av.x += 40; g.run(g.secs(8));
  assert.ok(Math.hypot(st.dx, st.dz) < 0.05, 'drifted home');
});

test('only the Waiter can reach a mine: an arrow pops it for a bounty; the Beast and the mace never touch it', () => {
  const g = setup({ over: quiet }), p = near(g, 'waiter', 0, 0);
  const T = mineTargets(g.S, g.world, p.av, 14);
  assert.equal(T.length >= 1, true);
  assert.ok(T.every(t => t.nolock), 'out of the mace\'s way while the bow is down');
  p.av.mode = 'bow';
  assert.ok(mineTargets(g.S, g.world, p.av, 14).some(t => t.id === 'mn0' && !t.nolock), 'lockable with the bow up');
  p.av.mode = 'mace';
  // a step to the side, bow up, locked on to it, loosed at full draw
  p.av.x += 3; p.av.z -= 3; g.run(g.secs(0.5));
  const glow0 = g.S.cafe.glow;
  g.cmd('avatar', { x: 0, z: 0, bow: true }); g.cmd('avatarTap', { act: 'lock', id: 'mn0' });
  g.run(g.secs(1)); g.cmd('avatar', { x: 0, z: 0, bow: false }); g.run(g.secs(2));
  assert.equal(g.S.mines[0].a, 0, 'shot down');
  assert.ok(g.events.some(e => e.type === 'mineShot' && e.by === 'p1'));
  assert.ok(g.S.cafe.glow > glow0, 'bounty');
  const b = setup({ over: quiet }), q = near(b, 'beast', 1, 0);
  b.run(b.secs(3));
  assert.equal(b.S.mines[1].a, 1, 'the Beast underneath does nothing');
  assert.ok(q);
});

test('anyone out there spots mines; the Overseer from farther up high', () => {
  const g = setup({ over: quiet }); near(g, 'beast', 2, MN.spot - 1);
  g.run(2);
  assert.equal(g.S.mines[2].s, 1);
  assert.ok(g.events.some(e => e.type === 'mineSpot' && e.k === 2));
  const h = setup({ over: quiet }); near(h, 'beast', 2, MN.spot + 2); h.run(2);
  assert.equal(h.S.mines[2].s, 0, 'too far on foot');
  const o = setup({ over: quiet }); near(o, 'overseer', 2, MN.spot + 2); o.run(2);
  assert.equal(o.S.mines[2].s, 1, 'from up high');
});
