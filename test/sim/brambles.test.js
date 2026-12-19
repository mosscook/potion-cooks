// Bramble mazes: dark thickets at the route's edges, with shadow spirits that wake when an avatar steps in, see in a
// cone, hear fast movement, chase, and sap a caught avatar, throwing it out at the nearest entrance (Moss, 2026-12-16;
// the entrance rather than the cafe, Moss 2026-12-19).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { makeWorld, inPatch, clearView, cellOf, nearestDoor } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const K = CONTENT.balance.bramble;
// step outside as `kind` with the cafe parked by thicket b, and stand the avatar at (x, z)
function outIn(g, b, x, z, kind = 'beast') {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  g.S.beetle.x = b.x > 0 ? 6 : -6; g.S.beetle.z = b.z;   // parked on the path side, well inside the leash
  return place(g, x, z);
}
function place(g, x, z, o = {}) {
  const p = g.S.players.p1;
  Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vy: 0, vz: 0, speed: 0, ground: true, ...o });
  return p;
}
// a fresh game whose first thicket's shadows are awake, all but `keep` of them sent off to sleep
function awake(keep = 1, opts = {}) {
  const g = setup({ over: { balance: { glow: { start: 140 } } }, ...opts }), b = g.world.brambles[0];
  return { g, b, P: g.S.brambles[0], keep };
}
const centre = (b, k) => ({ x: b.centres[k][0], z: b.centres[k][1] });
// two linked cells in a straight corridor of at least three cells (a, mid, c), for line-of-sight tests
function corridor(b) {
  for (let k = 0; k < b.links.length; k++) for (const m of b.links[k]) for (const c of b.links[m]) {
    if (c === k) continue;
    if (m - k === c - m && Math.abs(m - k) === 1 && Math.floor(k / b.cols) === Math.floor(c / b.cols)) return [k, m, c];
    if (m - k === c - m && Math.abs(m - k) === b.cols) return [k, m, c];
  }
  throw new Error('no straight corridor');
}

test('the mazes are static world data: the same on every machine, all reachable, doors facing the path', () => {
  const a = makeWorld(CONTENT), b = makeWorld(CONTENT);
  assert.deepEqual(a.brambles, b.brambles);
  assert.equal(a.brambles.length, CONTENT.route.brambles.length);
  for (const m of a.brambles) {
    assert.ok(m.dist.every(d => Number.isFinite(d)), 'every cell can be reached from a door');
    assert.equal(m.doors.length, 2);
    for (const d of m.doors) assert.ok(Math.abs(d.x) < Math.abs(m.x), 'doors on the side facing the path');
    assert.equal(m.dist[m.heart.cell], Math.max(...m.dist), 'the heart is in the deepest cell');
    assert.equal(m.lairs.length, CONTENT.route.brambles[m.i].shadows);
    assert.ok(a.pathDist(m.x, m.z) > 12, 'well off the cafe path');
    assert.ok(!a.rocks.some(o => inPatch(m, o.x, o.z, 0.5)), 'no rocks inside');
    assert.ok(!a.plants.some(p => inPatch(m, p.x, p.z, 0.5) && CONTENT.ingredients[p.g].habitat !== 'bramble'), 'no plants inside but bramblenuts');
    assert.ok(!a.perches.some(o => inPatch(m, o.x, o.z, o.r)), 'no perches inside');
  }
  // the client's decor generator keeps its sequence
  const plain = makeWorld({ ...CONTENT, route: { ...CONTENT.route, brambles: [] } });
  assert.equal(a.decorRandom.box.rng, plain.decorRandom.box.rng);
});

test('the beetle walks round the thickets', () => {
  const g = setup(), b = g.world.brambles[0];
  g.S.beetle.x = (b.x0 + b.x1) / 2; g.S.beetle.z = (b.z0 + b.z1) / 2; g.run(1);
  assert.ok(!inPatch(b, g.S.beetle.x, g.S.beetle.z), 'pushed back out');
});

test('hedges stop an avatar like a wall', () => {
  const g = setup(), b = g.world.brambles[0], k = b.heart.cell, c = centre(b, k);
  const p = outIn(g, b, c.x, c.z, 'waiter');   // the Waiter goes straight where the stick points
  // run into every side of the heart's cell that has a hedge: never through it
  for (const [dx, dz, n] of [[1, 0, k + 1], [-1, 0, k - 1], [0, 1, k + b.cols], [0, -1, k - b.cols]]) {
    if (b.links[k].includes(n)) continue;
    place(g, c.x, c.z); g.cmd('avatar', { x: dx, z: dz });
    for (let i = 0; i < g.secs(1.5); i++) { for (const s of g.S.brambles[0].shadows) s.st = 'hidden'; g.run(1); }
    assert.equal(cellOf(b, p.av.x, p.av.z), k, `held in its cell going ${dx},${dz}`);
  }
  g.cmd('avatar', { x: 0, z: 0 });
});

test('shadows sleep until an avatar steps inside, and sink again once everyone has left', () => {
  const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0];
  assert.ok(P.shadows.every(s => s.st === 'hidden'));
  const p = outIn(g, b, b.doors[0].x - 3 * Math.sign(b.x), b.doors[0].z); g.run(g.secs(2));
  assert.ok(P.shadows.every(s => s.st === 'hidden'), 'still asleep with the avatar outside the thicket');
  const d = centre(b, b.doors[0].cell); place(g, d.x, d.z);
  assert.ok(types(g.run(1)).includes('shadowRise'));
  g.run(g.secs(K.rise + 0.2));
  assert.ok(P.shadows.every(s => s.st !== 'hidden' && s.st !== 'rise'), 'up and about');
  place(g, b.doors[0].x - 3 * Math.sign(b.x), b.doors[0].z);
  const ev = g.run(g.secs(K.linger + K.sink + 0.5));
  assert.ok(types(ev).includes('shadowSink'));
  assert.ok(P.shadows.every(s => s.st === 'hidden'), 'back asleep in their lairs');
  assert.equal(p.mode, 'exit');
});

test('a shadow sees what is in front of it, not what is behind it or behind a hedge', () => {
  const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0], [k0, , k2] = corridor(b);
  const a = centre(b, k0), c = centre(b, k2);
  assert.ok(clearView(b, a.x, a.z, c.x, c.z), 'a straight corridor');
  outIn(g, b, c.x, c.z); g.run(g.secs(K.rise + 0.2));
  const sh = P.shadows[0];
  for (const o of P.shadows.slice(1)) Object.assign(o, { st: 'hidden' });
  const face = (x, z, tx, tz) => Object.assign(sh, { x, z, h: Math.atan2(tx - x, tz - z), st: 'patrol', goal: cellOf(b, x, z), from: cellOf(b, x, z) });
  // facing away: unseen (it is further than it can feel)
  face(a.x, a.z, 2 * a.x - c.x, 2 * a.z - c.z); place(g, c.x, c.z);
  assert.ok(!types(g.run(1)).includes('shadowSpot'), 'not seen from behind');
  // facing it: seen
  face(a.x, a.z, c.x, c.z); place(g, c.x, c.z);
  const ev = g.run(1).find(e => e.type === 'shadowSpot');
  assert.ok(ev, 'seen'); assert.equal(sh.st, 'chase'); assert.equal(ev.pid, 'p1');
  // a hedge between: unseen
  const g2 = setup(), P2 = g2.S.brambles[0], k = b.heart.cell, hc = centre(b, k);
  const shut = [k + 1, k - 1, k + b.cols, k - b.cols].find(n => n >= 0 && n < b.links.length && !b.links[k].includes(n) && Math.abs((n % b.cols) - (k % b.cols)) <= 1);
  const o = centre(b, shut);
  outIn(g2, b, hc.x, hc.z); g2.run(g2.secs(K.rise + 0.2));
  for (const q of P2.shadows) q.st = 'hidden';
  const s2 = Object.assign(P2.shadows[0], { st: 'patrol', x: o.x, z: o.z, h: Math.atan2(hc.x - o.x, hc.z - o.z), goal: shut, from: shut });
  // put the shadow just beyond feeling range, on the far side of its cell
  s2.x = o.x + (o.x - hc.x) * 0.2; s2.z = o.z + (o.z - hc.z) * 0.2;
  assert.ok(!clearView(b, s2.x, s2.z, hc.x, hc.z));
  place(g2, hc.x, hc.z);
  assert.ok(!types(g2.run(1)).includes('shadowSpot'), 'the hedge hides it');
});

test('a shadow hears fast movement nearby, through hedges, but not a slow sneak', () => {
  const run = speed => {
    const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0], k = b.heart.cell, hc = centre(b, k);
    outIn(g, b, hc.x, hc.z); g.run(g.secs(K.rise + 0.2));
    for (const q of P.shadows) q.st = 'hidden';
    // a shadow two cells away facing away from the avatar
    const far = b.links.map((_, i) => i).find(i => { const c = centre(b, i), d = Math.hypot(c.x - hc.x, c.z - hc.z); return d > K.feel + 1 && d < K.hear.range - 0.5; });
    const c = centre(b, far), sh = Object.assign(P.shadows[0], { st: 'patrol', x: c.x, z: c.z, h: Math.atan2(c.x - hc.x, c.z - hc.z), goal: far, from: far });
    const p = place(g, hc.x, hc.z, { vx: speed, vz: 0, speed });
    // keep it moving at that speed for a tick without actually going anywhere
    const ev = []; for (let i = 0; i < 3; i++) { Object.assign(p.av, { x: hc.x, z: hc.z, vx: speed, vz: 0, speed }); ev.push(...g.run(1)); }
    return { ev, sh };
  };
  const loud = run(CONTENT.avatars.beast.maxSpeed * CONTENT.avatars.beast.speedScale);
  assert.ok(types(loud.ev).includes('shadowHear'), 'a gallop is heard');
  assert.equal(loud.sh.st, 'search');
  const quiet = run(0.6);
  assert.ok(!types(quiet.ev).includes('shadowHear'), 'a stalk is not');
});

test('a caught avatar is sapped: Glow, its pack, and it is thrown out at the nearest entrance', () => {
  const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0], k = b.heart.cell, hc = centre(b, k);
  const p = outIn(g, b, hc.x, hc.z); g.run(g.secs(K.rise + 0.2));
  p.pack = [0, 1]; const glow = g.S.cafe.glow;
  Object.assign(P.shadows[0], { x: hc.x + 0.3, z: hc.z, st: 'patrol' });
  place(g, hc.x, hc.z, { vx: 2, vz: 1, speed: 2 });
  const want = b.doors[nearestDoor(b, hc.x, hc.z)];
  const ev = g.run(1).find(e => e.type === 'sapped');
  assert.ok(ev); assert.equal(ev.pid, 'p1'); assert.equal(ev.lost, 2);
  assert.equal(p.mode, 'exit', 'still outside: not sent back into the cafe'); assert.ok(p.av);
  assert.equal(b.doors[ev.door], want);
  assert.ok(!inPatch(b, p.av.x, p.av.z), 'out of the thicket');
  assert.ok(Math.hypot(p.av.x - want.x, p.av.z - want.z) < 1.5, `by the entrance (${p.av.x}, ${p.av.z} vs ${want.x}, ${want.z})`);
  assert.ok(Math.sign(p.av.x - b.x) === Math.sign(want.x - b.x), 'on the path side');
  assert.ok(Math.abs(p.av.vx) + Math.abs(p.av.vz) < 0.5, 'standing still');
  assert.ok(Math.cos(p.av.heading - Math.atan2(want.nx, 0)) > 0.9, 'facing away from the maze');
  assert.deepEqual(p.pack, []);
  assert.ok(g.S.cafe.glow <= glow - K.sapGlow + 0.5, 'Glow sapped');
  assert.equal(P.shadows[0].st, 'stun', 'the shadow rests after a catch');
  // safe out there: a few seconds standing at the door, nobody catches it again
  const later = g.run(g.secs(3));
  assert.ok(!types(later).includes('sapped')); assert.equal(p.mode, 'exit');
});

test('the nearest entrance is the nearest along the maze, from every cell', () => {
  for (const b of makeWorld(CONTENT).brambles) {
    assert.ok(b.doors.length >= 1);
    for (let k = 0; k < b.links.length; k++) {
      const c = centre(b, k), d = b.doors[nearestDoor(b, c.x, c.z)];
      assert.equal(b.dist[k], bfsSteps(b, d.cell, k), `cell ${k}: the door with the shortest way out`);
    }
    // next to a door, that door
    for (const d of b.doors) assert.equal(b.doors[nearestDoor(b, ...b.centres[d.cell])], d);
  }
});
function bfsSteps(b, from, to) {
  const d = new Array(b.links.length).fill(Infinity), q = [from]; d[from] = 0;
  for (let h = 0; h < q.length; h++) for (const o of b.links[q[h]]) if (d[o] === Infinity) { d[o] = d[q[h]] + 1; q.push(o); }
  return d[to];
}

test('jumping over a shadow is not a catch', () => {
  const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0], hc = centre(b, b.heart.cell);
  const p = outIn(g, b, hc.x, hc.z); g.run(g.secs(K.rise + 0.2));
  Object.assign(P.shadows[0], { x: hc.x + 0.2, z: hc.z, st: 'patrol' });
  place(g, hc.x, hc.z, { y: g.world.hgt(hc.x, hc.z) + K.reachUp + 1, ground: false, vy: 8 });
  assert.ok(!types(g.run(1)).includes('sapped'));
  assert.equal(p.mode, 'exit');
});

test('a chasing shadow follows through the maze, and never leaves its thicket', () => {
  const g = setup(), b = g.world.brambles[0], P = g.S.brambles[0];
  const d = centre(b, b.doors[0].cell), p = outIn(g, b, d.x, d.z); g.run(g.secs(K.rise + 0.2));
  for (const q of P.shadows) q.st = 'hidden';
  const sh = Object.assign(P.shadows[0], { st: 'chase', tgt: 'p1' });
  const far = b.dist.indexOf(Math.max(...b.dist)); Object.assign(sh, centre(b, far));
  const d0 = b.dist[cellOf(b, sh.x, sh.z)];
  // stand still where it last saw us; it closes in, cell by cell
  sh.st = 'search'; sh.mx = d.x; sh.mz = d.z;
  let caught = false;
  for (let i = 0; i < g.secs(20) && !caught; i++) { place(g, d.x, d.z); caught = types(g.run(1)).includes('sapped'); assert.ok(inPatch(b, sh.x, sh.z)); }
  assert.ok(caught, `caught after following ${d0} cells`);
  assert.equal(p.mode, 'exit'); assert.ok(!inPatch(b, p.av.x, p.av.z), 'thrown out of the maze');
  // outside the thicket you are safe: it does not follow
  const g2 = setup(), P2 = g2.S.brambles[0], q = outIn(g2, b, d.x, d.z); g2.run(g2.secs(K.rise + 0.2));
  for (const s of P2.shadows) s.st = 'hidden';
  const s2 = Object.assign(P2.shadows[0], { st: 'chase', tgt: 'p1', ...centre(b, b.doors[0].cell) });
  const outside = { x: b.doors[0].x - 2 * Math.sign(b.x), z: b.doors[0].z };
  for (let i = 0; i < g2.secs(5); i++) { place(g2, outside.x, outside.z); assert.ok(!types(g2.run(1)).includes('sapped')); assert.ok(inPatch(b, s2.x, s2.z)); }
  assert.equal(q.mode, 'exit');
});

test("the Waiter's white brew dazzles a shadow", () => {
  // (feel 0: the shadow facing away does not notice the Waiter creeping up behind it)
  const g = setup({ over: { balance: { bramble: { feel: 0 } } } }), b = g.world.brambles[0], P = g.S.brambles[0], [k0, k1] = corridor(b), a = centre(b, k0), c = centre(b, k1);
  const p = outIn(g, b, a.x, a.z, 'waiter'); g.run(1);   // wakes the thicket; then all but one go back to sleep
  for (const q of P.shadows) q.st = 'hidden';
  // a shadow a mace's reach in front, facing away (so it does not catch the Waiter first)
  const dx = c.x - a.x, dz = c.z - a.z, L = Math.hypot(dx, dz), at = { x: a.x + dx / L * 0.7, z: a.z + dz / L * 0.7, y: g.world.hgt(a.x + dx / L * 0.7, a.z + dz / L * 0.7) };
  const sh = Object.assign(P.shadows[0], { st: 'patrol', ...at, h: Math.atan2(dx, dz), goal: k1, from: k0 });
  place(g, a.x, a.z, { heading: Math.atan2(dx, dz) });
  let ev = [];
  for (let i = 0; i < 6 && !ev.some(e => e.type === 'shadowStun'); i++) { Object.assign(sh, at); ev = g.cmd('avatarTap', { act: 'attack' }).concat(g.run(g.secs(0.4))); }
  assert.ok(types(ev).includes('shadowStun'), types(ev).join(' '));
  assert.equal(sh.st, 'stun'); assert.equal(p.mode, 'exit');
});

test('the bramble heart gives Glow and grows back', () => {
  const g = setup({ over: { balance: { glow: { start: 60 } } } }), b = g.world.brambles[0], P = g.S.brambles[0];
  const p = outIn(g, b, b.heart.x, b.heart.z);
  for (const q of P.shadows) q.st = 'hidden';
  const glow = g.S.cafe.glow, ev = g.run(1).find(e => e.type === 'bramHeart');
  assert.ok(ev); assert.ok(g.S.cafe.glow > glow + K.heart.glow - 1);
  assert.ok(!types(g.run(5)).includes('bramHeart'), 'once until it grows back');
  assert.ok(P.heart > 0);
  place(g, b.doors[0].x, b.doors[0].z); P.heart = 0.1; g.run(g.secs(0.2)); place(g, b.heart.x, b.heart.z);
  for (const q of P.shadows) q.st = 'hidden';
  assert.ok(types(g.run(1)).includes('bramHeart'), 'grown back');
  assert.equal(p.mode, 'exit');
});

test('a run through a thicket is deterministic and JSON-safe', () => {
  const play = () => {
    const g = setup({ seed: 3 }), b = g.world.brambles[1], d = centre(b, b.doors[0].cell);
    outIn(g, b, d.x, d.z);
    for (let i = 0; i < 300; i++) g.run(1, [{ pid: 'p1', type: 'avatar', x: Math.sin(i / 20), z: Math.cos(i / 31) }]);
    return g.S;
  };
  const a = play(), c = play();
  assert.deepEqual(a, c);
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
});
