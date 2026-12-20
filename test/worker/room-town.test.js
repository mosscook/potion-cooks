// The online room and the town (worker/room-core.js, src/sim/town.js): from the end card into town together,
// the pebbles shared out, purchases kept in the family's save, and everyone boarding to set off on the next run.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore } from '../../worker/room-core.js';
import { townSpots } from '../../src/sim/index.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)) }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };

test('into town from the end card, shop, then everyone boards and the next run starts', () => {
  const saves = [];
  const room = new RoomCore({ seed: 5, save: { v: 3, stage: 'beetle', pebbles: 40 }, onSave: s => saves.push(s) }), a = conn(), b = conn();
  room.join(a); room.join(b);
  msg(room, a, { t: 'town' }); assert.equal(room.S.phase, 'title', 'only from the end of a run');
  msg(room, a, { t: 'start' }); room.S.phase = 'won'; room.save.at = 'hollow';   // (as a won run on the Hollow Road leaves it: sim/progress.js)
  msg(room, b, { t: 'town' });
  assert.equal(room.S.phase, 'town'); assert.ok(a.last('s').ev.some(e => e.type === 'roomTown'));
  msg(room, a, { t: 'start' }); assert.equal(room.S.phase, 'town', "start doesn't skip the town");
  steps(room, 1);
  // p1 walks up to the weaver's stall and buys a bigger pack
  const st = townSpots(room.world).shops.weaver.stall;
  Object.assign(room.S.players.p1.tw, { x: st.x + Math.sin(st.h) * 1.5, z: st.z + Math.cos(st.h) * 1.5 });
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'buy', item: 'pack' }] }); steps(room, 1);
  // the family's 40 pebbles were shared out as the visit began (20 each: src/sim/purses.js); p1 paid from their own
  assert.deepEqual(saves.at(-1).purses, { p1: 8, p2: 20 }); assert.equal(saves.at(-1).pebbles, 0); assert.deepEqual(saves.at(-1).town, { pack: 1 });
  msg(room, a, { t: 'cmd', n: 2, c: [{ type: 'board', on: true }] }); steps(room, 1);
  assert.equal(room.S.phase, 'town', 'p2 is still walking about');
  msg(room, b, { t: 'cmd', n: 1, c: [{ type: 'board', on: true }] }); steps(room, 1);
  assert.equal(room.S.phase, 'play'); assert.ok(a.last('s').ev.some(e => e.type === 'roomStart'));
  assert.equal(room.S.cafe.stats.pack, room.world.content.balance.forage.pack + 2, 'the new run has the bigger pack');
});

// A watcher's kite doesn't come into town: it lands (the watcher just watches) and goes up again on the next run,
// and the family sets off without waiting for it.
test("a watcher's kite lands for the town and the family sets off without it", () => {
  const room = new RoomCore({ seed: 6, save: { v: 3, stage: 'beetle', pebbles: 0 } }), a = conn(), w = conn();
  room.join(a); room.watch(w);
  msg(room, a, { t: 'start' }); steps(room, 2);
  msg(room, w, { t: 'kite', on: true }); assert.ok(room.S.players.w1);
  room.S.phase = 'won'; room.save.at = 'hollow'; msg(room, a, { t: 'town' });
  assert.equal(room.S.phase, 'town'); assert.equal(room.kites.size, 0); assert.ok(!room.S.players.w1);
  assert.equal(w.last('hello').pid, null, 'the watcher is told its kite is down');
  msg(room, w, { t: 'kite', on: true }); assert.equal(room.kites.size, 0, 'no kites in town');
  steps(room, 1);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'board', on: true }] }); steps(room, 1);
  assert.equal(room.S.phase, 'play');
  msg(room, w, { t: 'kite', on: true }); assert.equal(room.S.players.w1?.mode, 'kite', 'up again on the next run');
});
