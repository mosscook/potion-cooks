// The dev panel's sim commands (sim/dev.js, devWave in sim/waves.js, devReveal in sim/map.js): each does what it says
// and answers the tester with devDone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, nextCost, growthReady, pantryCount, seenShare, routeProgress, COMMANDS } from '../../src/sim/index.js';

const world = makeWorld(CONTENT);
const said = (evs, pid = 'p1') => evs.filter(e => e.type === 'devDone' && e.pid === pid).map(e => e.what);

test('every dev command is documented and works while paused', () => {
  for (const c of ['devGlow', 'devRack', 'devPantry', 'devGrowth', 'devStage', 'devPebbles', 'devSkip', 'devClear', 'devWave', 'devReveal'])
    assert.ok(COMMANDS[c], c);
  const { S, cmd } = setup();
  cmd('pause', { on: true });
  S.cafe.glow = 10;
  cmd('devGlow', { fill: true });
  assert.equal(S.cafe.glow, S.cafe.max);
});

test('devGlow fills the Glow; keep holds it full every tick until turned off', () => {
  const { S, cmd, run, secs } = setup();
  S.cafe.glow = 5;
  assert.deepEqual(said(cmd('devGlow', { fill: true })), ['Glow full']);
  assert.equal(S.cafe.glow, S.cafe.max);
  cmd('devGlow', { keep: true });
  assert.equal(S.dev.keepGlow, true);
  S.cafe.glow = 1; run(1);
  assert.equal(S.cafe.glow, S.cafe.max, 'held full');
  cmd('devGlow', { keep: false });
  S.cafe.glow = 1; run(secs(0.5));
  assert.ok(S.cafe.glow < S.cafe.max, 'runs as usual again');
});

test('devRack and devPantry fill to the cafe\'s room, each kind in turn', () => {
  const { S, cmd } = setup();
  S.cafe.rack = [];
  cmd('devRack');
  assert.equal(S.cafe.rack.length, S.cafe.stats.rack);
  assert.ok(CONTENT.drinks.every((d, i) => S.cafe.rack.includes(i)), 'every drink');
  assert.deepEqual(said(cmd('devRack')), ['rack already full']);
  cmd('devPantry');
  assert.equal(pantryCount(S), S.cafe.stats.pantry ?? CONTENT.balance.forage.pantry);
});

test('devGrowth makes the next evolution pickable; devStage turns the larva into the beetle, and the save follows', () => {
  const { S, cmd } = setup({ progress: newSave(world) });
  assert.equal(S.prog.stage, 'larva');
  cmd('devGrowth');
  assert.ok(growthReady(S, world) && S.grow.pts >= nextCost(S, world));
  const evs = cmd('devStage');
  assert.ok(types(evs).includes('metamorphosed'));
  assert.equal(S.prog.stage, 'beetle');
  assert.ok(!S.cafe.stats.locked.includes('launch'), 'the beetle has its launcher');
  assert.deepEqual(said(cmd('devStage')), ['already fully grown']);
});

test('devPebbles gives pebbles (clamped)', () => {
  const { S, cmd } = setup();
  const got = S.prog.got;
  cmd('devPebbles', { n: 10 }); assert.equal(S.prog.got, got + 10);
  cmd('devPebbles', { n: 1e6 }); assert.equal(S.prog.got, got + 110);
});

test('devSkip jumps the cafe along the path, avatars come along, and never into town', () => {
  const { S, cmd } = setup();
  cmd('enter', { station: 'exit', kind: 'beast' });
  const B = S.beetle, z0 = B.z, av = S.players.p1.av, off = av.z - B.z;
  cmd('devSkip', { d: 50 });
  assert.ok(Math.abs(B.z - (z0 + 50)) < 0.01);
  assert.ok(Math.abs(av.z - B.z - off) < 0.01, 'the avatar keeps its place round the cafe');
  for (let i = 0; i < 20; i++) cmd('devSkip', { d: 200 });
  assert.ok(B.z < world.route.town.z && routeProgress(S, world) < 1, 'stops short of town');
  assert.equal(S.phase, 'play');
});

test('devClear sends every spirit about home content', () => {
  const { S, cmd, run, secs } = setup();
  run(secs(20));
  const n = S.spirits.filter(s => !s.decor && s.state !== 'content' && s.state !== 'leave').length;
  assert.ok(n > 0, 'some spirits came');
  const evs = cmd('devClear');
  assert.equal(said(evs).length, 1);
  assert.ok(S.spirits.every(s => s.decor || s.state === 'content' || s.state === 'leave'));
});

test('devWave brings the next wave\'s warning now', () => {
  const { S, cmd, run } = setup();
  if (!CONTENT.balance.waves?.on) return;
  run(1);
  assert.ok(S.waves.t > CONTENT.balance.waves.warn, 'the first wave is a while off');
  cmd('devWave');
  const evs = run(3);
  assert.ok(types(evs).includes('waveWarn') || S.waves.warn, 'the warning is out');
});

test('devReveal lifts all the fog off the map', () => {
  const { S, cmd } = setup();
  assert.ok(seenShare(S, world) < 1);
  cmd('devReveal');
  assert.equal(seenShare(S, world), 1);
});
