// The Bird (Moss, 2026-12-23): one way of flying (any way at all, between its floor and ceiling), the twirl dash, and
// the perch on the cafe. Its potions: sleepy.test.js; towers: towers.test.js; claw: claw.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { newBird, stepBird, perchSpot, nearPerch, isSeen, sleepyCarry, stepPlayer, applyMove, TICK } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const BD = CONTENT.avatars.overseer, dt = 1 / 60, flat = () => 2;
const quiet = { balance: { glow: { start: 500, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, mines: { count: 0 }, traps: { kinds: { burrshot: { count: 0 } } } }, route: { patrons: { count: 0 } } };
function out(over = quiet) {
  const g = setup({ over });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0;
  g.cmd('avatarKind', { kind: 'overseer' }); g.cmd('enter', { station: 'exit' });
  return { g, p: g.S.players.p1 };
}
const fly = (b, inp, secs) => { for (let i = 0; i < secs * 60; i++) stepBird(b, BD, inp, dt, flat); return b; };

test('it is called the Bird, and has no forms to switch between', () => {
  assert.equal(BD.name, 'Bird');
  const { g, p } = out();
  assert.equal(p.av.form, undefined); assert.equal(p.av.morph, undefined);
  assert.ok(!g.cmd('ufoForm').some(e => e.type === 'ufoForm'));
});

test('it eases into speed the way it is pushed, faces that way, and glides on to a hover when let go', () => {
  const b = newBird({ y: 6 }); stepBird(b, BD, { x: 1 }, dt, flat);
  assert.ok(b.speed > 0 && b.speed < BD.maxSpeed * 0.2, 'eases in');
  fly(b, { x: 1 }, 5); assert.ok(b.speed > BD.maxSpeed * 0.95); assert.ok(Math.abs(b.heading - Math.PI / 2) < 0.05);
  const v = b.speed; stepBird(b, BD, {}, dt, flat); assert.ok(b.speed > v * 0.95, 'glides on');
  const y = b.y; fly(b, {}, 8); assert.ok(b.speed < 0.1, 'then hovers'); assert.ok(Math.abs(b.y - y) < 0.2, 'holding its height');
});

test('it flies any way at all: straight up to its ceiling, straight down to its floor, quicker down than up', () => {
  const b = fly(newBird({ y: 6 }), { y: 1 }, 20);
  assert.ok(Math.abs(b.y - (2 + BD.ceiling)) < 1e-6, `ceiling (${b.y})`); assert.ok(b.speed < 0.01, 'straight up');
  const c = newBird({ y: 20 }), d = newBird({ y: 10 }), y0 = c.y, y1 = d.y;
  fly(c, { y: -1 }, 1); fly(d, { y: 1 }, 1); assert.ok(y0 - c.y > (d.y - y1) * 1.2, 'it gathers speed in a dive');
  fly(c, { y: -1 }, 8); assert.ok(Math.abs(c.y - (2 + BD.floor)) < 0.05, `floor (${c.y})`);
});

test('the twirl: a dash one press long, faster than flying, then a wait', () => {
  const b = newBird({ y: 8 }); fly(b, { z: 1, twirlN: 0 }, 3); const top = b.speed;
  stepBird(b, BD, { z: 1, twirlN: 1 }, dt, flat); assert.ok(b.twirl);
  let most = 0; for (let i = 0; i < BD.twirl.time * 60; i++) { stepBird(b, BD, { z: 1, twirlN: 1 }, dt, flat); most = Math.max(most, b.speed); }
  assert.ok(most > top * 1.6, `${most} over ${top}`); assert.ok(!b.twirl, 'over');
  stepBird(b, BD, { z: 1, twirlN: 2 }, dt, flat); assert.ok(!b.twirl, 'not again yet');
  fly(b, { z: 1, twirlN: 2 }, BD.twirl.cooldown); assert.ok(!b.twirl, 'that press is spent');
  stepBird(b, BD, { z: 1, twirlN: 3 }, dt, flat); assert.ok(b.twirl, 'ready again');
  const c = newBird({ y: 8, heading: 0 }); stepBird(c, BD, { twirlN: 5 }, dt, flat); assert.ok(!c.twirl, 'the first count is no press');
  stepBird(c, BD, { twirlN: 6 }, dt, flat); assert.ok(c.twirl && c.twirl.z > 0.99, 'with no stick, straight ahead');
});

test('out of the hatch: it stays on the walkers’ leash, in the valley, and clears a little fog on the way', () => {
  const { g, p } = out(); g.cmd('avatar', { x: 0, z: 1, y: 0.2 }); g.run(g.secs(14));
  const d = Math.hypot(p.av.x - g.S.beetle.x, p.av.z - g.S.beetle.z);
  assert.ok(d <= BD.leash + 1e-6 && d > BD.leash - 1, `on the leash (${d.toFixed(2)})`);
  assert.ok(isSeen(g.S, g.world, p.av.x, p.av.z - 20), 'it saw the way it came');
});

test('the perch: only close by; it rides along, its bottles brew quicker, Leave works, and the stick takes off', () => {
  const { g, p } = out(); Object.assign(p.av, { x: 20, z: 60, y: 9 });
  assert.ok(!nearPerch(g.S, g.world, p)); g.cmd('perch'); assert.ok(!p.av.perch, 'too far');
  const at = perchSpot(g.S, g.world); Object.assign(p.av, { x: at.x + 2, y: at.y + 1, z: at.z });
  g.cmd('avatar', { x: -1, z: 0 }); assert.ok(nearPerch(g.S, g.world, p));
  assert.ok(g.cmd('perch').some(e => e.type === 'perched' && e.on));
  g.run(g.secs(1.5)); assert.equal(p.av.perch, 1, 'still holding the stick it came in on doesn’t take off');
  g.cmd('avatar', { x: 0, z: 0 }); g.run(5); assert.equal(p.av.perch, 2);
  g.S.beetle.x += 3; g.S.beetle.h = 1; g.run(g.secs(1)); const now = perchSpot(g.S, g.world);
  assert.ok(Math.hypot(p.av.x - now.x, p.av.y - now.y, p.av.z - now.z) < 0.1, 'rides along');
  g.S.sleepy.carry.p1 = { n: 0, t: 5, s: 0 }; const t0 = 5; g.run(g.secs(1));
  assert.ok(t0 - sleepyCarry(g.S, g.world, 'p1').t > 2, 'quicker bottles');
  g.cmd('avatar', { x: 0, z: 1 }); g.run(2); assert.ok(!p.av.perch, 'off it goes');
  g.cmd('avatar', { x: 0, z: 0 }); g.cmd('perch'); g.run(g.secs(1)); assert.ok(p.av.perch); g.cmd('leave'); assert.equal(p.mode, 'deck');
});

test('a client’s own copy of the Bird flies the same (prediction)', () => {
  const { g, p } = out(); g.cmd('avatar', { x: 0.4, z: 0.7, y: 0.3, twirlN: 0 }); const mine = structuredClone(p), c = { type: 'avatar', x: -0.5, z: 0.5, y: 0, twirlN: 1 };
  applyMove(mine, c); for (let i = 0; i < 40; i++) stepPlayer(g.S, g.world, mine, TICK, [], true);
  g.run(40, [{ pid: 'p1', ...c }]);
  for (const k of ['x', 'y', 'z', 'heading', 'twirlCD']) assert.ok(Math.abs(mine.av[k] - p.av[k]) < 1e-9, k);
});
