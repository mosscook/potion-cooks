// The Kite station: the player's spirit floats up on a string tied to the cafe, drifts as far as the string lets it,
// is towed along when the beetle walks on, can come back in from anywhere, and nothing out there can touch it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { kiteAnchor, nearHatch } from '../../src/sim/index.js';

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('kite: up from the tie point on the cafe, drifting out behind it to its height', () => {
  const g = setup(), K = g.world.content.balance.kite;
  const ev = g.cmd('enter', { station: 'kite' }), p = g.S.players.p1;
  assert.ok(types(ev).includes('entered'));
  assert.equal(p.mode, 'kite'); assert.equal(p.av.kind, 'kite');
  const a = kiteAnchor(g.S, g.world);
  assert.ok(flat(p.av, a) < 0.5, 'starts at the knot');
  g.run(g.secs(4));
  const h = p.av.y - g.world.hgt(p.av.x, p.av.z);
  assert.ok(h > K.altitude * 0.75, `rose to its height (${h.toFixed(2)})`);
  const B = g.S.beetle, back = (p.av.x - B.x) * Math.sin(B.h) + (p.av.z - B.z) * Math.cos(B.h);
  assert.ok(back < -2, 'drifted out behind the cafe');
  assert.deepEqual(JSON.parse(JSON.stringify(p.av)), p.av, 'plain data (the room sends it)');
});

test('kite: the move stick drifts it, and the string stops it', () => {
  const g = setup(), K = g.world.content.balance.kite;
  g.cmd('enter', { station: 'kite' }); const p = g.S.players.p1;
  g.cmd('avatar', { x: 1, z: 0 });
  g.run(g.secs(2));
  assert.ok(p.av.vx > K.maxSpeed * 0.5, 'drifting the way the stick says');
  g.run(g.secs(20));
  const d = flat(p.av, kiteAnchor(g.S, g.world));
  assert.ok(d <= K.string + 1e-6 && d > K.string - 0.5, `held at the end of its string (${d.toFixed(2)})`);
  assert.ok(p.av.taut > 0.98, 'string pulled straight');
  // let go: it drifts to a stop, slack again once it floats back in
  g.cmd('avatar', { x: -1, z: 0 }); g.run(g.secs(3));
  assert.ok(p.av.taut < 0.98);
});

test('kite: towed along when the beetle walks on', () => {
  const g = setup({ players: ['p1', 'p2'] }), K = g.world.content.balance.kite;
  g.cmd('enter', { station: 'kite' }, 'p1'); g.cmd('enter', { station: 'steer' }, 'p2'); g.cmd('stick', { x: 0, y: -1 }, 'p2');
  const z0 = g.S.beetle.z; g.run(g.secs(15));
  assert.ok(g.S.beetle.z > z0 + 15, 'the beetle walked');
  assert.ok(flat(g.S.players.p1.av, kiteAnchor(g.S, g.world)) <= K.string + 1e-6, 'still on its string');
});

test('kite: back in from anywhere (no walking back to a hatch), and any number can fly', () => {
  const g = setup({ players: ['p1', 'p2'] });
  g.cmd('enter', { station: 'kite' }, 'p1'); g.cmd('enter', { station: 'kite' }, 'p2');
  assert.equal(g.S.players.p2.mode, 'kite', 'a second kite, no "taken"');
  const p = g.S.players.p1; g.cmd('avatar', { x: 0, z: -1 }); g.run(g.secs(15));
  assert.ok(nearHatch(g.S, g.world, p), 'no hatch rule for a kite');
  const ev = g.cmd('leave');
  assert.ok(!types(ev).includes('tooFar'));
  assert.equal(p.mode, 'deck'); assert.equal(p.av, undefined); assert.equal(p.avIn, undefined);
});

test('kite: safe up there: shadow spirits never wake for it, ferals never reach it', () => {
  const g = setup({ over: { balance: { glow: { start: 140 } } } }), b = g.world.brambles[0];
  g.cmd('enter', { station: 'kite' }); const p = g.S.players.p1;
  // hang it right over a bramble maze's heart, where an avatar would wake every shadow
  const hold = () => Object.assign(p.av, { x: b.heart.x, z: b.heart.z, vx: 0, vz: 0 });
  const evs = [];
  for (let i = 0; i < g.secs(4); i++) { hold(); evs.push(...g.run(1)); }
  assert.ok(g.S.brambles[0].shadows.every(s => s.st === 'hidden'), 'the shadows sleep on');
  assert.equal(p.mode, 'kite', 'never sapped back in');
  assert.ok(!evs.some(e => e.pid === 'p1' && /sap|shadow|tooFar/.test(e.type)), types(evs.filter(e => e.pid === 'p1')).join());
  // and the 'avatar' wish does nothing to anyone else: it is only read in kite or exit mode
  const q = setup(); q.cmd('avatar', { x: 1, z: 0 }); assert.equal(q.S.players.p1.avIn, undefined);
});
