// Sleepy brew drops (Moss, 2026-12-18): the Overseer drops soothing white brew that puts patrons to sleep.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, plainSpirit } from './helpers.js';
import { sleepyCarry } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const SL = CONTENT.balance.sleepy;
const quiet = { balance: { glow: { start: 200, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false }, mines: { count: 0 } } };   // (no floating mines to bump: test/sim/mines.test.js)

// p1 out as the Overseer right over spirit s (the cafe parked a little way off)
function over(g, s, kind = 'overseer') {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; g.S.beetle.x = s.x + 12; g.S.beetle.z = s.z;
  Object.assign(p.av, { x: s.x, z: s.z, vx: 0, vz: 0 });
  return p;
}

test('a dropped bottle falls, splashes, and every patron in the splash dozes off where it stands', () => {
  const g = setup({ over: quiet }), s = plainSpirit(g.S);
  s.state = 'crave'; s.need = 40;
  const far = g.S.spirits.find(o => o !== s && !o.decor && Math.hypot(o.x - s.x, o.z - s.z) > SL.radius + 2);
  over(g, s);
  const ev = g.cmd('sleepyDrop');
  assert.ok(ev.some(e => e.type === 'sleepyDrop'), 'let go');
  assert.equal(sleepyCarry(g.S, g.world, 'p1').n, SL.carry - 1);
  const sp = g.run(g.secs(1.2)).find(e => e.type === 'sleepySplash');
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
  g.cmd('sleepyDrop'); g.run(g.secs(1.2));
  assert.ok(s.sleep > 0);
  // the cafe right next to it now
  g.S.beetle.x = s.x + 0.5; g.S.beetle.z = s.z;
  const glow0 = g.S.cafe.glow, x = s.x;
  const bites = g.run(g.secs(3)).filter(e => e.type === 'feralHit');
  assert.equal(bites.length, 0); assert.equal(s.x, x);
  assert.ok(g.S.cafe.glow >= glow0 - 0.01);
  assert.equal(g.S.cafe.ferals, 1, 'still counted as a feral');
});

test('the Overseer carries a few bottles; they brew again one at a time; only the Overseer can drop them', () => {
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
