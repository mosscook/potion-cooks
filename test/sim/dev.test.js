// Dev toggles (sim/dev.js): a tester can force a station the cafe keeps locked open for the run (Automate on the
// larva), and let it lock again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, stationLocked, devUnlocked, applyStats, saveMoment, saveAfter } from '../../src/sim/index.js';

const world = makeWorld(CONTENT);
const larva = () => setup({ progress: newSave(world) });

test('dev unlock forces Automate open on the larva: enter it and switch a bot on', () => {
  const { S, cmd, run, secs } = larva();
  assert.ok(stationLocked(S, 'automate'));
  const out = cmd('dev', { unlock: 'automate', on: true });
  assert.ok(out.some(e => e.type === 'dev' && e.unlock === 'automate' && e.on && e.pid === 'p1'));
  assert.ok(devUnlocked(S, 'automate') && !stationLocked(S, 'automate'));
  assert.ok(stationLocked(S, 'launch'), 'only the station asked for');
  assert.ok(types(cmd('enter', { station: 'automate' })).includes('entered'));
  cmd('drink', { i: 0 });
  const bot = CONTENT.bots[0].id;
  assert.equal(S.cafe.bots[bot], true);
  run(secs(1));
  assert.equal(S.cafe.bots[bot], true, 'stays on while forced open');
});

test('dev unlock off locks it again: the player goes back to the deck and the bots stop', () => {
  const { S, cmd } = larva();
  cmd('dev', { unlock: 'automate', on: true }); cmd('enter', { station: 'automate' }); cmd('drink', { i: 0 });
  cmd('dev', { unlock: 'automate', on: false });
  assert.ok(stationLocked(S, 'automate'));
  assert.equal(S.players.p1.mode, 'deck');
  assert.ok(Object.values(S.cafe.bots).every(on => !on));
});

test('a forced station stays open through a molt (applyStats), and a repeat changes nothing', () => {
  const { S, cmd } = larva();
  cmd('dev', { unlock: 'automate', on: true });
  S.prog.evo.push('stride'); applyStats(S, world);
  assert.ok(!stationLocked(S, 'automate') && stationLocked(S, 'launch'));
  assert.deepEqual(types(cmd('dev', { unlock: 'automate', on: true })).filter(t => t === 'dev'), []);
});

test('dev ignores unknown stations and bad input', () => {
  const { S, cmd } = larva();
  for (const c of [{ unlock: 'nope', on: true }, { unlock: 3, on: true }, {}]) assert.deepEqual(types(cmd('dev', c)).filter(t => t === 'dev'), []);
  assert.deepEqual(S.dev.unlock, []);
});

// devReset (Moss, 2026-12-18): the cafe starts over; the save follows (sim/progress.js saveMoment 'reset')
test('dev reset: back to the larva with no evolutions or Growth, the launcher player sent to the deck', () => {
  const { S, cmd } = setup({ progress: { ...newSave(world), stage: 'beetle', evo: ['stride', 'bigsac', 'navigator'], pebbles: 30, town: { pack: 1 } } });
  S.grow.pts = 50; S.grow.next = 'thick'; S.prog.molts = 1;
  cmd('enter', { station: 'launch' }); assert.equal(S.players.p1.mode, 'launch');
  const out = cmd('devReset');
  assert.ok(out.some(e => e.type === 'devReset' && e.stage === 'larva' && e.pid === 'p1'));
  assert.equal(S.prog.stage, 'larva'); assert.deepEqual(S.prog.evo, []); assert.equal(S.prog.molts, 0);
  assert.equal(S.grow.pts, 0); assert.equal(S.grow.next, null);
  assert.equal(S.cafe.max, 70, 'the larva sac'); assert.ok(stationLocked(S, 'launch') && stationLocked(S, 'automate'));
  assert.equal(S.players.p1.mode, 'deck');
  assert.equal(S.prog.pebbles, 30, 'pebbles stay'); assert.deepEqual(S.prog.town, { pack: 1 }, 'town upgrades stay');
  assert.equal(saveMoment(out), 'reset'); assert.equal(saveMoment(out, true), 'reset', 'in the practice lobby too');
  const save = saveAfter({ ...newSave(world), stage: 'beetle', evo: ['stride'], pebbles: 30, runs: 4 }, S, 'reset', world);
  assert.equal(save.stage, 'larva'); assert.deepEqual(save.evo, []); assert.equal(save.pebbles, 30); assert.equal(save.runs, 4);
});

test('dev reset works between runs too (the title card)', () => {
  const g = setup({ phase: 'title', progress: { ...newSave(world), stage: 'beetle', evo: ['stride'] } });
  assert.ok(types(g.cmd('devReset')).includes('devReset'));
  assert.equal(g.S.prog.stage, 'larva'); assert.deepEqual(g.S.prog.evo, []);
});
