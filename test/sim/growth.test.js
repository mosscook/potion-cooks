// The cafe grows: Growth from content patrons, waves and finds; picking an evolution; the molt (standing still,
// the beetle held); evolutions changing the cafe's numbers; pebbles; and the family's save folding runs back in.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import * as growthMod from '../../src/sim/growth.js';
import { makeWorld, newGame, cafeStats, canEvolve, evoChoices, moltCost, newSave, cleanSave, saveAfter, saveMoment, runPebbles } from '../../src/sim/index.js';

const GR = CONTENT.balance.growth, PB = CONTENT.balance.pebbles;
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } } };
const world = makeWorld(CONTENT);
const prog = evo => ({ stage: 'beetle', evo });

test('a fresh cafe: no evolutions, and its numbers are balance.js\'s', () => {
  const { S } = setup();
  assert.deepEqual(S.prog, { stage: 'beetle', evo: [], pebbles: 0, got: 0, molts: 0 });
  assert.deepEqual(S.grow.pts, 0);
  const B = CONTENT.balance;
  assert.equal(S.cafe.stats.steer, B.beetle.steerSpeed); assert.equal(S.cafe.stats.rack, B.rack.max);
  assert.equal(S.cafe.max, B.glow.max); assert.equal(S.cafe.stats.pantry, B.forage.pantry);
});

test('the tree: tier 1 first, then the next tier of the same branch; "soon" nodes and tiers above the stage never', () => {
  assert.ok(canEvolve(world, prog([]), 'stride'));
  assert.ok(!canEvolve(world, prog([]), 'surefoot'), 'needs Stride first');
  assert.ok(canEvolve(world, prog(['stride']), 'surefoot'));
  assert.ok(!canEvolve(world, prog(['stride']), 'stride'), 'already has it');
  assert.ok(!canEvolve(world, prog([]), 'burrow'), 'not playable yet');
  assert.ok(!canEvolve(world, prog(['shelves', 'larder']), 'kettle'), 'tier 3 is past the beetle');
  assert.deepEqual(evoChoices(world, prog([])).sort(), ['bigsac', 'brewor', 'foragor', 'navigator', 'servor', 'shelves', 'stride', 'thick']);
  assert.ok(!canEvolve(world, prog([]), 'launchor'), 'the Launchor is tier 2: it needs a Crew bot first');
  assert.ok(canEvolve(world, prog(['servor']), 'launchor'));
});

test('evolutions change the numbers: x for rates, + for sizes', () => {
  const B = CONTENT.balance, st = cafeStats(world, prog(['stride', 'surefoot', 'bigsac', 'slowburn', 'thick', 'quiet', 'shelves', 'larder']));
  assert.ok(Math.abs(st.steer - B.beetle.steerSpeed * 1.2) < 1e-9);
  assert.equal(st.terrain, 0.5); assert.equal(st.walk, 0.75); assert.equal(st.hit, 0.6); assert.equal(st.notice, 0.7);
  assert.equal(st.glowMax, B.glow.max + 25); assert.equal(st.rack, B.rack.max + 4); assert.equal(st.pantry, B.forage.pantry + 8);
});

test('molt costs rise: the list, then x costUp each', () => {
  assert.deepEqual([0, 1, 2, 3, 4].map(n => moltCost(world, n)), GR.costs);
  assert.equal(moltCost(world, 5), Math.round(GR.costs.at(-1) * GR.costUp));
});

test('content patrons and cleared waves pay Growth and pebbles; the bar says when it is full', () => {
  const g = setup({ over: quiet });
  const ev = [{ type: 'served', left: 0 }, { type: 'served', left: 1 }, { type: 'waveCleared', n: 3 }];
  g.S.grow.pts = GR.costs[0] - GR.content - GR.wave;
  // stepGrowth reads a tick's events
  const S = g.S, out = [...ev]; growthMod.stepGrowth(S, g.world, 1 / 30, out, true);
  assert.equal(S.grow.pts, GR.costs[0]);
  assert.equal(S.prog.got, PB.content + PB.wave * 3, 'a patron still wanting more pays nothing yet');
  assert.ok(types(out).includes('growthReady'));
});

test('picking an evolution, then the molt: it waits for the beetle to stand still, holds it, then applies', () => {
  const g = setup({ over: quiet }), { S } = g;
  g.cmd('evolve', { id: 'stride' });
  assert.equal(S.grow.next, null, 'not before the bar is full');
  S.grow.pts = GR.costs[0] + 5;
  g.cmd('evolve', { id: 'surefoot' }); assert.equal(S.grow.next, null, 'not a tier 2 before its tier 1');
  assert.ok(types(g.cmd('evolve', { id: 'stride' })).includes('evoPicked'));
  // steering: no molt while it walks
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 });
  g.run(g.secs(3)); assert.equal(S.grow.molt, null); assert.ok(S.beetle.speed > 1);
  g.cmd('stick', { x: 0, y: 0 }); g.run(g.secs(4));
  assert.ok(S.grow.molt, 'started once it stood still'); assert.ok(g.events.some(e => e.type === 'moltStart'));
  // molting: the stick does nothing
  g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(2)); assert.ok(Math.abs(S.beetle.speed) < 0.05, 'held while it sheds');
  g.run(g.secs(GR.molt.time));
  assert.deepEqual(S.prog.evo, ['stride']); assert.equal(S.prog.molts, 1); assert.equal(S.grow.pts, 5);
  assert.ok(Math.abs(S.cafe.stats.steer - CONTENT.balance.beetle.steerSpeed * 1.2) < 1e-9);
  assert.ok(g.events.some(e => e.type === 'molted' && e.id === 'stride'));
  g.run(g.secs(3)); assert.ok(S.beetle.speed > CONTENT.balance.beetle.steerSpeed, 'walks faster now');
});

test('Bigger sac makes room for more Glow; Shelves for more drinks', () => {
  const g = setup({ over: quiet }), { S } = g;
  S.grow.pts = 999; S.cafe.glow = S.cafe.max;
  g.cmd('evolve', { id: 'bigsac' }); g.run(g.secs(GR.molt.after + GR.molt.time + 1));
  assert.equal(S.cafe.max, CONTENT.balance.glow.max + 25);
  g.cmd('evolve', { id: 'shelves' }); g.run(g.secs(GR.molt.after + GR.molt.time + 1));
  assert.equal(S.cafe.stats.rack, CONTENT.balance.rack.max + 4);
});

test('a Beast standing on a Beast-only top for the first time is a find', () => {
  const g = setup({ over: quiet }), { S, world: w } = g;
  const i = w.perches.findIndex(o => o.beastOnly), o = w.perches[i];
  g.cmd('avatarKind', { kind: 'beast' }); g.cmd('enter', { station: 'exit' });
  const a = S.players.p1.av; Object.assign(a, { x: o.x, z: o.z, y: o.top, vx: 0, vz: 0, vy: 0, ground: true });
  const out = g.run(1);
  assert.ok(out.some(e => e.type === 'found' && e.i === i)); assert.equal(S.grow.pts, GR.find);
  g.run(5); assert.equal(S.grow.pts, GR.find, 'once only');
});

test('winning banks a pebble per Glow left (balance.pebbles.glowPer) on top of what the run earned', () => {
  const g = setup({ over: quiet }), { S } = g;
  S.cafe.glow = 57; S.prog.got = 5; S.beetle.z = g.world.route.town.z + 1;
  const out = g.run(1);
  assert.ok(types(out).includes('won')); assert.equal(runPebbles(S, g.world, true), 5 + Math.floor(57 / PB.glowPer));
});

test('the save: cleaned on the way in, molts keep evolutions, a win banks every pebble, a loss a share', () => {
  const junk = cleanSave({ v: 3, stage: 'dragon', evo: ['stride', 'nope', 'stride', 3], pebbles: -4, runs: '2', won: 1.7 }, world);
  assert.deepEqual(junk, { ...newSave(world), evo: ['stride'], runs: 2, won: 1 });
  assert.equal(newSave(world).stage, 'larva', 'a new family starts as the larva');
  assert.equal(cleanSave({ v: 1, stage: 'beetle', pebbles: 5 }, world).stage, 'larva', 'saves from before the larva start over as one');
  assert.deepEqual(cleanSave({ v: 2, stage: 'beetle', evo: ['stride'], pebbles: 9, town: { pack: 1 } }, world), { ...newSave(world), pebbles: 9, town: { pack: 1 } }, 'version 2 saves start the cafe over (Moss 2026-12-18) and keep their pebbles and town upgrades');
  const S = newGame(world, { progress: { ...newSave(world), stage: 'beetle', evo: ['bigsac'], pebbles: 30 } });
  assert.equal(S.cafe.max, CONTENT.balance.glow.max + 25, 'a run starts from the save');
  assert.equal(S.prog.pebbles, 30);
  S.prog.evo.push('stride'); S.prog.got = 21;
  const base = { ...newSave(world), stage: 'beetle', evo: ['bigsac'], pebbles: 30 };
  assert.deepEqual(saveAfter(base, S, 'molted', world), { ...base, evo: ['bigsac', 'stride'] });
  const won = saveAfter(base, S, 'won', world);
  assert.equal(won.pebbles, 30 + 21 + Math.floor(S.cafe.glow / PB.glowPer)); assert.equal(won.runs, 1); assert.equal(won.won, 1);
  const lost = saveAfter(base, S, 'lost', world);
  assert.equal(lost.pebbles, 30 + Math.floor(21 * PB.lostKeep)); assert.equal(lost.lost, 1);
  assert.equal(runPebbles(S, world, false), Math.floor(21 * PB.lostKeep));
  assert.equal(saveMoment([{ type: 'served' }, { type: 'molted' }]), 'molted'); assert.equal(saveMoment([{ type: 'served' }]), null);
});
