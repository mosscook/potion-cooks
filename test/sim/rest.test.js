// Rest and hide (sim/rest.js): the Steer player beds the cafe down. It stops and shuts, its Glow comes back slowly up
// to part of the sac (all of it, faster, in a hollow), spirits notice it only up close (not at all in a hollow), and
// pushing the stick gets it up again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { hollows, hollowAt } from '../../src/sim/index.js';

const R = CONTENT.balance.rest;
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } };

function steering(o = {}) {
  const g = setup({ over: quiet, ...o }); g.cmd('enter', { station: 'steer' }); return g;
}

test('resting holds the beetle still, shuts the cafe, and only the Steer player can bed it down', () => {
  const g = steering({ players: ['p1', 'p2'] }), { S } = g;
  g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(2)); g.cmd('stick', { x: 0, y: 0 });
  assert.ok(!types(g.cmd('rest', { on: true }, 'p2')).includes('restStart'), 'p2 is on the deck');
  const out = g.cmd('rest', { on: true });
  assert.ok(out.some(e => e.type === 'restStart' && e.hollow === -1));
  g.run(g.secs(8));
  assert.ok(Math.abs(S.beetle.speed) < 0.05, 'it lies still'); assert.equal(S.cafe.open, false, 'a hidden cafe never opens');
});

test('the Glow comes back slowly, up to cap x the sac in the open, and the stick wakes it', () => {
  const g = steering(), { S } = g;
  S.cafe.glow = 20; g.cmd('rest', { on: true });
  g.run(g.secs(R.settle + 5));
  assert.ok(Math.abs(S.cafe.glow - (20 + 5 * R.regen)) < 0.6, `glow ${S.cafe.glow}`);
  assert.ok(S.ledger.rest > 0, 'the ledger counts it');
  const out = g.run(g.secs(200));
  assert.ok(Math.abs(S.cafe.glow - R.cap * S.cafe.max) < 0.01); assert.ok(types(out).includes('rested'));
  const woke = g.cmd('stick', { x: 0, y: -1 });
  assert.ok(woke.some(e => e.type === 'restEnd' && e.why === 'woke')); g.run(g.secs(2));
  assert.ok(S.beetle.speed > 0.5, 'up and walking');
});

test('in a hollow: all the way back, faster, and nothing notices the cafe', () => {
  const g = steering(), { S, world } = g, h = hollows(world)[0];
  assert.equal(hollows(world).length, R.hollows.length);
  assert.ok(world.pathDist(h.x, h.z) < 0.5, 'on the path');
  S.beetle.x = h.x; S.beetle.z = h.z; S.cafe.glow = 20;
  assert.equal(hollowAt(world, S.beetle.x, S.beetle.z), 0);
  assert.ok(g.cmd('rest', { on: true }).some(e => e.type === 'restStart' && e.hollow === 0));
  // a feral right by the cafe doesn't come for it
  const s = S.spirits.find(o => !o.decor); s.state = 'feral'; s.x = h.x + 5; s.z = h.z + 1;
  g.run(g.secs(R.settle + 4));
  assert.ok(S.cafe.glow > 20 + 4 * R.hollowRegen - 1, `glow ${S.cafe.glow}`);
  g.run(g.secs(200));
  assert.ok(Math.abs(S.cafe.glow - S.cafe.max) < 0.01, 'a full sac');
});

test('leaving the run ends the rest', () => {
  const g = steering(), { S } = g;
  g.cmd('rest', { on: true }); S.beetle.z = g.world.route.town.z + 1;
  const out = g.run(2);
  assert.ok(types(out).includes('won')); g.run(1); assert.equal(S.rest.on, false);
});
