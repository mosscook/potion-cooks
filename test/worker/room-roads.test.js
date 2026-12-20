// The online room travelling between towns (worker/room-core.js, sim/travel.js): the room plays one road at a time,
// switches worlds as the family goes into town, picks a road at the signpost and sets off down it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore } from '../../worker/room-core.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)) }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const key = room => room.world.route.key ?? room.world.route.id;

test('from Mushroom Hollow down the Mistfen to Dewmere, and back down the road picked at its signpost', () => {
  const saves = [];
  const room = new RoomCore({ seed: 5, save: { v: 3, stage: 'beetle', at: 'hollow' }, onSave: s => saves.push(s) }), a = conn();
  room.join(a);
  msg(room, a, { t: 'start' });
  assert.equal(room.S.phase, 'play'); assert.equal(room.S.route, 'mistfen', 'Play heads on down the onward road');
  assert.equal(key(room), 'mistfen'); assert.ok(room.S.wisps?.length, "the Mistfen's world");
  room.S.phase = 'won'; room.save.at = 'dewmere';   // (as a won run on the Mistfen leaves it: sim/progress.js)
  msg(room, a, { t: 'town' });
  assert.equal(room.S.phase, 'town'); assert.equal(room.world.content.balance.town.id, 'dewmere');
  assert.deepEqual(room.S.travel, { dest: 'mistfen:back' });
  steps(room, 1);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'board', on: true }] }); steps(room, 2);
  assert.equal(room.S.phase, 'play'); assert.equal(room.S.route, 'mistfen:back');
  assert.equal(room.world.route.to, 'hollow');
});

test('in Mushroom Hollow the signpost can send the cafe back to the Lantern Glade', () => {
  const room = new RoomCore({ seed: 6, save: { v: 3, stage: 'beetle', at: 'hollow' } }), a = conn();
  room.join(a);
  msg(room, a, { t: 'start' }); room.S.phase = 'won';
  msg(room, a, { t: 'town' }); steps(room, 1);
  assert.equal(room.S.phase, 'town'); assert.equal(room.world.content.balance.town.id, 'hollow');
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'road', to: 'hollow-run:back' }, { type: 'board', on: true }] }); steps(room, 2);
  assert.equal(room.S.route, 'hollow-run:back');
  room.S.phase = 'won'; room.save.at = 'glade';
  msg(room, a, { t: 'town' });
  assert.equal(room.S.phase, 'play'); assert.ok(room.S.lobby, 'the first town is the practice lobby');
});

test('a lost run tries the same road again; goto jumps a tester anywhere', () => {
  const room = new RoomCore({ seed: 7, save: { v: 3, stage: 'beetle', at: 'hollow' } }), a = conn();
  room.join(a);
  msg(room, a, { t: 'goto', road: 'mistfen:back' });
  assert.equal(room.S.route, 'mistfen:back'); assert.equal(room.S.phase, 'play');
  room.S.phase = 'lost'; msg(room, a, { t: 'start' });
  assert.equal(room.S.route, 'mistfen:back', 'the same road');
  msg(room, a, { t: 'goto', place: 'dewmere' });
  assert.equal(room.save.at, 'dewmere'); assert.equal(room.S.phase, 'town'); assert.equal(room.world.content.balance.town.id, 'dewmere');
  msg(room, a, { t: 'goto', road: 'atlantis' }); assert.equal(room.S.phase, 'town', 'no such road');
  msg(room, a, { t: 'goto', place: 'glade' });
  assert.equal(room.S.phase, 'play'); assert.ok(room.S.lobby); assert.equal(room.S.route, 'hollow-run');
});
