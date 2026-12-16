// Bots are upgrades (Moss, 2026-12-16): each Automate bot comes with its own Crew evolution (content/bots.js evo,
// content/evolutions.js). The Automate station stays shut until the family owns one, a bot it doesn't own can't be
// switched on, and a tester (?dev, sim/dev.js) can switch every bot on without the upgrades.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, stationLocked, hasBot, evoChoices } from '../../src/sim/index.js';

const world = makeWorld(CONTENT), BOTS = CONTENT.bots;
const I = id => BOTS.findIndex(b => b.id === id);
const run = (stage, evo = []) => setup({ progress: { ...newSave(world), stage, evo } });
const toggle = (g, id) => types(g.cmd('drink', { i: I(id) }));

test('a cafe that owns no bot has no Automate, whatever its stage', () => {
  for (const stage of ['larva', 'beetle']) {
    const g = run(stage);
    assert.ok(stationLocked(g.S, 'automate'), stage);
    assert.ok(!types(g.cmd('enter', { station: 'automate' })).includes('entered'), `${stage}: can't enter`);
    assert.ok(BOTS.every(b => !hasBot(g.S, b)));
  }
});

test('owning one bot opens Automate, and only that bot switches on', () => {
  const g = run('beetle', ['servor']);
  assert.ok(!stationLocked(g.S, 'automate'));
  assert.ok(types(g.cmd('enter', { station: 'automate' })).includes('entered'));
  assert.ok(toggle(g, 'serv').includes('bot')); assert.equal(g.S.cafe.bots.serv, true);
  for (const id of ['nav', 'brew', 'lob', 'forage']) { assert.deepEqual(toggle(g, id).filter(t => t === 'bot'), [], id); assert.equal(g.S.cafe.bots[id], false, id); }
  assert.ok(toggle(g, 'serv').includes('bot')); assert.equal(g.S.cafe.bots.serv, false, 'and off again');
});

test('a larva can own tier 1 bots (the Foragor is one); the Launchor waits for a beetle', () => {
  const g = run('larva', ['foragor']);
  assert.ok(!stationLocked(g.S, 'automate') && stationLocked(g.S, 'launch'));
  g.cmd('enter', { station: 'automate' }); toggle(g, 'forage');
  assert.equal(g.S.cafe.bots.forage, true);
  assert.ok(!evoChoices(world, { stage: 'larva', evo: ['foragor'] }).includes('launchor'), 'tier 2 is past the larva');
  assert.ok(evoChoices(world, { stage: 'beetle', evo: ['foragor'] }).includes('launchor'));
});

test('dev: forcing Automate open lets every bot switch on without its upgrade, and off again takes them away', () => {
  const g = run('larva');
  g.cmd('dev', { unlock: 'automate', on: true });
  assert.ok(BOTS.every(b => hasBot(g.S, b)));
  g.cmd('enter', { station: 'automate' });
  for (const b of BOTS) toggle(g, b.id);
  assert.ok(BOTS.every(b => g.S.cafe.bots[b.id]), 'all five on');
  g.cmd('dev', { unlock: 'automate', on: false });
  assert.ok(stationLocked(g.S, 'automate'));
  assert.ok(BOTS.every(b => !g.S.cafe.bots[b.id]), 'all off');
});

test('dev off keeps the bots the family really owns', () => {
  const g = run('beetle', ['servor']);
  g.cmd('dev', { unlock: 'automate', on: true }); g.cmd('enter', { station: 'automate' });
  toggle(g, 'serv'); toggle(g, 'nav');
  assert.ok(g.S.cafe.bots.serv && g.S.cafe.bots.nav);
  g.cmd('dev', { unlock: 'automate', on: false });
  assert.ok(!stationLocked(g.S, 'automate'), 'still open: the Servor is theirs');
  assert.equal(g.S.cafe.bots.serv, true); assert.equal(g.S.cafe.bots.nav, false);
});
