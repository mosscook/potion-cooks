// The Beast's potion pounce (Moss, 2026-12-19; any time since 2026-12-20, not only camouflaged): press Pounce to crouch
// with a white brew bottle in its mouth, hold to aim farther (or slide the thumb), let go to leap in an arc that lands
// exactly on the aimed spot; the bottle bursts there, white-brew hits for every spirit in the splash, and a burst while
// camouflaged ends the camouflage.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit } from './helpers.js';
import { newAvatar, stepBeast, canPounce, pounceSpot, pounceDist, AVATAR_HZ, AVATAR_DT } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const B = CONTENT.avatars.beast, P = B.pounce;
const steps = s => Math.round(s * AVATAR_HZ);
function run(a, n, input = {}, targets = null) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepBeast(a, B, typeof input === 'function' ? input(i) : input, AVATAR_DT, null, targets)); return ev; }
// press n of Pounce, held (or not), aimed yaw
const press = (n, held = true, o = {}) => ({ pounce: held, pounceN: n, pounceYaw: 0, ...o });

test('a Beast on its feet can pounce any time, camouflaged or not; a press while it cannot is spent', () => {
  const a = newAvatar('beast');
  run(a, 1, press(0, false));   // the first count it sees is where it starts
  assert.ok(canPounce(a, B), 'not camouflaged, and still it can');
  let ev = run(a, 1, press(1));
  assert.deepEqual(types(ev), ['crouch'], 'not camouflaged: it crouches all the same');
  assert.ok(a.pounce?.ph === 'crouch');
  run(a, steps(1.5), press(1, false));
  assert.ok(!a.pounce, 'leapt and landed');
  // in the air it can't: that press is spent, not kept for the landing
  a.ground = false; a.vy = 3; a.y = 1;
  assert.ok(!canPounce(a, B));
  run(a, 1, press(2));
  assert.ok(!a.pounce, 'no crouch in the air');
  run(a, steps(1), press(2));
  assert.ok(a.ground && !a.pounce, 'the old press does not count once it lands');
  // camouflaged it can too
  a.camo = 5;
  ev = run(a, 1, press(3));
  assert.deepEqual(types(ev), ['crouch']);
  // the first count an avatar sees is never a press (a fresh Beast and a client that already pressed a few times)
  const b = newAvatar('beast');
  run(b, 1, press(7));
  assert.ok(!b.pounce);
});

test('let go, it lands exactly on the ring as it was while held: a turned view or a stale yaw on the let-go does not move it', () => {
  // a thumb-aimed pounce: the let-go command carries the view's forward (an old client) or the last aim (this one)
  for (const releaseYaw of [Math.PI, null, Math.PI / 2]) {
    const a = newAvatar('beast'); run(a, 1, press(0, false));
    run(a, steps(0.5), press(1, true, { pounceYaw: Math.PI / 2, pounceDist: 0.6 }));
    const ring = pounceSpot(a, B);
    run(a, 1, press(1, false, { pounceYaw: releaseYaw, pounceDist: releaseYaw === null ? undefined : 0.6 }));
    assert.equal(a.pounce?.ph, 'leap');
    let n = 0; while (a.pounce && n++ < steps(2)) run(a, 1, {});
    assert.ok(Math.hypot(a.x - ring.x, a.z - ring.z) < 0.02, `landed on the ring (${a.x.toFixed(3)}, ${a.z.toFixed(3)}) vs (${ring.x.toFixed(3)}, ${ring.z.toFixed(3)}), let-go yaw ${releaseYaw}`);
  }
  // a hold that charged by time: the let-go's range (the client's ring) wins over the room's extra charge
  const a = newAvatar('beast'); run(a, 1, press(0, false));
  run(a, steps(0.6), press(1));
  assert.ok(a.pounce.k > 0.5);
  run(a, 1, press(1, false, { pounceDist: 0.4 }));
  assert.equal(a.pounce.k, 0.4);
  assert.ok(Math.abs(Math.hypot(a.pounce.tx - a.x, a.pounce.tz - a.z) - pounceDist(P, 0.4)) < 0.02, 'leaps the range the ring showed');
});

test('it comes down on the spot on sloping ground too, downhill or up', () => {
  for (const slope of [-0.35, 0.25]) {
    const ground = (x, z) => slope * z;
    const a = newAvatar('beast'); a.y = 0; run(a, 1, press(0, false));
    const go = (n, i) => stepBeast(a, B, i, AVATAR_DT, ground);
    for (let i = 0; i < steps(0.7); i++) go(i, press(1, true, { pounceYaw: 0, pounceDist: 1 }));
    const ring = pounceSpot(a, B), ev = [];
    ev.push(...go(0, press(1, false, { pounceYaw: 0, pounceDist: 1 })));
    let n = 0; while (a.pounce && n++ < steps(2)) ev.push(...go(0, {}));
    const boom = ev.find(e => e.type === 'boom');
    assert.ok(boom, 'burst');
    assert.ok(Math.hypot(boom.x - ring.x, boom.z - ring.z) < 0.02, `slope ${slope}: burst at (${boom.x}, ${boom.z}), ring (${ring.x.toFixed(2)}, ${ring.z.toFixed(2)})`);
    assert.ok(Math.abs(a.y - ground(a.x, a.z)) < 1e-6, 'on the ground');
  }
});

test('crouched it is rooted, and holding aims it farther; a tap still pounces the shortest way', () => {
  const a = newAvatar('beast'); a.camo = 5;
  run(a, steps(1.5), { x: 0, z: 1, pounceN: 0 });
  assert.ok(a.speed > 2, 'running first');
  run(a, steps(0.3), { x: 0, z: 1, ...press(1) });
  assert.ok(a.speed < 0.3, `skids to a stop (${a.speed.toFixed(2)})`);
  const k0 = a.pounce.k;
  run(a, steps(0.3), { x: 0, z: 1, ...press(1) });
  assert.ok(a.pounce.k > k0, 'farther the longer it is held');
  run(a, steps(1), press(1));
  assert.equal(a.pounce.k, 1, 'up to the full range');
  assert.ok(Math.abs(pounceSpot(a, B).d - P.maxDist) < 1e-6);
  // a tap: pressed and let go before the room's next step
  const t = newAvatar('beast'); t.camo = 5; run(t, 1, press(0, false));
  const ev = run(t, steps(P.crouch + 0.1), press(1, false));
  assert.ok(types(ev).includes('pounce'), 'leapt after the short crouch');
  assert.ok(Math.abs(t.pounce.tz - P.minDist * (1 + t.pounce.k * (P.maxDist / P.minDist - 1))) < 0.5, 'about the shortest pounce');
});

test('a thumb slide aims it: the way and the distance; the Beast turns to face it', () => {
  const a = newAvatar('beast'); a.camo = 5; run(a, 1, press(0, false));
  run(a, steps(0.5), press(1, true, { pounceYaw: Math.PI / 2, pounceDist: 0.5 }));
  assert.equal(a.pounce.k, 0.5);
  assert.ok(Math.abs(Math.sin(a.heading) - 1) < 0.05, 'faces +x');
  const s = pounceSpot(a, B);
  assert.ok(Math.abs(s.x - pounceDist(P, 0.5)) < 1e-6 && Math.abs(s.z) < 1e-6, 'lands out along +x');
});

test('let go: it leaps in an arc onto the spot, the bottle bursts there with white hits for every spirit in the splash', () => {
  const a = newAvatar('beast'); a.camo = 5; run(a, 1, press(0, false));
  run(a, steps(0.5), press(1));
  const spot = pounceSpot(a, B);
  const near = { id: 1, x: spot.x + 0.5, y: 0, z: spot.z, r: 0.3, h: 0.35 }, far = { id: 2, x: spot.x + P.splash + 1.5, y: 0, z: spot.z, r: 0.3, h: 0.35 };
  const ev = run(a, 1, press(1, false), [near, far]);
  const lp = ev.find(e => e.type === 'pounce');
  assert.ok(lp && Math.abs(lp.z - spot.z) < 0.01, 'leaps for the spot');
  assert.ok(!a.ground && a.vy > 0, 'off the ground');
  let top = 0, n = 0; const all = [];
  while (a.pounce && n++ < steps(2)) { all.push(...run(a, 1, {}, [near, far])); top = Math.max(top, a.y); }
  assert.ok(!a.pounce && a.ground, 'down again');
  assert.ok(Math.hypot(a.x - spot.x, a.z - spot.z) < 0.1, `landed on the spot (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`);
  assert.ok(top > 0.5, `an arc, ${top.toFixed(2)} high`);
  const t = n * AVATAR_DT; assert.ok(t >= P.flight[0] - 0.05 && t <= P.flight[1] + 0.05, `flight ${t.toFixed(2)} s`);
  const boom = all.find(e => e.type === 'boom');
  assert.ok(boom && boom.by === 'pounce', 'the bottle bursts');
  const hits = all.filter(e => e.type === 'hit');
  assert.deepEqual(hits.map(e => e.id), [1], 'only the spirit in the splash');
  assert.equal(hits[0].hits, P.hits); assert.equal(hits[0].by, 'pounce');
  assert.ok(a.camo > 0 && a.camo < 1e-3, 'the camouflage is about to end');
});

test('in the game: the burst lands white hits on a patron, ends the camouflage, and goes out as av events', () => {
  const g = setup();
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1, Bt = g.S.beetle;
  Object.assign(p.av, { x: Bt.x + 3, z: Bt.z + 2, heading: 0, vx: 0, vz: 0, speed: 0 }); p.av.y = g.world.hgt(p.av.x, p.av.z);
  g.world.colliders = g.world.rockColliders = [];
  for (const s of g.S.spirits) { s.x = 999; s.z = 999; }
  const s = plainSpirit(g.S); Object.assign(s, { state: 'crave', whiteHits: 0 });
  g.cmd('avatar', press(0, false)); g.run(1);
  g.cmd('camo');
  assert.ok(p.av.camo > 0);
  const ev = [];
  ev.push(...g.cmd('avatar', press(1)), ...g.run(g.secs(0.4)));
  assert.equal(p.av.pounce?.ph, 'crouch');
  const spot = pounceSpot(p.av, B);
  ev.push(...g.cmd('avatar', press(1, false)));
  for (let i = 0; i < g.secs(1.5); i++) { if (s.state !== 'content') { s.x = spot.x + 0.3; s.z = spot.z; s.y = g.world.hgt(s.x, s.z); } ev.push(...g.run(1)); }
  const acts = ev.filter(e => e.type === 'av').map(e => e.act);
  for (const k of ['crouch', 'pounce', 'boom', 'hit']) assert.ok(acts.includes(k), `av ${k}`);
  assert.ok(s.whiteHits >= P.hits || s.state === 'content', `the patron took ${s.whiteHits} white hits`);
  assert.ok(ev.some(e => e.type === 'camoOff' && e.pid === 'p1'), 'the burst gives it away');
  assert.ok(!(p.av.camo > 0) && p.av.camoCD > 0, 'recharging');
  // not camouflaged any more: it still pounces (Moss, 2026-12-20), and the recharge goes on
  g.run(g.secs(0.3));
  const ev2 = [...g.cmd('avatar', press(2))];
  assert.ok(ev2.some(e => e.type === 'av' && e.act === 'crouch'), 'crouches out of camouflage');
  ev2.push(...g.cmd('avatar', press(2, false)));
  for (let i = 0; i < g.secs(1.5); i++) ev2.push(...g.run(1));
  assert.ok(ev2.some(e => e.type === 'av' && e.act === 'boom' && e.by === 'pounce'), 'and bursts');
  assert.ok(!p.av.pounce && p.av.camoCD > 0, 'the camouflage recharge carries on');
});

test('a pounce bursting by a cracked stone breaks it open, as a bomb does', () => {
  const g = setup(), k = g.world.caches.findIndex(c => c.kind === 'crack'), c = g.world.caches[k];
  g.cmd('enter', { station: 'exit', kind: 'beast' });
  const p = g.S.players.p1; g.S.beetle.x = c.x + c.nx * 10; g.S.beetle.z = c.z + c.nz * 10;
  // a few units out from the stone's face, facing it; the pounce lands right by the crack
  const d = P.minDist + 0.6, x = c.x + c.nx * d, z = c.z + c.nz * d, yaw = Math.atan2(-c.nx, -c.nz);
  Object.assign(p.av, { x, z, y: g.world.hgt(x, z), heading: yaw, vx: 0, vz: 0, speed: 0, ground: true });
  g.cmd('avatar', press(0, false)); g.run(1); g.cmd('camo');
  const glow = g.S.cafe.glow, ev = [...g.cmd('avatar', press(1, false, { pounceYaw: yaw }))];
  for (let i = 0; i < g.secs(1.5); i++) ev.push(...g.run(1));
  assert.ok(ev.some(e => e.type === 'av' && e.act === 'boom' && e.by === 'pounce'), 'burst');
  const e = ev.find(x => x.type === 'cache');
  assert.ok(e && e.act === 'energy' && e.kind === 'crack', `the locked-away energy came out (${JSON.stringify(e)})`);
  assert.ok(g.S.cafe.glow > glow);
  assert.equal(g.S.caches[k], -1);
});
