// The online room (worker/room-core.js) with fake connections: who joins, whose commands count, what everyone hears.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, MAX_PLAYERS, SEND_EVERY } from '../../worker/room-core.js';
import { encodeStyle, STYLE_DEFAULT } from '../../src/content/spirit-style.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)) }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };

test('players get the lowest free id and the whole state', () => {
  const room = new RoomCore({ seed: 3 }), a = conn(), b = conn();
  assert.equal(room.join(a), 'p1'); assert.equal(room.join(b), 'p2');
  const hello = b.last('hello');
  assert.equal(hello.pid, 'p2'); assert.equal(hello.max, MAX_PLAYERS);
  assert.deepEqual(Object.keys(hello.S.players), ['p1', 'p2']);
  room.leave(a);
  assert.equal(room.join(conn()), 'p1');
});

test(`a room takes ${MAX_PLAYERS} players and turns the next one away`, () => {
  const room = new RoomCore();
  for (let i = 0; i < MAX_PLAYERS; i++) assert.ok(room.join(conn()));
  const extra = conn();
  assert.equal(room.join(extra), null);
  assert.equal(extra.last('full').max, MAX_PLAYERS);
  assert.equal(room.size, MAX_PLAYERS);
});

test('start runs a new game for everyone in the room', () => {
  const room = new RoomCore(), a = conn(), b = conn();
  room.join(a); room.join(b);
  assert.equal(room.S.phase, 'title');
  msg(room, b, { t: 'start' });
  assert.equal(room.S.phase, 'play');
  assert.deepEqual(Object.keys(room.S.players).sort(), ['p1', 'p2']);
  const s = a.last('s');
  assert.equal(s.S.phase, 'play'); assert.ok(s.ev.some(e => e.type === 'roomStart'));
  // a second start mid-run is ignored
  const time = room.S.time; steps(room, 3); msg(room, a, { t: 'start' }); assert.ok(room.S.time > time);
});

test("commands act for the sender, whatever pid they claim", () => {
  const room = new RoomCore(), a = conn(), b = conn();
  room.join(a); room.join(b); msg(room, a, { t: 'start' });
  msg(room, b, { t: 'cmd', c: [{ type: 'enter', station: 'brew', pid: 'p1' }] });
  steps(room, 1);
  assert.equal(room.S.players.p2.mode, 'brew');
  assert.equal(room.S.players.p1.mode, 'deck');
  // a station takes one worker: p1 can't take brew too
  msg(room, a, { t: 'cmd', c: { type: 'enter', station: 'brew' } });
  steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'deck');
});

test('junk messages and unknown commands are ignored', () => {
  const room = new RoomCore(), a = conn();
  room.join(a); msg(room, a, { t: 'start' });
  const before = JSON.stringify(room.S.players);
  room.message(a, 'not json'); room.message(a, '{"t":"cmd","c":[{"type":"teleport","x":9}]}');
  msg(room, a, { t: 'cmd', c: [null, 5, { type: 'constructor' }, { type: '__proto__' }] });
  room.message(a, 'x'.repeat(20000));
  room.message(conn(), JSON.stringify({ t: 'start' }));   // not in the room
  steps(room, 1);
  assert.equal(JSON.stringify(room.S.players), before);
});

test(`state goes out every ${SEND_EVERY} ticks with the events since the last one`, () => {
  const room = new RoomCore(), a = conn(), b = conn();
  room.join(a); room.join(b); msg(room, a, { t: 'start' });
  a.got.length = 0; b.got.length = 0;
  steps(room, SEND_EVERY * 4);
  assert.equal(a.got.filter(m => m.t === 's').length, 4);
  assert.deepEqual(a.got.at(-1), b.got.at(-1));
  assert.equal(a.last('s').S.tick, room.S.tick);
  const evs = a.got.flatMap(m => m.ev || []);
  assert.ok(!evs.some(e => e.type === 'joined'), 'join events were sent once, not again');
});

test('a player who leaves leaves their station empty', () => {
  const room = new RoomCore(), a = conn(), b = conn();
  room.join(a); room.join(b); msg(room, a, { t: 'start' });
  msg(room, b, { t: 'cmd', c: [{ type: 'enter', station: 'counter' }] }); steps(room, 1);
  assert.equal(room.S.players.p2.mode, 'counter');
  const bots = { ...room.S.cafe.bots };
  room.leave(b); steps(room, SEND_EVERY);
  assert.equal(room.S.players.p2, undefined);
  assert.deepEqual(room.S.cafe.bots, bots, 'no bot switched on');
  const left = a.got.flatMap(m => m.ev || []).find(e => e.type === 'left');
  assert.deepEqual(left, { type: 'left', pid: 'p2', station: 'counter', players: 1 });
  // now p1 can take the counter
  msg(room, a, { t: 'cmd', c: [{ type: 'enter', station: 'counter' }] }); steps(room, 1);
  assert.equal(room.S.players.p1.mode, 'counter');
});

test('a full run of messages stays small enough for home Wi-Fi', () => {
  const room = new RoomCore({ seed: 7 }), a = conn();
  room.join(a); msg(room, a, { t: 'start' });
  for (let i = 0; i < 5; i++) room.join(conn());
  steps(room, 30 * 60);   // a minute of play
  const sizes = a.got.filter(m => m.t === 's').map(m => JSON.stringify(m).length);
  const max = Math.max(...sizes);
  assert.ok(max < 24000, `largest state message ${max} bytes`);
});

test("everyone sees each spirit's own look and name, and they last into the next run", () => {
  const room = new RoomCore(), a = conn(), b = conn(); room.join(a); room.join(b);
  const code = encodeStyle({ ...STYLE_DEFAULT, hair: 'ponytail', color: 0x5cc8ff });
  msg(room, a, { t: 'cmd', c: [{ type: 'look', code }, { type: 'name', name: 'Fern' }] }); steps(room, SEND_EVERY);
  assert.equal(b.last('s').S.players.p1.look, code); assert.equal(b.last('s').S.players.p2.look, undefined);
  assert.equal(b.last('s').S.players.p1.name, 'Fern');
  msg(room, b, { t: 'start' });
  assert.equal(a.last('s').S.players.p1.look, code); assert.equal(a.last('s').S.players.p1.name, 'Fern');
});

test('the family save: runs start from it, a molt or the end of a run folds back in and goes to onSave', () => {
  const saved = [];
  const room = new RoomCore({ seed: 4, save: { v: 3, evo: ['bigsac'], pebbles: 12 }, onSave: s => saved.push(s) }), a = conn();
  room.join(a);
  assert.deepEqual(room.S.prog.evo, ['bigsac'], 'the title card shows the save');
  room.useSave({ v: 3, evo: ['bigsac', 'stride'], pebbles: 20, junk: 1 });
  assert.deepEqual(room.S.prog.evo, ['bigsac', 'stride']); assert.equal(room.S.prog.pebbles, 20);
  msg(room, a, { t: 'start' });
  assert.equal(room.S.cafe.max, 70 + 25, 'the run starts from the save (a new family: the larva\'s sac, bigger)');
  room.S.prog.got = 9; room.S.beetle.z = room.world.route.town.z + 1;
  steps(room, 1);
  assert.equal(room.S.phase, 'won');
  assert.equal(saved.length, 1);
  // the family's 20 and the run's, all into the one player's purse (src/sim/purses.js)
  assert.deepEqual(saved[0].purses, { p1: 20 + 9 + Math.floor(room.S.cafe.glow / 10) }); assert.equal(saved[0].pebbles, 0); assert.equal(saved[0].won, 1);
  assert.deepEqual(room.save, saved[0]);
});
