// The run outlives the room: Cloudflare restarts a room whenever the game is updated, and until 2026-12-21 that ended the
// family's run and lost its pebbles. The room copies the run out as it goes (RoomCore snapshot), and a new room plays on
// from the copy (resume), with every page getting its own spirit back by its TOKEN.
import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomCore, RUN_SAVE_TICKS, RUN_KEEP_MS } from '../../worker/room-core.js';
import { tick } from '../../src/sim/index.js';

const conn = () => { const c = { got: [], send: m => c.got.push(JSON.parse(m)), close: (code, why) => { c.closed = { code, why }; } }; c.last = t => c.got.filter(m => m.t === t).at(-1); return c; };
const msg = (room, c, m) => room.message(c, JSON.stringify(m));
const steps = (room, n) => { for (let i = 0; i < n; i++) room.step(); };
const A = 'abcdef0123456789', B = 'zyxw9876543210qq';
// what the Durable Object's storage holds, written the way worker/room.js does
const storage = () => { const d = { save: undefined, run: undefined }; return { d, onSave: (save, run) => { d.save = structuredClone(save); d.run = run ?? undefined; }, onRun: run => { d.run = run ?? undefined; } }; };
const restart = (st, o = {}) => { const room = new RoomCore({ seed: 99, ...st, ...o }); room.useSave(st.d.save); const ok = room.resume(st.d.run); return { room, ok }; };
const playing = (o = {}) => {
  const st = storage(), room = new RoomCore({ seed: 5, save: { v: 3, stage: 'beetle', pebbles: 0 }, ...st, ...o }), a = conn(), b = conn();
  room.join(a, A); room.join(b, B); msg(room, a, { t: 'start' });
  return { st, room, a, b };
};

test('a restarted room plays on from the last copy, and each page gets its spirit and its spot back', () => {
  const { st, room, a, b } = playing();
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'name', name: 'Fern' }, { type: 'enter', station: 'steer' }] }); steps(room, 1);
  msg(room, a, { t: 'cmd', n: 2, c: [{ type: 'stick', x: 0, y: -1 }] }); steps(room, 20 * 30);
  room.S.prog.got = 17; steps(room, RUN_SAVE_TICKS);
  const z = st.d.run.S.beetle.z, name = room.S.players.p1.name; assert.ok(z > 10, 'the cafe walked');

  const { room: next, ok } = restart(st); assert.equal(ok, true);
  assert.equal(next.S.phase, 'play'); assert.equal(next.S.beetle.z, z); assert.equal(next.S.prog.got, 17, 'the run keeps its pebbles');
  assert.deepEqual(next.S.players, {}, 'nobody is here until their page is back');
  const b2 = conn(), a2 = conn();   // the pages come back in any order
  assert.equal(next.join(b2, B), 'p2'); assert.equal(next.join(a2, A), 'p1');
  assert.equal(next.S.players.p1.name, name);
  assert.deepEqual(a2.last('hello').back, { mode: 'steer', kind: null });
  msg(next, a2, { t: 'back', spot: true }); steps(next, 30);
  assert.equal(next.S.players.p1.mode, 'steer');
  assert.ok(next.S.tick > st.d.run.S.tick - 1 && next.S.phase === 'play');
  assert.ok(b.last('s'));
});

test('playing on from a copy is the same night: same state, tick for tick', () => {
  const { st, room } = playing(); steps(room, 40 * 30);
  const run = room.snapshot(), one = structuredClone(run.S), two = structuredClone(run.S);
  for (let i = 0; i < 600; i++) { tick(one, room.world, []); tick(two, room.world, []); }
  steps(room, 600);
  assert.deepEqual(one, two); assert.deepEqual(JSON.parse(JSON.stringify(room.S)), JSON.parse(JSON.stringify(one)));
  assert.ok(st.d.run);
});

test('the copy is never further behind than RUN_SAVE_TICKS, and the last one out leaves a fresh one', () => {
  const { st, room, a, b } = playing(); assert.ok(st.d.run, 'copied as the run starts');
  for (let i = 0; i < 400; i++) { room.step(); assert.ok(room.S.tick - st.d.run.S.tick <= RUN_SAVE_TICKS); }
  steps(room, 7); room.leave(a); room.leave(b);
  assert.equal(st.d.run.S.tick, room.S.tick);
  const { room: next, ok } = restart(st); assert.ok(ok);
  assert.equal(next.join(conn(), B), 'p2', 'one who had already dropped is remembered too');
});

test('pebbles are never paid twice: a run that ended leaves no copy, and a save mid-run goes with its run', () => {
  const { st, room, a } = playing({ save: { v: 3, stage: 'larva' } }); steps(room, 60);
  let pair = null; const was = room.onSave; room.onSave = (s, r) => { pair = [s, r]; was(s, r); };
  msg(room, a, { t: 'cmd', n: 1, c: [{ type: 'devStage' }] }); steps(room, 1);   // (a save in the middle of the run)
  assert.ok(pair, 'saved'); assert.equal(pair[1].S.tick, room.S.tick); assert.equal(pair[1].S.prog.stage, pair[0].stage);
  room.S.prog.got = 30; room.S.beetle.z = room.world.route.town.z + 1; steps(room, 1);
  assert.equal(room.S.phase, 'won'); assert.equal(pair[0].won, 1); assert.equal(pair[1], null); assert.equal(st.d.run, undefined);
  const { room: next, ok } = restart(st); assert.equal(ok, false); assert.equal(next.S.phase, 'title'); assert.deepEqual(next.save, st.d.save); assert.equal(next.save.won, 1);
  steps(room, RUN_SAVE_TICKS * 2); assert.equal(st.d.run, undefined, 'the end card writes no copy');
});

test('the lobby and the town are not kept, and starting one drops the last copy', () => {
  const st = storage(), room = new RoomCore({ seed: 2, ...st }), a = conn(); room.join(a, A);
  msg(room, a, { t: 'lobby' }); steps(room, RUN_SAVE_TICKS * 2); assert.equal(st.d.run, undefined);
  msg(room, a, { t: 'goto', road: room.S.route }); assert.ok(st.d.run);
  msg(room, a, { t: 'goto', place: 'hollow' }); assert.equal(st.d.run, undefined); assert.equal(st.d.save.at, 'hollow');
});

test('a copy that is old, from another version, or broken is left alone: the room opens as before', () => {
  let now = 1e12; const { st, room } = playing({ now: () => now }); steps(room, 60); const good = room.snapshot();
  const tryRun = (run, at = now) => { const r = new RoomCore({ seed: 1, now: () => at }); return [r.resume(run), r.S.phase]; };
  assert.deepEqual(tryRun(good), [true, 'play']);
  assert.deepEqual(tryRun(good, now + RUN_KEEP_MS + 1), [false, 'title']);
  const bad = f => { const c = structuredClone(good); f(c); return tryRun(c); };
  for (const f of [c => { c.v = 0; }, c => { c.S.v--; }, c => { c.S.fv.waves = -1; }, c => { c.S.route = 'nowhere'; }, c => { delete c.S.beetle; }, c => { c.S = null; }]) assert.deepEqual(bad(f), [false, 'title'], String(f));
  assert.deepEqual(tryRun(null), [false, 'title']); assert.deepEqual(tryRun('run'), [false, 'title']);
  // a feature the update brought starts now
  assert.deepEqual(bad(c => { delete c.S.waves; delete c.S.fv.waves; }), [true, 'play']);
  assert.ok(st.d.run);
});

test('a run this version stumbles over later moves on instead of leaving the room stuck', () => {
  const { st } = playing(), { room } = restart(st), a = conn(); room.join(a, A);
  room.S.beetle = null; room.step();
  assert.ok(room.S.beetle); assert.equal(room.resumed, false); steps(room, 30);
  const fresh = playing().room; fresh.S.beetle = null; assert.throws(() => fresh.step(), 'a run of this version still fails loudly');
});
