// Patrons that link (src/sim/favours.js, content/favours.js, content/patrons.js links): every kind has a home garnish,
// a way it comes, a best seat, a fussiness and a favour; moods fall back to the home garnish; fussy kinds and best
// seats tip more; delighted patrons do their favour once; a regular's favourite garnish delights it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT, PLAIN_PATRON } from '../../src/content/index.js';
import { readPatron, garnishFits, linksOf, seatOf, seatFor, tipScale, doFavour, stepFavours, isSeen, nextNest, nestsOf, trapsOf, trapCenter, slideStop, gameOf, alongBar, patronTick } from '../../src/sim/index.js';

const FV = CONTENT.balance.favours, BAR = CONTENT.balance.bar, ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9 }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };
const KINDS = CONTENT.patrons.filter(p => p.tier !== 'boss');
const api = { addGlow: (S, v) => { S.cafe.glow += v; } };
// a patron of `kind` (the first non-decor spirit), at (x, z)
function patron(g, kind, at = {}) {
  const s = g.S.spirits.find(o => !o.decor);
  Object.assign(s, { kind, left: CONTENT.patrons.find(p => p.id === kind)?.servings ?? 1, state: 'wait', need: 50 }, at);
  for (const k of ['mood', 'temp', 'reg', 'favoured', 'sleep', 'seat', 'lt']) delete s[k];
  return s;
}

test('every kind that comes to the cafe has its five links, the plain spirit too', () => {
  const ings = new Set(CONTENT.ingredients.map(g => g.id)), seats = Object.keys(FV.seats), helped = new Set();
  for (const P of [PLAIN_PATRON, ...KINDS]) {
    assert.ok(P.home === null || ings.has(P.home), `${P.id}: home ${P.home} is an ingredient`);
    assert.ok(P.comes.length && P.comes.every(c => ['trickle', 'group', 'wave'].includes(c)), `${P.id}: comes`);
    assert.ok(['bar', 'launch', 'ground', 'air'].includes(P.seat), `${P.id}: best seat ${P.seat}`);
    assert.ok(FV.list[P.favour], `${P.id}: favour ${P.favour} is in content/favours.js`);
    assert.ok(seats.includes(FV.list[P.favour].seat), `${P.favour} helps a seat`);
    assert.ok(P.fussy >= 1, `${P.id}: fussy`);
    assert.ok(P.brood === null || (P.brood.name && 'boss' in P.brood), `${P.id}: brood`);
    helped.add(FV.list[P.favour].seat);
  }
  assert.ok(helped.size >= 4, 'the favours reach the Bar, the launcher, the ground, the air and the Steer between them');
  assert.ok(new Set([PLAIN_PATRON, ...KINDS].map(P => P.seat)).size === 4, 'every seat is somebody\'s best');
  assert.equal(CONTENT.patrons.find(p => p.id === 'strider').fussy, 1.5); assert.equal(CONTENT.patrons.find(p => p.id === 'pillbug').fussy, 1.5);
  const g = setup({ over: quiet });
  assert.equal(linksOf(g.world, { kind: 'spirit' }).favour, 'stay'); assert.equal(linksOf(g.world, { kind: 'hollow' }), null, 'bosses have none');
});

test('far from any plant, a patron\'s mood is its kind\'s home garnish\'s', () => {
  const g = setup({ over: quiet }), { S, world } = g;
  // a spot with no plant within the Bar's local radius
  let spot = null;
  for (let z = 30; z < world.route.town.z && !spot; z += 3) for (let x = -20; x <= 20 && !spot; x += 4) if (!world.plants.some(p => Math.hypot(p.x - x, p.z - z) < BAR.local)) spot = { x, z };
  assert.ok(spot, 'somewhere bare');
  for (const P of KINDS) {
    const s = patron(g, P.id, spot); readPatron(S, world, s);
    const home = ING(P.home), fancy = BAR.fancy.includes(CONTENT.ingredients[home].trait);
    assert.ok(BAR.moods.some(m => m.id === s.mood), `${P.id} has a mood`);
    if (!fancy) assert.ok(garnishFits(world, s.mood, home), `${P.id} far from plants is ${s.mood}: its home garnish ${P.home} fixes it`);
  }
  // the locals still win: by a plant, it craves what grows there
  const plant = world.plants.find(p => world.plants.every(q => q === p || Math.hypot(q.x - p.x, q.z - p.z) > BAR.local) && CONTENT.ingredients[p.g].id !== 'moonpetal' && BAR.moods.some(m => m.traits.includes(CONTENT.ingredients[p.g].trait)));
  if (plant) { const s = patron(g, 'drifter', { x: plant.x + 0.5, z: plant.z }); readPatron(S, world, s); assert.ok(garnishFits(world, s.mood, plant.g), 'the plant nearby, not the home garnish'); }
});

test('the seats: who served it, and the Duskwing the Bird lulled down', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2', 'p3'] }), { S, world } = g;
  S.players.p1.mode = 'launch'; S.players.p2.mode = 'exit'; S.players.p2.av = { kind: 'waiter' }; S.players.p3.mode = 'exit'; S.players.p3.av = { kind: 'overseer' };
  assert.equal(seatOf(S, world, 'bar', 'brew'), 'bar'); assert.equal(seatOf(S, world, 'quick', 'p1'), 'window'); assert.equal(seatOf(S, world, 'servor', 'serv'), 'window');
  assert.equal(seatOf(S, world, 'bullseye', 'p1'), 'launch'); assert.equal(seatOf(S, world, 'bullseye', 'lob'), 'launch');
  assert.equal(seatOf(S, world, 'white', 'p2'), 'ground'); assert.equal(seatOf(S, world, 'white', 'p3'), 'air'); assert.equal(seatOf(S, world, 'white', 'tower'), 'air');
  S.players.p3.mode = 'kite'; delete S.players.p3.av; assert.equal(seatOf(S, world, 'white', 'p3'), 'air');
  const d = patron(g, 'duskwing');
  assert.equal(seatFor(S, world, d, 'bullseye', 'p1'), 'launch');
  d.sleep = 3; assert.equal(seatFor(S, world, d, 'bullseye', 'p1'), 'air', 'lulled by sleepy brew: the air seat\'s');
  // and asleep, it comes down out of the air where anyone can reach it
  d.alt = 1; d.state = 'crave'; d.sleep = 3;
  for (let k = 0; k < 60; k++) patronTick(S, world, d, 1 / 30, false, 40);
  assert.ok(d.alt < 0.5, 'a sleeping Duskwing lands');
  delete d.sleep; for (let k = 0; k < 60; k++) patronTick(S, world, d, 1 / 30, false, 40);
  assert.ok(d.alt > 0.5, 'awake and far from an open cafe, it flies again');
});

test('fussy kinds tip half as much again, and a best seat away from the Bar tips more', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), { S, world } = g, T = FV.seatTip;
  S.players.p1.mode = 'launch'; S.players.p2.mode = 'exit'; S.players.p2.av = { kind: 'beast' };
  assert.equal(tipScale(S, world, patron(g, 'spirit'), 'bar', 'p1'), 1, 'the plain spirit at the Bar: its stars are the bonus');
  assert.equal(tipScale(S, world, patron(g, 'drifter'), 'bar', 'p1'), 1);
  assert.equal(tipScale(S, world, patron(g, 'strider'), 'bullseye', 'p1'), 1.5 * T.launch, 'a Strider from the launcher: fussy and its best seat');
  assert.equal(tipScale(S, world, patron(g, 'pillbug'), 'bar', 'p1'), 1.5, 'a Pillbug at the Bar: fussy only');
  assert.equal(tipScale(S, world, patron(g, 'hopper'), 'white', 'p2'), T.ground, 'a Hopper from the ground');
  assert.equal(tipScale(S, world, patron(g, 'hopper'), 'bullseye', 'p1'), 1, 'a Hopper from the launcher: full price is the ground\'s');
});

// ---------------------------------------------------------------- the favours, one by one
test('stay: a delighted plain spirit on a stool stays twice as long', () => {
  const g = setup({ over: quiet }), { S, world } = g, ev = [];
  const s = patron(g, 'spirit', { state: 'content' });
  assert.equal(doFavour(S, world, s, 'stars', ev, api), false, 'no stool, nothing to do');
  s.seat = 0; s.lt = CONTENT.balance.linger.time;
  assert.ok(doFavour(S, world, s, 'stars', ev, api));
  assert.equal(s.lt, CONTENT.balance.linger.time * FV.list.stay.times);
  assert.equal(doFavour(S, world, s, 'stars', ev, api), false, 'once');
  assert.deepEqual(types(ev), ['favour']); assert.equal(ev[0].id, 'stay'); assert.equal(S.favours.n, 1);
});

test('fog: a delighted Drifter lights the fog round the cafe on the Map', () => {
  const g = setup({ over: quiet }), { S, world } = g, B = S.beetle, ev = [];
  const at = [B.x + FV.list.fog.r * 0.7, B.z + FV.list.fog.r * 0.4];
  S.map.seen = S.map.seen.map(() => 0);
  assert.ok(!isSeen(S, world, ...at));
  assert.ok(doFavour(S, world, patron(g, 'drifter'), 'stars', ev, api));
  assert.ok(isSeen(S, world, ...at) && isSeen(S, world, B.x, B.z), 'lit');
});

test('fetch: a delighted Hopper brings a ripe plant of its home garnish to the pantry', () => {
  const g = setup({ over: quiet }), { S, world } = g, ev = [];
  const k = ING('dewdrop'), plant = world.plants.findIndex(p => p.g === k), pl = world.plants[plant];
  S.time = CONTENT.balance.forage.night * 0.6;   // ripe late in the night
  S.beetle.x = pl.x + 5; S.beetle.z = pl.z;
  const had = S.cafe.pantry[k] | 0;
  assert.ok(doFavour(S, world, patron(g, 'hopper'), 'seat', ev, api));
  assert.equal(S.cafe.pantry[k], had + 1, 'one more Dewdrop'); assert.ok(S.forage.plants[ev[0].plant] > 0, 'its plant grows back as if picked');
  assert.equal(ev[0].ing, k);
});

test('sweep: a delighted Inchling clears the nearest set trap, bounty and all', () => {
  const g = setup({ over: quiet }), { S, world } = g, ev = [];
  assert.ok(trapsOf(world).length, 'the route has traps');
  const c = trapCenter(world, 0); S.beetle.x = c.x + 6; S.beetle.z = c.z;
  const glow = S.cafe.glow;
  assert.ok(doFavour(S, world, patron(g, 'inchling'), 'stars', ev, api));
  assert.equal(S.traps[ev.find(e => e.type === 'favour').trap].t, -1, 'cleared for good');
  assert.ok(types(ev).includes('trapCleared')); assert.ok(S.cafe.glow > glow, 'its bounty');
});

test('guard: a delighted Pillbug knight rolls at the next feral that comes close', () => {
  const g = setup({ over: quiet }), { S, world } = g, B = S.beetle, ev = [];
  assert.ok(doFavour(S, world, patron(g, 'pillbug'), 'seat', ev, api));
  assert.equal(S.favours.guards.length, 1);
  const f = S.spirits.filter(o => !o.decor)[1];
  Object.assign(f, { kind: 'spirit', state: 'feral', need: 0, stun: 0, x: B.x + 30, z: B.z });
  const ev2 = []; stepFavours(S, world, 0.1, ev2, api); assert.ok(!types(ev2).includes('favourGuard'), 'not while it is far');
  f.x = B.x + FV.list.guard.r - 1; stepFavours(S, world, 0.1, ev2, api);
  assert.ok(types(ev2).includes('favourGuard')); assert.equal(f.stun, FV.list.guard.stun); assert.equal(S.favours.guards.length, 0, 'one roll per knight');
  // a watch runs out
  doFavour(S, world, patron(g, 'pillbug'), 'seat', [], api); stepFavours(S, world, FV.list.guard.time + 1, [], api); assert.equal(S.favours.guards.length, 0);
});

test('pods: a delighted Strider shows the next swarm nest on the Map', () => {
  const g = setup({ over: quiet }), { S, world } = g, ev = [];
  const k = nextNest(S, world), o = nestsOf(world).find(n => n.i === k);
  assert.ok(o, 'a nest ahead');
  S.map.seen = S.map.seen.map(() => 0);
  assert.ok(doFavour(S, world, patron(g, 'strider'), 'seat', ev, api));
  assert.ok(isSeen(S, world, o.x, o.z)); assert.equal(ev[0].nest, k);
});

test('dust: a delighted Duskwing rider drops Starmoth dust, or pebbles when the pantry is full', () => {
  const g = setup({ over: quiet }), { S, world } = g, ev = [], k = ING('starmoth');
  S.cafe.pantry.fill(0);
  assert.ok(doFavour(S, world, patron(g, 'duskwing'), 'seat', ev, api)); assert.equal(S.cafe.pantry[k], 1);
  S.cafe.pantry[0] = 999; const got = S.prog.got;
  assert.ok(doFavour(S, world, patron(g, 'duskwing'), 'seat', ev, api)); assert.ok(S.prog.got > got, 'pebbles instead');
});

test('served full from its best seat away from the Bar, a patron is delighted', () => {
  const g = setup({ over: quiet }), { S, world } = g;
  S.players.p1.mode = 'launch';
  const s = patron(g, 'strider', { state: 'content', left: 0 });
  const ev = [{ type: 'served', sid: s.id, how: 'bullseye', by: 'p1', left: 0 }];
  stepFavours(S, world, 0.03, ev, api);
  const f = ev.find(e => e.type === 'favour'); assert.ok(f); assert.equal(f.why, 'seat'); assert.equal(f.id, 'pods');
  // a Hopper served full from the launcher is not delighted (its best seat is the ground)
  const h = patron(g, 'hopper', { state: 'content', left: 0 }), ev2 = [{ type: 'served', sid: h.id, how: 'bullseye', by: 'p1', left: 0 }];
  stepFavours(S, world, 0.03, ev2, api); assert.ok(!types(ev2).includes('favour'));
});

// ---------------------------------------------------------------- at the Bar, end to end
function bar() {
  const g = setup({ over: quiet }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  g.cmd('enter', { station: 'bar' }); g.run(g.secs(1)); return g;
}
function inLine(g, o) {
  const { S } = g, B = S.beetle, s = S.spirits.find(q => !q.decor), out = 2.9, along = o.along ?? 1.5;
  for (const k of ['mood', 'temp', 'reg', 'favoured']) delete s[k];
  Object.assign(s, { want: 1, left: 1, state: 'wait', since: S.time - 1, patience: 40, need: 50, drain: 0, x: B.x - Math.cos(B.h) * out + Math.sin(B.h) * along, z: B.z + Math.sin(B.h) * out + Math.cos(B.h) * along }, o);
  return s;
}
function brew(g, hits) {
  const { S } = g;
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {
    const b = S.cafe.brew, good = b.hits < hits;
    if (gameOf(b) === 'stir') { const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (good ? off <= b.w * 0.5 : off > b.w + 0.3 && off < Math.PI) g.cmd('brewTap'); else g.run(1); }
    else if (gameOf(b) === 'pour') { if (!b.hold) g.cmd('brewHold', { on: true }); else if (good ? b.level >= (b.band[0] + b.band[1]) / 2 : b.level > b.band[1] + 0.02) g.cmd('brewHold', { on: false }); else g.run(1); }
    else { const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + (good ? s.grow + 0.05 : 0)); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); }
  }
}
function serve(g, s, garnish, hits) {
  const { S } = g;
  if (garnish) { S.cafe.pantry[ING(garnish)] = 2; }
  g.cmd('barTake', { sid: s.id }); brew(g, hits);
  if (garnish) g.cmd('barGarnish', { k: ING(garnish) });
  const from = S.bar.order.at, d = alongBar(S, s) - from, v = Math.sign(d) * Math.sqrt(2 * BAR.slide.friction * Math.abs(d));
  const out = g.cmd('barSlide', { v }); out.push(...g.run(g.secs(slideStop(g.world, from, v).T + 0.3))); return out;
}

test('at the Bar: a fussy Pillbug knight tips half as much again', () => {
  const g = bar(), s = inLine(g, { kind: 'pillbug', mood: 'gloomy', temp: 'cool' });
  const ev = serve(g, s, 'ambersap', 3), e = ev.find(o => o.type === 'served');
  assert.ok(e, 'served'); assert.equal(e.stars, 3);
  assert.equal(e.tip, Math.round((BAR.tip.base + 3 * BAR.tip.star) * 1.5));
});

test('a regular\'s favourite garnish delights it, stars or not', () => {
  const g = bar(), cast = CONTENT.balance.regulars.cast, reg = cast.findIndex(c => c.kind === 'pillbug');
  const s = inLine(g, { kind: 'pillbug', left: 2, reg, temp: null });
  readPatron(g.S, g.world, s);
  const ev = serve(g, s, cast[reg].topping, 0), e = ev.find(o => o.type === 'served');
  assert.ok(e && e.stars < 3, `served with ${e?.stars} stars`);
  const f = ev.find(o => o.type === 'favour'); assert.ok(f, 'its favour'); assert.equal(f.why, 'favourite'); assert.equal(f.reg, reg); assert.equal(f.id, 'guard');
});

test('the favour toast names who did it and what, in the colour of the seat it helps', async () => {
  const { client } = await import('../../src/game/features/favours.js');
  const said = [], ui = { BAL: CONTENT.balance, ING: CONTENT.ingredients, toast: (t, c) => said.push([t, c]) };
  for (const id of Object.keys(FV.list)) client.toasts.favour({ type: 'favour', id, kind: 'hopper', ing: ING('dewdrop') }, null, ui);
  assert.equal(said.length, Object.keys(FV.list).length);
  assert.deepEqual(said[Object.keys(FV.list).indexOf('fetch')], ['Hopper fetched Dewdrop', FV.seats.bar.css]);
  client.toasts.favour({ type: 'favour', id: 'guard', kind: 'pillbug', reg: CONTENT.balance.regulars.cast.findIndex(c => c.name === 'Old Fen') }, null, ui);
  assert.equal(said.at(-1)[0], 'Old Fen keeps watch');
});
