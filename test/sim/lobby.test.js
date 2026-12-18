// The practice lobby (Moss, 2026-12-17; sim/lobby.js, sim/yard.js): potioncooks.com opens on a practice run in the glade.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { makeLobby, onPad, ripe, skyOf, saveMoment, queue, makeWorld, newGame, nearestPlant, cacheTargets, cacheHit } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const L = CONTENT.balance.lobby;
// a lobby with the given players, the family's save (none: a new family's larva)
function lobby({ players = ['p1'], progress = { v: 3, stage: 'larva', evo: [] }, seed = 7 } = {}) {
  const g = setup({ players, progress, glade: true, seed }); makeLobby(g.S, g.world); return g;
}
// player pid out as its avatar, standing at (x, z)
function out(g, pid, x, z) {
  g.cmd('enter', { station: 'exit' }, pid);
  const p = g.S.players[pid]; Object.assign(p.av, { x, z, vx: 0, vz: 0, speed: 0 }); p.av.y = g.world.hgt(x, z);
  return p;
}

test('the lobby is a run in the glade with no route patrons, full Glow and no growth', () => {
  const g = lobby();
  assert.equal(g.S.phase, 'play'); assert.ok(g.S.lobby);
  assert.equal(g.S.spirits.filter(s => !s.decor).length, 0, 'the route patrons stay out on the route');
  assert.equal(g.S.cafe.glow, g.S.cafe.max); assert.equal(g.S.grow, null);
  assert.ok(!g.S.cafe.stats.locked.includes('automate'), 'every bot can be switched on');
  const plain = setup({ glade: true }); assert.equal(plain.S.lobby, null, 'a real run has no lobby');
});

test('a trickle of friendly patrons: they come to be served, never turn feral and never give up', () => {
  const g = lobby({ progress: { v: 3, stage: 'beetle', evo: [] } });
  g.run(g.secs(240));
  const kinds = new Set(g.events.filter(e => e.type === 'lobbyPatron').map(e => e.kind));
  assert.ok(g.events.filter(e => e.type === 'lobbyPatron').length >= 4, 'patrons keep coming');
  assert.ok(kinds.size >= 2, 'of several kinds');
  for (const t of ['feral', 'impatient', 'driftedOff', 'feralHit', 'lost', 'group', 'rush', 'boss', 'waveWarn', 'waveStart']) assert.ok(!types(g.events).includes(t), `no ${t}`);
  const here = g.S.spirits.filter(s => !s.decor);
  assert.ok(here.length <= L.patrons.max + 3, 'only a few at once');
  assert.ok(queue(g.S).length >= 1, 'they line up at the window');
  for (const s of here) assert.ok(Math.hypot(s.x - g.world.route.glade.x, s.z - g.world.route.glade.z) <= L.roam + 1e-6, 'round the glade');
  assert.equal(g.S.cafe.glow, g.S.cafe.max, 'the Glow never runs low');
});

test('they are served at the window like anyone else', () => {
  const g = lobby({ progress: { v: 3, stage: 'beetle', evo: [] } });
  g.cmd('enter', { station: 'counter' });
  g.S.cafe.rack = [0, 0, 1, 1, 2, 2, 0, 1, 2];
  let served = 0;
  for (let i = 0; i < 120 && !served; i++) {
    g.run(g.secs(1));
    const s = queue(g.S)[0]; if (s && g.S.cafe.rack.includes(s.want)) served += g.cmd('drink', { i: s.want }).filter(e => e.type === 'served').length;
  }
  assert.ok(served >= 1);
});

test('everyone on the start pad for the count starts the run; stepping off stops it', () => {
  const g = lobby({ players: ['p1', 'p2'] }), P = L.pads.start;
  out(g, 'p1', P.x, P.z); g.run(g.secs(L.count + 1));
  assert.ok(!types(g.events).includes('lobbyCount'), 'not while someone is still inside');
  assert.deepEqual(g.S.lobby.on, ['p1']);
  const p2 = out(g, 'p2', P.x + 0.4, P.z - 0.3);
  const ev = g.run(g.secs(1.5));
  assert.deepEqual(ev.filter(e => e.type === 'lobbyCount').map(e => e.n), [3, 2]);
  Object.assign(p2.av, { x: P.x + P.r + 1 }); const off = g.run(2);
  assert.ok(types(off).includes('lobbyHalt')); assert.equal(g.S.lobby.pad, 0);
  Object.assign(p2.av, { x: P.x, z: P.z });
  const go = g.run(g.secs(L.count + 0.2));
  assert.deepEqual(go.filter(e => e.type === 'lobbyCount').map(e => e.n), [3, 2, 1]);
  assert.deepEqual(go.filter(e => e.type === 'lobbyGo'), [{ type: 'lobbyGo', n: 2 }]);
  assert.ok(g.S.lobby.go);
  assert.ok(onPad(g.world, 'wardrobe', L.pads.wardrobe.x, L.pads.wardrobe.z) && !onPad(g.world, 'wardrobe', P.x, P.z));
});

test('practice switches: any bot, any upgrade, the life stage; nothing reaches the save', () => {
  const g = lobby();
  g.cmd('practice', { bot: 'serv', on: true }); assert.equal(g.S.cafe.bots.serv, true, 'a bot the family does not own yet');
  g.cmd('practice', { evo: 'shelves', on: true }); assert.ok(g.S.prog.evo.includes('shelves'));
  assert.equal(g.S.cafe.stats.rack, CONTENT.stages.larva.rack + 4);
  g.cmd('practice', { evo: 'kettle', on: true }); assert.ok(g.S.prog.evo.includes('kettle'), 'tiers and order do not matter in practice');
  g.cmd('practice', { evo: 'burrow', on: true }); assert.ok(!g.S.prog.evo.includes('burrow'), 'not one that is not playable yet');
  g.cmd('practice', { evo: 'shelves', on: false }); assert.ok(!g.S.prog.evo.includes('shelves'));
  assert.ok(g.S.cafe.stats.locked.includes('launch'));
  g.cmd('practice', { stage: 'beetle' }); assert.equal(g.S.prog.stage, 'beetle'); assert.ok(!g.S.cafe.stats.locked.includes('launch'));
  g.cmd('enter', { station: 'launch' }); assert.equal(g.S.players.p1.mode, 'launch');
  g.cmd('practice', { stage: 'larva' }); assert.equal(g.S.players.p1.mode, 'deck', 'back to the deck when the launcher goes');
  assert.equal(saveMoment(g.events), null, 'no save moment');
  const real = setup({ glade: true }); real.cmd('practice', { bot: 'serv', on: true }); assert.ok(!real.S.cafe.bots.serv, 'only in the lobby');
});

test('the yard round the glade: plants, shrubs, hives and sky puffs, ripe and renewing in the lobby', () => {
  const w = makeWorld(CONTENT), G = w.route.glade;
  const plants = w.plants.filter(p => p.yard), caches = w.caches.filter(c => c.yard), sky = skyOf(w).filter(it => it.yard);
  assert.equal(plants.length, L.yard.plants.length); assert.equal(caches.length, L.yard.caches.length); assert.equal(sky.length, L.yard.sky.length);
  for (const o of [...plants, ...caches]) {
    const d = Math.hypot(o.x - G.x, o.z - G.z);
    assert.ok(d > G.r + 0.5 && d < L.roam - 2, 'just outside the lanterns, inside where avatars may roam');
    assert.ok(!w.rockColliders.some(r => Math.hypot(r.x - o.x, r.z - o.z) < r.r + 0.5), 'on open ground');
  }
  assert.ok(sky.every(it => it.kind === 'puff'), 'only Glow puffs at the start: no pebbles or tower seeds');
  assert.ok(w.plants.findIndex(p => p.yard) > w.plants.findLastIndex(p => !p.yard), 'after the route, so nothing there moved');
  const g = lobby();
  const k = g.world.plants.findIndex(p => p.yard && p.g === CONTENT.ingredients.findIndex(i => i.id === 'moonpetal'));
  assert.ok(ripe(g.S, g.world, k), 'ripe in full daylight, even a moonpetal out of its moonbeam');
  const p = out(g, 'p1', g.world.plants[k].x, g.world.plants[k].z);
  g.cmd('harvest'); assert.equal(p.pack.length, 1); assert.ok(!ripe(g.S, g.world, k));
  g.run(g.secs(L.renew + 0.5)); assert.ok(ripe(g.S, g.world, k), 'back within seconds');
  const s = skyOf(g.world).findIndex(it => it.yard); g.S.sky[s] = 1;
  g.run(g.secs(L.renew + 0.5)); assert.equal(g.S.sky[s], 0, 'a caught puff comes back');
  const c = g.world.caches.findIndex(o => o.yard && o.kind === 'hive'); g.S.caches[c] = 90;
  g.run(g.secs(L.renew + 0.5)); assert.equal(g.S.caches[c], 0, 'a shot-down hive grows back');
});

test('outside the lobby the yard is not there: nothing to pick, hit or catch', () => {
  const g = setup({ glade: true, seed: 7 }), W = g.world;
  const k = W.plants.findIndex(p => p.yard), P = W.plants[k];
  assert.ok(!ripe(g.S, W, k)); assert.equal(nearestPlant(g.S, W, P.x, P.z, 1, false), -1, 'not even an unripe plant to name');
  const c = W.caches.findIndex(o => o.yard), C = W.caches[c];
  assert.ok(!cacheTargets(g.S, W, C.x, C.z, 3).some(t => t.id === 'c' + c)); assert.equal(cacheHit(g.S, W, c, 'mace', () => 0), null);
  const s = skyOf(W).findIndex(it => it.yard); g.S.sky[s] = 0;
  const p = out(g, 'p1', 0, 0); p.av.kind = 'overseer';
  for (let i = 0; i < 60; i++) { const it = skyOf(W)[s]; Object.assign(p.av, { x: it.x, z: it.z }); g.run(1); }
  assert.equal(g.S.sky[s], 0, 'an Overseer over a yard puff catches nothing');
});

test('the cafe walks only a few steps; avatars roam only round the glade', () => {
  const g = lobby({ progress: { v: 3, stage: 'beetle', evo: [] } });
  g.cmd('enter', { station: 'steer' }); g.cmd('stick', { x: 0, y: -1 }); g.run(g.secs(20));
  const st = g.world.route.start, G = g.world.route.glade;
  assert.ok(Math.hypot(g.S.beetle.x - st.x, g.S.beetle.z - st.z) <= L.leash + 1e-6);
  assert.ok(g.S.glade.in, 'still in the glade');
  g.cmd('leave');
  for (const kind of ['beast', 'overseer']) {
    const p = out(g, 'p1', G.x, G.z + 2); if (kind === 'overseer') { g.cmd('leave'); g.cmd('enter', { station: 'exit', kind }); }
    g.cmd('avatar', { x: 0, z: 1 }); g.run(g.secs(15));
    assert.ok(Math.hypot(g.S.players.p1.av.x - G.x, g.S.players.p1.av.z - G.z) <= L.roam + 0.05, kind);
    g.cmd('avatar', { x: 0, z: 0 }); p.av && Object.assign(g.S.players.p1.av, { x: g.S.beetle.x + 3, z: g.S.beetle.z }); g.cmd('leave');
  }
});

test('the same commands give the same lobby (determinism)', () => {
  const runOnce = () => { const w = makeWorld(CONTENT), S = newGame(w, { seed: 4 }); makeLobby(S, w); const g = { S, w }; return g; };
  const a = runOnce(), b = runOnce();
  assert.deepEqual(a.S, b.S);
});
