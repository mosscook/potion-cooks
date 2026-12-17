// Where sounds come from (game/sound-place.js) and the night forest's data (content/ambience.js): sim events find
// their place, far sounds fade and sit to their side, the cabin muffles only the outside world, and each place you
// can be near (glade, creek, brambles, sand, up high) changes the forest's beds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newGame, addPlayer } from '../../src/sim/index.js';
import { validate } from '../../src/audio/sfx.js';
import { HEARING, AMBIENCE, AMBIENT_SOUNDS } from '../../src/content/ambience.js';
import { sourceOf, hear, zonesAt, bedLevels, callZone } from '../../src/game/sound-place.js';

const world = makeWorld(CONTENT);
function game() { const S = newGame(world, { seed: 3 }); addPlayer(S, world, 'me'); addPlayer(S, world, 'pal'); return S; }
const L0 = (S, o = {}) => ({ x: S.beetle.x, y: 1.5, z: S.beetle.z, fx: 0, fz: 1, inside: false, aboard: true, ground: 0, ...o });   // facing north (+z)

test('ambience recipes are valid, and every call a place lists exists', () => {
  for (const [id, r] of Object.entries(AMBIENT_SOUNDS)) assert.deepEqual(validate(r), [], id);
  for (const [zone, list] of Object.entries(AMBIENCE.calls)) if (zone !== 'every') for (const id of list) assert.ok(AMBIENT_SOUNDS[id], `${zone}: ${id}`);
  for (const z of Object.values(AMBIENCE.zones)) for (const k of Object.keys(z.beds)) assert.ok(AMBIENCE.beds.includes(k), k);
});

test('events find their place: given x/z, a spirit, another player; your own moves and hearsay have none', () => {
  const S = game(), s = S.spirits.find(o => !o.decor);
  assert.deepEqual(sourceOf({ type: 'splash', x: 4, y: 0, z: 30 }, S, 'me'), { x: 4, y: 0, z: 30, cue: undefined });
  assert.equal(sourceOf({ type: 'feral', sid: s.id }, S, 'me').x, s.x);
  assert.equal(sourceOf({ type: 'rumour', x: 0, z: 90 }, S, 'me'), null, 'a rumour is about somewhere else');
  assert.equal(sourceOf({ type: 'jump', pid: 'me' }, S, 'me'), null, 'your own moves are on you');
  S.players.pal.av = { x: 20, y: 0, z: 40 };
  assert.deepEqual(sourceOf({ type: 'av', act: 'hit', pid: 'pal' }, S, 'me'), { x: 20, y: 0, z: 40 });
  assert.equal(sourceOf({ type: 'brewed', i: 0, by: 'me' }, S, 'me').z, S.beetle.z, 'the cafe brews on the cafe');
  assert.equal(sourceOf({ type: 'waveWarn', x: 30, z: 60 }, S, 'me').cue, true);
  assert.equal(sourceOf({ type: 'served', sid: 1 }, { ...S, phase: 'town' }, 'me'), null, 'town has no places');
});

test('hearing: full close by, quieter far, silent across the map, panned to its side', () => {
  const S = game(), L = L0(S);
  assert.equal(hear({ x: L.x + 2, z: L.z }, L, S, HEARING).vol, 1);
  const mid = hear({ x: L.x, z: L.z + 30 }, L, S, HEARING), far = hear({ x: L.x, z: L.z + 200 }, L, S, HEARING);
  assert.ok(mid.vol > 0.1 && mid.vol < 0.4, `${mid.vol} at 30`);
  assert.equal(far.vol, 0, 'too far to bother playing');
  // facing +z, right is -x (three.js: looking down +z, x runs to the left)
  assert.ok(hear({ x: L.x - 20, z: L.z }, L, S, HEARING).pan > 0.5, 'off to the right');
  assert.ok(hear({ x: L.x + 20, z: L.z }, L, S, HEARING).pan < -0.5, 'off to the left');
  assert.ok(hear({ x: L.x, z: L.z - 20 }, L, S, HEARING).vol < hear({ x: L.x, z: L.z + 20 }, L, S, HEARING).vol, 'behind you is a bit quieter');
  assert.ok(hear({ x: L.x, z: L.z + 300, cue: true }, L, S, HEARING).vol >= HEARING.cue, 'a wave warning is always heard');
  assert.equal(hear({ x: S.beetle.x + 1, z: S.beetle.z }, L, S, HEARING).outside, false, 'on the cafe: not through the walls');
  assert.equal(hear({ x: S.beetle.x + 12, z: S.beetle.z }, L, S, HEARING).outside, true);
});

test('places: the glade at the start, the creek, the brambles and the sand each blend in their beds; up high is windy', () => {
  const R = world.route, at = (x, z, o = {}) => ({ x, y: world.hgt(x, z) + 1, z, fx: 0, fz: 1, ground: world.hgt(x, z), ...o });
  const glade = zonesAt(world, at(R.glade.x, R.glade.z), AMBIENCE.zones);
  assert.equal(glade.glade, 1); assert.equal(callZone(glade), 'glade');
  assert.ok(bedLevels(glade, at(0, 7), AMBIENCE).shimmer > 0.5);
  const creek = zonesAt(world, at(0, R.creek.z + 8), AMBIENCE.zones);
  assert.ok(creek.creek > 0.5 && creek.dirs.water.z === R.creek.z);
  assert.ok(bedLevels(creek, at(0, R.creek.z), AMBIENCE).water > 0.5);
  const b = R.brambles[0], bram = zonesAt(world, at(b.x, b.z), AMBIENCE.zones);
  assert.equal(bram.bramble, 1); assert.equal(callZone(bram), 'bramble');
  const lv = bedLevels(bram, at(b.x, b.z), AMBIENCE);
  assert.ok(lv.drone > 0.5 && lv.crickets < AMBIENCE.forest.crickets, 'the brambles hum and the crickets hush');
  assert.ok(zonesAt(world, at(R.sand.x, R.sand.z), AMBIENCE.zones).sand === 1);
  const plain = zonesAt(world, at(0, 230), AMBIENCE.zones);
  assert.equal(callZone(plain), 'forest');
  const low = bedLevels(plain, at(0, 230), AMBIENCE), high = bedLevels(plain, at(0, 230, { y: world.hgt(0, 230) + 14 }), AMBIENCE);
  assert.ok(high.wind > low.wind + 0.4 && high.crickets < low.crickets, 'the kite hears wind, not crickets');
  assert.deepEqual(bedLevels(plain, null, AMBIENCE, true), AMBIENCE.town);
});
