// The shared pause (sim/pause.js): anyone pauses the whole game for everyone, anyone carries on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { isFrozen, paused, tick } from '../../src/sim/index.js';

const canon = S => JSON.stringify(S);

test('pause freezes everything: no ticks, no time, the state stays byte for byte the same', () => {
  const { S, world, cmd, run, secs } = setup({ players: ['p1', 'p2'] });
  run(secs(2));
  const out = cmd('pause', { on: true }, 'p2');
  assert.deepEqual(out.filter(e => e.type === 'pause'), [{ type: 'pause', on: true, by: 'p2', name: S.players.p2.name || '' }]);
  assert.ok(paused(S) && isFrozen(S, world));
  const was = canon(S);
  assert.deepEqual(run(secs(5)), []);
  assert.equal(canon(S), was, 'nothing moved on');
});

test('anyone can carry on, and the game goes on from where it stood', () => {
  const { S, cmd, run, secs } = setup({ players: ['p1', 'p2'] });
  cmd('pause', { on: true }, 'p1');
  const t = S.tick, time = S.time;
  run(secs(3));
  assert.equal(S.tick, t);
  const out = cmd('pause', { on: false }, 'p2');
  assert.ok(out.some(e => e.type === 'pause' && !e.on && e.by === 'p2'));
  assert.equal(S.tick, t + 1);
  assert.ok(S.time > time);
  run(secs(1));
  assert.equal(S.tick, t + 1 + secs(1));
});

test('pressing pause twice the same way does nothing (two people at once)', () => {
  const { S, cmd } = setup({ players: ['p1', 'p2'] });
  cmd('pause', { on: true }, 'p1');
  const out = cmd('pause', { on: true }, 'p2');
  assert.equal(out.filter(e => e.type === 'pause').length, 0);
  assert.equal(S.pause.by, 'p1');
});

test('while paused, taps are dropped but a released stick still registers', () => {
  const { S, cmd, run } = setup();
  cmd('stick', { x: 1, y: 0 });
  cmd('pause', { on: true });
  cmd('enter', { station: 'steer' });
  assert.equal(S.players.p1.mode, 'deck', 'entering a station waits for no one');
  cmd('stick', { x: 0, y: 0 });
  assert.deepEqual(S.players.p1.stick, { x: 0, y: 0 });
  cmd('pause', { on: false });
  run(1);
  assert.equal(S.players.p1.mode, 'deck', 'the dropped enter is not saved up for later');
});

test('same commands, same result: pausing in the middle only shifts the game, it does not change it', () => {
  const a = setup({ seed: 3 }), b = setup({ seed: 3 });
  a.run(a.secs(4));
  b.run(b.secs(2)); b.cmd('pause', { on: true }); b.run(b.secs(3)); b.cmd('pause', { on: false });
  // b's unpause tick is a real tick, so b has run one tick fewer of plain time
  b.run(b.secs(2) - 1);
  const strip = S => { const c = structuredClone(S); delete c.pause; return JSON.stringify(c); };
  assert.equal(strip(b.S), strip(a.S));
});

test('a new run starts unpaused, and the title card is never frozen', () => {
  const { S, world } = setup({ phase: 'title' });
  assert.deepEqual(S.pause, { on: false, by: null });
  S.pause.on = true;   // left over somehow
  assert.ok(!isFrozen(S, world), 'only a run in play can be paused');
  const t = S.tick; tick(S, world, []); assert.equal(S.tick, t + 1);
});
