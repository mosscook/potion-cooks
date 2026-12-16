// A page that comes back on a new socket while the room still holds its old one (seen 2026-12-16: the player
// reappeared as a copy and the old spirit stayed stuck at a station with their name): the page's TOKEN lets the
// room hand it its own spirit back, and a socket that goes silent is dropped instead of staying forever.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, MAX_PLAYERS, SILENT_TICKS } from '../../worker/room-core.js';
import { TICK_HZ } from '../../src/sim/index.js';

const conn = () => { const c = { got: [], closed: null, send: m => c.got.push(JSON.parse(m)), close: (code, why) => { c.closed = { code, why }; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const TOKEN = 'abcdef0123456789', OTHER = 'zyxw9876543210qq';

test('a page that reconnects takes its own spirit back, station and all', () => {
  const room = new RoomCore({ seed: 4 }), old = conn(), b = conn();
  assert.equal(room.join(old, TOKEN), 'p1'); room.join(b, OTHER);
  msg(room, old, { t: 'start' });
  msg(room, old, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'steer' }] }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'steer');

  // the old socket never closed on the room's side; the page opens a new one with the same token
  const again = conn();
  assert.equal(room.join(again, TOKEN), 'p1');
  assert.deepEqual(Object.keys(room.S.players).sort(), ['p1', 'p2'], 'no copy of the spirit');
  assert.equal(room.S.players.p1.mode, 'steer', 'still at its station');
  assert.equal(room.size, 2);
  assert.equal(again.last('hello').pid, 'p1');
  assert.deepEqual(old.closed, { code: 4001, why: 'replaced' });
  steps(room, 3);
  assert.ok(!room.events.some(e => e.type === 'joined' || e.type === 'left'));
  assert.equal(b.last('s').ev.filter(e => e.type === 'joined' || e.type === 'left').length, 0, 'nobody hears a join or leave');

  // only the new socket acts for p1 now; the old one can't sneak back in
  msg(room, old, { t: 'cmd', n: 2, c: [{ type: 'leave' }] }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'steer');
  assert.equal(room.join(old, TOKEN), null);
  msg(room, again, { t: 'cmd', n: 1, c: [{ type: 'leave' }] }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'deck');

  // the old socket's late close changes nothing
  room.leave(old);
  assert.ok(room.S.players.p1); assert.equal(room.size, 2);
});

test('a full room still lets a player back in to their own spirit', () => {
  const room = new RoomCore(), cs = Array.from({ length: MAX_PLAYERS }, conn);
  cs.forEach((c, i) => room.join(c, i === 2 ? TOKEN : null));
  assert.equal(room.join(conn(), OTHER), null);
  assert.equal(room.join(conn(), TOKEN), 'p3');
  assert.equal(Object.keys(room.S.players).length, MAX_PLAYERS);
});

test('without a token, or with a junk one, a connection is a new player as before', () => {
  const room = new RoomCore(), a = conn(), b = conn(), c = conn();
  assert.equal(room.join(a), 'p1'); assert.equal(room.join(b), 'p2');
  assert.equal(room.join(c, 'no'), 'p3');
  assert.equal(room.join(conn(), 'no'), 'p4');
});

test('a socket silent for 30 s is dropped; one that pings stays, and so does one without a token', () => {
  const room = new RoomCore(), quiet = conn(), chatty = conn(), legacy = conn();
  room.join(quiet, TOKEN); room.join(chatty, OTHER); room.join(legacy);
  assert.equal(SILENT_TICKS, 30 * TICK_HZ);
  for (let t = 0; t < SILENT_TICKS + 2 * TICK_HZ; t++) { if (t % (5 * TICK_HZ) === 0) msg(room, chatty, { t: 'ping', n: t }); room.step(); }
  assert.deepEqual(quiet.closed, { code: 4002, why: 'silent' });
  assert.equal(chatty.closed, null); assert.equal(legacy.closed, null);
  assert.deepEqual(Object.keys(room.S.players).sort(), ['p2', 'p3']);
  // the page notices, reconnects with its token and is a spirit again
  assert.equal(room.join(conn(), TOKEN), 'p1');
});

// ---- back after a drop: the room keeps the spot, and the returning page picks it or the ship
import { AWAY_TICKS } from '../../worker/room-core.js';
const playing = () => {
  const room = new RoomCore({ seed: 5 }), a = conn(), b = conn();
  room.join(a, TOKEN); room.join(b, OTHER); msg(room, a, { t: 'start' });
  return { room, a, b };
};

test('a player who dropped mid-run comes back with the same id, on the ship, asked where to go', () => {
  const { room, a, b } = playing();
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'brew' }] }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'brew');
  room.leave(a); steps(room, 3);
  assert.ok(!room.S.players.p1, 'the station is left empty while they are away');
  assert.equal(b.last('s').ev.find(e => e.type === 'left').station, 'brew');

  const back = conn();
  assert.equal(room.join(back, TOKEN), 'p1');
  const hello = back.last('hello');
  assert.deepEqual(hello.back, { mode: 'brew', kind: null });
  assert.equal(room.S.players.p1.mode, 'deck', 'waiting on the ship');
  msg(room, back, { t: 'back', spot: true }); steps(room, 3);
  assert.equal(room.S.players.p1.mode, 'brew', 'back at the brew station');
  assert.ok(b.last('s').ev.some(e => e.type === 'entered' && e.pid === 'p1' && e.again));
  // one answer only
  msg(room, back, { t: 'back', spot: false }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'brew');
});

test('picking the ship keeps you on the deck; a station someone took meanwhile leaves you beside it', () => {
  const { room, a, b } = playing();
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'steer' }] }); steps(room, 1);
  room.leave(a);
  let c = conn(); room.join(c, TOKEN);
  msg(room, c, { t: 'back', spot: false }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'deck');

  msg(room, c, { t: 'cmd', n: 2, c: [{ type: 'enter', station: 'steer' }] }); steps(room, 1);
  room.leave(c);
  msg(room, b, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'steer' }] }); steps(room, 1);
  c = conn(); room.join(c, TOKEN);
  msg(room, c, { t: 'back', spot: true }); steps(room, 1);
  assert.equal(room.S.players.p2.mode, 'steer', 'p2 keeps the station');
  assert.equal(room.S.players.p1.mode, 'deck');
  const st = room.world.content.stations.find(s => s.id === 'steer');
  assert.deepEqual([room.S.players.p1.ax, room.S.players.p1.az], [st.x, st.z], 'standing by it');
});

test('outside as an avatar: back to where it stood, or to the ship with the pack emptied into the pantry', () => {
  for (const spot of [true, false]) {
    const { room, a } = playing();
    msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'exit', kind: 'waiter' }] }); steps(room, 1);
    const p = room.S.players.p1; assert.equal(p.mode, 'exit');
    Object.assign(p.av, { x: p.av.x + 6, z: p.av.z + 9 }); p.pack = [0, 1];
    const where = { x: p.av.x, z: p.av.z };
    room.leave(a);
    const c = conn(); room.join(c, TOKEN);
    assert.deepEqual(c.last('hello').back, { mode: 'exit', kind: 'waiter' });
    msg(room, c, { t: 'back', spot }); steps(room, 1);
    const q = room.S.players.p1;
    if (spot) {
      assert.equal(q.mode, 'exit'); assert.equal(q.av.kind, 'waiter');
      assert.ok(Math.hypot(q.av.x - where.x, q.av.z - where.z) < 0.5, 'where it stood');
      assert.deepEqual(q.pack, [0, 1]);
    } else {
      assert.equal(q.mode, 'deck'); assert.equal(q.av, undefined);
      assert.deepEqual(q.pack, [], 'the pack went into the pantry');
      assert.equal(room.S.cafe.pantry[0] + room.S.cafe.pantry[1] >= 2, true);
    }
  }
});

test('the spot is kept for one run and up to 10 minutes of play; a page that comes back on the deck just stands where it was', () => {
  let { room, a } = playing();
  room.S.players.p1.ax = 1.5; room.S.players.p1.az = -2;
  room.leave(a);
  let c = conn(); room.join(c, TOKEN);
  assert.equal(c.last('hello').back, undefined, 'nothing to ask');
  assert.deepEqual([room.S.players.p1.ax, room.S.players.p1.az], [1.5, -2]);

  ({ room, a } = playing());
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'counter' }] }); steps(room, 1);
  room.leave(a); room.start();
  c = conn(); room.join(c, TOKEN);
  assert.equal(c.last('hello').back, undefined, 'a new run starts everyone on the ship');

  ({ room, a } = playing());
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'counter' }] }); steps(room, 1);
  room.leave(a); room.ticks += AWAY_TICKS + 1;
  c = conn(); room.join(c, TOKEN);
  assert.equal(c.last('hello').back, undefined, 'too long ago');
});

test('a quick reconnect that takes over a spirit at a station is asked too; the ship sends it home', () => {
  const { room, a } = playing();
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'counter' }] }); steps(room, 1);
  const c = conn(); room.join(c, TOKEN);
  assert.deepEqual(c.last('hello').back, { mode: 'counter', kind: null });
  assert.equal(room.S.players.p1.mode, 'counter', 'still there while it decides');
  msg(room, c, { t: 'back', spot: false }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'deck');
  assert.deepEqual([room.S.players.p1.ax, room.S.players.p1.az], room.world.content.balance.deck.start);
});

test("a new tab borrowing the device's token gets a dropped spirit back, but never takes one that is playing", () => {
  const { room, a } = playing();
  const tab = conn();
  assert.equal(room.join(tab, TOKEN, { fresh: true }), null);
  assert.deepEqual(tab.closed, { code: 4003, why: 'in use' });
  assert.equal(a.closed, null); assert.ok(room.S.players.p1);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'map' }] }); steps(room, 1);
  room.leave(a);
  const again = conn();
  assert.equal(room.join(again, TOKEN, { fresh: true }), 'p1');
  assert.deepEqual(again.last('hello').back, { mode: 'map', kind: null });
});
