// A page that comes back on a new socket while the room still holds its old one (Moss, 2026-12-16: "I reappeared
// as a copy of my character and the old one was still stuck in a station with my name"): the page's TOKEN lets the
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
