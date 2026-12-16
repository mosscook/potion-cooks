// The Waiter's potion toss aims like the bow (Moss 2026-12-16): while the bomb is held, bombYaw + bombDist point the
// throw. Once aimed, it lands there (not on the locked spirit, and holding longer does not wind it farther), the Waiter
// turns to face it, and the last aim stands if the release comes without one. The 'avatar' command carries the aim.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { newWaiter, stepWaiter, bombThrow, AVATAR_HZ, AVATAR_DT, applyMove } from '../../src/sim/index.js';

const W = CONTENT.avatars.waiter, C = W.bomb;
const secs = s => Math.round(s * AVATAR_HZ);
function run(w, n, input = {}, world = {}) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepWaiter(w, W, typeof input === 'function' ? input(i) : input, AVATAR_DT, world)); return ev; }
const lerp = (a, b, t) => a + (b - a) * t;

test('an aimed bomb lands at the aim, the Waiter faces it, and the lob goes there', () => {
  const w = newWaiter();
  run(w, secs(0.4), { bomb: true });
  assert.equal(w.bomb.phase, 'hold');
  const yaw = Math.PI / 2, dist = 0.5;   // to +x, halfway between minDist and maxDist
  run(w, secs(0.4), { bomb: true, bombYaw: yaw, bombDist: dist });
  assert.ok(w.bomb.aimed);
  assert.ok(Math.abs(w.heading - yaw) < 0.05, `turns to face the aim (${w.heading.toFixed(2)})`);
  assert.equal(w.bomb.charge, dist, 'the hold pose follows the aimed distance');
  const want = lerp(C.minDist, C.maxDist, dist), b = bombThrow(w, W);
  assert.ok(Math.abs(b.tx - want) < 1e-6 && Math.abs(b.tz) < 1e-6, `the arc lands at the aim (${b.tx.toFixed(2)}, ${b.tz.toFixed(2)})`);
  // let go with no aim in the message: the last aim stands
  const ev = run(w, 2, { bomb: false });
  const lob = ev.find(e => e.type === 'lob');
  assert.ok(lob, 'let go throws');
  assert.ok(Math.abs(lob.x - want) < 0.05 && Math.abs(lob.z) < 0.05, `lobbed to the aim (${lob.x.toFixed(2)}, ${lob.z.toFixed(2)})`);
  const boom = run(w, secs(2), {}).find(e => e.type === 'boom');
  assert.ok(boom && Math.hypot(boom.x - want, boom.z) < 0.4, 'it bursts where it was aimed');
  assert.equal(w.bomb.aimed, false, 'the aim is cleared for the next bomb');
});

test('aiming beats the lock-on; without an aim the bomb still goes onto the locked spirit', () => {
  const targets = [{ id: 's1', x: 0, y: 0, z: 4, r: 0.3, h: 0.3 }];
  // locked, no aim: onto the spirit
  let w = newWaiter();
  run(w, 2, { lock: true }, { targets }); run(w, 2, {}, { targets });
  assert.equal(w.lock, 's1');
  run(w, secs(0.4), { bomb: true }, { targets });
  let lob = run(w, 2, {}, { targets }).find(e => e.type === 'lob');
  assert.ok(Math.abs(lob.x) < 0.05 && Math.abs(lob.z - 4) < 0.05, 'locked: lands on the spirit');
  // locked and aimed away to -x: the aim wins
  w = newWaiter();
  run(w, 2, { lock: true }, { targets }); run(w, 2, {}, { targets });
  run(w, secs(0.4), { bomb: true }, { targets });
  run(w, secs(0.2), { bomb: true, bombYaw: -Math.PI / 2, bombDist: 0 }, { targets });
  lob = run(w, 2, {}, { targets }).find(e => e.type === 'lob');
  assert.ok(Math.abs(lob.x + C.minDist) < 0.05 && Math.abs(lob.z) < 0.05, `aimed: lands at the aim (${lob.x.toFixed(2)}, ${lob.z.toFixed(2)})`);
});

test('an aim held longer does not wind the throw farther; unaimed holds still do', () => {
  const w = newWaiter();
  run(w, secs(0.3), { bomb: true });
  run(w, secs(1.5), { bomb: true, bombYaw: 0, bombDist: 0.2 });
  assert.equal(w.bomb.charge, 0.2);
  const u = newWaiter();
  run(u, secs(0.3 + 1.5), { bomb: true });
  assert.equal(u.bomb.charge, 1, 'unaimed: a long hold is a full wind-up');
});

test('the avatar command carries the bomb aim; without one it carries none', () => {
  const p = { mode: 'exit', stick: { x: 0, y: 0 } };
  applyMove(p, { type: 'avatar', x: 0, z: 1, bomb: true, bombYaw: 1.2, bombDist: 1.7 });
  assert.equal(p.avIn.bombYaw, 1.2); assert.equal(p.avIn.bombDist, 1, 'distance is a share, clamped to 1');
  applyMove(p, { type: 'avatar', x: 0, z: 1, bomb: true });
  assert.equal(p.avIn.bombDist, undefined);
  applyMove(p, { type: 'avatar', x: 0, z: 1, bomb: true, bombYaw: 'x', bombDist: null });
  assert.equal(p.avIn.bombDist, undefined, 'junk is dropped');
});
