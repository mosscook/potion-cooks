// Foraging: plants along the route, the Beast's cargo pack, the pantry and brewing with ingredients.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, withBots } from './helpers.js';
import { makeWorld, ripe, nightAt, beamOn, topSpeed, packCfg, beetleToWorld } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const ING = CONTENT.ingredients, idx = id => ING.findIndex(g => g.id === id);
const noTraps = { balance: { traps: { kinds: { tangleroot: { count: 0 }, tripsilk: { count: 0 } } } } };   // (a running avatar could step into one: test/sim/traps.test.js)
// step outside as the Beast (or kind) and stand it next to plant k
function outAt(g, k, pid = 'p1', kind = 'beast') {
  g.cmd('enter', { station: 'exit', kind }, pid);
  const p = g.S.players[pid], pl = g.world.plants[k];
  Object.assign(p.av, { x: pl.x + 0.4, z: pl.z, y: pl.y, vx: 0, vz: 0, speed: 0 });
  g.S.beetle.x = pl.x + (pl.x > 0 ? -14 : 14); g.S.beetle.z = pl.z;   // the hatch is well away (towards the path, clear of the edge rocks), so nothing unloads by itself
  return p;
}
// a plant of ingredient id that is ripe right now (moonlit ones wait for their beam)
function ripePlant(g, id) {
  const ks = g.world.plants.map((p, k) => k).filter(k => g.world.plants[k].g === idx(id));
  for (let n = 0; n < 2000; n++) { const k = ks.find(k => ripe(g.S, g.world, k)); if (k !== undefined) return k; g.run(1); }
  throw new Error('nothing ripe: ' + id);
}

test('every growing ingredient has plants on open ground along the route, the same on every machine', () => {
  const a = makeWorld(CONTENT), b = makeWorld(CONTENT);
  assert.deepEqual(a.plants, b.plants);
  const route = a.plants.filter(p => !p.yard);   // (the practice yard's round the glade: test/sim/lobby.test.js)
  for (const [gi, g] of ING.entries()) assert.equal(route.filter(p => p.g === gi).length, g.count, g.id);
  for (const p of route) {
    assert.ok(Math.abs(p.x) < a.FLOOR + 3 && p.z > a.route.start.z && p.z < a.route.town.z, 'inside the corridor');
    if (ING[p.g].habitat === 'high') { assert.ok(a.perches.some(o => Math.abs(o.top - p.y) < 1e-9 && Math.hypot(o.x - p.x, o.z - p.z) < o.r), 'up on a perch'); continue; }
    for (const o of a.colliders) assert.ok(Math.hypot(o.x - p.x, o.z - p.z) > o.r, 'not inside a rock or a perch');
  }
  // building plants does not disturb the decor generator the client continues
  const plain = makeWorld({ ...CONTENT, ingredients: [] });
  assert.equal(a.decorRandom.box.rng, plain.decorRandom.box.rng);
});

test('ripe windows follow the night clock, and moonpetals open only in their moonbeam', () => {
  const g = setup();
  const ember = g.world.plants.findIndex(p => p.g === idx('emberberry')), dew = g.world.plants.findIndex(p => p.g === idx('dewdrop'));
  g.S.time = 0; assert.equal(ripe(g.S, g.world, ember), true); assert.equal(ripe(g.S, g.world, dew), false);
  g.S.time = g.content.balance.forage.night * 0.9; assert.equal(nightAt(g.S, g.world), 0.9);
  assert.equal(ripe(g.S, g.world, ember), false); assert.equal(ripe(g.S, g.world, dew), true);
  const moon = g.world.plants.findIndex(p => p.g === idx('moonpetal')); let lit = 0, open = 0;
  for (let t = 0; t < 40; t += 0.5) { g.S.time = t; if (beamOn(g.S, g.world, moon)) lit++; if (ripe(g.S, g.world, moon)) open++; }
  assert.ok(lit > 10 && lit < 70, `lit ${lit} of 80 samples`); assert.equal(open, lit);
});

test('the Beast harvests a ripe plant into its pack; the plant regrows after a while', () => {
  const g = setup(), k = ripePlant(g, 'mossbulb'), p = outAt(g, k);
  const ev = g.cmd('harvest').find(e => e.type === 'harvested');
  assert.ok(ev); assert.equal(ev.ing, idx('mossbulb'));
  assert.deepEqual(p.pack, [idx('mossbulb')]);
  assert.equal(ripe(g.S, g.world, k), false, 'picked');
  assert.ok(types(g.cmd('harvest')).includes('notRipe'), 'nothing left to pick here');
  g.run(g.secs(ING[idx('mossbulb')].regrow + 1));
  assert.equal(ripe(g.S, g.world, k), true, 'grown back');
});

test('the Beast and the Waiter both forage, only within reach, into the same pack', () => {
  const g = setup(), k = ripePlant(g, 'mossbulb'), p = outAt(g, k);
  p.av.x += 5; assert.ok(!types(g.cmd('harvest')).some(t => t === 'harvested' || t === 'notRipe'), 'nothing in reach');
  Object.assign(p.av, { x: g.world.plants[k].x + 0.4, z: g.world.plants[k].z, y: g.world.plants[k].y });   // back by the plant (the rocks may have nudged it) assert.ok(types(g.cmd('harvest')).includes('harvested'), 'the Beast picks');
  // the Waiter picks too (Moss, 2026-12-16), into the pack it carries in a sling under its tank
  const h = setup(), k2 = ripePlant(h, 'mossbulb'), q = outAt(h, k2, 'p1', 'waiter');
  assert.equal(q.av.kind, 'waiter');
  const ev = h.cmd('harvest').find(e => e.type === 'harvested');
  assert.ok(ev, 'the Waiter picks'); assert.deepEqual(q.pack, [idx('mossbulb')]);
  // no swapping avatars outside (Moss, 2026-12-16): you keep the Waiter and what it carries
  h.cmd('avatarKind', { kind: 'beast' }); assert.equal(q.av.kind, 'waiter'); assert.deepEqual(q.pack, [idx('mossbulb')]);
});

test('a loaded pack slows the Waiter too', () => {
  const run = n => { const h = setup({ over: noTraps }), q = outAt(h, 0, 'p1', 'waiter'); q.pack = Array(n).fill(0); h.cmd('avatar', { x: 0, z: 1 }); h.run(h.secs(2)); return q.av.speed; };
  assert.ok(run(4) < run(0) * 0.85);
});

test('the pack holds 4, and every full slot slows the Beast', () => {
  const g = setup(), cfg = g.content.avatars.beast, F = g.content.balance.forage;
  const p = outAt(g, ripePlant(g, 'mossbulb'));
  p.pack.push(0, 1, 2, 3);
  assert.ok(types(g.cmd('harvest')).includes('packFull'));
  assert.equal(p.pack.length, F.pack);
  assert.ok(Math.abs(topSpeed(packCfg(g.world, cfg, 4)) - topSpeed(cfg) * (1 - 4 * F.slowPerItem)) < 1e-9);
  // and it really runs slower in the sim
  const run = n => { const h = setup({ over: noTraps }), q = outAt(h, 0); q.pack = Array(n).fill(0); h.cmd('avatar', { x: 0, z: 1 }); h.run(h.secs(3)); return q.av.speed; };
  assert.ok(run(4) < run(0) * 0.85);
});

test('the pack empties onto the pantry at the hatch, and when the player leaves', () => {
  const g = setup(), p = outAt(g, ripePlant(g, 'mossbulb'));
  g.cmd('harvest'); assert.equal(p.pack.length, 1);
  const A = g.content.balance.avatar, h = beetleToWorld(g.S.beetle, ...A.out);
  Object.assign(p.av, { x: h.x, z: h.z });
  const ev = g.run(1).find(e => e.type === 'unloaded');
  assert.ok(ev); assert.deepEqual(ev.items, [idx('mossbulb')]);
  assert.equal(p.pack.length, 0); assert.equal(g.S.cafe.pantry[idx('mossbulb')], 1);
  p.pack.push(idx('dewdrop'), idx('dewdrop'));
  g.cmd('leave');
  assert.equal(g.S.cafe.pantry[idx('dewdrop')], 2); assert.equal(p.pack.length, 0);
});

test('a full pantry keeps the rest in the pack', () => {
  const g = setup({ over: { balance: { forage: { pantry: 2 } } } }), p = outAt(g, 0);
  p.pack.push(0, 0, 1);
  const h = beetleToWorld(g.S.beetle, ...g.content.balance.avatar.out); Object.assign(p.av, { x: h.x, z: h.z });   // Leave works only at the hatch
  const ev = g.cmd('leave');
  assert.ok(types(ev).includes('pantryFull'));
  assert.equal(g.S.cafe.pantry.reduce((a, b) => a + b, 0), 2); assert.deepEqual(p.pack, [1]);
});

test('a brew with its matching ingredient makes one more drink and uses the ingredient up', () => {
  const g = setup(), E = idx('emberberry');
  g.S.cafe.pantry[E] = 1; g.S.cafe.rack = [];
  g.cmd('enter', { station: 'brew' });
  const start = g.cmd('drink', { i: 0 }).find(e => e.type === 'brewStart');
  assert.equal(start.ing, E); assert.equal(g.S.cafe.pantry[E], 0);
  // three sloppy stirs: yields[0] = 1, plus the bonus
  for (let n = 0; n < 3; n++) { const b = g.S.cafe.brew; b.zone = b.a + Math.PI; g.cmd('brewTap'); }
  const done = g.events.find(e => e.type === 'brewed');
  assert.equal(done.kept, g.content.balance.brew.yields[0] + g.content.balance.forage.brewBonus);
  // no ingredient left: a plain batch
  g.cmd('drink', { i: 0 }); assert.equal(g.S.cafe.brew.ing, undefined);
});

test('Brewor uses a matching ingredient too', () => {
  const g = setup({ over: { balance: { glow: { start: 150 } } } }), M = idx('mossbulb');
  g.S.cafe.pantry[M] = 3; g.S.cafe.rack = [];
  withBots(g); g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: 2 });   // Brewor on
  g.run(g.secs(8));
  const starts = g.events.filter(e => e.type === 'brewStart' && e.by === 'brew');
  assert.ok(starts.length >= 1);
  const withIng = starts.filter(e => e.ing === M);
  assert.ok(withIng.length >= 1, 'it brewed Moss with a Mossbulb');
  const made = g.events.filter(e => e.type === 'brewed' && e.by === 'brew' && e.i === 2);
  if (made.length) assert.equal(made[0].kept, g.world.bot.brew.batch + 1);
});

test('foraging state stays plain data and a run replays the same', () => {
  const play = () => { const g = setup({ seed: 3 }), k = ripePlant(g, 'emberberry'); outAt(g, k); g.cmd('harvest'); g.run(g.secs(2)); g.cmd('leave'); return g.S; };
  const a = play(), b = play();
  assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
  assert.deepEqual(a, b);
});
