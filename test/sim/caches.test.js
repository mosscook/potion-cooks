// The Waiter's energy out on the route (glowing shrubs, nectar hives, cracked stones) and its white brew bombs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newWaiter, stepWaiter, bombThrow, pickTarget, cacheTargets, AVATAR_HZ, AVATAR_DT } from '../../src/sim/index.js';

const W = CONTENT.avatars.waiter, CB = CONTENT.balance.caches;
const steps = s => Math.round(s * AVATAR_HZ);
function run(w, n, input = {}, world = {}) { const ev = []; for (let i = 0; i < n; i++) ev.push(...stepWaiter(w, W, typeof input === 'function' ? input(i) : input, AVATAR_DT, world)); return ev; }

test('shrubs, hives and cracks are placed along the route, the same on every machine', () => {
  const a = makeWorld(CONTENT), b = makeWorld(CONTENT);
  assert.deepEqual(a.caches, b.caches);
  const route = a.caches.filter(c => !c.yard);   // (the practice yard's round the glade: test/sim/lobby.test.js)
  for (const kind of ['shrub', 'hive', 'crack']) assert.equal(route.filter(c => c.kind === kind).length, CB[kind].count, kind);
  for (const c of route) {
    assert.ok(c.z > a.route.start.z && c.z < a.route.town.z && Math.abs(c.x) < a.FLOOR + 6, 'inside the corridor');
    assert.ok(Math.abs(c.y - a.hgt(c.x, c.z)) < 1e-9, 'on the ground');
    if (c.kind === 'crack') { const o = a.rocks[c.rock]; assert.ok(o.collide && Math.abs(Math.hypot(c.x - o.x, c.z - o.z) - o.r * 0.98) < 0.02, 'in the face of a big stone or wall'); }
    else assert.ok(!a.rockColliders.some(o => Math.hypot(o.x - c.x, o.z - c.z) < o.r), `${c.kind} on open ground`);
    if (c.kind === 'hive') assert.ok(Math.hypot(c.bx - c.x, c.bz - c.z) > 1, 'its stalk grows from beside it');
  }
  // the plants and the client's decor sequence are untouched
  assert.deepEqual(a.plants, makeWorld(CONTENT).plants);
});

test('a bomb: press to lift it overhead, hold to throw farther, let go to lob; it bursts on everything in its splash', () => {
  const w = newWaiter(), near = { id: 'a', x: 0.6, y: 0, z: 2.1, r: 0.3, h: 0.42 }, far = { id: 'b', x: 0, y: 0, z: 8, r: 0.3, h: 0.42 };
  const world = { targets: [near, far] };
  let ev = run(w, 2, { bomb: true }, world);
  assert.ok(ev.some(e => e.type === 'lift') && w.bomb.phase === 'lift');
  assert.ok(run(w, 2, { bomb: true, attack: true }, world).every(e => e.type !== 'swing'), 'no mace swing with a bomb in hand');
  run(w, steps(W.bomb.lift + 0.05), { bomb: true }, world);
  assert.equal(w.bomb.phase, 'hold'); assert.ok(w.bomb.charge < 0.2, 'just lifted: a short throw');
  const brew = w.brew, plan = bombThrow(w, W);
  ev = run(w, 1, { bomb: false }, world);
  const lob = ev.find(e => e.type === 'lob');
  assert.ok(lob && w.bombs.length === 1 && w.bomb.phase === 'none');
  assert.ok(Math.abs(lob.z - plan.tz) < 0.05 && lob.z < W.bomb.minDist + 1, `a short throw lands near (${lob.z.toFixed(2)})`);
  assert.ok(Math.abs(w.brew - (brew - W.bomb.cost)) < 0.01, 'costs a share of the tank');
  ev = run(w, steps(1.2), {}, world);
  const boom = ev.find(e => e.type === 'boom'), hits = ev.filter(e => e.type === 'hit');
  assert.ok(boom && Math.abs(boom.z - plan.tz) < 0.4, `bursts where the arc said (${boom?.z.toFixed(2)} vs ${plan.tz.toFixed(2)})`);
  assert.deepEqual(hits.map(e => e.id), ['a'], 'the near spirit is in the splash, the far one is not');
  assert.equal(hits[0].by, 'bomb'); assert.equal(hits[0].hits, W.bomb.hits);
  assert.equal(w.bombs.length, 0);
  // held for a while: it goes much farther
  run(w, steps(0.5), {}, world);
  run(w, steps(W.bomb.lift + W.bomb.charge + 0.1), { bomb: true }, world);
  assert.equal(w.bomb.charge, 1);
  const far2 = bombThrow(w, W);
  assert.ok(Math.abs(Math.hypot(far2.tx - w.x, far2.tz - w.z) - W.bomb.maxDist) < 0.01, 'full charge: maxDist away');
  // a roll drops it without spending anything
  const b2 = w.brew; run(w, 2, { bomb: true, roll: true }, world);
  assert.equal(w.bomb.phase, 'none'); assert.equal(w.bombs.length, 0); assert.ok(w.brew >= b2);
});

test('a quick tap still lobs a bomb, and with too little brew it only says so', () => {
  const w = newWaiter();
  run(w, 1, { bombTap: true });   // pressed and let go before the step
  assert.equal(w.bomb.phase, 'lift');
  const ev = run(w, steps(W.bomb.lift + 0.1), {});
  assert.ok(ev.some(e => e.type === 'lob'), 'lobbed at the end of the lift');
  w.brew = 0.05; run(w, steps(0.5), {});
  const e2 = run(w, 2, { bomb: true });
  assert.ok(e2.some(e => e.type === 'empty' && e.bomb) && w.bomb.phase === 'none');
});

test('locked on, a bomb lands on that spirit; energy caches are never picked or locked', () => {
  const w = newWaiter(), s = { id: 7, x: 3, y: 0, z: 4, r: 0.3, h: 0.42 }, shrub = { id: 'c0', x: 0, y: 0, z: 1, r: 0.42, h: 0.3, nolock: true };
  assert.equal(pickTarget(w, [shrub], W.lock), null, 'a shrub right in front is not a target for the mind eye');
  const world = { targets: [shrub, s] };
  run(w, 2, { lock: true }, world);
  assert.equal(w.lock, 7);
  run(w, steps(W.bomb.lift + 0.05), { bomb: true }, world);
  const ev = [...run(w, 1, {}, world), ...run(w, steps(1.2), {}, world)];
  assert.ok(ev.some(e => e.type === 'hit' && e.id === 7 && e.by === 'bomb'), 'the burst hits the locked spirit');
});

// step outside as the Waiter, standing at (x, z) facing `heading`, the cafe close by
function outAt(g, x, z, heading) {
  g.cmd('avatarKind', { kind: 'waiter' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, speed: 0, heading });
  g.S.beetle.x = x + (x > 0 ? -12 : 12); g.S.beetle.z = z;
  return p;
}
const first = (g, kind) => g.world.caches.findIndex(c => c.kind === kind);

test('whacking a glowing shrub with the mace pays out energy sometimes, then it grows back', () => {
  const g = setup({ over: { balance: { caches: { shrub: { chance: 1 } } } } }), k = first(g, 'shrub'), c = g.world.caches[k];
  const p = outAt(g, c.x, c.z - 0.7, 0);
  p.av.brew = 0.2; const glow = g.S.cafe.glow;
  const ev = [...g.cmd('avatarTap', { act: 'attack' }), ...g.run(g.secs(0.5))];
  const e = ev.find(x => x.type === 'cache');
  assert.ok(e && e.act === 'energy' && e.kind === 'shrub' && e.k === k && e.pid === 'p1', 'the shrub paid out');
  assert.ok(g.S.cafe.glow > glow + CB.shrub.glow * 0.8, 'Glow for the cafe');
  assert.ok(p.av.brew > 0.2 + CB.shrub.brew * 0.8, 'brew for the tank');
  assert.ok(g.S.caches[k] > CB.shrub.regrow - 1, 'now growing back');
  const again = [...g.cmd('avatarTap', { act: 'attack' }), ...g.run(g.secs(0.5))].find(x => x.type === 'cache');
  assert.equal(again?.act, 'rustle', 'a spent shrub just rustles');
  g.run(g.secs(CB.shrub.regrow + 1));
  assert.equal(g.S.caches[k], 0, 'grown back');
});

test('an arrow shoots a nectar hive down; it is gone until a new one grows', () => {
  const g = setup(), k = first(g, 'hive'), c = g.world.caches[k], C = CB.hive;
  const yaw = Math.PI * 0.3, x = c.x - Math.sin(yaw) * 4, z = c.z - Math.cos(yaw) * 4;
  const p = outAt(g, x, z, yaw);
  const dy = c.y + C.hang - (p.av.y + W.eyeHeight * W.scale), aim = { aimYaw: yaw, aimPitch: Math.atan2(dy, 4) + 0.02 };
  const glow = g.S.cafe.glow, hold = () => Object.assign(p.av, { x, z, vx: 0, vz: 0 });
  g.cmd('avatar', { x: 0, z: 0, bow: true, ...aim });
  for (let i = 0; i < g.secs(1.3); i++) { g.run(1); hold(); }
  const ev = [...g.cmd('avatar', { x: 0, z: 0, bow: false, ...aim })]; for (let i = 0; i < g.secs(0.8); i++) { ev.push(...g.run(1)); hold(); }
  const e = ev.find(x => x.type === 'cache');
  assert.ok(e && e.act === 'energy' && e.kind === 'hive', 'the hive came down');
  assert.ok(g.S.cafe.glow > glow + C.glow * 0.8);
  assert.ok(!cacheTargets(g.S, g.world, c.x, c.z, 5).some(t => t.id === 'c' + k), 'a fallen hive is not there to hit');
});

test('a cracked stone only breaks open to a bomb, once', () => {
  const g = setup(), k = first(g, 'crack'), c = g.world.caches[k], C = CB.crack;
  const p = outAt(g, c.x + c.nx * 0.9, c.z + c.nz * 0.9, Math.atan2(-c.nx, -c.nz));
  const clank = [...g.cmd('avatarTap', { act: 'attack' }), ...g.run(g.secs(0.5))].find(x => x.type === 'cache');
  assert.equal(clank?.act, 'clank', 'the mace just clanks off it');
  assert.equal(g.S.caches[k], 0);
  Object.assign(p.av, { x: c.x + c.nx * 2, z: c.z + c.nz * 2, heading: Math.atan2(-c.nx, -c.nz), vx: 0, vz: 0 });
  const glow = g.S.cafe.glow;
  const ev = [...g.cmd('avatarTap', { act: 'bomb' }), ...g.run(g.secs(1.5))];
  assert.ok(ev.some(e => e.type === 'av' && e.act === 'boom'), 'the bomb burst');
  const e = ev.find(x => x.type === 'cache');
  assert.ok(e && e.act === 'energy' && e.kind === 'crack', 'the locked-away energy came out');
  assert.ok(g.S.cafe.glow > glow + C.glow * 0.8);
  assert.equal(g.S.caches[k], -1, 'broken for good');
  g.run(g.secs(30)); assert.equal(g.S.caches[k], -1);
  assert.equal(JSON.parse(JSON.stringify(g.S)).caches[k], -1, 'plain data');
});
