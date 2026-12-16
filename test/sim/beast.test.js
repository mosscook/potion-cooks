// The Beast's abilities (Moss, 2026-12-16): fly-by harvesting (a running Beast picks from farther away), the rooted
// wrecking-ball tail (hold Tail, the look stick swings a white brew ball) and the camouflage burst (no spirit can see,
// hear or catch it for a few seconds, then it recharges).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit } from './helpers.js';
import { newAvatar, stepBeast, tailBall, camouflaged, rooted, topSpeed, ripe, pickReach, cellOf, AVATAR_HZ, AVATAR_DT } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const B = CONTENT.avatars.beast, T = B.tail, C = B.camo, K = CONTENT.balance.bramble;
const steps = s => Math.round(s * AVATAR_HZ);
// run n Beast steps with a fixed input (or a function of the step index); returns all events
function run(a, n, input = {}, targets = null) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepBeast(a, B, typeof input === 'function' ? input(i) : input, AVATAR_DT, null, targets)); return ev; }
const dir = ang => ({ tx: Math.sin(ang), tz: Math.cos(ang) });

test('holding Tail roots the Beast: a gallop skids to a stop, the stick and jump do nothing, the ball grows', () => {
  const a = newAvatar('beast');
  run(a, steps(2), { x: 0, z: 1 });
  assert.ok(a.speed > topSpeed(B) * 0.9, 'galloping first');
  const ev = run(a, steps(0.5), { x: 0, z: 1, jump: true, tail: true });
  assert.deepEqual(types(ev).slice(0, 1), ['tail']); assert.equal(ev[0].on, true);
  assert.ok(rooted(a));
  assert.ok(a.speed < 0.2, `stopped (${a.speed.toFixed(2)})`);
  assert.ok(a.ground && a.y === 0, 'no jump while rooted');
  assert.equal(a.tail.g, 1, 'the ball has grown');
  const z = a.z; run(a, steps(1), { x: 0, z: 1, tail: true });
  assert.ok(Math.abs(a.z - z) < 0.05, 'stays put');
  const b = tailBall(a, B);
  assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - T.reach) < 1e-6, 'the ball swings at full reach');
  assert.equal(b.r, T.ball);
});

test('the stick swings the ball round like a wrecking ball, and the body swivels to keep the tail behind', () => {
  const a = newAvatar('beast');   // facing +z: the tail starts out behind it, toward -z
  run(a, steps(0.4), { tail: true });
  assert.ok(Math.abs(Math.cos(a.tail.a) + 1) < 1e-6, 'tail starts behind');
  // a flick of the stick to the right (+x): the ball whips over and overshoots a little
  let peak = 0;
  run(a, steps(1.2), i => { peak = Math.max(peak, Math.abs(a.tail.w)); return { tail: true, ...dir(Math.PI / 2) }; });
  assert.ok(peak * T.reach > T.hardSpeed, `a flick whips it fast (${(peak * T.reach).toFixed(1)} units/s)`);
  assert.ok(Math.abs(Math.sin(a.tail.a) - 1) < 0.05, 'settles where the stick points');
  assert.ok(Math.abs(Math.sin(a.heading) + 1) < 0.1, 'the Beast has swivelled to face away from it');
  // stirring the stick round spins it round and round
  let turned = 0, last = a.tail.a;
  run(a, steps(3), i => { const d = Math.atan2(Math.sin(a.tail.a - last), Math.cos(a.tail.a - last)); turned += d; last = a.tail.a; return { tail: true, ...dir(Math.PI / 2 + i * AVATAR_DT * 8) }; });
  assert.ok(turned > Math.PI * 4, `spun round twice and more (${(turned / Math.PI / 2).toFixed(1)} turns)`);
  // the stick let go: the ball coasts to a stop
  run(a, steps(2), { tail: true });
  assert.ok(Math.abs(a.tail.w) < 0.1, 'coasts to rest');
});

test('let go and it runs again while the ball shrinks away', () => {
  const a = newAvatar('beast');
  run(a, steps(0.5), { tail: true });
  const ev = run(a, steps(0.05), { x: 0, z: 1 });
  assert.equal(ev.find(e => e.type === 'tail').on, false);
  assert.ok(!rooted(a));
  run(a, steps(1), { x: 0, z: 1 });
  assert.ok(a.speed > 3, 'running');
  assert.ok(!a.tail, 'the ball is gone');
  // in the air nothing happens until it lands
  const j = newAvatar('beast'); run(j, 2, { jump: true }); assert.ok(!j.ground);
  run(j, 1, { tail: true }); assert.ok(!j.tail, 'not in the air');
});

test('a fast ball hits what it passes through, a slow one does not; once per target per moment', () => {
  const target = (ang, d = T.reach) => ({ id: 5, x: Math.sin(ang) * d, y: 0, z: Math.cos(ang) * d, r: 0.3, h: 0.42 });
  // the ball resting against a spirit: no hit
  const a = newAvatar('beast'); run(a, steps(0.5), { tail: true });
  assert.equal(run(a, steps(0.5), { tail: true }, [target(Math.PI)]).filter(e => e.type === 'hit').length, 0, 'a resting ball is no hit');
  // whipped across into a spirit on the side: a hit
  const b = newAvatar('beast'); run(b, steps(0.5), { tail: true });
  const hits = run(b, steps(0.6), { tail: true, ...dir(Math.PI / 2) }, [target(Math.PI * 0.75)]).filter(e => e.type === 'hit');
  assert.equal(hits.length, 1, 'one hit as it swings through');
  assert.equal(hits[0].id, 5); assert.equal(hits[0].by, 'tail'); assert.ok(hits[0].hits >= 1);
  // a ball that hasn't grown yet can't hit
  const c = newAvatar('beast');
  assert.equal(run(c, 3, { tail: true, ...dir(Math.PI / 2) }, [target(Math.PI)]).filter(e => e.type === 'hit').length, 0);
});

// step outside as the Beast, the cafe parked off to the side, the Beast standing at (x, z)
function out(g, x = 0, z = 40) {
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  g.S.beetle.x = x + 8; g.S.beetle.z = z;
  const p = g.S.players.p1; Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, speed: 0, heading: 0, ground: true });
  return p;
}

test('in the game the tail ball is a white-brew hit on a patron, and goes out as an av hit', () => {
  const g = setup(), p = out(g), s = plainSpirit(g.S);
  s.state = 'feral';
  const hold = (ang) => g.cmd('avatar', { tail: true, ...dir(ang) });
  hold(Math.PI); g.run(g.secs(0.5));
  assert.ok(p.av.tail?.on, 'rooted, ball out');
  const ev = [];
  for (let i = 0; i < g.secs(0.8); i++) {
    const a = p.av, at = Math.PI * 0.6;   // a patron off to the right-behind, in the ball's path
    Object.assign(s, { x: a.x + Math.sin(at) * T.reach, z: a.z + Math.cos(at) * T.reach, y: g.world.hgt(a.x, a.z) });
    ev.push(...(i ? g.run(1) : hold(0)));
  }
  const hit = ev.find(e => e.type === 'av' && e.act === 'hit');
  assert.ok(hit, 'an av hit'); assert.equal(hit.by, 'tail'); assert.equal(hit.id, s.id); assert.equal(hit.pid, 'p1');
  assert.ok(types(ev).includes('whiteHit') || types(ev).includes('calmed'), 'the patron takes the white brew');
  // let go: it runs again
  g.cmd('avatar', { x: 0, z: 1 }); g.run(g.secs(1));
  assert.ok(!p.av.tail && p.av.speed > 2);
});

test('a running Beast picks from farther away (fly-by harvesting)', () => {
  const g = setup();
  let k = -1; for (let n = 0; n < 2000 && k < 0; n++) { k = g.world.plants.findIndex((_, i) => ripe(g.S, g.world, i) && g.world.content.ingredients[g.world.plants[i].g].habitat !== 'high'); if (k < 0) g.run(1); }
  const pl = g.world.plants[k], F = CONTENT.balance.forage, d = F.pickReach + F.runReach.beast * 0.8;
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1; g.S.beetle.x = pl.x + (pl.x > 0 ? -14 : 14); g.S.beetle.z = pl.z;
  // standing that far off: out of reach
  Object.assign(p.av, { x: pl.x + d, z: pl.z, y: pl.y, vx: 0, vz: 0, speed: 0 });
  assert.equal(pickReach(g.world, p.av), F.pickReach);
  assert.ok(!types(g.cmd('harvest')).includes('harvested'), 'too far standing still');
  // galloping past at the same spot: in reach
  const top = topSpeed(B);
  assert.ok(Math.abs(pickReach(g.world, { kind: 'beast', vx: 0, vz: top }) - (F.pickReach + F.runReach.beast)) < 1e-9, 'full reach at top speed');
  const here = () => Object.assign(p.av, { x: pl.x + d, z: pl.z, y: pl.y, vx: 0, vz: top, speed: top });
  here(); const ev = g.run(1, [{ pid: 'p1', type: 'harvest' }]);
  here();
  assert.ok(types(ev).includes('harvested'), 'picked on the run');
  // the Waiter has no run reach
  assert.equal(pickReach(g.world, { kind: 'waiter', vx: 5, vz: 0 }), F.pickReach);
});

test('camouflage: a few seconds unseen, then a recharge before it works again', () => {
  const g = setup(), p = out(g);
  let ev = g.cmd('camo');
  assert.ok(ev.some(e => e.type === 'camo' && e.pid === 'p1'));
  assert.ok(camouflaged(p.av));
  assert.ok(!g.cmd('camo').some(e => e.type === 'camo'), 'not again while on');
  ev = g.run(g.secs(C.time));
  assert.ok(ev.some(e => e.type === 'camoOff'), 'it wears off');
  assert.ok(!camouflaged(p.av));
  assert.ok(!g.cmd('camo').some(e => e.type === 'camo'), 'still recharging');
  ev = g.run(g.secs(C.recharge));
  assert.ok(ev.some(e => e.type === 'camoReady' && e.pid === 'p1'), 'recharged');
  assert.ok(g.cmd('camo').some(e => e.type === 'camo'), 'works again');
  // only the Beast, only outside
  const w = setup(); w.cmd('enter', { station: 'exit', kind: 'waiter' });
  assert.ok(!w.cmd('camo').some(e => e.type === 'camo'));
  const d = setup(); assert.ok(!d.cmd('camo').some(e => e.type === 'camo'));
});

const centre = (b, k) => ({ x: b.centres[k][0], z: b.centres[k][1] });
function inThicket(g) {
  const b = g.world.brambles[0], P = g.S.brambles[0], hc = centre(b, b.heart.cell);
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  g.S.beetle.x = b.x > 0 ? 6 : -6; g.S.beetle.z = b.z;
  const p = g.S.players.p1, put = (o = {}) => Object.assign(p.av, { x: hc.x, z: hc.z, y: g.world.hgt(hc.x, hc.z), vx: 0, vy: 0, vz: 0, speed: 0, ground: true, ...o });
  return { b, P, hc, p, put };
}

test('a camouflaged Beast is not seen, heard or caught by the bramble shadows, and does not wake them', () => {
  // walking in camouflaged: the thicket stays asleep
  const g = setup(), { P, p, put } = inThicket(g);
  g.cmd('camo'); put();
  assert.ok(!types(g.run(g.secs(1))).includes('shadowRise'), 'slips in unnoticed');
  assert.ok(P.shadows.every(s => s.st === 'hidden'));
  // awake shadows: right in front of one, galloping, even touching it: nothing
  const h = setup(), t = inThicket(h);
  t.put(); h.run(h.secs(K.rise + 0.2));
  for (const o of t.P.shadows) o.st = 'hidden';
  const sh = Object.assign(t.P.shadows[0], { st: 'patrol', x: t.hc.x + 0.3, z: t.hc.z, h: -Math.PI / 2, goal: cellOf(t.b, t.hc.x, t.hc.z), from: cellOf(t.b, t.hc.x, t.hc.z) });
  h.cmd('camo');
  const top = topSpeed(B), ev = [];
  for (let i = 0; i < 10; i++) { t.put({ vx: top, speed: top }); Object.assign(sh, { x: t.hc.x + 0.3, z: t.hc.z }); ev.push(...h.run(1)); }
  assert.ok(!types(ev).some(x => ['shadowSpot', 'shadowHear', 'sapped'].includes(x)), 'unseen, unheard, uncaught');
  assert.equal(t.p.mode, 'exit');
  // once it wears off the shadow can catch it again
  t.p.av.camo = 0.01; t.put(); Object.assign(sh, { x: t.hc.x + 0.3, z: t.hc.z, st: 'patrol' });
  assert.ok(types(h.run(3)).includes('sapped'), 'caught once visible');
});

test('a chasing shadow loses a Beast that vanishes and goes to look where it was', () => {
  const g = setup(), { b, P, hc, p, put } = inThicket(g);
  put(); g.run(g.secs(K.rise + 0.2));
  for (const o of P.shadows) o.st = 'hidden';
  const sh = Object.assign(P.shadows[0], { st: 'chase', tgt: 'p1', x: hc.x + 2, z: hc.z, mx: hc.x, mz: hc.z, goal: cellOf(b, hc.x, hc.z), from: cellOf(b, hc.x, hc.z) });
  g.cmd('camo'); put(); g.run(1);
  assert.equal(sh.st, 'search'); assert.equal(sh.tgt, null);
  assert.equal(p.mode, 'exit');
});
