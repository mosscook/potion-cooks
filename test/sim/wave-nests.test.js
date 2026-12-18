// Swarm nests and the safe start (sim/waves.js; Moss 2026-12-17): waves wait for the cafe to leave the Lantern Glade;
// each wave comes out of a nest along the route that you can find ahead of time, its pods showing what is coming; a
// due wave waits in a far nest until the cafe comes near (for a while), and walking right up to a nest wakes it early.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { nestsOf, nextNest, gladeOf, patchAt } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const W = CONTENT.balance.waves, N = W.nests;
const quiet = (waves = {}) => ({ balance: { crowds: { group: { first: 9999 } }, frenzy: { on: false }, waves }, route: { patrons: { count: 0 } } });
const at = (g, x, z, h = 0) => Object.assign(g.S.beetle, { x, z, h, speed: 0 });
const spentBefore = (g, i) => { for (let k = 0; k < i; k++) g.S.waves.spent[k] = 99; };   // as if the nests before i had hatched

test('nests: along the route ahead of the glade, off the path, clear of rocks, mazes, the creek and town', () => {
  const g = setup({ glade: true }), nests = nestsOf(g.world), R = g.world.route, G = gladeOf(g.world);
  assert.ok(nests.length >= W.count, `${nests.length} nests for ${W.count} waves`);
  assert.deepEqual(nests, nestsOf(setup({ glade: true }).world), 'the same on every machine');
  for (const o of nests) {
    assert.ok(Math.abs(o.x) < R.halfWidth - o.r - 2, `inside the route (${o.x})`);
    assert.ok(g.world.pathDist(o.x, o.z) > o.r + 4, 'off the path');
    assert.ok(!g.world.colliders.some(c => Math.hypot(c.x - o.x, c.z - o.z) < c.r + o.r), 'not in a rock');
    assert.ok(!patchAt(g.world, o.x, o.z, o.r), 'not in a bramble maze');
    assert.ok(Math.hypot(o.x - G.x, o.z - G.z) > G.r + o.r + 10, 'well away from the glade');
    assert.ok(o.z < R.town.z - CONTENT.balance.crowds.notWithin, 'not near town');
  }
  for (let i = 1; i < nests.length; i++) assert.ok(nests[i].z > nests[i - 1].z, 'in order up the route');
  // nobody lives in them: no spirits for nests in a fresh game
  assert.ok(!g.S.spirits.some(s => s.wave), 'no idle wave spirits on the map');
});

test('waves wait for the run to set off: no clock in the glade, and it stops again back in it', () => {
  const g = setup({ glade: true, over: quiet() }), G = gladeOf(g.world);
  const evs = g.run(g.secs(W.first * 3));
  assert.ok(!types(evs).some(t => t.startsWith('wave') || t.startsWith('nest')), types(evs).join());
  assert.equal(g.S.waves.t, W.first); assert.equal(g.S.waves.armed, false);
  at(g, 0, G.z + G.r + 8); g.run(g.secs(10));
  assert.ok(g.S.waves.armed && g.S.waves.t < W.first - 9);
  // a warning that is out also waits while the cafe is back in the glade
  g.S.waves.t = W.warn + 0.1; g.run(g.secs(1));
  assert.ok(g.S.waves.warn, 'warned');
  at(g, G.x, G.z); g.run(g.secs(W.warn * 3));
  assert.equal(g.S.waves.active, null, 'the wave does not hatch while the cafe is in the glade');
  at(g, 0, G.z + G.r + 8); assert.ok(types(g.run(g.secs(W.warn + 1))).includes('wave'));
});

test('the next wave comes from the nearest nest not behind the cafe, and shows what it brings', () => {
  const g = setup({ over: quiet({ nests: { poke: -99 } }) }), nests = nestsOf(g.world);
  const o = nests[3]; at(g, o.x - 8, o.z - 6);
  g.run(1);
  assert.equal(g.S.waves.next, 3);
  const P = g.S.waves.preview;
  assert.equal(P.n, 1); assert.ok(P.queue.length > 0); assert.equal(P.wants.length, P.queue.length);
  assert.ok(P.wants.every(w => w >= 0 && w < CONTENT.drinks.length), 'a drink per pod');
  // passed by: the next one up the route takes its turn
  at(g, o.x, o.z + N.behind + 5); g.run(1);
  assert.notEqual(g.S.waves.next, 3); assert.ok(nests[g.S.waves.next].z > o.z);
  // it hatches there, with the kinds and drinks it showed, and the nest is spent
  at(g, o.x - 8, o.z - 6); g.run(1); const shown = structuredClone(g.S.waves.preview);
  g.S.waves.t = W.warn + 0.05; g.run(g.secs(W.warn + W.over + 1));
  const ev = g.events.find(e => e.type === 'wave'); assert.equal(ev.nest, 3);
  const ws = g.S.spirits.filter(s => s.wave === 1);
  assert.deepEqual(ws.map(s => s.kind), shown.queue);
  assert.equal(g.S.waves.spent[3], 1);
  g.run(1); assert.notEqual(nextNest(g.S, g.world), 3, 'a nest hatches once');
});

test('a due wave waits in a far nest until the cafe comes near, but not for ever', () => {
  const g = setup({ over: quiet({ nests: { poke: -99 } }) }), nests = nestsOf(g.world), o = nests[2];
  spentBefore(g, 2); at(g, o.x, o.z - N.reach - 15);   // far from every nest ahead (the next is this one)
  g.run(1); assert.equal(g.S.waves.next, 2);
  g.S.waves.t = W.warn + 0.05; const evs = g.run(g.secs(N.hold * 0.5));
  assert.ok(types(evs).includes('nestRipe')); assert.ok(!types(evs).includes('waveWarn'), 'held while the cafe keeps away');
  at(g, o.x, o.z - N.reach + 5);  // comes in reach: the warning starts
  assert.ok(types(g.run(2)).includes('waveWarn'));
  // and a family that never comes near still gets it after `hold`
  const h = setup({ over: quiet({ nests: { poke: -99 } }) }); spentBefore(h, 2); at(h, o.x, o.z - N.reach - 15); h.run(1);
  h.S.waves.t = W.warn + 0.05; h.run(h.secs(N.hold + 1));
  assert.ok(h.S.waves.warn, 'it comes anyway');
});

test('only the cafe wakes the next nest early, never an avatar; its spirits march to the cafe from far away', () => {
  const g = setup({ over: quiet() }), nests = nestsOf(g.world), o = nests[1];
  spentBefore(g, 1); at(g, o.x - 20, o.z - 25); g.run(1); assert.equal(g.S.waves.next, 1);
  assert.ok(g.S.waves.t > W.warn + 30);
  g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  const av = g.S.players.p1.av; Object.assign(av, { x: o.x + 1, z: o.z, vx: 0, vz: 0 });
  assert.ok(!types(g.run(g.secs(2))).includes('nestPoked'), 'a Beast standing on the nest leaves it be');
  assert.ok(!g.S.waves.warn && g.S.waves.t > W.warn);
  g.cmd('leave'); at(g, o.x - 1, o.z - o.r - 2);   // the cafe walks right up to it
  const poked = g.run(1).find(e => e.type === 'nestPoked');
  assert.ok(poked); assert.equal(poked.nest, 1);
  assert.ok(g.S.waves.warn && g.S.waves.t <= W.warn);
  at(g, o.x - 20, o.z - 25);
  g.run(g.secs(W.warn + W.over + 1));
  const B = g.S.beetle, ws = g.S.spirits.filter(s => s.wave === 1), d0 = Math.hypot(o.x - B.x, o.z - B.z);
  assert.ok(ws.length && ws.every(s => s.hunt));
  g.run(g.secs(4));
  const mean = ws.reduce((a, s) => a + Math.hypot(s.x - B.x, s.z - B.z), 0) / ws.length;
  assert.ok(mean < d0 - 8, `coming for the cafe (${mean.toFixed(1)} from it, the nest is ${d0.toFixed(1)} away)`);
});
