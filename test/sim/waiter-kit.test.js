// The Waiter's kit and easier hits (Moss 2026-12-17): bigger mace and arrow hit sizes, the bulb squeezer that swaps in
// for the mace, and the potion its mace, arrows and bombs carry (white by default; a colour takes a drink off the rack).
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { newWaiter, stepWaiter, AVATAR_HZ, AVATAR_DT, rackCount } from '../../src/sim/index.js';
import { setup, plainSpirit } from './helpers.js';

const W = CONTENT.avatars.waiter, K = W.scale;
const steps = s => Math.round(s * AVATAR_HZ);
function run(w, n, input = {}, world = {}) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepWaiter(w, W, typeof input === 'function' ? input(i) : input, AVATAR_DT, world)); return ev; }
const target = (id, x, z, o = {}) => ({ id, x, y: 0, z, r: 0.3, h: 0.42, ...o });

test('the mace reaches farther than it did, and pads every target', () => {
  // at the old reach (1.05 x scale + 0.3 radius = 0.88) this spirit was out of reach; now it is hit
  const w = newWaiter(), world = { targets: [target(1, 0, 1.05)] };
  const ev = run(w, 1, { attack: true }, world).concat(run(w, steps(0.5), {}, world));
  assert.ok(ev.some(e => e.type === 'hit' && e.id === 1 && e.by === 'mace'), 'hit at 1.05 away');
  assert.ok(W.mace.reach * K + 0.3 + W.mace.hitPad > 1.1, 'reach + radius + pad');
});

test('an arrow that passes just wide of a spirit still hits it (hitPad)', () => {
  // level shot at full draw, the spirit 0.45 off to the side of the line (radius 0.3 alone would miss)
  const w = newWaiter({ seed: 3 }), world = { targets: [target(2, 0.45, 6, { y: W.eyeHeight * K - 0.42 })] };
  const cfg = { ...W, bow: { ...W.bow, spreadMax: 0, spreadMin: 0, moveSpread: 0, gravity: 0 } };
  const ev = [];
  for (let i = 0; i < steps(1.2); i++) ev.push(...stepWaiter(w, cfg, { bow: true, aimYaw: 0, aimPitch: 0 }, AVATAR_DT, world));
  for (let i = 0; i < steps(1); i++) ev.push(...stepWaiter(w, cfg, { bow: false, aimYaw: 0, aimPitch: 0 }, AVATAR_DT, world));
  assert.ok(ev.some(e => e.type === 'loose'), 'shot');
  assert.ok(ev.some(e => e.type === 'hit' && e.id === 2 && e.by === 'arrow'), 'the arrow hits within radius + pad');
});

test('the bulb squeezer: a press squirts a short jet that hits a spirit close by, never one far off', () => {
  const w = newWaiter(); w.gear = 'squeezer';
  const near = { targets: [target(3, 0, 2)] };
  let ev = run(w, 1, { attack: true }, near);
  assert.ok(w.brew < 1 - W.squeezer.cost * 0.9, 'it costs tank brew');
  ev = ev.concat(run(w, steps(0.6), {}, near));
  assert.ok(ev.some(e => e.type === 'squirt'), 'squirts');
  assert.ok(!ev.some(e => e.type === 'swing'), 'no mace swing with the squeezer in hand');
  assert.ok(ev.some(e => e.type === 'hit' && e.id === 3 && e.by === 'squirt'), 'the jet hits the spirit 2 away');
  const w2 = newWaiter(); w2.gear = 'squeezer';
  const far = { targets: [target(4, 0, W.squeezer.range + 1.5)] };
  ev = run(w2, 1, { attack: true }, far).concat(run(w2, steps(1.5), {}, far));
  assert.ok(!ev.some(e => e.type === 'hit'), 'out of range: nothing hit');
  assert.equal(w2.drops.length, 0, 'the jet is gone');
  // holding the button keeps squirting, one every rate s
  const w3 = newWaiter(); w3.gear = 'squeezer';
  ev = run(w3, steps(1), { squeeze: true });
  const n = ev.filter(e => e.type === 'squirt').length;
  assert.ok(n >= Math.floor(1 / W.squeezer.rate) - 1 && n <= Math.ceil(1 / W.squeezer.rate) + 1, `held: ${n} squirts in 1 s`);
});

test('every hit carries the potion it was made with', () => {
  const w = newWaiter(); w.potion = 1;
  const world = { targets: [target(5, 0, 0.8)] };
  const ev = run(w, 1, { attack: true }, world).concat(run(w, steps(0.5), {}, world));
  assert.equal(ev.find(e => e.type === 'hit')?.potion, 1);
});

// step outside as the Waiter facing +z with a plain spirit wanting drink `want` right in front
function outWith(g, want) {
  g.cmd('enter', { station: 'exit', kind: 'waiter' });
  const p = g.S.players.p1, s = plainSpirit(g.S);
  Object.assign(s, { state: 'crave', want, need: 10, whiteHits: 0, left: 1 });
  const put = () => { Object.assign(p.av, { heading: 0, vx: 0, vz: 0 }); s.x = p.av.x; s.z = p.av.z + 0.7; s.y = g.world.hgt(s.x, s.z); s.vx = s.vz = 0; };
  put();
  return { p, s, put };
}
const swing = (g, put) => { const ev = g.cmd('avatarTap', { act: 'attack' }); put(); for (let i = 0; i < g.secs(0.5); i++) { ev.push(...g.run(1)); put(); } return ev; };

test('waiterKit: white by default; a coloured mace hit takes that drink off the rack and serves a spirit that wants it', () => {
  const g = setup(), { p, s, put } = outWith(g, 1);
  assert.equal(p.av.potion, null, 'white by default');
  g.S.cafe.rack = [1, 1];
  g.cmd('waiterKit', { potion: 1 }); put();
  assert.equal(p.kit.potion, 1); assert.equal(p.av.potion, 1);
  const ev = swing(g, put);
  assert.ok(ev.some(e => e.type === 'served' && e.sid === s.id && e.how === 'bullseye'), 'served with its own drink');
  assert.equal(rackCount(g.S, 1), 1, 'one drink off the rack');
  // the kit stays for the next trip out
  g.cmd('leave'); g.cmd('enter', { station: 'exit', kind: 'waiter' }); g.run(1);
  assert.equal(p.av.potion, 1, 'kept between trips');
  g.cmd('waiterKit', { potion: CONTENT.whiteAmmo }); assert.equal(p.kit.potion, null, 'the white index picks white');
  g.cmd('waiterKit', { gear: 'squeezer' }); assert.equal(p.av.gear, 'squeezer'); assert.equal(p.kit.potion, null, 'gear alone keeps the potion');
  g.cmd('waiterKit', { gear: 'sword' }); assert.equal(p.kit.gear, 'squeezer', 'unknown gear ignored');
});

test('waiterKit: a wrong colour raises its need; with none of that colour left the hit is white and the kit goes back to white', () => {
  const g = setup(), { p, s, put } = outWith(g, 0);
  g.S.cafe.rack = [2];
  g.cmd('waiterKit', { potion: 2 }); put();
  let ev = swing(g, put);
  assert.ok(ev.some(e => e.type === 'notTheirs' && e.sid === s.id), 'the wrong drink');
  assert.equal(rackCount(g.S, 2), 0);
  ev = swing(g, put);
  assert.ok(ev.some(e => e.type === 'potionOut' && e.i === 2 && e.pid === 'p1'), 'out of that colour');
  assert.ok(ev.some(e => e.type === 'whiteHit' && e.sid === s.id), 'the hit lands as white');
  assert.equal(p.kit.potion, null, 'back to white');
});
