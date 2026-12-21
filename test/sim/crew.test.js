// The bots as a team (sim/crew.js): the Navigator walks to Map markers, stops for the Foragor, beds down in hollows when
// low (and to change), waits for the family outside, stops for a molt; the bots doze while the cafe rests; the Servor
// rescues the line first; the Brewor brews for the rail; the Launchor guards the family. A person at a bot's station
// supersedes it, except at Brew, which a person and the Brewor share (Moss, 2026-12-18).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, plainSpirit, ALL_BOTS } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newSave, reveal, ripe, hollows, pathX, launchorPick, breworPick, right, queue, TICK } from '../../src/sim/index.js';

const CW = CONTENT.balance.crew, N = CW.nav;
const quiet = { balance: { crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999, nests: { poke: -99 } }, frenzy: { on: false }, glow: { start: 400, max: 400 }, bosses: { list: [] } } };   // (a coiled Thornback would hold the cafe; a cafe walking past a swarm nest would wake it)
function crew(o = {}, bots = ['nav']) {
  const g = setup({ over: quiet, progress: ALL_BOTS, ...o });
  for (const b of bots) g.S.cafe.bots[b] = true;
  g.S.cafe.navOpenCD = 9999;   // no stops to open the cafe on its own (rules.test.js covers those)
  return g;
}
const plans = g => g.events.filter(e => e.type === 'crew').map(e => e.plan);

test('the Navigator walks to a Map marker off the path, then back to the path', () => {
  const g = crew(), { S } = g;
  const z = 70, x = pathX(g.world, z) + 14;
  S.map.marks.push({ x, z });
  g.run(g.secs(60));
  assert.ok(g.events.some(e => e.type === 'markReached'), `no marker reached (beetle at ${S.beetle.x.toFixed(1)}, ${S.beetle.z.toFixed(1)})`);
  assert.ok(plans(g).includes('mark'));
  assert.equal(S.crew.plan, 'path');
  const z1 = S.beetle.z; g.run(g.secs(15)); assert.ok(S.beetle.z > z1 + 10, 'walks on along the route');
});

test('a marker it cannot reach is put aside, then taken off the map, and it goes on along the path', () => {
  const g = crew(), { S } = g;
  S.map.marks.push({ x: 25, z: 64 });   // deep in a bramble thicket the beetle walks round
  S.beetle.z = 40;
  g.run(g.secs(2 * (N.stuck + N.detour) + 20));
  assert.ok(g.events.some(e => e.type === 'crewStuck' && e.kind === 'mark'), 'it got stuck');
  assert.ok(g.events.some(e => e.type === 'crewStuck' && e.dropped), 'and gave up on the marker');
  assert.equal(S.map.marks.length, 0);
  const z1 = S.beetle.z; g.run(g.secs(15)); assert.ok(S.beetle.z > z1 + 10, 'walks on along the route');
});

// a plain ground plant beside the path a little ahead, ripe and scouted
const W = makeWorld(CONTENT);
// (one with no other plant near it or ahead of it, or the cafe would rightly stop again for that one)
const K = W.plants.findIndex((p, k) => { const g = CONTENT.ingredients[p.g]; return !g.moonlit && p.y - W.hgt(p.x, p.z) < 0.5 && p.z > 70 && p.z < 300 && Math.abs(p.x - pathX(W, p.z)) < 10
  && !W.plants.some((q, j) => j !== k && q.z > p.z - 5 && Math.hypot(q.x - p.x, q.z - p.z) < 15); });
test('with the Foragor, it stops beside scouted ripe plants until they are picked, then walks on', () => {
  const g = crew({}, ['nav', 'forage']), { S } = g, p = g.world.plants[K], G = CONTENT.ingredients[p.g];
  S.time = (G.ripe[0] + G.ripe[1]) / 2 * CONTENT.balance.forage.night;
  S.beetle.z = p.z - 22; S.beetle.x = pathX(g.world, S.beetle.z); S.beetle.h = 0;
  reveal(S, g.world, p.x, p.z, 4); assert.ok(ripe(S, g.world, K));
  let stopped = false;
  for (let i = 0; i < g.secs(60) && !g.events.some(e => e.type === 'forageIn'); i++) { g.run(1); if (S.crew.plan === 'forage' && Math.abs(S.beetle.speed) < 0.05) stopped = true; }
  assert.ok(stopped, 'it stopped for the Foragor');
  assert.ok(g.events.some(e => e.type === 'forageIn'), 'the Foragor brought it in');
  g.run(g.secs(N.forageMax + 10));
  assert.ok(S.beetle.z > p.z + 5, 'walked on');   // (it may well have stopped again for the next ripe plant up the route)
  assert.ok(!(S.crew.plan === 'forage' && S.foragor.k === K), 'done with that plant');
});

test('low on Glow, it walks to a hollow ahead, beds down there and gets up when rested', () => {
  const g = crew(), { S } = g, h = hollows(g.world)[1];
  S.beetle.z = h.z - 30; S.beetle.x = pathX(g.world, S.beetle.z); S.cafe.glow = S.cafe.max * (N.restBelow - 0.05);
  g.run(g.secs(40));
  const start = g.events.find(e => e.type === 'restStart');
  assert.ok(start && start.pid === 'nav' && start.hollow === 1, 'bedded down in the hollow');
  assert.ok(plans(g).includes('rest'));
  for (let i = 0; i < g.secs(400) && S.rest.on; i++) g.run(1);
  assert.ok(g.events.some(e => e.type === 'restEnd' && e.why === 'nav'), 'got up');
  assert.ok(S.cafe.glow >= S.cafe.max * N.restUntil - 1);
});

test('with a swarm warned and the cafe weak, it hides in a hollow until the swarm has passed', () => {
  const g = crew(), { S } = g, h = hollows(g.world)[0];
  S.beetle.z = h.z - 15; S.beetle.x = pathX(g.world, S.beetle.z); S.cafe.glow = S.cafe.max * (N.hideBelow - 0.1);
  S.waves.warn = { n: 1, side: 'ahead', a: 0 }; S.waves.t = 9999;
  g.run(g.secs(25));
  assert.ok(plans(g).includes('hide')); assert.ok(S.rest.on && S.rest.hollow === 0, 'hiding in the hollow');
  S.waves.warn = null; S.cafe.glow = S.cafe.max;
  g.run(g.secs(2));
  assert.ok(!S.rest.on, 'up once the swarm has gone');
});

test('it waits for an avatar far from the hatch, and moves on after a minute', () => {
  const g = crew({ players: ['p1'] }), { S } = g;
  g.run(g.secs(4)); g.cmd('enter', { station: 'exit', kind: 'beast' });
  S.players.p1.av.x += 20;   // far out in the forest
  g.run(g.secs(5));
  assert.equal(S.crew.plan, 'wait'); assert.ok(Math.abs(S.beetle.speed) < 0.1);
  for (let i = 0; i < g.secs(N.waitMax + 5); i++) { S.players.p1.av.x = S.beetle.x + 20; g.run(1); }
  assert.ok(types(g.events).includes('crewMovingOn')); assert.ok(Math.abs(S.beetle.speed) > 0.3, 'moving on');
});

test('it stops for a molt once an evolution is picked', () => {
  const g = crew(), { S } = g;
  g.run(g.secs(3)); assert.ok(Math.abs(S.beetle.speed) > 0.3);
  S.grow.pts = 999; g.cmd('evolve', { id: 'stride' });
  g.run(g.secs(10));
  assert.ok(types(g.events).includes('moltStart'), 'the molt started');
});

test('a larva with its evolutions is walked to a hollow to change', () => {
  const g = crew({ progress: { ...newSave(makeWorld(CONTENT)), evo: ['navigator', 'stride', 'bigsac'] } }), { S } = g;
  assert.equal(S.prog.stage, 'larva');
  S.cafe.bots.nav = true;
  g.run(g.secs(240));
  assert.ok(types(g.events).includes('metamorphosed'), `still a ${S.prog.stage} at z=${S.beetle.z.toFixed(1)}`);
});

test('while the cafe rests, the bots doze and cost no Glow', () => {
  const g = crew({}, ['serv', 'brew', 'lob']), { S } = g;
  g.cmd('enter', { station: 'steer' }); g.cmd('rest', { on: true });
  g.run(g.secs(4)); S.ledger = {};
  g.run(g.secs(4));
  assert.ok(!(S.ledger.bots < 0), `bots cost ${S.ledger.bots}`);
});

function atWindow(g, s, want, patience = 22, state = 'wait') {
  const B = g.S.beetle, r = right(B); Object.assign(s, { state, want, patience, since: g.S.time, x: B.x + r.x * 2.9, z: B.z + r.z * 2.9, need: 50 });
}
test('the Servor serves the patron closest to giving up first, and leaves the window to a person at the Counter', () => {
  const g = crew({ players: ['p1'] }, ['serv']), { S } = g, ps = S.spirits.filter(o => !o.decor);
  const a = plainSpirit(S, o => o === ps[0]), b = plainSpirit(S, o => o === ps[1]);
  atWindow(g, a, 0, 20); atWindow(g, b, 0, 9);
  S.cafe.rack = [0, 0, 0]; S.cafe.open = true; S.cafe.servT = 0;
  const first = g.run(g.secs(1)).find(e => e.type === 'served');
  assert.equal(first.sid, b.id, 'the less patient one first'); assert.equal(first.aimed, false, 'no hand-off bonus for a bot');
  // a person at the Counter supersedes it: no serves (not even a rescue)
  const h = crew({ players: ['p1'] }, ['serv']), c = plainSpirit(h.S), d = plainSpirit(h.S, o => o !== c);
  h.cmd('enter', { station: 'counter' }); atWindow(h, c, 0, 20); atWindow(h, d, 2, 20); h.S.cafe.rack = [0]; h.S.cafe.open = true;
  h.run(h.secs(4)); c.patience = 1; h.run(h.secs(2));
  assert.ok(!h.events.some(e => e.type === 'served' && e.by === 'serv'), 'left to the person');
  // they step away: it takes the window back
  h.cmd('leave'); c.patience = 20; h.run(h.secs(3));
  assert.ok(h.events.some(e => e.type === 'served' && e.by === 'serv' && e.sid === c.id), 'serves again once the Counter is free');
});

test('a person and the Brewor share Brew: each brews their own batch at once', () => {
  const g = crew({ players: ['p1'] }, ['brew']), { S } = g, BR = CONTENT.bots.find(b => b.id === 'brew');
  S.cafe.rack = []; S.cafe.glow = S.cafe.max;
  g.cmd('enter', { station: 'brew' }); g.cmd('drink', { i: 0 });
  assert.ok(S.cafe.brew && S.cafe.brew.by === 'p1', 'the person brews');
  g.run(2);
  assert.ok(S.cafe.botBrew, 'the Brewor starts its own batch beside them');
  assert.notEqual(S.cafe.botBrew.type, 0, 'and counts their batch as coming, so it brews something else');
  assert.ok(S.cafe.brew, 'the person is still brewing');
  // and the other way round: the Brewor's batch on doesn't stop a person starting one
  const h = crew({ players: ['p1'] }, ['brew']); h.S.cafe.rack = []; h.S.cafe.glow = h.S.cafe.max;
  h.run(2); assert.ok(h.S.cafe.botBrew, 'the Brewor brews first');
  h.cmd('enter', { station: 'brew' }); h.cmd('drink', { i: 1 });
  assert.ok(h.S.cafe.brew && h.S.cafe.brew.by === 'p1', 'the person starts one too');
  h.run(h.secs(BR.time + 1));
  assert.ok(h.events.some(e => e.type === 'brewed' && e.by === 'brew'), 'the Brewor finishes its batch');
  assert.ok(h.S.cafe.brew, 'while the person brews on');
});

test('a person at Steer or Launch supersedes the Navigator and the Launchor', () => {
  const g = crew({ players: ['p1'] }, ['nav', 'lob']), { S } = g, B = S.beetle, s = plainSpirit(S);
  for (const o of S.spirits) if (o !== s) o.state = 'decor';
  S.cafe.rack = [0, 0, 0, 0];
  const feral = () => Object.assign(s, { state: 'feral', want: 0, x: B.x + 12, z: B.z + 6, wvx: 0, wvz: 0 });
  g.cmd('enter', { station: 'launch' }); feral();
  g.run(g.secs(4));
  assert.ok(!g.events.some(e => e.type === 'launched' && e.by === 'lob'), 'the Launchor leaves Launch to the person');
  g.cmd('leave'); feral(); g.run(g.secs(4));
  assert.ok(g.events.some(e => e.type === 'launched' && e.by === 'lob'), 'and lobs again once they leave');
  g.cmd('enter', { station: 'steer' }); g.run(g.secs(2));
  const z = B.z; g.run(g.secs(6));
  assert.ok(Math.abs(B.z - z) < 0.5, `the Navigator leaves Steer to the person (moved ${(B.z - z).toFixed(1)})`);
});

test('the Servor leaves the patron whose bottle is brewing to order at the Bar alone', () => {
  const g = crew({}, ['serv', 'brew']), { S } = g, ps = S.spirits.filter(o => !o.decor);
  const a = plainSpirit(S, o => o === ps[0]), b = plainSpirit(S, o => o === ps[1]);
  for (const o of S.spirits) if (o !== a && o !== b) o.state = 'decor';
  atWindow(g, a, 0, 20); atWindow(g, b, 0, 20); S.cafe.rack = [0, 0, 0, 0]; S.cafe.open = true; S.cafe.glow = S.cafe.max;
  let n = 0; while (!S.bar.order && n++ < 100) g.run(3);
  const mine = S.bar.order?.sid; assert.ok(mine === a.id || mine === b.id, 'the Brewor took an order at the Bar');
  g.run(g.secs(2));
  assert.ok(!g.events.some(e => e.type === 'served' && e.by === 'serv' && e.sid === mine), 'not the Bar\'s patron');
  assert.ok(g.events.some(e => e.type === 'served' && e.by === 'serv'), 'the rest of the line still gets rack drinks');
});

test('the Launchor guards an avatar outside first, and leaves near cravers to a staffed window', () => {
  const g = crew({ players: ['p1'] }, ['lob', 'serv']), { S } = g, B = S.beetle;
  g.run(g.secs(4)); g.cmd('enter', { station: 'exit', kind: 'beast' });
  const av = S.players.p1.av, ps = S.spirits.filter(o => !o.decor);
  const near = plainSpirit(S, o => o === ps[0]), far = plainSpirit(S, o => o === ps[1]), crav = plainSpirit(S, o => o === ps[2]);
  Object.assign(near, { state: 'feral', want: 0, x: B.x + 8, z: B.z + 2, wvx: 0, wvz: 0 });
  Object.assign(far, { state: 'feral', want: 0, x: B.x - 14, z: B.z + 10, wvx: 0, wvz: 0 });
  Object.assign(av, { x: far.x + 2, z: far.z });
  Object.assign(crav, { state: 'crave', want: 0, x: B.x, z: B.z + 12, wvx: 0, wvz: 0 });
  for (const o of S.spirits) if (![near, far, crav].includes(o)) o.state = 'decor';
  S.cafe.rack = [0, 0, 0, 0]; S.cafe.open = true;
  assert.equal(launchorPick(S, g.world, { queue, workerAt: () => null }).s, far, 'the feral by the Beast first');
  near.state = far.state = 'decor';
  assert.equal(launchorPick(S, g.world, { queue, workerAt: () => null }), null, 'the craving one will walk up to the window');
  // with nothing on the rack for a feral, white brew
  far.state = 'feral'; S.cafe.rack = []; S.cafe.glow = S.cafe.max;
  assert.equal(launchorPick(S, g.world, { queue, workerAt: () => null }).i, CONTENT.whiteAmmo);
});

test('a hands-off run with every bot still reaches the town', () => {
  const g = setup({ progress: ALL_BOTS, over: { balance: { glow: { start: 5000, max: 5000 } } } });
  for (const b of CONTENT.bots) g.S.cafe.bots[b.id] = true;
  // within Moss's ~20 minute road (main took 894 s here on 2026-12-21, so a 900 s cap failed on noise)
  for (let i = 0; i < g.secs(1200) && g.S.phase === 'play'; i++) g.run(1);
  assert.equal(g.S.phase, 'won', `stuck at z=${g.S.beetle.z.toFixed(1)} doing ${g.S.crew.plan}`);
  void TICK;
});
