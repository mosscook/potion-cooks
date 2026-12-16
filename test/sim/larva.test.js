// The larva: a new family's cafe. Slow, a small sac, short shelves, and no launcher or bots yet (content/evolutions.js
// STAGES.larva); what it lacks can't be entered. Patrons that sip stand on its lower back.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, stationLocked, evoChoices } from '../../src/sim/index.js';

const L = CONTENT.stages.larva, world = makeWorld(CONTENT);
const larva = () => setup({ progress: newSave(world) });

test('a new family\'s cafe is the larva, with the larva\'s numbers', () => {
  const { S } = larva();
  assert.equal(S.prog.stage, 'larva');
  assert.equal(S.cafe.stats.steer, L.steer); assert.equal(S.cafe.max, L.glowMax); assert.equal(S.cafe.glow, L.glowMax, 'starts full (glow.start is more than its sac)');
  assert.equal(S.cafe.stats.rack, L.rack); assert.equal(S.cafe.stats.pantry, L.pantry); assert.equal(S.cafe.stats.shellTop, L.shellTop);
  assert.deepEqual(S.cafe.stats.locked, ['launch', 'automate']);
});

test('the larva has no launcher and no Automate: entering them is refused, and every bot stays off', () => {
  const { S, cmd } = larva();
  for (const station of ['launch', 'automate']) {
    assert.ok(stationLocked(S, station));
    const out = cmd('enter', { station });
    assert.ok(out.some(e => e.type === 'locked' && e.station === station && e.pid === 'p1'), station);
    assert.equal(S.players.p1.mode, 'deck');
  }
  assert.ok(Object.values(S.cafe.bots).every(on => !on));
  assert.ok(types(cmd('enter', { station: 'steer' })).includes('entered'), 'Steer is open');
  assert.ok(!stationLocked(S, 'counter') && !stationLocked(S, 'brew') && !stationLocked(S, 'exit'));
});

test('the larva crawls: its top speed is the stage\'s, slower than the beetle', () => {
  const lv = larva(), bt = setup();
  for (const g of [lv, bt]) { g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(4)); }
  assert.ok(Math.abs(lv.S.beetle.speed - L.steer) < 0.15, `larva ${lv.S.beetle.speed}`);
  assert.ok(bt.S.beetle.speed > lv.S.beetle.speed + 0.6);
});

test('the larva evolves only tier 1 nodes (its stage\'s tier)', () => {
  const { S } = larva();
  S.prog.evo.push('stride', 'bigsac');
  assert.ok(evoChoices(world, S.prog).every(id => CONTENT.evolutions.find(e => e.id === id).tier === 1));
});
