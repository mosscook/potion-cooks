// The shared pause in the online room (sim/pause.js through worker/room-core.js): one iPad pauses the cafe for every
// iPad, another carries on, and the room keeps sending state while paused (so everyone sees the veil).
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, SEND_EVERY } from '../../worker/room-core.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)) }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };

test('anyone pauses the room for everyone, and anyone carries on', () => {
  const room = new RoomCore({ seed: 5 }), a = conn(), b = conn();
  room.join(a); room.join(b); msg(room, a, { t: 'start' });
  steps(room, 10);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'pause', on: true }] });
  steps(room, SEND_EVERY);
  const s = b.last('s');
  assert.equal(s.S.pause.on, true);
  assert.ok(s.ev.some(e => e.type === 'pause' && e.on && e.by === 'p1'), 'b hears who paused');
  const t = room.S.tick, glow = room.S.cafe.glow;
  steps(room, 90);
  assert.equal(room.S.tick, t, 'no ticks while paused');
  assert.equal(room.S.cafe.glow, glow);
  assert.equal(b.last('s').S.tick, t, 'state still goes out');
  // b's taps are dropped while paused; b carries on
  msg(room, b, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'steer' }, { type: 'pause', on: false }] });
  steps(room, SEND_EVERY);
  assert.equal(room.S.pause.on, false);
  assert.equal(room.S.players.p2.mode, 'deck');
  assert.ok(room.S.tick > t);
  assert.ok(a.last('s').ev.some(e => e.type === 'pause' && !e.on && e.by === 'p2'));
});
