// Metamorphosis (sim/metamorph.js): a larva with enough evolutions that rests in a hollow becomes the beetle, for good.
// And patrons it can't serve yet (a Strider needs the launcher) stay away from a larva.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, evoChoices, hollows, pickKind, saveMoment, saveAfter, stationLocked } from '../../src/sim/index.js';

const MM = CONTENT.balance.metamorph, R = CONTENT.balance.rest, world = makeWorld(CONTENT);
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } };
const tier1 = evoChoices(world, { stage: 'larva', evo: [] });
const larva = (n, o = {}) => setup({ over: quiet, progress: { ...newSave(world), evo: tier1.slice(0, n) }, ...o });
// bed the cafe down in the first hollow
function hide(g) {
  const h = hollows(g.world)[0]; g.S.beetle.x = h.x; g.S.beetle.z = h.z; g.S.beetle.speed = 0;
  g.cmd('enter', { station: 'steer' }); return g.cmd('rest', { on: true });
}

test('metamorphosis needs evolutions first: a larva with fewer just rests', () => {
  assert.ok(tier1.length >= MM.evolutions, 'enough tier 1 evolutions to reach it');
  const g = larva(MM.evolutions - 1); hide(g); g.run(g.secs(R.settle + MM.time + 2));
  assert.ok(!types(g.events).some(t => t.startsWith('meta')));
  assert.equal(g.S.prog.stage, 'larva');
});

test('with enough evolutions, resting in a hollow turns the larva into the beetle', () => {
  const g = larva(MM.evolutions);
  assert.ok(types(g.run(2)).includes('metaReady'), 'the family hears it is ready');
  assert.ok(types(hide(g)).includes('restStart'));
  g.run(g.secs(R.settle + 0.5));
  assert.ok(types(g.events).includes('metaStart'));
  assert.equal(g.S.prog.stage, 'larva', 'not yet');
  g.run(g.secs(MM.time));
  const done = g.events.find(e => e.type === 'metamorphosed');
  assert.equal(done?.stage, 'beetle');
  assert.equal(g.S.prog.stage, 'beetle');
  assert.ok(!stationLocked(g.S, 'launch'), 'the launcher is there');
  assert.ok(stationLocked(g.S, 'automate'), 'bots are upgrades: no bot dock until the family owns one');
  assert.ok(g.S.cafe.max >= CONTENT.balance.glow.max, 'the beetle sac, plus its evolutions');
  // and it is saved
  const save = saveAfter(newSave(world), g.S, saveMoment([done]), world);
  assert.equal(saveMoment([done]), 'metamorphosed'); assert.equal(save.stage, 'beetle');
});

test('resting in the open, or waking too soon, is not enough', () => {
  const open = larva(MM.evolutions); open.cmd('enter', { station: 'steer' }); open.cmd('rest', { on: true });
  open.run(open.secs(R.settle + MM.time + 2));
  assert.equal(open.S.prog.stage, 'larva', 'resting in the open');
  const g = larva(MM.evolutions); hide(g); g.run(g.secs(R.settle + MM.time / 2));
  g.cmd('stick', { x: 0, y: -1 }); g.run(2);
  assert.ok(types(g.events).includes('metaStopped'));
  assert.equal(g.S.metamorph.t, 0, 'the wait starts over');
  assert.equal(g.S.prog.stage, 'larva');
});

test('a grown beetle has nothing to become', () => {
  const g = setup({ over: quiet }); hide(g); g.run(g.secs(R.settle + MM.time + 2));
  assert.ok(!types(g.events).some(t => t.startsWith('meta')));
});

test('Striders (they need the launcher) never come to a larva, and still come to a beetle', () => {
  const kinds = g => { const out = new Set(); for (let i = 0; i < 3000; i++) out.add(pickKind(g.S, g.world, 1)); return out; };
  assert.ok(!kinds(larva(0)).has('strider'));
  assert.ok(kinds(setup()).has('strider'));
});
