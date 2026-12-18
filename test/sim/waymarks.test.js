// The Overseer's waymarks (sim/waymarks.js; Moss 2026-12-18): pins for the steerer, stars, warnings and trails it lays
// on the map from above, which the Map station can take away, the beetle walks up and the Navigator follows.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, ALL_BOTS } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { isSeen, pathX, drawing, waymarkNear } from '../../src/sim/index.js';

const WM = CONTENT.balance.waymarks;
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999, nests: { poke: -99 } }, frenzy: { on: false }, glow: { start: 400, max: 400 }, bosses: { list: [] } } };

// player pid out as the Overseer, floating at (x, z)
function overseerAt(g, x, z, pid = 'p1') {
  g.cmd('avatarKind', { kind: 'overseer' }, pid); g.cmd('enter', { station: 'exit' }, pid);
  const p = g.S.players[pid]; Object.assign(p.av, { x, z, vx: 0, vz: 0, speed: 0 }); return p;
}
const types = (ev, t) => ev.filter(e => e.type === t);
const glide = (g, x, z, n, pid = 'p1') => { for (let i = 0; i < n; i++) g.run(1, [{ pid, type: 'avatar', x, z }]); };

test('the Overseer marks a star or a warning under it; marking it again takes it away, the other kind turns it', () => {
  const g = setup({ over: quiet }), { S } = g, p = overseerAt(g, 4, 30);
  assert.equal(types(g.cmd('waymark', { kind: 'star' }), 'waymarked').length, 1);
  assert.deepEqual(S.waymarks.spots.map(s => [s.k, s.x, s.z, s.by]), [['star', 4, 30, 'p1']]);
  g.cmd('waymark', { kind: 'warn' });
  assert.deepEqual(S.waymarks.spots.map(s => s.k), ['warn'], 'a warning in place of the star');
  assert.equal(types(g.cmd('waymark', { kind: 'warn' }), 'waymarkGone').length, 1);
  assert.equal(S.waymarks.spots.length, 0, 'the same kind again takes it away');
  // full: the oldest goes
  for (let i = 0; i <= WM.spots; i++) { p.av.z = 20 + i * (WM.near + 1); g.cmd('waymark', { kind: 'star' }); }
  assert.equal(S.waymarks.spots.length, WM.spots);
  assert.equal(S.waymarks.spots[0].z, 20 + (WM.near + 1), 'the first star went');
});

test('only the Overseer out in the forest marks', () => {
  const g = setup({ over: quiet }), { S } = g;
  g.cmd('waymark', { kind: 'star' });
  assert.equal(S.waymarks.spots.length, 0, 'not from the deck');
  g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  g.cmd('waymark', { kind: 'star' }); g.cmd('waymark', { kind: 'trail' });
  assert.equal(S.waymarks.spots.length + S.waymarks.trails.length, 0, 'not as the Beast');
});

test("a pin is the steerer's next navigation marker, and clears the fog round it", () => {
  const g = setup({ over: quiet }), { S, world } = g, z = S => S.beetle.z + 36;   // (fogged, inside the Overseer's leash)
  const zz = z(S);
  overseerAt(g, 6, zz);
  assert.ok(!isSeen(S, world, 6, zz), 'fogged before');
  const ev = g.cmd('waymark', { kind: 'pin' });
  assert.equal(types(ev, 'marked').length, 1);
  assert.deepEqual(S.map.marks, [{ x: 6, z: Math.round(zz * 10) / 10 }]);
  assert.ok(isSeen(S, world, 6, zz), 'the Overseer looked there');
  g.cmd('waymark', { kind: 'pin' });
  assert.equal(S.map.marks.length, 0, 'again takes it away');
});

test('a trail is laid as the Overseer glides, and finished by switching it off or going back in', () => {
  const g = setup({ over: quiet }), { S } = g, p = overseerAt(g, 0, 40);
  S.beetle.z = 0; S.beetle.x = 0;   // (out of the way: the beetle walks up trails it comes near)
  g.cmd('waymark', { kind: 'trail' });
  assert.ok(drawing(S, 'p1'), 'laying');
  glide(g, 0, 1, g.secs(5));
  const t = S.waymarks.trails[0], n = t.pts.length / 2;
  assert.ok(n >= 4, `points laid as it glides (${n})`);
  for (let k = 2; k < t.pts.length; k += 2) { const d = Math.hypot(t.pts[k] - t.pts[k - 2], t.pts[k + 1] - t.pts[k - 1]); assert.ok(d >= WM.spacing - 0.15 && d < WM.spacing * 2, `spacing ${d}`); }
  for (let k = 3; k < t.pts.length; k += 2) assert.ok(t.pts[k] > t.pts[k - 2], 'in the order it flew');
  assert.equal(types(g.cmd('waymark', { kind: 'trail' }), 'trailDone').length, 1);
  assert.ok(!drawing(S, 'p1') && S.waymarks.trails.length === 1, 'finished, and kept');
  // a trail that never went anywhere is dropped
  g.cmd('waymark', { kind: 'trail' }); g.cmd('waymark', { kind: 'trail' });
  assert.equal(S.waymarks.trails.length, 1);
  // going back in finishes the one being laid
  g.cmd('waymark', { kind: 'trail' }); glide(g, 1, 0, g.secs(3));
  assert.ok(drawing(S, 'p1'));
  Object.assign(p.av, { x: S.beetle.x, z: S.beetle.z }); g.cmd('leave');
  assert.equal(S.players.p1.mode, 'deck');
  assert.ok(!drawing(S, 'p1') && S.waymarks.trails.length === 2, 'finished when it came back in');
});

test('a full trail finishes itself, and a new one past the limit drops the oldest', () => {
  const g = setup({ over: { ...quiet, balance: { ...quiet.balance, waymarks: { points: 5, trails: 2 } } } }), { S } = g;
  S.beetle.z = 0; S.beetle.x = 0;
  const p = overseerAt(g, 0, 8);
  for (let i = 0; i < 3; i++) {
    Object.assign(p.av, { x: 0, z: 8, vx: 0, vz: 0 });
    g.cmd('waymark', { kind: 'trail' }); glide(g, 0, 1, g.secs(8));
    const ev = g.events.filter(e => e.type === 'trailDone');
    assert.equal(ev.length, i + 1, 'finished on its own');
    assert.equal(ev[i].n, 5);
  }
  assert.equal(S.waymarks.trails.length, 2);
});

test('the Map station takes away a star, a warning or a trail with a tap; the Navigator walks a trail up', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'], progress: ALL_BOTS }), { S, world } = g;
  overseerAt(g, 5, 60); g.cmd('waymark', { kind: 'warn' });
  g.cmd('enter', { station: 'map' }, 'p2');
  assert.deepEqual(waymarkNear(S, world, 5.5, 60.5), { spot: 0 });
  assert.equal(types(g.cmd('unwaymark', { x: 5.5, z: 60.5 }, 'p2'), 'waymarkGone').length, 1);
  assert.equal(S.waymarks.spots.length, 0);
  assert.equal(types(g.cmd('unwaymark', { x: 5, z: 60 }, 'p2'), 'waymarkGone').length, 0, 'nothing there: nothing happens');
  // the Overseer lays a trail off the path ahead; the Navigator (nobody at Steer) follows it point by point
  const p = S.players.p1, z0 = 50, x0 = pathX(world, z0) + 10;
  Object.assign(p.av, { x: x0, z: z0 });
  g.cmd('waymark', { kind: 'trail' }); glide(g, 0, 1, g.secs(4)); g.cmd('waymark', { kind: 'trail' });
  const t = S.waymarks.trails[0], last = { x: t.pts[t.pts.length - 2], z: t.pts[t.pts.length - 1] };
  assert.ok(t.pts.length >= 6);
  g.cmd('leave', {}, 'p2');
  Object.assign(p.av, { x: S.beetle.x, z: S.beetle.z }); g.cmd('leave');   // the Overseer back in: nobody waits outside
  S.cafe.bots.nav = true; S.cafe.navOpenCD = 9999;
  let closest = 1e9;
  for (let i = 0; i < g.secs(60) && S.waymarks.trails.length; i++) { g.run(1); closest = Math.min(closest, Math.hypot(S.beetle.x - last.x, S.beetle.z - last.z)); }
  assert.ok(g.events.some(e => e.type === 'crew' && e.plan === 'mark'), 'the Navigator took the trail');
  assert.equal(S.waymarks.trails.length, 0, `walked up (beetle at ${S.beetle.x.toFixed(1)}, ${S.beetle.z.toFixed(1)})`);
  assert.ok(closest < WM.reach, 'to its far end');
  assert.ok(g.events.some(e => e.type === 'trailWalked'));
});

test('a tap on the chart that misses every waymark is no unwaymark at all', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), { S, world } = g;
  overseerAt(g, 5, 60); g.cmd('waymark', { kind: 'star' });
  assert.equal(waymarkNear(S, world, 5 + WM.near + 0.5, 60), null);
  g.cmd('unwaymark', { x: 5, z: 60 }, 'p2');
  assert.equal(S.waymarks.spots.length, 1, 'only at the Map station');
});
