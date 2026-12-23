// The Bird's potion drop (Moss, 2026-12-23; sleepy brew since 2026-12-18): soothing white brew that puts patrons to
// sleep, thrown on by the Bird's speed, wider from high up, with bullseyes and streaks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, plainSpirit } from './helpers.js';
import { sleepyCarry, dropAim, splashRadius } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const SL = CONTENT.balance.sleepy;
const quiet = { balance: { glow: { start: 200, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, mines: { count: 0 } } };   // (no floating mines to bump: test/sim/mines.test.js)

// p1 out as the Bird, 6 up, beside spirit s (`off` away: inside the splash, but no bullseye) (the cafe parked a little way off)
function over(g, s, kind = 'overseer', off = 1.4, up = 6) {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; g.S.beetle.x = s.x * 0.5; g.S.beetle.z = s.z + 45;   // (the cafe parked a little way off)
  Object.assign(p.av, { x: s.x + off, z: s.z, y: g.world.hgt(s.x, s.z) + up, vx: 0, vy: 0, vz: 0 });
  return p;
}

// let a dropped bottle fall while patron s stands still (one on the run has to be led, which is the player's job, not the test's)
function fallOn(g, s) {
  const { x, z } = s;
  for (let i = 0; i < g.secs(1.5); i++) { s.x = x; s.z = z; const e = g.run(1).find(e => e.type === 'sleepySplash'); if (e) return e; }
}

test('a dropped bottle falls, splashes, and every patron in the splash dozes off where it stands', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S);
  s.state = 'crave'; s.need = 40;
  const far = g.S.spirits.find(o => o !== s && !o.decor && Math.hypot(o.x - s.x, o.z - s.z) > SL.radius[1] + 4);
  over(g, s);
  const ev = g.cmd('sleepyDrop');
  assert.ok(ev.some(e => e.type === 'sleepyDrop'), 'let go');
  assert.equal(sleepyCarry(g.S, g.world, 'p1').n, SL.carry - 1);
  const sp = fallOn(g, s);
  assert.ok(sp, 'splashed'); assert.ok(sp.n >= 1);
  assert.ok(s.sleep > 0, 'asleep');
  if (far) assert.ok(!(far.sleep > 0), 'not out of the splash');
  const x = s.x, z = s.z, need = s.need;
  g.run(g.secs(2));
  assert.equal(s.x, x); assert.equal(s.z, z);
  assert.equal(s.need, need, 'its wants wait for it');
  g.run(g.secs(SL.sleep));
  assert.ok(!(s.sleep > 0), 'awake again');
  assert.ok(g.events.some(e => e.type === 'sleepyWake' && e.sid === s.id));
  assert.ok(s.wake > 0, 'shrugs off another dose for a moment');
});

test('a dozing feral neither chases nor bites the cafe', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S);
  over(g, s);
  s.state = 'feral'; s.need = 0;
  g.cmd('sleepyDrop'); fallOn(g, s);
  assert.ok(s.sleep > 0);
  // the cafe right next to it now
  g.S.beetle.x = s.x + 0.5; g.S.beetle.z = s.z;
  const glow0 = g.S.cafe.glow, x = s.x;
  const bites = g.run(g.secs(3)).filter(e => e.type === 'feralHit');
  assert.equal(bites.length, 0); assert.equal(s.x, x);
  assert.ok(g.S.cafe.glow >= glow0 - 0.01);
  assert.equal(g.S.cafe.ferals, 1, 'still counted as a feral');
});

test('the Bird carries a few bottles; they brew again one at a time; only the Bird can drop them', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S); over(g, s);
  for (let i = 0; i < SL.carry; i++) g.cmd('sleepyDrop');
  assert.equal(sleepyCarry(g.S, g.world, 'p1').n, 0);
  assert.ok(g.cmd('sleepyDrop').some(e => e.type === 'sleepyNo'), 'none left');
  g.run(g.secs(SL.refill + 0.1));
  assert.equal(sleepyCarry(g.S, g.world, 'p1').n, 1);
  g.run(g.secs(SL.refill * (SL.carry - 1) + 0.2));
  assert.equal(sleepyCarry(g.S, g.world, 'p1').n, SL.carry, 'all back');
  const b = setup({ over: quiet }), t = plainSpirit(b.S); over(b, t, 'beast');
  assert.ok(!b.cmd('sleepyDrop').some(e => e.type === 'sleepyDrop'), 'the Beast has none');
});

test('a bottle keeps the Bird’s speed and lands where dropAim says; higher up, the splash is wider', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S), p = over(g, s, 'overseer', 0, 12);
  Object.assign(p.av, { vx: 3, vz: 9, vy: -1 }); g.cmd('avatar', { x: 0, z: 0 }); Object.assign(p.av, { vx: 3, vz: 9, vy: -1 });
  const at = dropAim(g.world, p.av); assert.ok(at.z - p.av.z > 8, 'well ahead');
  g.cmd('sleepyDrop'); const e = g.run(g.secs(3)).find(e => e.type === 'sleepySplash');
  assert.ok(Math.hypot(e.x - at.x, e.z - at.z) < 0.05, `${e.x},${e.z} for ${at.x},${at.z}`);
  assert.ok(e.r > SL.radius[0] && e.r <= SL.radius[1]); assert.equal(splashRadius(SL, 1), SL.radius[0]); assert.equal(splashRadius(SL, 99), SL.radius[1]);
});

test('a bullseye is a drink, and the bottle comes back; a streak widens the splash until one catches nobody', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S); s.state = 'crave'; s.need = 40; s.whiteHits = 0;
  const p = over(g, s, 'overseer', 0); g.cmd('sleepyDrop'); let e = fallOn(g, s);
  assert.equal(e.eye, s.id); assert.equal(s.whiteHits, SL.bullseye.hits); assert.equal(sleepyCarry(g.S, g.world, 'p1').n, SL.carry, 'back in hand'); assert.equal(e.streak, 1);
  const r1 = e.r; delete s.sleep; delete s.wake; Object.assign(p.av, { x: s.x + 1.4, z: s.z, y: g.world.hgt(s.x, s.z) + 6, vx: 0, vy: 0, vz: 0 });
  g.cmd('sleepyDrop'); e = fallOn(g, s); assert.equal(e.eye, null); assert.equal(e.streak, 2); assert.ok(e.r > r1 + SL.streak.wider * 0.8);
  g.S.spirits = g.S.spirits.filter(o => o.decor); g.cmd('sleepyDrop'); g.run(g.secs(1.5)); assert.equal(sleepyCarry(g.S, g.world, 'p1').s, 0);
});
