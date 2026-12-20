// Mushroom Hollow, the town between runs (src/sim/town.js, content/town.js): walking, the townsfolk, talking,
// shops, the pebbles (your own purse: sim/purses.js) and save, and everyone boarding to set off.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { townSpots, talkable, shopNear, nextPrice, cafeStats, cleanSave, saveAfter, saveMoment, stepPlayer, packSize, harvest, nearBoard, purseOf, TICK } from '../../src/sim/index.js';

const SAVE = { v: 3, stage: 'beetle', pebbles: 100 };
const town = (o = {}) => setup({ phase: 'town', progress: SAVE, ...o });
// stand player pid at (x, z) (after the first tick placed their spirit)
const at = (S, pid, x, z) => Object.assign(S.players[pid].tw, { x, z });
// a spot in front of a shop's stall, within reach of its keeper
const atStall = (world, id) => { const st = townSpots(world).shops[id].stall; return [st.x + Math.sin(st.h) * 1.5, st.z + Math.cos(st.h) * 1.5]; };

test('a town game holds the town; a run has none', () => {
  const t = town(); t.run(1);
  assert.equal(t.S.phase, 'town');
  assert.equal(t.S.town.npcs.length, t.world.content.balance.town.npcs.length);
  assert.ok(t.S.players.p1.tw, 'your spirit appears in town');
  const r = setup(); r.run(1);
  assert.equal(r.S.town, null); assert.equal(r.S.players.p1.tw, undefined);
});

test('the stick walks your spirit, around the well and inside the town', () => {
  const { S, run, cmd, world, secs } = town();
  run(1); const W = world.content.balance.town.walk;
  at(S, 'p1', 0, -6); cmd('stick', { x: 0, y: -1 }); run(secs(0.5));
  assert.ok(S.players.p1.tw.z > -6 + W.speed * 0.4, 'up on the stick walks north');
  run(secs(3));   // straight into the well
  const [wx, wz, wr] = world.content.balance.town.well;
  assert.ok(Math.hypot(S.players.p1.tw.x - wx, S.players.p1.tw.z - wz) >= wr + W.pad - 1e-6, 'the well stops it');
  at(S, 'p1', 0, -W.radius + 1); cmd('stick', { x: 0, y: 1 }); run(secs(3));
  assert.ok(Math.hypot(S.players.p1.tw.x, S.players.p1.tw.z) <= W.radius + 1e-6, 'the edge of town stops it');
});

test('a client predicting its own spirit moves it exactly as the sim does', () => {
  const { S, run, cmd, world } = town(); run(1);
  cmd('stick', { x: 0.6, y: -0.8 });
  const copy = structuredClone(S.players.p1);
  run(10); for (let i = 0; i < 10; i++) stepPlayer(S, world, copy, TICK, [], true);
  assert.deepEqual(copy.tw, S.players.p1.tw);
});

test('talk: only within reach, one line after another, a keeper opens its shop', () => {
  const { S, run, cmd, world } = town(); run(1);
  at(S, 'p1', 0, -20);
  assert.equal(cmd('talk', { npc: 'loop' }).length, 0, 'too far away');
  at(S, 'p1', ...atStall(world, 'weaver'));
  assert.ok(talkable(S, world, S.players.p1).some(o => o.id === 'loop'));
  const e1 = cmd('talk', { npc: 'loop' }).find(e => e.type === 'talk'), e2 = cmd('talk', { npc: 'loop' }).find(e => e.type === 'talk');
  assert.deepEqual([e1.line, e2.line, e1.shop], [0, 1, 'weaver']);
  const n = S.town.npcs.find(o => o.id === 'loop'); assert.ok(n.hold > 0); assert.equal(n.with, 'p1');
  assert.equal(shopNear(S, world, S.players.p1), 'weaver');
});

test('townsfolk walk their routes and stop to talk', () => {
  const { S, run, cmd, secs, world } = town(); run(1);
  const pip = () => S.town.npcs.find(o => o.id === 'pip'), x0 = pip().x, z0 = pip().z;
  run(secs(2)); assert.ok(Math.hypot(pip().x - x0, pip().z - z0) > 1, 'Pip runs about');
  at(S, 'p1', pip().x, pip().z - 1.5); cmd('talk', { npc: 'pip' });
  const x1 = pip().x, z1 = pip().z; run(secs(1));
  assert.deepEqual([pip().x, pip().z], [x1, z1], 'stands still while talking');
  run(secs(4)); assert.ok(Math.hypot(pip().x - x1, pip().z - z1) > 0.5, 'and runs on after');
  void world;
});

test('buy: at the shop, with your pebbles, level by level, kept in the save', () => {
  const { S, run, cmd, world } = town(); run(1);
  const mine = () => purseOf(S.prog, S.players.p1);
  assert.equal(mine(), 100, "the family's pebbles are shared out as the visit begins: all to the one player");
  assert.equal(cmd('buy', { item: 'pack' }).length, 0, 'not at the shop: nothing happens');
  at(S, 'p1', ...atStall(world, 'weaver'));
  const ev = cmd('buy', { item: 'pack' }), b = ev.find(e => e.type === 'bought');
  assert.deepEqual([b.item, b.level, b.price], ['pack', 1, 12]);
  assert.equal(mine(), 88); assert.equal(S.prog.pebbles, 0); assert.deepEqual(S.prog.town, { pack: 1 });
  assert.equal(saveMoment(ev), 'bought');
  const save = saveAfter(cleanSave(SAVE, world), S, 'bought', world);
  assert.deepEqual(save.purses, { p1: 88 }); assert.equal(save.pebbles, 0); assert.deepEqual(save.town, { pack: 1 });
  assert.equal(cmd('buy', { item: 'jars' }).length, 0, "the potter's item isn't sold at the weaver");
  cmd('buy', { item: 'pack' }); cmd('buy', { item: 'pack' });   // 30 + 60 > 88: the second can't be paid
  assert.equal(S.prog.town.pack, 2); assert.equal(mine(), 58);
  assert.ok(types(cmd('buy', { item: 'pack' })).includes('cantAfford'));
  S.prog.purses.p1 = 999; cmd('buy', { item: 'pack' }); cmd('buy', { item: 'pack' });
  assert.equal(S.prog.town.pack, 4); assert.equal(nextPrice(world, S.prog, 'pack'), null);
  assert.ok(types(cmd('buy', { item: 'pack' })).includes('soldOut'));
});

test("town commands do nothing during a run, and run commands do nothing in town", () => {
  const r = setup({ progress: { ...SAVE } }); r.run(1);
  assert.equal(r.cmd('buy', { item: 'pack' }).length, 0); assert.equal(r.cmd('board', { on: true }).length, 0);
  const t = town(); t.run(1);
  assert.equal(t.cmd('enter', { station: 'steer' }).length, 0); assert.equal(t.S.players.p1.mode, 'deck');
});

test('upgrades change the cafe: pack, shelf, pantry, sac and walking cost', () => {
  const { world } = setup(), base = cafeStats(world, { stage: 'beetle', evo: [] });
  const up = cafeStats(world, { stage: 'beetle', evo: [], town: { pack: 2, rack: 1, jars: 3, wick: 1, oil: 2 } });
  assert.equal(up.pack, base.pack + 5); assert.equal(up.rack, base.rack + 2); assert.equal(up.pantry, base.pantry + 14);
  assert.equal(up.glowMax, base.glowMax + 8); assert.ok(Math.abs(up.walk - base.walk * 0.92 * 0.92) < 1e-9);
  // a run started from that save has the bigger pack: the Beast picks a 6th ingredient
  const r = setup({ progress: { ...SAVE, town: { pack: 1 } } }); r.run(1);
  assert.equal(packSize(r.S, r.world), base.pack + 2);
  const p = r.S.players.p1; p.mode = 'exit'; p.av = { kind: 'beast', x: 0, y: 0, z: 0 }; p.pack = [0, 0, 0, 0, 0];
  const k = r.world.plants.findIndex(() => true); r.S.forage.plants[k] = 0;
  Object.assign(p.av, { x: r.world.plants[k].x, z: r.world.plants[k].z, y: r.world.plants[k].y ?? r.world.hgt(r.world.plants[k].x, r.world.plants[k].z) });
  const ev = []; harvest(r.S, r.world, p, ev);
  assert.ok(ev.some(e => e.type === 'harvested'), 'the bigger pack has room'); assert.equal(p.pack.length, base.pack + 2);
});

test('a save keeps only known upgrades, at most their levels', () => {
  const { world } = setup();
  assert.deepEqual(cleanSave({ v: 3, town: { pack: 99, rack: -1, bogus: 2, jars: '2' } }, world).town, { pack: 4, jars: 2 });
  assert.equal(cleanSave({ v: 3 }, world).town, undefined);
});

test('everyone aboard sets off; boarding again steps back out by the hatch', () => {
  const { S, run, cmd, world } = town({ players: ['p1', 'p2'] }); run(1);
  at(S, 'p1', ...world.content.balance.town.gate.board); assert.ok(nearBoard(world, S.players.p1));
  const e1 = cmd('board', { on: true }, 'p1');
  assert.ok(e1.some(e => e.type === 'boarded' && !e.all)); assert.ok(!types(e1).includes('setOff'));
  cmd('board', { on: false }, 'p1'); assert.equal(S.players.p1.tw.board, false);
  assert.ok(nearBoard(world, S.players.p1), 'steps out by the hatch');
  cmd('board', { on: true }, 'p1');
  const e2 = cmd('board', { on: true }, 'p2');
  assert.ok(types(e2).includes('setOff')); assert.equal(S.town.off, true);
  assert.equal(types(run(5)).filter(t => t === 'setOff').length, 0, 'once');
});

test('the last one still walking leaving the room sets the others off', () => {
  const { S, run, cmd } = town({ players: ['p1', 'p2'] }); run(1);
  cmd('board', { on: true }, 'p1');
  delete S.players.p2;
  assert.ok(types(run(1)).includes('setOff'));
});

test('same commands, same town', () => {
  const play = () => { const t = town({ players: ['p1', 'p2'] }); t.run(1); t.cmd('stick', { x: 0.3, y: -1 }); t.run(40); t.cmd('stick', { x: -1, y: 0 }, 'p2'); t.run(40); return JSON.stringify(t.S); };
  assert.equal(play(), play());
});
