// Pets (content/pets.js, sim/pets.js, the pet shop in content/town.js): bought with the family's pebbles at Tansy's
// pet burrow, kept in the save, and each player takes one of the family's pets along (or none). Only for company:
// nothing else in the game changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { townSpots, cafeStats, cleanSave, saveAfter, saveMoment, ownsPet, familyPets, allShops, applyStats, purseOf } from '../../src/sim/index.js';
import { PETS, PET_IDS } from '../../src/content/pets.js';

const SAVE = { v: 3, stage: 'beetle', pebbles: 200 };
const OWNS = { ...SAVE, town: { firefly: 1, mossling: 1 } };
const MOVES = ['hover', 'drift', 'glide', 'hop', 'scurry', 'flutter', 'orbit'];   // (art/pets.js MOVES)
const town = (o = {}) => setup({ phase: 'town', progress: SAVE, ...o });
const atStall = (S, world, pid, id) => { const st = townSpots(world).shops[id].stall; Object.assign(S.players[pid].tw, { x: st.x + Math.sin(st.h) * 1.5, z: st.z + Math.cos(st.h) * 1.5 }); };

test('the pets: unique ids that clash with no other shop item, prices up the list, known ways of moving', () => {
  const { world } = setup();
  assert.ok(PETS.list.length >= 5);
  assert.equal(new Set(PET_IDS).size, PET_IDS.length);
  const items = allShops(world).flatMap(s => s.items.map(i => i.id));
  assert.equal(new Set(items).size, items.length, 'every town item id is unique, pets included');
  const shop = world.content.balance.town.shops.find(s => s.id === 'pets');
  assert.ok(shop?.pen && shop.keeper === 'tansy', "Tansy's pet burrow is in Mushroom Hollow, with a pen");
  assert.deepEqual(shop.items.map(i => i.id), PET_IDS, 'the shop sells every pet, in order');
  for (const [i, p] of PETS.list.entries()) {
    assert.ok(MOVES.includes(p.move), p.id);
    assert.ok(p.price > 0 && (i === 0 || p.price >= PETS.list[i - 1].price), `${p.id} costs more than the one before`);
    const it = shop.items[i]; assert.ok(it.pet && it.levels.length === 1 && Object.keys(it.levels[0].fx).length === 0, `${p.id}: one level, no fx`);
  }
  assert.ok(world.content.balance.town.npcs.some(n => n.id === 'tansy'), 'the keeper is one of the townsfolk');
});

test('buying a pet: your pebbles go, the family owns it, it tags along after its buyer, the save keeps it', () => {
  const { S, run, cmd, world } = town(); run(1);
  assert.equal(cmd('buy', { item: 'firefly' }).length, 0, 'away from the pet shop: nothing');
  atStall(S, world, 'p1', 'pets');
  const ev = cmd('buy', { item: 'firefly' });
  assert.deepEqual(types(ev), ['bought', 'pet']);
  assert.equal(purseOf(S.prog, S.players.p1), SAVE.pebbles - PETS.list.find(p => p.id === 'firefly').price, 'from your own purse (the family\'s were shared out on arrival: sim/purses.js)');
  assert.equal(S.players.p1.pet, 'firefly'); assert.ok(ownsPet(S, world, 'firefly'));
  assert.equal(saveMoment(ev), 'bought');
  const save = saveAfter(cleanSave(SAVE, world), S, 'bought', world);
  assert.deepEqual(save.town, { firefly: 1 });
  assert.deepEqual(cleanSave(save, world).town, { firefly: 1 }, 'a save keeps its pets');
  assert.ok(types(cmd('buy', { item: 'firefly' })).includes('soldOut'), 'one of each: the family has it');
  S.prog.purses.p1 = 3; assert.ok(types(cmd('buy', { item: 'emberkin' })).includes('cantAfford'));
});

test('take a pet along: only one the family owns; another, or none; the same pet for two players', () => {
  const g = setup({ progress: OWNS, players: ['p1', 'p2'] }); g.run(1);
  const { S, cmd, world } = g;
  assert.deepEqual(familyPets(S, world), ['firefly', 'mossling']);
  assert.equal(cmd('pet', { pet: 'emberkin' }).length, 0, 'not owned: nothing'); assert.equal(S.players.p1.pet, undefined);
  assert.equal(cmd('pet', { pet: 'dragon' }).length, 0, 'no such pet');
  assert.equal(cmd('pet', { pet: 42 }).length, 0);
  assert.deepEqual(cmd('pet', { pet: 'mossling' }), [{ type: 'pet', pid: 'p1', pet: 'mossling' }]);
  assert.equal(cmd('pet', { pet: 'mossling' }).length, 0, 'already along: no event');
  cmd('pet', { pet: 'mossling' }, 'p2'); assert.equal(S.players.p2.pet, 'mossling', 'siblings can each take the same pet');
  cmd('pet', { pet: 'firefly' }); assert.equal(S.players.p1.pet, 'firefly');
  assert.deepEqual(cmd('pet', { pet: null }), [{ type: 'pet', pid: 'p1', pet: null }]);
  assert.ok(!('pet' in S.players.p1), 'put away');
});

test('the pet command works any time: in a run, paused, in town, on the end card', () => {
  const g = setup({ progress: OWNS }); g.run(1);
  g.cmd('pause', { on: true });
  assert.ok(g.S.pause.on, 'paused');
  g.cmd('pet', { pet: 'firefly' }); assert.equal(g.S.players.p1.pet, 'firefly', 'while paused');
  g.S.phase = 'won'; g.cmd('pet', { pet: 'mossling' }); assert.equal(g.S.players.p1.pet, 'mossling', 'on the end card');
  const t = town({ progress: OWNS }); t.run(1); t.cmd('pet', { pet: 'firefly' }); assert.equal(t.S.players.p1.pet, 'firefly', 'in town');
  const n = setup(); n.run(1); n.cmd('pet', { pet: 'firefly' }); assert.equal(n.S.players.p1.pet, undefined, 'a game with no save owns no pets');
});

test('pets are only for company: owning one, or having it along, changes none of the cafe numbers', () => {
  const plain = setup({ progress: SAVE }); plain.run(1);
  const pets = setup({ progress: { ...SAVE, town: Object.fromEntries(PET_IDS.map(id => [id, 1])) } }); pets.run(1);
  pets.cmd('pet', { pet: PET_IDS[0] }); applyStats(pets.S, pets.world);
  assert.deepEqual(cafeStats(pets.world, pets.S.prog), cafeStats(plain.world, plain.S.prog));
  assert.deepEqual(pets.S.cafe.stats, plain.S.cafe.stats);
});
