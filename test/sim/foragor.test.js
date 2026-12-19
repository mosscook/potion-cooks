// The Foragor (sim/foragor.js): with the Foragor evolution, a bot climbs out of the stopped cafe, walks to the nearest
// ripe plant the family has scouted within reach, picks it and brings it to the pantry; it goes nowhere unscouted,
// and hurries home when the cafe walks on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, reveal, ripe, foragorTarget, pantryCount } from '../../src/sim/index.js';

const FO = CONTENT.balance.foragor, world = makeWorld(CONTENT);
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } };
// a plain ground plant (no moonbeam) away from the route's start, with no other plant near it (the cafe's own sight
// would scout that one too), and a night time when it is ripe
const K = world.plants.findIndex((p, k) => { const g = CONTENT.ingredients[p.g]; return !g.moonlit && p.y - world.hgt(p.x, p.z) < 0.5 && p.z > 60 && Math.abs(p.x) > 8 && Math.abs(p.x) < 18
  && !world.plants.some((q, j) => j !== k && Math.hypot(q.x - p.x, q.z - p.z) < 14); });
const G = CONTENT.ingredients[world.plants[K].g];

// on: switch it on at the Automate station (bot 4), as a player would; it only takes when the family owns the Foragor
function near(evo = ['foragor'], scouted = true, on = true) {
  const g = setup({ over: quiet, progress: { ...newSave(world), stage: 'beetle', evo } }), { S } = g, p = world.plants[K];
  if (on) { g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: CONTENT.bots.findIndex(b => b.id === 'forage') }); g.cmd('leave'); }
  S.time = (G.ripe[0] + G.ripe[1]) / 2 * CONTENT.balance.forage.night;
  S.beetle.x = p.x + (p.x > 0 ? -9 : 9); S.beetle.z = p.z; S.beetle.speed = 0;
  if (scouted) reveal(S, g.world, p.x, p.z, 4);
  assert.ok(ripe(S, g.world, K));
  return g;
}

test('it picks the nearest scouted ripe plant and brings it to the pantry, for a little Glow', () => {
  const g = near(), { S } = g;
  assert.equal(foragorTarget(S, g.world, S.beetle.x, S.beetle.z), K);
  const before = pantryCount(S), glow0 = S.cafe.glow;
  g.run(g.secs(FO.after + FO.rest + 0.5));
  assert.equal(S.foragor.st, 'out'); assert.ok(g.events.some(e => e.type === 'forageOut' && e.plant === K));
  assert.ok(glow0 - S.cafe.glow >= FO.tripGlow - 0.01);
  g.run(g.secs(30));
  assert.ok(g.events.some(e => e.type === 'foraged' && e.plant === K), 'picked');
  assert.ok(g.events.some(e => e.type === 'forageIn' && e.ing === world.plants[K].g), 'on the shelf');
  assert.equal(pantryCount(S), before + 1); assert.equal(S.cafe.pantry[world.plants[K].g], 1);
  assert.ok(S.forage.plants[K] > 0, 'the plant grows back');
  assert.equal(S.foragor.st, 'in');
});

test('it never goes for a plant nobody has scouted, and there is no Foragor without the evolution', () => {
  const g = near(['foragor'], false); g.run(g.secs(10));
  assert.ok(!types(g.events).includes('forageOut'));
  const h = near([]); h.run(h.secs(10));
  assert.ok(!types(h.events).includes('forageOut'));
  assert.equal(h.S.cafe.bots.forage, false, 'without the evolution it cannot be switched on');
});

test('owning the Foragor is not enough: it waits until someone switches it on at Automate', () => {
  const g = near(['foragor'], true, false); g.run(g.secs(10));
  assert.ok(!types(g.events).includes('forageOut'));
  g.cmd('enter', { station: 'automate' }); g.cmd('drink', { i: CONTENT.bots.findIndex(b => b.id === 'forage') });
  assert.equal(g.S.cafe.bots.forage, true);
  g.run(g.secs(FO.after + FO.rest + 0.5));
  assert.ok(types(g.events).includes('forageOut'));
});

test('when the cafe walks on, it hurries home empty-handed', () => {
  const g = near(), { S } = g;
  g.run(g.secs(FO.after + FO.rest + 1.5)); assert.equal(S.foragor.st, 'out');
  S.beetle.speed = 1.5;   // someone steers off (held for the test)
  for (let i = 0; i < g.secs(6) && S.foragor.st !== 'in'; i++) { S.beetle.speed = 1.5; g.run(1); }
  assert.equal(S.foragor.st, 'in'); assert.ok(!types(g.events).includes('foraged'));
});
