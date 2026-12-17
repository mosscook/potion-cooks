// The buddy ferry (Moss, 2026-12-17): the Waiter's floating buddy flies its pickings to the pantry, once the family owns
// the Buddy basket; Buddy wings make it faster and the Bigger basket carries more a trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { beetleToWorld, ferryStats, ferryOf, pantryCount } from '../../src/sim/index.js';

// step outside as the Waiter, well away from the hatch, standing still
function waiterOut(g, pid = 'p1', dist = 16) {
  g.cmd('enter', { station: 'exit', kind: 'waiter' }, pid);
  const p = g.S.players[pid], h = beetleToWorld(g.S.beetle, ...g.content.balance.avatar.out);
  const x = h.x + (h.x > 0 ? -1 : 1) * Math.min(dist, 10), z = h.z + Math.sqrt(Math.max(0, dist * dist - 100));
  Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, speed: 0 });
  return p;
}
const own = (g, town) => { g.S.prog.town = { ...g.S.prog.town, ...town }; };
// ticks until an event of this type comes (or a limit)
function until(g, type, secs = 30) { for (let i = 0; i < g.secs(secs); i++) { const e = g.run(1).find(o => o.type === type); if (e) return { e, t: i / g.secs(1) }; } return null; }

test('without the Buddy basket the buddy stays at the Waiter', () => {
  const g = setup(), p = waiterOut(g);
  p.pack = [0, 1];
  g.run(g.secs(5));
  assert.equal(ferryOf(g.S, 'p1'), null);
  assert.deepEqual(p.pack, [0, 1]);
  assert.equal(ferryStats(g.S, g.world).on, false);
});

test('with the basket it flies a picking to the pantry and comes back', () => {
  const g = setup(), p = waiterOut(g);
  own(g, { ferry: 1 });
  const before = pantryCount(g.S);
  p.pack = [2];
  const out = until(g, 'ferryOut');
  assert.ok(out, 'it sets off'); assert.deepEqual(out.e.items, [2]);
  assert.ok(out.t < 0.2, 'one is a full load for the plain basket: off at once');
  assert.deepEqual(p.pack, [], 'out of the sling');
  assert.ok(ferryOf(g.S, 'p1'), 'away');
  const got = until(g, 'ferried');
  assert.ok(got); assert.deepEqual(got.e.items, [2]);
  assert.equal(pantryCount(g.S), before + 1); assert.equal(g.S.cafe.pantry[2] >= 1, true);
  assert.ok(until(g, 'ferryHome'), 'back at the Waiter');
  assert.equal(ferryOf(g.S, 'p1'), null);
});

test('a full load goes at once; the Bigger basket carries more', () => {
  const g = setup(), p = waiterOut(g);
  own(g, { ferry: 1, ferryLoad: 2 });
  assert.equal(ferryStats(g.S, g.world).load, g.content.balance.ferry.load + 2);
  p.pack = [0, 1, 2, 3];
  const ev = g.run(1).find(e => e.type === 'ferryOut');
  assert.ok(ev, 'no waiting with a full load'); assert.equal(ev.n, 3);
  assert.deepEqual(p.pack, [3]);
  // a part load waits a moment for more
  const h = setup(), q = waiterOut(h); own(h, { ferry: 1, ferryLoad: 2 }); q.pack = [0];
  const out = until(h, 'ferryOut');
  assert.ok(out.t >= h.content.balance.ferry.wait - 0.1, `waited ${out.t}`);
});

test('Buddy wings make the trip quicker', () => {
  const trip = wings => { const g = setup(), p = waiterOut(g, 'p1', 24); own(g, { ferry: 1, ferrySpeed: wings }); p.pack = [0]; until(g, 'ferryOut'); return until(g, 'ferried', 60).t; };
  const slow = trip(0), fast = trip(3);
  assert.ok(fast < slow * 0.5, `${fast} vs ${slow}`);
});

test('it keeps up with a running Waiter and catches it', () => {
  const g = setup(), p = waiterOut(g);
  own(g, { ferry: 1 }); p.pack = [0];
  until(g, 'ferryOut'); until(g, 'ferried');
  g.cmd('avatar', { x: 0, z: 1 });   // run away from the hatch
  assert.ok(until(g, 'ferryHome', 20), 'catches up');
});

test('the Waiter going in lands what the buddy carries; no trip while the pantry is full', () => {
  const g = setup(), p = waiterOut(g);
  own(g, { ferry: 1 }); p.pack = [1];
  until(g, 'ferryOut');
  const before = pantryCount(g.S);
  Object.assign(p.av, beetleToWorld(g.S.beetle, ...g.content.balance.avatar.out));   // back by the hatch to climb in
  const ev = g.cmd('leave');
  assert.ok(ev.some(e => e.type === 'ferried'), 'lands on the shelves');
  assert.equal(pantryCount(g.S), before + 1); assert.equal(ferryOf(g.S, 'p1'), null);
  // full shelves: it stays put
  const h = setup(), q = waiterOut(h); own(h, { ferry: 1 });
  h.S.cafe.pantry[0] = h.S.cafe.stats.pantry; q.pack = [2, 2, 2, 2];
  h.run(h.secs(5));
  assert.equal(ferryOf(h.S, 'p1'), null); assert.equal(q.pack.length, 4);
});

test('shelves filling up while it flies: the rest comes back to the sling', () => {
  const g = setup(), p = waiterOut(g);
  own(g, { ferry: 1, ferryLoad: 1 }); p.pack = [1, 2];
  until(g, 'ferryOut', 2);
  g.S.cafe.pantry[0] = g.S.cafe.stats.pantry - pantryCount(g.S) + g.S.cafe.pantry[0] - 1;   // one place left
  const got = until(g, 'ferried');
  assert.equal(got.e.n, 1);
  assert.ok(until(g, 'ferryHome')); assert.equal(p.pack.length, 1);
});

test('town: the wings and the bigger basket need the basket first', () => {
  const g = setup({ phase: 'town', progress: { stage: 'beetle', evo: [], pebbles: 500 } });
  const shop = g.content.balance.town.shops.find(s => s.items.some(i => i.id === 'ferry')), k = g.content.balance.town.npcs.find(n => n.id === shop.keeper);
  g.run(1);
  const p = g.S.players.p1, keeper = g.S.town.npcs.find(n => n.id === k.id); Object.assign(p.tw, { x: keeper.x, z: keeper.z - 1.5 });
  assert.ok(types(g.cmd('buy', { item: 'ferrySpeed' })).includes('needsFirst'));
  assert.ok(types(g.cmd('buy', { item: 'ferry' })).includes('bought'));
  assert.ok(types(g.cmd('buy', { item: 'ferrySpeed' })).includes('bought'));
  assert.equal(g.S.prog.town.ferrySpeed, 1);
});

test('dev: a tester can switch the ferry on, or to every level, without pebbles', () => {
  const g = setup(), p = waiterOut(g);
  g.cmd('devFerry', { lv: 2 });
  const st = ferryStats(g.S, g.world), F = g.content.balance.ferry;
  assert.ok(st.on); assert.ok(st.speed > F.speed * 2); assert.equal(st.load, F.load + 4);
  p.pack = [0, 1, 2, 3, 0];
  assert.ok(g.run(1).some(e => e.type === 'ferryOut'));
  g.cmd('devFerry', { lv: 0 }); assert.equal(ferryStats(g.S, g.world).on, false);
});
