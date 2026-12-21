// Each player's own pebbles online (src/sim/purses.js, worker/room-core.js): a purse follows the device (its TOKEN)
// from run to run, whichever player id it gets, and the state everyone receives never carries a TOKEN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, whoFromToken } from '../../worker/room-core.js';
import { townSpots, purseOf } from '../../src/sim/index.js';

const conn = () => { const c = { got: [], closed: null, send: m => c.got.push(JSON.parse(m)), close: (code, why) => { c.closed = { code, why }; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const MUM = 'mumsipad0123456789', KID = 'kidsipad9876543210', GRAN = 'granipad5555555555';
// the run ends now, won, having earned `got` pebbles (and no Glow to spare)
function win(room, got) { room.S.prog.got = got; room.S.cafe.glow = 0.5; room.S.beetle.z = room.world.route.town.z + 1; steps(room, 1); assert.equal(room.S.phase, 'won'); }

test('whoFromToken: the same for the same device, different for another, and never the token itself', () => {
  assert.equal(whoFromToken(MUM), whoFromToken(MUM));
  assert.notEqual(whoFromToken(MUM), whoFromToken(KID));
  assert.match(whoFromToken(MUM), /^t[a-z0-9]+$/); assert.ok(!whoFromToken(MUM).includes(MUM.slice(0, 6)));
  assert.equal(whoFromToken(null), null); assert.equal(whoFromToken('short'), null);
});

test("the run's pebbles go into each device's purse, and stay with it whatever player id it gets next time", () => {
  const saves = [];
  const room = new RoomCore({ seed: 8, save: { v: 3, stage: 'beetle' }, onSave: s => saves.push(s) }), a = conn(), b = conn();
  room.join(a, MUM); room.join(b, KID);
  assert.equal(room.S.players.p1.who, whoFromToken(MUM)); assert.equal(room.S.players.p2.who, whoFromToken(KID));
  msg(room, a, { t: 'start' }); steps(room, 1);
  win(room, 21);
  const mum = whoFromToken(MUM), kid = whoFromToken(KID);
  assert.deepEqual(saves.at(-1).purses, { [mum]: 10, [kid]: 10 }); assert.equal(saves.at(-1).pebbles, 1);
  const sent = JSON.stringify(a.got.concat(b.got));
  assert.ok(!sent.includes(MUM) && !sent.includes(KID), 'no TOKEN in anything the room sends');

  // next evening the kid's iPad connects first (now p1), Gran joins too, and they all go into town
  const room2 = new RoomCore({ seed: 9, save: saves.at(-1), onSave: s => saves.push(s) }), k = conn(), m = conn(), g = conn();
  room2.join(k, KID); room2.join(m, MUM); room2.join(g, GRAN);
  msg(room2, k, { t: 'start' }); room2.S.phase = 'won'; room2.save.at = 'hollow';
  msg(room2, k, { t: 'town' }); assert.equal(room2.S.phase, 'town'); steps(room2, 1);
  assert.equal(purseOf(room2.S.prog, room2.S.players.p1), 10, "the kid's purse, as p1 now");
  assert.equal(purseOf(room2.S.prog, room2.S.players.p3), 0, 'Gran is new: nothing yet');
  // the kid buys a bigger pack (12) with 10: not enough; mum (p2) can
  const st = townSpots(room2.world).shops.weaver.stall, there = { x: st.x + Math.sin(st.h) * 1.5, z: st.z + Math.cos(st.h) * 1.5 };
  Object.assign(room2.S.players.p1.tw, there); Object.assign(room2.S.players.p2.tw, there);
  msg(room2, k, { t: 'cmd', n: 1, c: [{ type: 'buy', item: 'pack' }] }); steps(room2, 1);
  assert.equal(room2.S.prog.town?.pack, undefined);
  room2.S.prog.purses[mum] = 15;
  msg(room2, m, { t: 'cmd', n: 1, c: [{ type: 'buy', item: 'pack' }] }); steps(room2, 1);
  assert.equal(room2.S.prog.town.pack, 1); assert.equal(saves.at(-1).purses[mum], 3); assert.equal(saves.at(-1).purses[kid], 10);
});

test('a reconnecting page keeps its purse: the same TOKEN, the same who', () => {
  const room = new RoomCore({ seed: 3, save: { v: 3, stage: 'beetle' } }), a = conn();
  room.join(a, MUM); msg(room, a, { t: 'start' }); steps(room, 2);
  const again = conn(); assert.equal(room.join(again, MUM), 'p1');
  assert.equal(room.S.players.p1.who, whoFromToken(MUM));
  const c = conn(); room.join(c); assert.equal(room.S.players.p2.who, undefined, 'no TOKEN: known by player id (sim/purses.js whoOf)');
});
