// The practice lobby online (worker/room-core.js, src/sim/lobby.js): potioncooks.com asks the family cafe for the lobby,
// everyone on the start pad starts the run, and practice never changes the family's save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore } from '../../worker/room-core.js';
import { CONTENT } from '../../src/content/index.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)) }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const P = CONTENT.balance.lobby.pads.start;

test('the lobby opens on request, its start pad starts the run, and practice is never saved', () => {
  const saves = [];
  const room = new RoomCore({ seed: 3, save: { v: 3, stage: 'larva', evo: ['stride'], pebbles: 5 }, onSave: s => saves.push(s) }), a = conn(), b = conn();
  room.join(a); room.join(b);
  msg(room, a, { t: 'lobby' });
  assert.equal(room.S.phase, 'play'); assert.ok(room.S.lobby);
  assert.deepEqual(room.S.prog.evo, ['stride'], 'the family practises with its own cafe');
  assert.ok(a.last('s').ev.some(e => e.type === 'roomStart' && e.lobby));
  msg(room, b, { t: 'lobby' }); assert.ok(room.S.lobby, 'asking again changes nothing');
  msg(room, a, { t: 'start' }); assert.ok(room.S.lobby, "Play from /play/ doesn't skip the lobby");
  // practice switches: nothing reaches the save
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'practice', evo: 'shelves', on: true }, { type: 'practice', stage: 'beetle' }] }); steps(room, 1);
  assert.ok(room.S.prog.evo.includes('shelves')); assert.equal(room.S.prog.stage, 'beetle');
  assert.equal(saves.length, 0);
  // both out of the hatch and onto the pad: the countdown, then the run, from the family's save as it was
  for (const [c, n] of [[a, 2], [b, 1]]) msg(room, c, { t: 'cmd', n, c: [{ type: 'enter', station: 'exit' }] });
  steps(room, 1);
  for (const p of Object.values(room.S.players)) Object.assign(p.av, { x: P.x, z: P.z, vx: 0, vz: 0 });
  steps(room, 30 * (CONTENT.balance.lobby.count + 0.5));
  assert.equal(room.S.lobby, null, 'a real run'); assert.equal(room.S.phase, 'play');
  assert.deepEqual(room.S.prog.evo, ['stride'], 'the practice switches are gone'); assert.equal(room.S.prog.stage, 'larva');
  assert.deepEqual(Object.keys(room.S.players).sort(), ['p1', 'p2']);
  assert.ok(a.got.some(m => m.t === 's' && m.ev.some(e => e.type === 'lobbyGo')), 'everyone heard the go');
  msg(room, a, { t: 'lobby' }); assert.equal(room.S.lobby, null, 'no lobby while a run is on');
  assert.equal(saves.length, 0);
});

test('a save that arrives after the lobby opened is the one it practises with', () => {
  const room = new RoomCore({ seed: 4 }), a = conn();
  room.join(a); msg(room, a, { t: 'lobby' });
  room.useSave({ v: 3, stage: 'beetle', evo: ['bigsac'] });
  assert.equal(room.S.prog.stage, 'beetle'); assert.deepEqual(room.S.prog.evo, ['bigsac']); assert.ok(room.S.lobby);
});

test("a tester's reset in the lobby does reach the family's save (Moss 2026-12-18)", () => {
  const saves = [];
  const room = new RoomCore({ seed: 3, save: { v: 3, stage: 'beetle', evo: ['stride', 'bigsac'], pebbles: 5 }, onSave: s => saves.push(s) }), a = conn();
  room.join(a);
  msg(room, a, { t: 'lobby' }); assert.ok(room.S.lobby);
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'devReset' }] }); steps(room, 1);
  assert.equal(saves.length, 1);
  assert.equal(saves[0].stage, 'larva'); assert.deepEqual(saves[0].evo, []); assert.equal(saves[0].pebbles, 5);
  assert.equal(room.S.prog.stage, 'larva');
});
