// Waiter avatar rules: nimble running, double jump, roll dash, lock-on, the mace combo and the bow.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { newWaiter, stepWaiter, swingTimes, AVATAR_HZ, AVATAR_DT } from '../../src/sim/index.js';

const W = CONTENT.avatars.waiter;
const secs = s => Math.round(s * AVATAR_HZ);
function run(w, n, input = {}, world = {}) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepWaiter(w, W, typeof input === 'function' ? input(i) : input, AVATAR_DT, world)); return ev; }
const types = ev => ev.map(e => e.type);

test('it gets to a run quickly and stops almost at once', () => {
  const w = newWaiter();
  run(w, secs(0.3), { z: 1 });
  assert.ok(w.speed > W.maxSpeed * 0.9, `near top speed after 0.3 s (${w.speed.toFixed(2)})`);
  assert.equal(w.gait, 'run');
  const z0 = w.z; run(w, secs(0.5), {});
  assert.ok(w.z - z0 < 0.6 && w.speed < 0.01, 'stops within a short slide');
  // turns to face the stick fast
  run(w, secs(0.25), { x: 1, z: 0 });
  assert.ok(Math.abs(w.heading - Math.PI / 2) < 0.1, 'faces +x after a quarter second');
});

test('double jump: one extra jump in the air, then the button waits for the ground', () => {
  const w = newWaiter();
  let ev = run(w, 2, { jump: true });
  assert.deepEqual(types(ev).filter(t => t === 'jump'), ['jump']);
  run(w, secs(0.25), { jump: true });
  const y1 = w.y;
  ev = run(w, 2, { jump: false }); ev.push(...run(w, 2, { jump: true }));
  const j = ev.filter(e => e.type === 'jump');
  assert.equal(j.length, 1); assert.equal(j[0].n, 1);
  let peak = w.y; for (let i = 0; i < secs(0.5); i++) { stepWaiter(w, W, { jump: true }, AVATAR_DT); peak = Math.max(peak, w.y); }
  assert.ok(peak > y1 + W.airJumpHeight * 0.7, `air jump climbs (${y1.toFixed(2)} -> ${peak.toFixed(2)})`);
  // a third press does nothing in the air
  ev = run(w, 2, { jump: false }); ev.push(...run(w, 2, { jump: true }));
  assert.ok(!ev.some(e => e.type === 'jump' && e.n > 1), 'no third jump');
  ev = run(w, secs(2), {});
  assert.ok(w.ground && w.airJumps === 0, 'air jumps reset on landing');
});

test('roll dash: a fast burst along the stick, a short air dash, and a long jump out of a roll', () => {
  const w = newWaiter();
  let ev = run(w, 1, { x: 1, roll: true });
  assert.ok(ev.some(e => e.type === 'roll' && !e.air));
  run(w, secs(0.2), { x: 1, roll: true });
  assert.ok(w.speed > W.maxSpeed * 1.2, `faster than running (${w.speed.toFixed(2)})`);
  run(w, secs(0.5), {});
  assert.ok(w.x > 2, `rolled ${w.x.toFixed(2)} along +x`);
  // air dash once per jump
  const a = newWaiter(); run(a, 2, { jump: true }); run(a, secs(0.15), { jump: true });
  ev = run(a, 1, { z: 1, roll: true }); assert.ok(ev.some(e => e.type === 'roll' && e.air), 'air dash');
  run(a, secs(0.5), { z: 1 }); ev = run(a, 1, { z: 1, roll: true }); run(a, 1, {});
  assert.ok(!ev.some(e => e.type === 'roll') || a.ground, 'only one air dash');
  // long jump: jump during a ground roll keeps (and boosts) the roll speed
  const l = newWaiter(); run(l, 1, { z: 1, roll: true }); run(l, secs(0.1), { z: 1 });
  ev = run(l, 1, { z: 1, jump: true });
  const j = ev.find(e => e.type === 'jump'); assert.ok(j && j.long, 'long jump');
  assert.ok(l.speed > W.maxSpeed * 1.3, `long jump speed ${l.speed.toFixed(2)}`);
});

const ring = (n, r, y = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return { id: 's' + i, x: Math.sin(a) * r, y, z: Math.cos(a) * r, r: 0.3, h: 0.3 }; });

test('targeting: the soft target is in front; lock holds it, faces it, strafes, and cycles', () => {
  const targets = ring(6, 4), world = { targets };
  const w = newWaiter();
  run(w, 1, {}, world);
  assert.equal(w.soft, 's0', 'the spirit straight ahead');
  let ev = run(w, 1, { lock: true }, world);
  assert.equal(w.lock, 's0'); assert.ok(ev.some(e => e.type === 'lock'));
  // strafe right around it: keeps facing it
  run(w, 2, {}, world); run(w, secs(1), { x: -1, z: 0 }, world);
  const tgt = targets[0], face = Math.atan2(tgt.x - w.x, tgt.z - w.z);
  assert.ok(Math.abs(Math.atan2(Math.sin(face - w.heading), Math.cos(face - w.heading))) < 0.1, 'still faces the locked spirit');
  assert.ok(w.x < -1, 'strafed sideways');
  ev = run(w, 1, { cycle: 1 }, world); run(w, 1, {}, world);
  assert.notEqual(w.lock, 's0'); assert.ok(ev.some(e => e.type === 'lock'));
  run(w, 1, { lockId: 's3' }, world); assert.equal(w.lock, 's3', 'a tap locks that spirit');
  run(w, 1, {}, world); run(w, 1, { lock: true }, world);
  assert.equal(w.lock, null, 'pressing lock again lets go');
  // lost when it gets too far
  const f = newWaiter(); run(f, 1, { lock: true }, world); assert.equal(f.lock, 's0');
  run(f, 1, {}, { targets: [{ ...targets[0], z: 40 }] }); assert.equal(f.lock, null);
});

test('mace: a press swings, more presses chain the three-hit combo, and spirits in the arc are hit once each', () => {
  const world = { targets: [{ id: 'a', x: 0.15, y: 0, z: 0.7, r: 0.3, h: 0.3 }, { id: 'b', x: 0, y: 0, z: -2, r: 0.3, h: 0.3 }] };
  const w = newWaiter();
  const ev = run(w, secs(1.6), i => ({ attack: i % 10 < 3 }), world);
  const swings = ev.filter(e => e.type === 'swing');
  assert.deepEqual(swings.map(s => s.n).slice(0, 3), [0, 1, 2], 'right sweep, left sweep, slam');
  assert.ok(swings[2].slam);
  const hits = ev.filter(e => e.type === 'hit');
  assert.ok(hits.every(h => h.id === 'a' && h.by === 'mace'), 'never hits the spirit behind');
  assert.ok(hits.length >= 3, `${hits.length} hits`);
  const [wu, ac, rc] = swingTimes(W.mace, 0);
  const one = newWaiter(); run(one, 1, { attack: true }, world); const e2 = run(one, secs(wu + ac + rc + 0.3), {}, world);
  assert.equal(e2.filter(e => e.type === 'swing').length, 0, 'one press, one swing');
  assert.equal(one.swing.n, -1);
});

test('bow: on and off at once, draw closes the spread and holds it, release looses an arrow that hits what it is aimed at', () => {
  const target = { id: 't', x: 0, y: 0, z: 8, r: 0.35, h: W.eyeHeight * (W.scale ?? 1) }, world = { targets: [target] };
  const w = newWaiter({ seed: 3 });
  let ev = run(w, 1, { bow: true, aimYaw: 0, aimPitch: 0.02 }, world);
  assert.equal(w.mode, 'bow'); assert.ok(types(ev).includes('nock'));
  assert.equal(w.bow.phase, 'draw', 'drawing on the first step: no wait to nock');
  const s0 = w.bow.spread;
  run(w, secs(W.bow.draw + 0.1), { bow: true, aimYaw: 0, aimPitch: 0.02 }, world);
  assert.ok(w.bow.draw === 1 && w.bow.spread < s0 / 5, `spread closes (${s0.toFixed(3)} -> ${w.bow.spread.toFixed(3)})`);
  const tight = w.bow.spread;
  run(w, secs(3), { bow: true, aimYaw: 0, aimPitch: 0.02 }, world);
  assert.equal(w.bow.spread, tight, 'held at full draw, it stays steady');
  // a fresh, well-timed shot, and the mace back on the same step
  const v = newWaiter({ seed: 5 }); const hold = { bow: true, aimYaw: 0, aimPitch: 0.03 };
  run(v, secs(W.bow.draw + 0.2), hold, world);
  ev = run(v, 1, { bow: false }, world);
  const loose = ev.find(e => e.type === 'loose'); assert.ok(loose, 'loosed');
  assert.equal(v.mode, 'mace', 'back to the mace on the step it was let go');
  assert.equal(v.arrows.length, 1);
  ev = run(v, secs(1), {}, world);
  const hit = ev.find(e => e.type === 'hit'); assert.ok(hit && hit.by === 'arrow' && hit.id === 't', 'the arrow hits');
  assert.ok(types(ev).includes('nock') && v.bow.nocked, 'reloads after the shot, with the mace out');
  // a tap lowers the bow without shooting, and the arrow stays on the string
  const tap = newWaiter(); run(tap, 2, { bow: true }, world);
  ev = run(tap, 1, { bow: false }, world); assert.ok(!types(ev).includes('loose'));
  assert.equal(tap.mode, 'mace'); assert.ok(tap.bow.nocked);
});

test('bow locked on: a quick press shoots onto the locked spirit, even a press that came and went between steps', () => {
  const target = { id: 't', x: 3, y: 0, z: 7, r: 0.35, h: W.eyeHeight * (W.scale ?? 1) }, world = { targets: [target] };
  const w = newWaiter({ seed: 7 });
  run(w, 1, { lockId: 't' }, world); assert.equal(w.lock, 't');
  // aimed the wrong way: the locked shot still goes to the spirit
  run(w, 1, { bow: true, aimYaw: Math.PI, aimPitch: 0 }, world);
  let ev = run(w, 1, { bow: false }, world);
  const loose = ev.find(e => e.type === 'loose'); assert.ok(loose && loose.locked && loose.power >= W.bow.lockPower, 'a tap shoots, at lock power');
  ev = run(w, secs(1.2), {}, world);
  assert.ok(ev.some(e => e.type === 'hit' && e.id === 't' && e.by === 'arrow'), 'it lands on the locked spirit');
  // shotTap: the press never reached a step on its own
  ev = run(w, 1, { shotTap: true }, world);
  assert.ok(ev.some(e => e.type === 'loose' && e.locked), 'a shot tap shoots');
  assert.ok(!run(w, 1, { shotTap: true }, world).some(e => e.type === 'loose'), 'not again until reloaded');
  // not locked, a shot tap does nothing
  const u = newWaiter(); assert.ok(!run(u, 1, { shotTap: true }, world).some(e => e.type === 'loose'));
});

test('arrows stick in the ground and cost brew, which refills', () => {
  const w = newWaiter();
  run(w, secs(W.bow.nock + W.bow.draw + 0.1), { bow: true, aimYaw: 0, aimPitch: -0.3 });
  const b = w.brew; run(w, 1, { bow: false });
  const ev = run(w, secs(1), {});
  assert.ok(types(ev).includes('thunk'));
  assert.ok(w.arrows.length === 1 && w.arrows[0].stuck);
  assert.ok(b < 1);
  run(w, secs(W.bow.stuck + 0.2), {}); assert.equal(w.arrows.length, 0, 'stuck arrows fade away');
  const e = newWaiter(); e.brew = 0.01; const ev2 = run(e, 3, { bow: true });
  assert.ok(types(ev2).includes('empty'), 'no brew, no arrow');
});

test('the state stays JSON-safe and deterministic', () => {
  const play = () => { const w = newWaiter({ seed: 9 }), world = { targets: ring(5, 3) }, ev = [];
    for (let i = 0; i < secs(4); i++) ev.push(...stepWaiter(w, W, { x: Math.sin(i * 0.03), z: Math.cos(i * 0.05), jump: i % 70 < 8, attack: i % 25 < 3, roll: i % 90 === 40, bow: i % 200 > 120, aimYaw: i * 0.01, aimPitch: 0.1, lock: i === 30 }, AVATAR_DT, world));
    return { w, n: ev.length }; };
  const a = play(), b = play();
  assert.deepEqual(JSON.parse(JSON.stringify(a.w)), a.w);
  assert.deepEqual(a.w, b.w); assert.equal(a.n, b.n);
});
