// Asking for a brew (sim/asks.js): tapping an empty drink at the Counter or the Launcher asks the Brew station for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, ALL_BOTS } from './helpers.js';
import { breworPick, asked } from '../../src/sim/index.js';

const at = (station, o = {}) => { const g = setup({ progress: ALL_BOTS, ...o }); g.cmd('enter', { station }); g.S.cafe.rack = [0, 0]; return g; };

test('an empty drink at the Counter or Launcher asks the Brew station for it; a stocked one does not', () => {
  for (const station of ['counter', 'launch']) {
    const g = at(station), { S } = g;
    const ev = g.cmd('ask', { i: 1 });
    assert.deepEqual(S.asks.map(a => [a.i, a.from, a.by]), [[1, station, 'p1']], station);
    const e = ev.find(x => x.type === 'askBrew');
    assert.ok(e && e.i === 1 && e.from === station && e.by === 'p1' && !e.pid, 'everyone hears it (no pid)');
    g.cmd('ask', { i: 0 });   // on the rack: nothing to ask for
    assert.ok(!asked(S, 0));
  }
});

test('only from the Counter or Launcher, and only for a coloured drink', () => {
  const g = setup({ progress: ALL_BOTS }), { S } = g; S.cafe.rack = [];
  g.cmd('ask', { i: 1 }); assert.equal(S.asks.length, 0, 'not from the deck');
  g.cmd('enter', { station: 'brew' }); g.cmd('ask', { i: 1 }); assert.equal(S.asks.length, 0, 'not from Brew');
  g.cmd('leave'); g.cmd('enter', { station: 'launch' });
  g.cmd('ask', { i: g.world.content.whiteAmmo }); g.cmd('ask', { i: -1 }); g.cmd('ask', { i: 99 });
  assert.equal(S.asks.length, 0, 'no white brew or made-up drinks');
});

test('asking again keeps one ask, and only rings again after a quiet moment', () => {
  const g = at('counter'), { S, world } = g, A = world.content.balance.asks;
  g.cmd('ask', { i: 2 });
  const again = g.cmd('ask', { i: 2 });
  assert.equal(S.asks.length, 1); assert.ok(!types(again).includes('askBrew'), 'no second ring straight away');
  g.run(g.secs(A.again + 0.5));
  const later = g.cmd('ask', { i: 2 });
  assert.ok(later.some(e => e.type === 'askBrew' && e.again), 'rings again later');
  assert.ok(S.asks[0].t > A.ttl - 0.1, 'and starts its time over');
});

test('an ask clears once the drink is back on the rack, or when it runs out of time', () => {
  const g = at('launch'), { S, world } = g;
  g.cmd('ask', { i: 1 }); g.cmd('ask', { i: 2 });
  S.cafe.rack.push(1);
  const ev = g.run(2);
  assert.ok(ev.some(e => e.type === 'askMet' && e.i === 1));
  assert.deepEqual(S.asks.map(a => a.i), [2]);
  g.run(g.secs(world.content.balance.asks.ttl + 1));
  assert.equal(S.asks.length, 0, 'timed out');
});

test('the Brewor brews an asked drink first', () => {
  const g = at('counter'), { S, world } = g;
  S.cafe.rack = []; S.cafe.glow = S.cafe.max;
  for (const o of S.spirits) { o.want = 0; if (!o.decor) o.state = 'wander'; }   // everyone wants drink 0...
  Object.assign(S.spirits.find(o => !o.decor), { state: 'crave', z: S.beetle.z + 5 });   // ...and one nearby craves it
  assert.notEqual(breworPick(S, world), 2);
  g.cmd('ask', { i: 2 });
  assert.equal(breworPick(S, world), 2, 'the ask wins');
});

test('an ask survives a save of the state (plain data)', () => {
  const g = at('counter'), { S } = g;
  g.cmd('ask', { i: 1 });
  assert.deepEqual(JSON.parse(JSON.stringify(S.asks)), S.asks);
});
