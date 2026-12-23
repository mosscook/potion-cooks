// Sky treasures (Moss, 2026-12-16): floating treasures that only the Bird can collect.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { skyOf, skyPos } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const SK = CONTENT.balance.sky;
const quiet = { balance: { glow: { start: 200, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } }, route: { patrons: { count: 0 } } };

test('treasures drift high over the route, the same on every machine, each kind there', () => {
  const a = setup({ over: quiet }), b = setup({ over: quiet, seed: 99 });
  const list = skyOf(a.world).filter(it => !it.yard);   // (the practice yard's puffs over the glade: test/sim/lobby.test.js)
  assert.equal(list.length, SK.count);
  assert.deepEqual(skyOf(a.world), skyOf(b.world), 'placed from the route, not the run');
  for (const k of Object.keys(SK.kinds)) assert.ok(list.some(it => it.kind === k), `has a ${k}`);
  for (const it of list) {
    const p = skyPos(a.world, it, 12.3);
    assert.ok(p.y - a.world.hgt(p.x, p.z) > SK.height[0] - 0.3, 'well above anything that walks or jumps');
    assert.ok(Math.abs(p.x - it.x) <= SK.drift + 1e-9);
  }
  assert.deepEqual(a.S.sky, skyOf(a.world).map(() => 0));
});

// put player p1 out as `kind`, right under treasure k (the Bird: at its height, `up` over it)
function under(g, kind, k, up = 0) {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1, it = skyOf(g.world)[k];
  g.S.beetle.x = it.x * 0.5; g.S.beetle.z = it.z - 6;
  const at = skyPos(g.world, it, g.S.time);
  Object.assign(p.av, { x: at.x, z: at.z, vx: 0, vz: 0, ...(kind === 'overseer' && { y: at.y - 0.7 + up }) });
  return p;
}

test('the Bird catches a puff of Glow by flying through it, once a run', () => {
  const g = setup({ over: quiet }), k = skyOf(g.world).findIndex(it => it.kind === 'puff');
  under(g, 'overseer', k);
  const glow0 = g.S.cafe.glow, ev = g.run(2).filter(e => e.type === 'skyTreasure');
  assert.equal(ev.length, 1); assert.equal(ev[0].kind, 'puff'); assert.equal(ev[0].k, k);
  assert.ok(Math.abs(g.S.cafe.glow - (glow0 + SK.kinds.puff.glow)) < 0.5);
  assert.equal(g.S.sky[k], 1);
  assert.ok(g.S.ledger.treasure > 0, 'the ledger shows it');
  assert.equal(g.run(g.secs(1)).filter(e => e.type === 'skyTreasure').length, 0, 'gone once caught');
});

test('a bottle fills up all the Bird’s bottles; a pebble seed gives pebbles to the save; far over one, nothing', () => {
  const g = setup({ over: quiet }), k = skyOf(g.world).findIndex(it => it.kind === 'bottle');
  under(g, 'overseer', k, SK.pickY + 2); g.S.sleepy.carry.p1 = { n: 0, t: 5, s: 0 }; g.run(1); assert.equal(g.S.sky[k], 0, 'too high over it');
  under(g, 'overseer', k); g.run(2); assert.equal(g.S.sleepy.carry.p1.n, CONTENT.balance.sleepy.carry);
  const h = setup({ over: quiet }), j = skyOf(h.world).findIndex(it => it.kind === 'pebble');
  under(h, 'overseer', j); const ev = h.run(2);
  assert.ok(ev.some(e => e.type === 'skyTreasure' && e.kind === 'pebble'));
  assert.equal(h.S.prog.got, SK.kinds.pebble.pebbles);
});

test('nobody else can reach them: the Beast and the Waiter right underneath get nothing', () => {
  for (const kind of ['beast', 'waiter']) {
    const g = setup({ over: quiet }), k = 0;
    under(g, kind, k); g.run(g.secs(2));
    assert.equal(g.S.sky[k], 0, kind);
    assert.ok(!g.events.some(e => e.type === 'skyTreasure'), kind);
  }
});
