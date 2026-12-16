// The Map station: fog of visitation (the beetle and scouting Beasts uncover it) and navigation markers for the steerer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { mapGrid, isSeen, seenShare, beetleToWorld } from '../../src/sim/index.js';

test('map: the fog grid fits the route and starts uncovered only around the beetle', () => {
  const { world, S, run } = setup();
  const G = mapGrid(world);
  assert.ok(G.cols <= 31 && G.rows * G.cell >= world.route.length, 'one number per row covers the whole route');
  assert.equal(S.map.seen.length, G.rows);
  assert.equal(seenShare(S, world), 0);
  run(1);
  const B = S.beetle;
  assert.ok(isSeen(S, world, B.x, B.z), 'under the beetle');
  assert.ok(!isSeen(S, world, B.x, B.z + 40), 'far ahead is still fog');
  assert.ok(!isSeen(S, world, 0, world.route.town.z), 'the town is fog until someone gets there');
  assert.ok(seenShare(S, world) > 0 && seenShare(S, world) < 0.05);
  // the state still survives JSON (the room sends it)
  assert.deepEqual(JSON.parse(JSON.stringify(S.map)), S.map);
});

test('map: the beetle uncovers the way it walks', () => {
  const { world, S, run, cmd, secs } = setup();
  cmd('enter', { station: 'steer' }); cmd('stick', { x: 0, y: -1 });
  const z0 = S.beetle.z; run(secs(12));
  assert.ok(S.beetle.z > z0 + 15, 'the beetle walked');
  assert.ok(isSeen(S, world, S.beetle.x, (z0 + S.beetle.z) / 2), 'the ground it walked over is uncovered');
});

test('map: a Beast out scouting uncovers a wide circle; a Waiter does not', () => {
  const { world, S, run, cmd } = setup({ players: ['p1', 'p2'] });
  run(1);
  const far = { x: 6, z: S.beetle.z + 45 };
  assert.ok(!isSeen(S, world, far.x, far.z));
  cmd('avatarKind', { kind: 'waiter' }, 'p2'); cmd('enter', { station: 'exit' }, 'p2');
  Object.assign(S.players.p2.av, { x: far.x, z: far.z - 20, y: world.hgt(far.x, far.z - 20) });
  run(2);
  assert.ok(!isSeen(S, world, far.x, far.z - 20), 'the Waiter is no scout');
  cmd('avatarKind', { kind: 'beast' }, 'p1'); cmd('enter', { station: 'exit' }, 'p1');
  Object.assign(S.players.p1.av, { x: far.x, z: far.z, y: world.hgt(far.x, far.z) });
  run(2);
  assert.ok(isSeen(S, world, far.x, far.z), 'where the Beast stands');
  assert.ok(isSeen(S, world, far.x + 12, far.z), 'and well around it');
  assert.ok(!isSeen(S, world, far.x, far.z + 30), 'but not everywhere');
});

test('map: markers go only on visited ground, from the Map station, up to the limit', () => {
  const { world, S, run, cmd, events } = setup({ players: ['p1', 'p2'], over: { balance: { avatar: { leash: 500 } } } });
  run(1);
  const B = S.beetle, M = world.content.balance.map;
  cmd('mark', { x: B.x, z: B.z + 5 });
  assert.equal(S.map.marks.length, 0, 'not from the deck');
  cmd('enter', { station: 'map' });
  assert.equal(S.players.p1.mode, 'map');
  cmd('mark', { x: B.x, z: B.z + 60 });
  assert.equal(S.map.marks.length, 0, 'not in the fog');
  assert.ok(types(events).includes('markFog'));
  // a Beast scouts a strip ahead, and markers go along it
  cmd('avatarKind', { kind: 'beast' }, 'p2'); cmd('enter', { station: 'exit' }, 'p2');
  for (let z = B.z; z < B.z + 120; z += 10) { Object.assign(S.players.p2.av, { x: 0, z, y: world.hgt(0, z), vx: 0, vz: 0 }); run(1); }
  for (let k = 0; k < M.marks + 2; k++) cmd('mark', { x: (k % 2 ? 6 : -6), z: B.z + 20 + k * 12 });
  assert.equal(S.map.marks.length, M.marks, 'no more than the limit');
  assert.ok(types(events).includes('marksFull'));
  // a tap on a marker takes it away; the rest keep their order
  const second = S.map.marks[1], third = S.map.marks[2];
  cmd('mark', { x: second.x + 0.5, z: second.z - 0.5 });
  assert.equal(S.map.marks.length, M.marks - 1);
  assert.deepEqual(S.map.marks[1], third);
  cmd('unmark', { i: 0 });
  assert.equal(S.map.marks.length, M.marks - 2);
  assert.deepEqual(S.map.marks[0], third);
  cmd('unmark', { i: 99 });
  assert.equal(S.map.marks.length, M.marks - 2, 'a bad index changes nothing');
});

test('map: two players can plan at the table at once', () => {
  const { S, cmd } = setup({ players: ['p1', 'p2'] });
  cmd('enter', { station: 'map' }, 'p1'); cmd('enter', { station: 'map' }, 'p2');
  assert.equal(S.players.p1.mode, 'map'); assert.equal(S.players.p2.mode, 'map');
});

test('map: the beetle reaching the next marker clears it and the one after shows', () => {
  const { S, run, cmd, events, secs } = setup({ over: { balance: { map: { beetleSight: 14 } } } });
  run(1);
  const B = S.beetle;
  cmd('enter', { station: 'map' });
  // a marker set right next to the beetle is reached at once
  const a = beetleToWorld(B, 0, 0, 4); cmd('mark', { x: a.x, z: a.z });
  assert.ok(types(events).includes('markReached'));
  assert.equal(S.map.marks.length, 0);
  // two further on: only the first is reached when the beetle gets there
  const b = beetleToWorld(B, 0, 0, 7.5), c = beetleToWorld(B, 0, 0, 11); cmd('mark', { x: b.x, z: b.z }); cmd('mark', { x: c.x, z: c.z });
  assert.equal(S.map.marks.length, 2, 'not reached yet');
  const n = events.filter(e => e.type === 'markReached').length;
  const to = beetleToWorld(B, 0, 0, 2); Object.assign(B, { x: to.x, z: to.z }); run(1);
  assert.equal(events.filter(e => e.type === 'markReached').length, n + 1, 'one at a time');
  assert.deepEqual(S.map.marks[0], { x: +c.x.toFixed(2), z: +c.z.toFixed(2) });
  run(1);
  assert.equal(S.map.marks.length, 1, 'the next waits for the beetle');
  const on = beetleToWorld(B, 0, 0, 4); Object.assign(B, { x: on.x, z: on.z }); run(1);
  assert.equal(S.map.marks.length, 0, 'then it is reached too');
  // and nothing happens after the run ends
  S.phase = 'won'; const before = JSON.stringify(S.map); run(secs(1));
  assert.equal(JSON.stringify(S.map), before);
});

test('map: the deck start is off every pad', () => {
  const { world } = setup();
  const [x, z] = world.content.balance.deck.start, r = world.content.balance.deck.padRadius;
  for (const st of world.content.stations) assert.ok(Math.hypot(st.x - x, st.z - z) > r, st.id);
});
