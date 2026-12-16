// Watchers (spectators, src/game/watch.js): grandparents following the family cafe. They get the same state as the
// players, take no spirit and no player slot, and nothing they send changes the game.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, MAX_PLAYERS, MAX_WATCHERS, SILENT_TICKS } from '../../worker/room-core.js';
import worker from '../../worker/routes.js';

const conn = () => { const c = { got: [], closed: null, send: m => c.got.push(JSON.parse(m)), close: (code, why) => { c.closed = { code, why }; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };

test('a watcher sees the cafe but has no spirit, and its commands do nothing', () => {
  const room = new RoomCore({ seed: 7 }), a = conn(), w = conn();
  room.join(a, 'abcdef0123456789');
  assert.equal(room.watch(w), true);
  const hello = w.last('hello');
  assert.equal(hello.pid, null); assert.equal(hello.watch, true); assert.ok(hello.S.players.p1);
  assert.equal(room.size, 1, 'watchers are not players'); assert.ok(room.has(w));
  assert.deepEqual(Object.keys(room.S.players), ['p1']);

  msg(room, w, { t: 'start' });
  msg(room, w, { t: 'cmd', n: 1, c: [{ type: 'enter', station: 'steer' }] });
  steps(room, 3);
  assert.equal(room.S.phase, 'title', 'a watcher cannot start a run');
  msg(room, a, { t: 'start' }); steps(room, 3);
  msg(room, w, { t: 'cmd', n: 2, c: [{ type: 'enter', station: 'steer' }] }); steps(room, 3);
  assert.equal(room.S.players.p1.mode, 'deck');
  assert.ok(!Object.values(room.S.players).some(p => p.mode === 'steer'));

  // the watcher gets every state message, and players see how many are watching
  const s = w.last('s'); assert.equal(s.S.phase, 'play'); assert.equal(s.w, 1); assert.equal(a.last('s').w, 1);
  assert.ok(a.got.filter(m => m.t === 's').flatMap(m => m.ev).some(e => e.type === 'watching' && e.n === 1));
  msg(room, w, { t: 'ping', n: 3 }); assert.equal(w.last('pong').n, 3);

  room.leave(w); steps(room, 3);
  assert.equal(a.last('s').w, 0); assert.ok(!room.has(w)); assert.equal(room.size, 1);
});

test('watchers do not take player slots, and have a cap of their own', () => {
  const room = new RoomCore({ seed: 8 }), ws = Array.from({ length: MAX_WATCHERS }, conn);
  for (const w of ws) assert.equal(room.watch(w), true);
  const extra = conn(); assert.equal(room.watch(extra), false);
  assert.deepEqual(extra.last('full'), { t: 'full', max: MAX_WATCHERS, watch: true });
  const players = Array.from({ length: MAX_PLAYERS }, conn);
  players.forEach((p, i) => assert.equal(room.join(p, null), 'p' + (i + 1)));
  assert.equal(room.size, MAX_PLAYERS);
  // a player connection can't also watch, and a watcher can't later join as a player through watch()
  assert.equal(room.watch(players[0]), false);
});

test('a watcher that goes silent is dropped', () => {
  const room = new RoomCore({ seed: 9 }), a = conn(), w = conn();
  room.join(a, null); room.watch(w);
  steps(room, SILENT_TICKS + 40);
  assert.ok(!room.has(w)); assert.deepEqual(w.closed, { code: 4002, why: 'silent' });
});

// /watch/ID/ws reaches the room whose Durable Object id is ID (a watch link from another network)
test('watch links reach the room by its id; bad ids are 404', async () => {
  const calls = [], env = { ASSETS: { fetch: async () => new Response('') }, ROOMS: {
    idFromString: s => { if (!s.startsWith('a')) throw new TypeError('Invalid Durable Object ID'); return { id: s }; },
    get: id => ({ fetch: async req => { calls.push([id.id, new URL(req.url).searchParams.get('key')]); return new Response('room'); } }),
    getByName: () => { throw new Error('not by name'); } } };
  const ws = path => new Request('https://potioncooks.com' + path, { headers: { Upgrade: 'websocket' } });
  const id = 'a'.repeat(64);
  assert.equal(await (await worker.fetch(ws(`/watch/${id}/ws?key=k123456789012`), env)).text(), 'room');
  assert.deepEqual(calls, [[id, 'k123456789012']]);
  assert.equal((await worker.fetch(ws(`/watch/${'b'.repeat(64)}/ws`), env)).status, 404);
  await worker.fetch(ws('/watch/abc/ws'), env); assert.equal(calls.length, 1, 'not a room id: never reaches a room');
  assert.equal((await worker.fetch(new Request(`https://potioncooks.com/watch/${id}/ws`), env)).status, 426);
});
