// The Overseer's lure and glowcap (Moss, 2026-12-16: "two more things to create that fill different strategic niches"):
// a lure draws ferals off the cafe and other towers and soaks their bites; a glowcap ripens Glow while the cafe stands in its light.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, plainSpirit } from './helpers.js';
import { towerStat, TOWER_KINDS } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const TW = CONTENT.balance.towers;
const quiet = { balance: { glow: { start: 300, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 }, frenzy: { on: false } }, route: { patrons: { count: 0 } } };
function overseer(over = quiet) {
  const g = setup({ over });
  g.S.beetle.x = 0; g.S.beetle.z = 60; g.S.beetle.h = 0;
  g.cmd('avatarKind', { kind: 'overseer' }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1;
  g.hover = (dx, dz) => Object.assign(p.av, { x: g.S.beetle.x + dx, z: g.S.beetle.z + dz, vx: 0, vz: 0 });
  g.tower = (act, kind) => g.cmd('tower', { act, kind });
  return { g, p };
}
function spirit(g, o) {
  const d = g.S.spirits.find(q => q.decor), s = { ...structuredClone(d), id: g.S.nextId++, decor: false, state: 'crave', need: 30, whiteHits: 0, hitCD: 0, stun: 0 };
  g.S.spirits.push(s); plainSpirit(g.S, q => q === s); return Object.assign(s, o);
}

test('four kinds of tower, each with its own numbers', () => {
  assert.deepEqual(TOWER_KINDS, ['sprinkler', 'snare', 'lure', 'glowcap']);
  for (const k of TOWER_KINDS) { const K = TW.kinds[k]; assert.ok(K.cost > 0 && K.hp.length === 3, k); }
  assert.ok(TW.kinds.lure.hp[0] > TW.kinds.sprinkler.hp[2], 'a lure is the toughest thing out there');
  assert.ok(TW.kinds.glowcap.cost > TW.kinds.sprinkler.cost, 'a glowcap costs the most up front');
});

test('a lure draws a feral off the cafe, even with the cafe nearer, and its bites calm the feral', () => {
  const { g } = overseer();
  g.hover(8, 0); g.tower('build', 'lure');
  const t = g.S.towers[0]; assert.equal(t.kind, 'lure');
  // a feral between the lure and the cafe, nearer the cafe: without the lure it would go for the cafe
  const B = g.S.beetle, s = spirit(g, { state: 'feral', need: 5, x: B.x + 3.5, z: B.z + 0.5 });
  const pull = towerStat(g.world, t, 'pull'); assert.ok(Math.hypot(s.x - t.x, s.z - t.z) < pull);
  const hp0 = t.hp, glow0 = g.S.cafe.glow;
  g.run(g.secs(12));
  assert.ok(t.hp < hp0, 'the feral chewed the lure');
  assert.ok(!g.events.some(e => e.type === 'feralHit'), 'and left the cafe alone');
  assert.ok(g.S.cafe.glow >= glow0 - 1e-6, 'no Glow lost to it');
  assert.ok(g.events.some(e => e.type === 'calmed' && e.sid === s.id) || s.need > 5, 'its bites calm it');
});

test('a lure pulls ferals away from a sprinkler that is nearer to them', () => {
  const { g } = overseer();
  g.hover(9, 0); g.tower('build', 'sprinkler');
  g.hover(-9, 0); g.tower('build', 'lure');
  const [sp, lure] = g.S.towers, s = spirit(g, { state: 'feral', need: 5, x: g.S.beetle.x + 4, z: g.S.beetle.z + 6 });
  sp.tank = 0;   // a dry sprinkler, so it doesn't calm the feral before it gets anywhere
  g.run(g.secs(10));
  assert.equal(sp.hp, towerStat(g.world, sp, 'hp'), 'the sprinkler is untouched');
  assert.ok(lure.hp < towerStat(g.world, lure, 'hp') || s.state !== 'feral', 'the lure took the bites');
});

test('a broken lure stops pulling', () => {
  const { g } = overseer();
  g.hover(8, 0); g.tower('build', 'lure');
  const t = g.S.towers[0]; t.hp = 0; t.broken = true;
  const B = g.S.beetle, s = spirit(g, { state: 'feral', need: 5, x: B.x + 3, z: B.z });
  g.run(g.secs(6));
  assert.ok(g.events.some(e => e.type === 'feralHit' && e.sid === s.id), 'the feral went for the cafe instead');
});

test('a glowcap ripens Glow while the cafe stands in its light, and its payback arc fills', () => {
  const { g } = overseer();
  g.hover(7, 0); g.tower('build', 'glowcap');
  const t = g.S.towers[0], K = TW.kinds.glowcap, glow0 = g.S.cafe.glow;
  assert.equal(t.spent, K.cost);
  g.run(g.secs(K.every[0] * 3 + 0.5));
  const ripe = g.events.filter(e => e.type === 'glowcapRipe');
  assert.equal(ripe.length, 3, 'once every few seconds');
  assert.ok(Math.abs(g.S.cafe.glow - (glow0 + 3 * K.glow[0])) < 0.5, `into the sac (${g.S.cafe.glow} vs ${glow0})`);
  assert.equal(t.earned, 3 * K.glow[0]);
  assert.ok(g.S.ledger.glowcap > 0, 'the ledger tallies it');
  // a broken glowcap and a cafe walked off out of its light both stop it
  t.broken = true; const n = ripe.length; g.run(g.secs(K.every[0] * 2));
  assert.equal(g.events.filter(e => e.type === 'glowcapRipe').length, n, 'broken: nothing');
  t.broken = false; g.S.beetle.z += K.light + 2; g.run(g.secs(K.every[0] * 2));
  assert.equal(g.events.filter(e => e.type === 'glowcapRipe').length, n, 'out of the light: nothing');
});

test('levelling a glowcap ripens more, faster', () => {
  const K = TW.kinds.glowcap;
  assert.ok(K.glow[2] / K.every[2] > K.glow[0] / K.every[0] * 2, 'level 3 earns more than twice level 1');
  // and it pays back: build plus the pours to level 3 come back within a few minutes at level 3
  const putIn = K.cost + (TW.ups[0] + TW.ups[1]) * TW.pour.glow, perSec = K.glow[2] / K.every[2];
  assert.ok(putIn / perSec < 300, `pays back in ${Math.round(putIn / perSec)} s`);
});
