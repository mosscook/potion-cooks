// Calls across the room (src/sim/calls.js, content/calls.js; the unified design's PR 5): forage pins for what the
// Bar's shelf lacks, and the road ahead called out while the cafe walks.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { forageNeeds, pinPlant, bossGarnishes, garnishFits, ripe, isSeen, mapGrid } from '../../src/sim/index.js';

const C = CONTENT.balance.calls;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };

function empty(g) { for (const s of g.S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; } }
function inLine(g, { want = 0, mood = 'gloomy', temp = null, k = 0 } = {}) {
  const { S } = g, B = S.beetle, s = S.spirits.filter(o => !o.decor)[k];
  Object.assign(s, { kind: 'spirit', want, left: 1, state: 'wait', since: S.time - 1 + k * 0.01, patience: 999, need: 50, drain: 0, x: B.x - 2.9, z: B.z + k * 0.6, mood, temp });
  for (const f of ['reg', 'hop', 'curl', 'alt', 'cling']) delete s[f]; return s;
}
function fresh() { const g = setup({ over: quiet }); empty(g); g.S.cafe.pantry.fill(0); g.run(g.secs(1)); return g; }
const reveal = g => { const all = (2 ** mapGrid(g.world).cols - 1) >>> 0; g.S.map.seen = g.S.map.seen.map(() => all); };

test('a patron whose tell the shelf cannot answer puts up a pin, for a fix that suits its temperature', () => {
  const g = fresh(), { S, world } = g;
  inLine(g, { mood: 'gloomy', temp: 'cool' });
  const ev = g.run(g.secs(C.every + 0.1));
  const up = ev.filter(e => e.type === 'pinUp');
  assert.equal(up.length, 1); assert.equal(up[0].k, ING('ambersap'), 'gloomy and wanting cool: Amber sap (Emberberry is warm)'); assert.equal(up[0].why, 'line');
  assert.deepEqual(S.calls.pins.map(p => [p.k, p.why, p.n]), [[ING('ambersap'), 'line', 1]]);
  assert.ok(garnishFits(world, 'gloomy', S.calls.pins[0].k));
  // no new pinUp while the need stays
  assert.equal(types(g.run(g.secs(3))).filter(t => t === 'pinUp').length, 0);
  // the item reaches the shelf: the pin is met and goes
  S.cafe.pantry[ING('ambersap')] = 1;
  const met = g.run(g.secs(C.every + 0.1));
  assert.deepEqual(met.filter(e => e.type === 'pinMet').map(e => e.k), [ING('ambersap')]);
  assert.equal(S.calls.pins.length, 0);
});

test('a fix already on the shelf, or in a prepared jar, needs no pin; a patron that leaves takes its pin with it', () => {
  const g = fresh(), { S } = g;
  S.prep.jars[ING('emberberry')] = 2;   // a prepared jar answers gloomy
  inLine(g, { mood: 'gloomy' });
  g.run(g.secs(1)); assert.equal(S.calls.pins.length, 0);
  S.prep.jars[ING('emberberry')] = 0;
  g.run(g.secs(1)); assert.equal(S.calls.pins.length, 1);
  const s = S.spirits.filter(o => !o.decor)[0]; s.state = 'wander'; s.z = 9999;
  const ev = g.run(g.secs(1));
  assert.equal(S.calls.pins.length, 0); assert.ok(!types(ev).includes('pinMet'), 'gone, not met');
});

test('at most three pins, the ones fixing the most patrons first; a boss special\'s garnish comes before them', () => {
  const g = fresh(), { S, world } = g;
  ['sleepy', 'sleepy', 'jittery', 'gloomy', 'peckish'].forEach((mood, k) => inLine(g, { mood, k }));
  g.run(g.secs(1));
  assert.equal(S.calls.pins.length, C.pins);
  assert.ok(garnishFits(world, 'sleepy', S.calls.pins[0].k) && S.calls.pins[0].n === 2, 'the sleepy pair first');
  // the Lantern Matriarch wants its special: its garnish goes first
  S.bosses.list.push({ id: 'B9', kind: 'matriarch', st: 'come', x: 0, z: S.beetle.z + 30 });
  const want = bossGarnishes(S, world); assert.equal(want.length, 1);
  g.run(g.secs(1));
  assert.equal(S.calls.pins[0].k, want[0].ing); assert.equal(S.calls.pins[0].why, 'boss'); assert.equal(S.calls.pins.length, C.pins);
});

test('a pin points at the nearest ripe plant of it on ground the Map has seen, never into the fog', () => {
  const g = fresh(), { S, world } = g;
  const k = ING('emberberry');
  assert.equal(pinPlant(S, world, k), -1, 'all fog: no spot');
  reveal(g);
  const p = pinPlant(S, world, k);
  const ripeOnes = world.plants.map((q, j) => j).filter(j => world.plants[j].g === k && !world.plants[j].yard && ripe(S, world, j) && Math.hypot(world.plants[j].x - S.beetle.x, world.plants[j].z - S.beetle.z) <= C.reach);
  if (!ripeOnes.length) assert.equal(p, -1);
  else {
    assert.ok(p >= 0 && world.plants[p].g === k && ripe(S, world, p) && isSeen(S, world, world.plants[p].x, world.plants[p].z));
    const d = j => Math.hypot(world.plants[j].x - S.beetle.x, world.plants[j].z - S.beetle.z);
    assert.ok(ripeOnes.every(j => d(j) >= d(p) - 1e-9), 'the nearest');
  }
  inLine(g, { mood: 'gloomy', temp: 'warm' });
  g.run(g.secs(1));
  assert.equal(S.calls.pins[0].p, pinPlant(S, world, S.calls.pins[0].k));
});

test('while the cafe walks, the road ahead is called out: each tell once in a while, a wave\'s colours once', () => {
  const g = fresh(), { S } = g;
  g.cmd('devShut', { on: true }); g.run(g.secs(1));
  const sp = S.spirits.filter(o => !o.decor);
  sp.slice(0, 3).forEach((s, j) => Object.assign(s, { state: 'crave', z: S.beetle.z + 12 + j * 6, x: S.beetle.x + (j ? 3 : -3), kind: 'spirit', mood: j < 2 ? 'sleepy' : 'peckish', temp: null, need: 40, drain: 0 }) && delete s.wave);
  let ev = g.run(g.secs(C.ahead.every + 0.1));
  const calls = ev.filter(e => e.type === 'aheadCall' && e.mood);
  assert.deepEqual(calls.map(e => e.mood).sort(), ['peckish', 'sleepy']);
  assert.equal(calls.find(e => e.mood === 'sleepy').n, 2);
  ev = g.run(g.secs(C.ahead.again / 2));
  assert.equal(ev.filter(e => e.type === 'aheadCall' && e.mood).length, 0, 'not again so soon');
  ev = g.run(g.secs(C.ahead.again / 2 + 1.5));
  assert.ok(ev.some(e => e.type === 'aheadCall' && e.mood === 'sleepy'), 'again after a while');
  // a wave ready to come: its colours, once
  Object.assign(S.waves, { armed: true, active: null, preview: { n: 3, queue: ['spirit', 'spirit'], wants: [1, 1] } });
  ev = g.run(g.secs(3));
  assert.deepEqual(ev.filter(e => e.type === 'aheadCall' && e.pods).map(e => e.pods), [[1]]);
  // parked and open: no road calls
  g.cmd('devShut', { on: false }); g.run(g.secs(4));
  S.calls.said = {};
  ev = g.run(g.secs(3)); assert.equal(ev.filter(e => e.type === 'aheadCall').length, 0);
});

test('calls are plain data and come out the same on every machine', () => {
  const play = () => { const g = fresh(); ['gloomy', 'sleepy'].forEach((mood, k) => inLine(g, { mood, k })); g.cmd('devShut', { on: true }); return types(g.run(g.secs(20))).filter(t => /^(pin|ahead)/.test(t)).join(); };
  assert.equal(play(), play());
  const g = fresh(); inLine(g); g.run(g.secs(1));
  assert.deepEqual(JSON.parse(JSON.stringify(g.S.calls)), g.S.calls);
  assert.ok(forageNeeds(g.S, g.world).length === 1);
});
