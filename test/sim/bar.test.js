// The Bar (src/sim/bar.js, content/bar.js): brew to order at the window, read the patron's mood and how it likes its
// drink, garnish it from the pantry, slide the bottle down the bar; a boss's special goes to the launcher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { readPatron, garnishFits, alongBar, slideStop, coilSpot, nearPad } from '../../src/sim/index.js';

const P = CONTENT.balance.bar, BR = CONTENT.balance.brew;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };

// at the Bar with the cafe open and nobody in line
function bar(o = {}) {
  const g = setup({ over: quiet, ...o }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  g.cmd('enter', { station: 'bar' }); g.run(g.secs(1));
  assert.ok(S.cafe.open, 'working the Bar opens the cafe');
  return g;
}
// a plain patron standing in line at `along` (along the bar), wanting drink `want`, in mood `mood`, liking it `temp`
function inLine(g, { want = 0, along = 0, mood = 'gloomy', temp = 'hot', k = 0 } = {}) {
  const { S } = g, B = S.beetle, s = S.spirits.filter(o => !o.decor)[k];
  const out = 2.9, x = B.x - Math.cos(B.h) * out + Math.sin(B.h) * along, z = B.z + Math.sin(B.h) * out + Math.cos(B.h) * along;
  Object.assign(s, { kind: 'spirit', want, left: 1, state: 'wait', since: S.time - 1 + k * 0.01, patience: 40, need: 50, drain: 0, x, z, mood, temp });
  delete s.reg; return s;
}
// play the order's brew game perfectly (or with misses), to the end
function brew(g, hits = 3) {
  const { S } = g;
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {
    const b = S.cafe.brew, good = b.hits < hits;
    if (b.type === 0) { const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (good ? off <= b.w * 0.5 : off > b.w + 0.3 && off < Math.PI) g.cmd('brewTap'); else g.run(1); }
    else if (b.type === 1) { if (!b.hold) g.cmd('brewHold', { on: true }); else if (good ? b.level >= (b.band[0] + b.band[1]) / 2 : b.level > b.band[1] + 0.02) g.cmd('brewHold', { on: false }); else g.run(1); }
    else { const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + (good ? s.grow + 0.05 : 0)); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); }
  }
  assert.equal(S.cafe.brew, null, 'brewed');
}
// the flick that stops the bottle at `to` along the bar
const flickTo = (g, to) => { const from = g.S.bar.order.at, d = to - from; return Math.sign(d) * Math.sqrt(2 * P.slide.friction * Math.abs(d)); };
const slideAndWait = (g, v) => { const out = g.cmd('barSlide', { v }); out.push(...g.run(g.secs(slideStop(g.world, g.S.bar.order?.at ?? 0, v).T + 0.2))); return out; };

test('the Bar is the only pad at the window: the Counter and Brew are hidden but still in the sim', () => {
  const g = setup({ over: quiet }), bar = g.world.content.stations.find(s => s.id === 'bar');
  const p = g.S.players.p1; p.ax = bar.x; p.az = bar.z;
  assert.equal(nearPad(g.world, p).id, 'bar');
  p.ax = 4.0; p.az = -1.4; assert.equal(nearPad(g.world, p), null, 'no Brew pad');
});

test('every patron that wants a drink gets a mood and a serve; the locals crave what grows near them', () => {
  const g = setup({ over: quiet }), { S, world } = g;
  g.run(g.secs(2));
  for (const s of S.spirits) if (s.state === 'crave' || s.state === 'wait') { assert.ok(P.moods.some(m => m.id === s.mood), `mood ${s.mood}`); assert.ok(['hot', 'iced'].includes(s.temp)); }
  // stand a patron by a lone plant: its mood is the one that plant's trait fixes
  for (const id of ['emberberry', 'dewdrop', 'mossbulb', 'puffcap']) {
    const plant = world.plants.find(p => CONTENT.ingredients[p.g].id === id && world.plants.every(q => q === p || Math.hypot(q.x - p.x, q.z - p.z) > P.local || CONTENT.ingredients[q.g].trait === CONTENT.ingredients[p.g].trait));
    if (!plant) continue;
    const s = S.spirits.find(o => !o.decor); delete s.mood; delete s.reg; s.x = plant.x + 0.5; s.z = plant.z;
    readPatron(S, world, s);
    assert.ok(garnishFits(world, s.mood, plant.g), `by a ${id}, it is ${s.mood}`);
  }
  // how it likes it: chilly by the creek, toasty on the sand
  const s = S.spirits.find(o => !o.decor); delete s.mood; s.z = world.route.creek.z; s.x = 0; readPatron(S, world, s); assert.equal(s.temp, 'hot');
  const SD = world.route.sand; delete s.mood; s.x = SD.x; s.z = SD.z; readPatron(S, world, s); assert.equal(s.temp, 'iced');
});

test('brewed to order, dressed right and slid true: three stars, the big tip, delight', () => {
  const g = bar(), { S } = g, s = inLine(g, { want: 1, along: 1.5, mood: 'gloomy', temp: 'iced' });
  S.cafe.pantry[ING('emberberry')] = 2;
  const glow = S.cafe.glow, pat = s.patience;
  const take = g.cmd('barTake', { sid: s.id }); assert.ok(types(take).includes('barOrder'));
  assert.equal(S.cafe.brew.type, 1, 'its drink goes on to brew'); assert.equal(S.cafe.brew.order, s.id);
  assert.ok(S.cafe.glow <= glow - P.cost + 0.01); assert.ok(s.patience > pat + P.patience - 1, 'it waits longer, watching');
  const rack = S.cafe.rack.length; brew(g, 3);
  assert.equal(S.cafe.rack.length, rack, 'not onto the rack'); assert.equal(S.bar.order.q, 3);
  g.cmd('barGarnish', { k: ING('emberberry') }); g.cmd('barPrep', { hot: false });
  const out = slideAndWait(g, flickTo(g, alongBar(S, s)));
  const sv = out.find(e => e.type === 'served');
  assert.equal(sv.how, 'bar'); assert.equal(sv.stars, 3); assert.equal(sv.tip, P.tip.base + 3 * P.tip.star);
  assert.ok(types(out).includes('barDelight')); assert.equal(S.cafe.pantry[ING('emberberry')], 1, 'the garnish went on');
  assert.equal(S.bar.order, null);
});

test('a star for each: well brewed, the right garnish, the right serve', () => {
  for (const [hits, garnish, hot, stars] of [[3, 'emberberry', true, 2], [1, 'emberberry', false, 2], [3, 'dewdrop', false, 2], [1, 'dewdrop', true, 0], [3, null, false, 2]]) {
    const g = bar(), { S } = g, s = inLine(g, { want: 0, along: -1.5, mood: 'gloomy', temp: 'iced' });
    S.cafe.pantry[ING('emberberry')] = 1; S.cafe.pantry[ING('dewdrop')] = 1;
    g.cmd('barTake', { sid: s.id }); brew(g, hits);
    if (garnish) g.cmd('barGarnish', { k: ING(garnish) }); g.cmd('barPrep', { hot });
    const sv = slideAndWait(g, flickTo(g, alongBar(S, s))).find(e => e.type === 'served');
    assert.equal(sv.stars, stars, `${hits} hits, ${garnish}, ${hot ? 'hot' : 'iced'}`);
  }
  // a rare garnish suits any mood
  const g = bar(), s = inLine(g, { mood: 'peckish' }); g.S.cafe.pantry[ING('thornrose')] = 1;
  g.cmd('barTake', { sid: s.id }); brew(g); g.cmd('barGarnish', { k: ING('thornrose') }); g.cmd('barPrep', { hot: true });
  assert.equal(slideAndWait(g, flickTo(g, alongBar(g.S, s))).find(e => e.type === 'served').stars, 3);
});

test('short of everyone it waits on the bar for another flick; past the end it smashes', () => {
  const g = bar(), { S } = g, s = inLine(g, { along: 3 });
  g.cmd('barTake', { sid: s.id }); brew(g);
  const stop = slideAndWait(g, flickTo(g, -2.6)).find(e => e.type === 'barStop');   // (the line's first spot is the window's middle, along 0)
  assert.ok(stop && Math.abs(stop.at + 2.6) < 0.05); assert.ok(S.bar.order && !S.bar.order.sl, 'still yours');
  assert.ok(slideAndWait(g, flickTo(g, alongBar(S, s))).some(e => e.type === 'served'), 'flicked on from where it stopped');
  // over the end
  const s2 = inLine(g, { along: 3, k: 1 }); g.cmd('barTake', { sid: s2.id }); brew(g);
  const pat = s2.patience, out = slideAndWait(g, P.slide.max);
  assert.ok(types(out).includes('barSmash')); assert.equal(S.bar.order, null); assert.ok(s2.patience < pat - P.wrongPatience + 1);
});

test('the wrong patron: one that wants that drink takes it plain; anyone else spills it', () => {
  const g = bar(), { S } = g, mine = inLine(g, { want: 0, along: 3 }), other = inLine(g, { want: 0, along: -1.5, k: 1 }), third = inLine(g, { want: 2, along: 1.5, k: 2 });
  g.cmd('barTake', { sid: mine.id }); brew(g);
  const sv = slideAndWait(g, flickTo(g, alongBar(S, other))).find(e => e.type === 'served');
  assert.equal(sv.sid, other.id); assert.ok(sv.plain); assert.equal(sv.tip, P.tip.base);
  g.cmd('barTake', { sid: mine.id }); brew(g);
  assert.ok(types(slideAndWait(g, flickTo(g, alongBar(S, third)))).includes('barWrong'));
});

test('at the Bar with no order on, the drinks brew a batch for the rack; walking off drops an order', () => {
  const g = bar(), { S } = g; S.cafe.rack = [];
  assert.ok(types(g.cmd('drink', { i: 2 })).includes('brewStart')); brew(g);
  assert.ok(S.cafe.rack.length >= BR.yields[3], 'onto the rack');
  const s = inLine(g); g.cmd('barTake', { sid: s.id });
  assert.ok(!types(g.cmd('drink', { i: 1 })).includes('brewStart'), 'one pot');
  assert.ok(types(g.cmd('leave')).includes('barDropped')); assert.equal(S.bar.order, null); assert.equal(S.cafe.brew, null);
});

test('serving at the Bar holds the cafe still and the Servor steps back', () => {
  const g = bar({ progress: { v: 3, stage: 'beetle', evo: CONTENT.bots.map(b => b.evo).filter(Boolean) } }), { S } = g;
  S.cafe.bots.serv = true; S.cafe.rack = [0, 0, 0]; inLine(g, { want: 0 });
  assert.ok(!g.run(g.secs(3)).some(e => e.type === 'served' && e.how === 'servor'));
  assert.ok(S.cafe.open);
});

test('a boss\'s special: brewed at the Bar with its topping, it waits in the launcher and serves the boss', () => {
  const g = setup({ over: quiet }), { S, world } = g;
  S.beetle.z = 60; S.beetle.x = -6; g.cmd('bossCall', { kind: 'thornback' });
  const b = S.bosses.list.find(o => o.kind === 'thornback'), c = coilSpot(S, world, 0); b.x = c.x; b.z = c.z; g.run(2); g.run(g.secs(3));
  g.cmd('enter', { station: 'bar' });
  const T = CONTENT.balance.bosses.thornback, ember = CONTENT.drinks.findIndex(d => d.id === T.head.want), rose = ING(T.head.topping);
  g.cmd('barTake', { bid: b.id }); assert.equal(S.cafe.brew.type, ember); brew(g);
  assert.ok(types(g.cmd('barSlide', { v: 1 })).includes('barNeeds'), 'not without its topping');
  S.cafe.pantry[rose] = 1; g.cmd('barGarnish', { k: rose });
  assert.ok(types(g.cmd('barSlide', { v: 1 })).includes('barSpecial')); assert.equal(S.bar.specials.length, 1); assert.equal(S.cafe.pantry[rose], 0);
  // the Launcher loads it and throws it at the head
  g.cmd('enter', { station: 'launch' }); g.cmd('drink', { i: P.specialAmmo }); assert.equal(S.players.p1.ammo, P.specialAmmo);
  const h = coilSpot(S, world, 0); b.x = h.x; b.z = h.z;
  g.cmd('fire', { x: b.x, z: b.z }); assert.equal(S.bar.specials.length, 0);
  const out = g.run(g.secs(3));
  assert.ok(out.some(e => e.type === 'bossServed' && e.part === 0), types(out).filter(t => t.startsWith('boss')).join());
  assert.equal(S.players.p1.ammo, CONTENT.whiteAmmo, 'out of specials: back to white');
});
