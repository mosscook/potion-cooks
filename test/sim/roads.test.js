// Roads and towns (content/roads.js, content/towns.js, sim/travel.js): the Hollow Road and the Mistfen, both ways, the
// family's cafe parked in a town (save.at), the signpost's road pick, and the Mistfen's puddles and wisps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, newGame, addPlayer, tick, TICK, applyStats, cleanSave, saveAfter, whereNext, roadsFrom, townRoad, hereTown, puddleAt, wispsOf, wispPos, topSpeed } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';
import { ROADS, routeFor, flipRoute, isRoad, FIRST_ROAD } from '../../src/content/roads.js';
import { contentFor } from '../../src/content/places.js';
import { BOT_EVOS } from './helpers.js';

// a game on road `key` (its own world), one player
function onRoad(key, { phase = 'play', progress, players = ['p1'], tweak } = {}) {
  let content = contentFor(key);
  if (tweak) { content = structuredClone(content); tweak(content); }
  const world = makeWorld(content), S = newGame(world, { seed: 7, phase, progress });
  for (const id of players) addPlayer(S, world, id);
  const run = (n = 1, cmds = []) => { const out = []; for (let i = 0; i < n; i++) out.push(...tick(S, world, i ? [] : cmds)); return out; };
  const cmd = (type, fields = {}, pid = players[0]) => run(1, [{ pid, type, ...fields }]);
  return { world, S, run, cmd, secs: s => Math.round(s / TICK) };
}
const quiet = c => {
  Object.assign(c, { route: { ...c.route, glade: null, patrons: { ...c.route.patrons, count: 0 } } });
  c.balance = { ...c.balance, crowds: { ...c.balance.crowds, group: { ...c.balance.crowds.group, first: 9999 }, rush: { ...c.balance.crowds.rush, first: 9999 } }, waves: { ...c.balance.waves, first: 9999 }, frenzy: { ...c.balance.frenzy, on: false } };
};

test('the towns line up along the roads: the glade, Mushroom Hollow, Dewmere', () => {
  assert.deepEqual(ROADS.map(r => [r.from, r.to]), [['glade', 'hollow'], ['hollow', 'dewmere']]);
  assert.equal(FIRST_ROAD, 'hollow-run');
  assert.ok(CONTENT.balance.towns.glade.lobby, 'the first town is the practice lobby');
  for (const r of ROADS) for (const k of [r.id, r.id + ':back']) assert.ok(isRoad(k), k);
  assert.equal(isRoad('nowhere'), false); assert.equal(routeFor('nowhere:back'), null);
  assert.deepEqual(roadsFrom(CONTENT, 'hollow').map(r => r.key), ['mistfen', 'hollow-run:back'], 'onward first, then back');
  assert.deepEqual(roadsFrom(CONTENT, 'glade').map(r => r.key), ['hollow-run']);
  assert.deepEqual(roadsFrom(CONTENT, 'dewmere').map(r => r.key), ['mistfen:back']);
  assert.equal(townRoad(CONTENT, 'dewmere'), 'mistfen'); assert.equal(townRoad(CONTENT, 'hollow'), 'hollow-run');
  // the first road's content draws the same world as CONTENT
  assert.deepEqual(makeWorld(contentFor(FIRST_ROAD)).colliders, makeWorld(CONTENT).colliders);
});

test('the way back is the valley turned round: towns swapped, the old gate the new start', () => {
  for (const id of ['hollow-run', 'mistfen']) {
    const R = routeFor(id), B = routeFor(id + ':back'), A = R.town.z + R.start.z;
    assert.equal(B, routeFor(id + ':back'), 'made once');
    assert.deepEqual([B.from, B.to], [R.to, R.from]);
    assert.equal(B.town.name, R.home.name); assert.equal(B.home.name, R.town.name);
    assert.equal(B.town.z, A - R.start.z);
    assert.deepEqual(B.path[0], [-R.path.at(-1)[0] || 0, +(A - R.path.at(-1)[1]).toFixed(3)]);
    assert.equal(B.creek.z, +(A - R.creek.z).toFixed(3));
    const wf = makeWorld(contentFor(id)), wb = makeWorld(contentFor(id + ':back'));
    for (const [x, z] of [[3, 40], [-12, 120], [8, 260]]) assert.ok(Math.abs(wf.hgt(x, z) - wb.hgt(-x, A - z)) < 1e-6, 'the same ground, turned');
    assert.deepEqual(flipRoute(flipRoute(R)).path, R.path, 'twice round is back where it was');
  }
});

test('the Mistfen is its own valley: its own palette, rain and mist, puddles and wisps', () => {
  const F = routeFor('mistfen'), H = routeFor('hollow-run');
  assert.notDeepEqual(F.path, H.path); assert.ok(F.palette && F.weather?.rain && F.weather?.mist);
  assert.ok(F.puddles.length > 4 && F.wisps.count > 4);
  const g = onRoad('mistfen');
  assert.equal(g.S.route, 'mistfen'); assert.deepEqual(g.S.puddles, {}); assert.equal(g.S.wisps.length, F.wisps.count);
  const h = onRoad('hollow-run');
  assert.equal(h.S.route, 'hollow-run'); assert.equal(h.S.puddles, null); assert.equal(h.S.wisps, null, 'the Hollow Road has neither');
  assert.deepEqual(wispsOf(g.world), wispsOf(makeWorld(contentFor('mistfen'))), 'placed from the road, not the run');
});

// put player p1 out as `kind` at (x, z), the cafe parked near
function out(g, kind, x, z) {
  g.cmd('avatarKind', { kind }); g.cmd('enter', { station: 'exit' });
  const p = g.S.players.p1; Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0, vy: 0, heading: 0, ground: true });
  g.S.beetle.x = x - 6; g.S.beetle.z = z;
  return p;
}
const dryPuddle = w => w.route.puddles.find(([x, z, r]) => r >= 2.5 && !w.colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 1));

test('a puddle slows the Waiter and splashes; Wader boots splash on through', () => {
  for (const boots of [false, true]) {
    const g = onRoad('mistfen', { tweak: quiet, progress: { v: 3, stage: 'beetle', town: boots ? { waders: 1 } : {} } });
    g.run(1); const [x, z, r] = dryPuddle(g.world);
    const p = out(g, 'waiter', x - r + 0.3, z);
    const ev = g.cmd('avatar', { x: 1, z: 0 }); for (let n = 0; n < g.secs(0.6); n++) ev.push(...g.run(1));
    assert.ok(puddleAt(g.world, p.av.x, p.av.z), 'still in the puddle');
    const sp = Math.hypot(p.av.vx, p.av.vz), cap = topSpeed(CONTENT.avatars.waiter) * CONTENT.balance.puddles.slow;
    if (boots) assert.ok(sp > cap + 0.2, `boots: ${sp.toFixed(2)} not held to ${cap.toFixed(2)}`);
    else assert.ok(sp <= cap + 1e-6, `slowed to ${sp.toFixed(2)}`);
    assert.ok(ev.some(e => e.type === 'wade' && e.pid === 'p1'), 'it splashes');
  }
});

test('the Beast catches a wisp for Glow; it drifts back later; the Wisp jar makes it worth more', () => {
  for (const jar of [0, 1]) {
    const g = onRoad('mistfen', { tweak: quiet, progress: { v: 3, stage: 'beetle', town: jar ? { wispJar: 1 } : {} } });
    g.run(1); g.S.cafe.glow = 20;
    const it = wispsOf(g.world)[3], at = wispPos(g.world, it, g.S.time);
    const p = out(g, 'beast', at.x, at.z);
    let ev = []; for (let n = 0; n < 5 && !ev.some(e => e.type === 'wisp'); n++) { const w = wispPos(g.world, it, g.S.time); Object.assign(p.av, { x: w.x, z: w.z, y: g.world.hgt(w.x, w.z) }); ev = g.run(1); }
    const e = ev.find(e => e.type === 'wisp');
    assert.ok(e, 'caught'); assert.equal(e.k, 3);
    assert.equal(e.glow, CONTENT.balance.wisps.glow + (jar ? 2 : 0));
    assert.ok(g.S.wisps[3] > 0, 'gone for a while');
    g.run(g.secs(CONTENT.balance.wisps.back + 1));
    assert.equal(g.S.wisps[3], 0, 'and back');
  }
});

test('a won run parks the cafe in the town at the road\'s end; a lost one leaves it', () => {
  const g = onRoad('mistfen'); g.run(1);
  const save = cleanSave({ v: 3, stage: 'beetle', at: 'hollow' }, g.world);
  assert.equal(save.at, 'hollow');
  assert.equal(cleanSave({ v: 3, at: 'atlantis' }, g.world).at, undefined, 'no such town');
  assert.equal(saveAfter(save, g.S, 'won', g.world).at, 'dewmere');
  assert.equal(saveAfter(save, g.S, 'lost', g.world).at, 'hollow');
  const b = onRoad('mistfen:back'); b.run(1);
  assert.equal(saveAfter({ ...save, at: 'dewmere' }, b.S, 'won', b.world).at, 'hollow', 'the way back');
});

test('whereNext: the lobby for the first town, a town visit elsewhere, the road picked at the signpost', () => {
  const C = CONTENT;
  assert.deepEqual(whereNext(C, {}, 'open'), { phase: 'lobby', key: 'hollow-run' });
  assert.deepEqual(whereNext(C, { at: 'glade' }, 'town'), { phase: 'lobby', key: 'hollow-run' });
  assert.deepEqual(whereNext(C, { at: 'hollow' }, 'open'), { phase: 'town', key: 'hollow-run' });
  assert.deepEqual(whereNext(C, { at: 'dewmere' }, 'town'), { phase: 'town', key: 'mistfen' });
  assert.deepEqual(whereNext(C, { at: 'hollow' }, 'start'), { phase: 'play', key: 'mistfen' }, 'onward');
  assert.deepEqual(whereNext(C, { at: 'hollow' }, 'start', { phase: 'lost', route: 'mistfen:back' }), { phase: 'play', key: 'mistfen:back' }, 'a loss tries the same road');
  assert.deepEqual(whereNext(C, { at: 'hollow' }, 'setOff', { travel: { dest: 'hollow-run:back' } }), { phase: 'play', key: 'hollow-run:back' });
  assert.deepEqual(whereNext(C, { at: 'hollow' }, 'setOff', { travel: { dest: 'mistfen:back' } }), { phase: 'play', key: 'mistfen' }, 'not a road out of here');
  assert.deepEqual(whereNext(C, {}, 'lobbyGo', { route: 'hollow-run' }), { phase: 'play', key: 'hollow-run' });
  assert.equal(hereTown(C, { at: 'atlantis' }), 'glade');
});

test('in town anyone picks the road at the signpost; only roads out of this town', () => {
  const g = onRoad('hollow-run', { phase: 'town', progress: { v: 3, stage: 'beetle', at: 'hollow' }, players: ['p1', 'p2'] });
  g.run(1);
  assert.deepEqual(g.S.travel, { dest: 'mistfen' });
  let ev = g.cmd('road', { to: 'hollow-run:back' }, 'p2');
  assert.deepEqual(ev.filter(e => e.type === 'road'), [{ type: 'road', pid: 'p2', to: 'hollow-run:back' }]);
  assert.equal(g.S.travel.dest, 'hollow-run:back');
  g.cmd('road', { to: 'mistfen:back' }); g.cmd('road', { to: 'nowhere' });
  assert.equal(g.S.travel.dest, 'hollow-run:back', 'not a road out of Mushroom Hollow');
  const d = onRoad('mistfen', { phase: 'town' }); d.run(1);
  assert.deepEqual(d.S.travel, { dest: 'mistfen:back' }, 'Dewmere: the only way is back');
  assert.equal(d.world.content.balance.town.id, 'dewmere');
  assert.equal(onRoad('mistfen').S.travel, null, 'none in a run');
});

test('Dewmere sells its own things; a shop elsewhere is not in reach', () => {
  const d = onRoad('mistfen', { phase: 'town', progress: { v: 3, stage: 'beetle', pebbles: 999 } }); d.run(1);
  const ids = d.world.content.balance.town.shops.flatMap(s => s.items.map(i => i.id));
  assert.ok(ids.includes('waders') && ids.includes('wispJar'));
  const h = onRoad('hollow-run', { phase: 'town', progress: { v: 3, stage: 'beetle', pebbles: 999 } }); h.run(1);
  const ev = h.cmd('buy', { item: 'waders' });
  assert.ok(!ev.some(e => e.type === 'bought'), 'the boots are sold in Dewmere');
});

test('the bots drive the cafe all the way down the Mistfen and back', { timeout: 120000 }, () => {
  for (const key of ['mistfen', 'hollow-run:back']) {
    const g = onRoad(key, { players: [], progress: { stage: 'beetle', evo: BOT_EVOS }, tweak: c => { c.balance = { ...c.balance, glow: { ...c.balance.glow, start: 5000, max: 5000 } }; } });
    for (const b of CONTENT.bots) g.S.cafe.bots[b.id] = true; applyStats(g.S, g.world);
    for (let t = 0; t < g.secs(1000) && g.S.phase === 'play'; t++) tick(g.S, g.world, []);
    assert.equal(g.S.phase, 'won', `${key}: reached ${g.world.route.town.name}`);
  }
});
