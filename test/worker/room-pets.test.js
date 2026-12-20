// Pets online (worker/room-core.js, src/sim/pets.js): each spirit's pet is the room's to share, like its look and
// name: everyone sees it, it comes along into the next run and into town, and a page that drops and comes back
// gets it back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, SEND_EVERY } from '../../worker/room-core.js';

const conn = () => { const c = { got: [], closed: null, send: m => c.got.push(JSON.parse(m)), close: (code, why) => { c.closed = { code, why }; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const SAVE = { v: 3, stage: 'beetle', pebbles: 10, town: { firefly: 1, snailing: 1 } };

test("everyone sees each spirit's pet, and it comes along into the next run and into town", () => {
  const room = new RoomCore({ seed: 3, save: SAVE }), a = conn(), b = conn(); room.join(a); room.join(b);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'pet', pet: 'firefly' }] });
  msg(room, b, { t: 'cmd', n: 1, c: [{ type: 'pet', pet: 'emberkin' }] });   // (the family doesn't own one)
  steps(room, SEND_EVERY);
  assert.equal(b.last('s').S.players.p1.pet, 'firefly'); assert.equal(b.last('s').S.players.p2.pet, undefined);
  msg(room, b, { t: 'start' }); steps(room, 1);
  assert.equal(room.S.phase, 'play'); assert.equal(a.last('s').S.players.p1.pet, 'firefly', 'into the run');
  room.S.phase = 'won'; room.save.at = 'hollow';
  msg(room, a, { t: 'town' }); assert.equal(room.S.phase, 'town');
  assert.equal(room.S.players.p1.pet, 'firefly', 'into town');
});

test('a page that drops and comes back in the same run gets its pet back', () => {
  const TOKEN = 'abcdef0123456789';
  const room = new RoomCore({ seed: 4, save: SAVE }), a = conn(), b = conn();
  room.join(a, TOKEN); room.join(b, 'zyxw9876543210qq');
  msg(room, a, { t: 'start' }); steps(room, 1);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'pet', pet: 'snailing' }] }); steps(room, 1);
  room.leave(a); assert.equal(room.S.players.p1, undefined);
  const again = conn(); assert.equal(room.join(again, TOKEN), 'p1');
  assert.equal(room.S.players.p1.pet, 'snailing');
});
