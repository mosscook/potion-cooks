// Dev toggles (sim/dev.js): a tester can force a station the stage keeps locked open for the run (Automate on the
// larva), and let it lock again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, stationLocked, devUnlocked, applyStats } from '../../src/sim/index.js';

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
