// The Bar (src/sim/bar.js, content/bar.js): brew to order at the window, read the patron's mood and temperature,
// answer both with one garnish from the pantry (its trait and its warm or cool nature), slide the bottle down the bar;
// the front patron's order starts by itself; the streak; the Brewor runs the Bar; a boss's special goes to the launcher.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { readPatron, garnishFits, natureFits, alongBar, slideStop, coilSpot, nearPad, gameOf } from '../../src/sim/index.js';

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
// a plain patron standing in line at `along` (along the bar), wanting drink `want`, in mood `mood`, wanting a garnish
// of nature `temp` ('warm' | 'cool' | null)
function inLine(g, { want = 0, along = 0, mood = 'gloomy', temp = 'cool', k = 0, patience = 40 } = {}) {
  const { S } = g, B = S.beetle, s = S.spirits.filter(o => !o.decor)[k];
  const out = 2.9, x = B.x - Math.cos(B.h) * out + Math.sin(B.h) * along, z = B.z + Math.sin(B.h) * out + Math.cos(B.h) * along;
  Object.assign(s, { kind: 'spirit', want, left: 1, state: 'wait', since: S.time - 1 + k * 0.01, patience, need: 50, drain: 0, x, z, mood, temp });
  delete s.reg; return s;
}
// play the order's brew game perfectly (or with misses), to the end
function brew(g, hits = 3) {
  const { S } = g;
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {
    const b = S.cafe.brew, good = b.hits < hits;
    if (gameOf(b) === 'stir') { const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (good ? off <= b.w * 0.5 : off > b.w + 0.3 && off < Math.PI) g.cmd('brewTap'); else g.run(1); }
    else if (gameOf(b) === 'pour') { if (!b.hold) g.cmd('brewHold', { on: true }); else if (good ? b.level >= (b.band[0] + b.band[1]) / 2 : b.level > b.band[1] + 0.02) g.cmd('brewHold', { on: false }); else g.run(1); }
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
  const brew = g.world.content.stations.find(s => s.id === 'brew'); p.ax = brew.x; p.az = brew.z; assert.equal(nearPad(g.world, p), null, 'no Brew pad');
  assert.ok(brew.z < bar.z && Math.abs(brew.x - bar.x) < 2, 'the cauldron stands just right of the counter, facing the window (toward the stern)');
});

test('every patron that wants a drink gets a mood and a serve; the locals crave what grows near them', () => {
  const g = setup({ over: quiet }), { S, world } = g;
  g.run(g.secs(2));
  for (const s of S.spirits) if (s.state === 'crave' || s.state === 'wait') { assert.ok(P.moods.some(m => m.id === s.mood), `mood ${s.mood}`); assert.ok([null, 'warm', 'cool'].includes(s.temp), `temp ${s.temp}`); }
  // stand a patron by a lone plant: its mood is the one that plant's trait fixes
  for (const id of ['emberberry', 'dewdrop', 'mossbulb', 'puffcap']) {
    const plant = world.plants.find(p => CONTENT.ingredients[p.g].id === id && world.plants.every(q => q === p || Math.hypot(q.x - p.x, q.z - p.z) > P.local || CONTENT.ingredients[q.g].trait === CONTENT.ingredients[p.g].trait));
    if (!plant) continue;
    const s = S.spirits.find(o => !o.decor); delete s.mood; delete s.reg; s.x = plant.x + 0.5; s.z = plant.z;
    readPatron(S, world, s);
    assert.ok(garnishFits(world, s.mood, plant.g), `by a ${id}, it is ${s.mood}`);
  }
  // its temperature: chilly by the creek (wants a warm garnish), toasty on the sand (a cool one)
  const s = S.spirits.find(o => !o.decor); delete s.mood; s.z = world.route.creek.z; s.x = 0; readPatron(S, world, s); assert.equal(s.temp, 'warm');
  const SD = world.route.sand; delete s.mood; s.x = SD.x; s.z = SD.z; readPatron(S, world, s); assert.equal(s.temp, 'cool');
});

test('brewed to order, garnished right and slid true: three stars, the big tip, delight', () => {
  const g = bar(), { S } = g, s = inLine(g, { want: 1, along: 1.5, mood: 'gloomy', temp: 'cool', patience: 5 });
  S.cafe.pantry[ING('ambersap')] = 2;
  const glow = S.cafe.glow;
  const take = g.cmd('barTake', { sid: s.id }); assert.ok(types(take).includes('barOrder'));
  assert.equal(S.cafe.brew.type, 1, 'its drink goes on to brew'); assert.equal(S.cafe.brew.order, s.id);
  assert.ok(S.cafe.glow <= glow - P.cost + 0.01); assert.ok(s.patience >= P.patience, 'it waits longer, watching');
  const rack = S.cafe.rack.length; g.run(g.secs(20));
  assert.ok(s.patience >= P.patience && s.state === 'wait', 'its patience pauses while its drink brews');
  brew(g, 3);
  assert.equal(S.cafe.rack.length, rack, 'not onto the rack'); assert.equal(S.bar.order.q, 3);
  g.cmd('barGarnish', { k: ING('ambersap') });
  const out = slideAndWait(g, flickTo(g, alongBar(S, s)));
  const sv = out.find(e => e.type === 'served');
  assert.equal(sv.how, 'bar'); assert.equal(sv.stars, 3); assert.equal(sv.tip, P.tip.base + 3 * P.tip.star);
  assert.ok(sv.brewed && sv.garnish && sv.nature);
  assert.ok(types(out).includes('barDelight')); assert.equal(S.cafe.pantry[ING('ambersap')], 1, 'the garnish went on');
  assert.equal(S.bar.order, null);
});

test('a star for each: well brewed, a garnish that fixes the mood, a garnish whose nature suits the temperature', () => {
  // gloomy (Emberberry warm, Amber sap cool fix it), toasty (wants cool): Dewdrop is cool but calm, Mossbulb warm and hearty
  for (const [hits, garnish, temp, stars] of [[3, 'ambersap', 'cool', 3], [1, 'ambersap', 'cool', 2], [3, 'emberberry', 'cool', 2], [3, 'emberberry', 'warm', 3],
    [3, 'dewdrop', 'cool', 2], [1, 'dewdrop', 'cool', 1], [1, 'mossbulb', 'cool', 0], [3, null, 'cool', 1], [3, null, null, 2], [1, 'mossbulb', null, 1]]) {
    const g = bar(), { S } = g, s = inLine(g, { want: 0, along: -1.5, mood: 'gloomy', temp });
    for (const id of ['ambersap', 'emberberry', 'dewdrop', 'mossbulb']) S.cafe.pantry[ING(id)] = 1;
    g.cmd('barTake', { sid: s.id }); brew(g, hits);
    if (garnish) g.cmd('barGarnish', { k: ING(garnish) });
    const sv = slideAndWait(g, flickTo(g, alongBar(S, s))).find(e => e.type === 'served');
    assert.equal(sv.stars, stars, `${hits} hits, ${garnish}, wants ${temp}`);
    assert.equal(sv.tip, P.tip.base + stars * P.tip.star, 'every bottle tips, more for each star');
  }
  // a rare garnish suits any mood and any temperature
  for (const temp of ['warm', 'cool']) {
    const g = bar(), s = inLine(g, { mood: 'peckish', temp }); g.S.cafe.pantry[ING('thornrose')] = 1;
    g.cmd('barTake', { sid: s.id }); brew(g); g.cmd('barGarnish', { k: ING('thornrose') });
    assert.equal(slideAndWait(g, flickTo(g, alongBar(g.S, s))).find(e => e.type === 'served').stars, 3);
  }
});

test('every mood has a warm fix and a cool fix, and every garnish is warm, cool or (rare) either', () => {
  const W = { warm: 0, cool: 0, any: 0 };
  for (const g of CONTENT.ingredients) {
    assert.ok(['warm', 'cool', 'any'].includes(g.nature), `${g.id}: ${g.nature}`); W[g.nature]++;
    assert.equal(g.nature === 'any', P.fancy.includes(g.trait), `${g.id}: only the rare garnishes suit either`);
  }
  assert.ok(W.warm >= P.moods.length && W.cool >= P.moods.length);
  for (const m of P.moods) for (const nat of ['warm', 'cool']) {
    const fix = CONTENT.ingredients.filter((g, k) => garnishFits({ content: CONTENT }, m.id, k) && g.nature === nat);
    assert.ok(fix.length, `${m.id} has a ${nat} fix`);
    assert.ok(fix.every(g => natureFits({ content: CONTENT }, nat, CONTENT.ingredients.indexOf(g))));
  }
});

test('the tip ladder: a three-star bottle out-earns a rack drink, about twice over; even no stars tips', () => {
  const T = CONTENT.balance.tips;
  assert.ok(P.tip.base > 0, 'there is no failed drink');
  const three = P.tip.base + 3 * P.tip.star, rack = Math.max(T.quick, T.served, T.launch);
  assert.ok(three >= 2 * rack, `3 stars ${three} vs a rack drink ${rack}`);
  assert.ok(P.tip.base >= T.served - 1 && P.tip.base <= T.quick + 1, 'no stars tips about a rack drink');
  // and in play: the same patron, a rack drink handed over vs three stars at the Bar
  const g = bar(), { S } = g; S.cafe.pantry[ING('ambersap')] = 1;
  const s = inLine(g, { want: 0, along: 1.5, mood: 'gloomy', temp: 'cool' });
  g.cmd('barTake', { sid: s.id }); brew(g); g.cmd('barGarnish', { k: ING('ambersap') });
  const bar3 = slideAndWait(g, flickTo(g, alongBar(S, s))).find(e => e.type === 'served').tip;
  const h = setup({ over: quiet }); h.S.cafe.rack = [0];
  for (const o of h.S.spirits) if (!o.decor) { o.state = 'wander'; o.need = 100; o.drain = 0; o.z = 9999; }
  h.cmd('enter', { station: 'counter' }); h.run(h.secs(1));
  const r = inLine(h, { want: 0 }); const plain = h.cmd('drink', { i: 0 }).find(e => e.type === 'served');
  assert.equal(plain?.sid, r.id); assert.ok(bar3 >= 2 * plain.tip, `${bar3} vs ${plain.tip}`);
});

test('at the Bar the front of the line steps up by itself; a tap swaps an order not yet begun; a drink tap brews for the rack instead', () => {
  const g = bar(), { S } = g;
  const a = inLine(g, { want: 0, along: 1.5 }), b = inLine(g, { want: 2, along: -1.5, k: 1 });
  const out = g.run(g.secs(P.next + 0.5));
  const o = out.find(e => e.type === 'barOrder'); assert.ok(o, 'the order started by itself');
  assert.equal(o.sid, a.id, 'the front of the line first'); assert.equal(S.cafe.brew.order, a.id);
  const glow = S.cafe.glow;
  assert.ok(types(g.cmd('barTake', { sid: b.id })).includes('barOrder'), 'swapped');
  assert.equal(S.bar.order.sid, b.id); assert.equal(S.cafe.brew.order, b.id); assert.ok(Math.abs(S.cafe.glow - glow) < 0.01, 'at no cost');
  // once the game has begun, no more swaps
  let n = 0; while (S.cafe.brew.presses === 0 && n++ < 2000) { if (gameOf(S.cafe.brew) === 'stir') g.cmd('brewTap'); else if (gameOf(S.cafe.brew) === 'pour') { g.cmd('brewHold', { on: true }); g.run(3); g.cmd('brewHold', { on: false }); } else { const k = S.cafe.brew.spores.findIndex(x => x.res === null); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); } }
  assert.equal(types(g.cmd('barTake', { sid: a.id })).includes('barOrder'), false, 'begun: it stays');
  brew(g); slideAndWait(g, flickTo(g, alongBar(S, b)));
  // the next one steps up; tapping a drink before the game starts brews a batch for the rack instead
  g.run(g.secs(P.next + 0.3)); assert.equal(S.bar.order?.sid, a.id);
  const rack = S.cafe.rack.length, out2 = g.cmd('drink', { i: 1 });
  assert.ok(types(out2).includes('brewStart')); assert.equal(S.bar.order, null); assert.equal(S.cafe.brew.order, undefined);
  brew(g); assert.ok(S.cafe.rack.length > rack, 'onto the rack');
});

test('the streak: bottles to the patron who ordered them, one after another, add to the tip; a miss ends it', () => {
  const g = bar(), { S } = g, tips = [];
  for (let k = 0; k < 4; k++) {
    const s = inLine(g, { want: 0, along: 1.5, k, mood: 'gloomy', temp: null });
    g.cmd('barTake', { sid: s.id }); brew(g);
    tips.push(slideAndWait(g, flickTo(g, alongBar(S, s))).find(e => e.type === 'served').tip);
  }
  assert.equal(S.bar.streak.n, 4); assert.equal(tips[3] - tips[0], 3 * P.streak.tipPer);
  const s = inLine(g, { want: 0, along: 1.5, k: 4 }); g.cmd('barTake', { sid: s.id }); brew(g);
  assert.ok(types(slideAndWait(g, P.slide.max)).includes('streakLost')); assert.equal(S.bar.streak.n, 0);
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

// only the patron who is up stands at the bar (sim/line.js), so another one is there only for a moment, as it steps
// back; pinned at the bar here, each tick, to check what happens then
const pinnedSlide = (g, v, pins) => {
  const out = g.cmd('barSlide', { v }), n = g.secs(slideStop(g.world, g.S.bar.order?.at ?? 0, v).T + 0.2);
  for (let t = 0; t < n; t++) { for (const [s, along] of pins) inLine(g, { want: s.want, along, k: g.S.spirits.filter(o => !o.decor).indexOf(s), patience: s.patience }); out.push(...g.run(1)); }
  return out;
};
test('the wrong patron: one that wants that drink takes it plain; anyone else spills it', () => {
  const g = bar(), { S } = g, mine = inLine(g, { want: 0, along: 3 }), other = inLine(g, { want: 0, along: -1.5, k: 1 }), third = inLine(g, { want: 2, along: 1.5, k: 2 });
  const pins = [[other, -1.5], [third, 1.5]];
  g.cmd('barTake', { sid: mine.id }); brew(g);
  const sv = pinnedSlide(g, flickTo(g, -1.5), pins).find(e => e.type === 'served');
  assert.equal(sv.sid, other.id); assert.ok(sv.plain); assert.equal(sv.tip, P.tip.base);
  g.cmd('barTake', { sid: mine.id }); brew(g);
  assert.ok(types(pinnedSlide(g, flickTo(g, 1.5), pins.slice(1))).includes('barWrong'));
});

test('the patron leaves the line or changes its mind: the bottle goes to the next who wants that drink', () => {
  const g = bar(), { S } = g, mine = inLine(g, { want: 0, along: 3 }), other = inLine(g, { want: 0, along: -1.5, k: 1 }), third = inLine(g, { want: 2, along: 1.5, k: 2 });
  g.cmd('barTake', { sid: mine.id }); g.cmd('brewTap');
  mine.state = 'wander';   // served off the rack, say, while its bottle brews
  const ev = g.run(1);
  assert.ok(types(ev).includes('barRetarget')); assert.equal(S.bar.order.sid, other.id, 'now for the next one who wants Ember');
  assert.equal(S.cafe.brew.order, other.id, 'the brew in the pot is still the order\'s'); brew(g);
  g.run(g.secs(4));   // it steps up to the bar
  const sv = slideAndWait(g, flickTo(g, alongBar(S, other))).find(e => e.type === 'served');
  assert.equal(sv.sid, other.id); assert.ok(!sv.plain, 'brewed to order for it, with stars');
  // nobody else wants it: the order stays; the one it was for, now wanting Dew, turns it down
  g.cmd('barTake', { sid: third.id }); brew(g); third.want = 1;
  assert.ok(!types(g.run(1)).includes('barRetarget')); assert.equal(S.bar.order.sid, third.id);
  g.run(g.secs(4));
  const ev2 = slideAndWait(g, flickTo(g, alongBar(S, third)));
  assert.ok(types(ev2).includes('barWrong') && !ev2.some(e => e.type === 'served'), 'a Moss bottle is not for a patron who now wants Dew');
});

test('at the Bar with no order on, the drinks brew a batch for the rack; walking off drops an order', () => {
  const g = bar(), { S } = g; S.cafe.rack = [];
  assert.ok(types(g.cmd('drink', { i: 2 })).includes('brewStart')); brew(g);
  assert.ok(S.cafe.rack.length >= BR.yields[3], 'onto the rack');
  const s = inLine(g); g.cmd('barTake', { sid: s.id }); g.cmd('brewTap'); g.cmd('brewHold', { on: true }); g.cmd('pickSpore', { k: 0 });   // (its game begun)
  assert.ok(!types(g.cmd('drink', { i: 1 })).includes('brewStart'), 'one pot');
  assert.ok(types(g.cmd('leave')).includes('barDropped')); assert.equal(S.bar.order, null); assert.equal(S.cafe.brew, null);
});

test('tapping the order\'s own drink before its game starts keeps the order; another drink makes a rack batch', () => {
  const g = bar(), { S } = g, s = inLine(g, { want: 1 });
  g.cmd('barTake', { sid: s.id }); const o = S.bar.order;
  assert.ok(!types(g.cmd('drink', { i: 1 })).includes('brewStart')); assert.equal(S.bar.order, o, 'still the patron\'s order');
  assert.equal(S.cafe.brew.order, s.id);
  assert.ok(types(g.cmd('drink', { i: 2 })).includes('brewStart')); assert.equal(S.cafe.brew.order, undefined, 'a batch for the rack instead');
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

test('with nobody at the Bar the Brewor runs it to order, misses and all; a person stepping up takes over', () => {
  const g = setup({ over: quiet, progress: { v: 3, stage: 'beetle', evo: CONTENT.bots.map(b => b.evo).filter(Boolean) } }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  S.cafe.bots.brew = true; S.cafe.glow = 140;
  for (const id of ['ambersap', 'emberberry', 'dewdrop', 'mossbulb', 'puffcap', 'firecress']) S.cafe.pantry[ING(id)] = 9;
  const ev = [], served = [];
  for (let round = 0; round < 24; round++) {
    const s = inLine(g, { want: round % 3, along: [-3, -1.5, 0, 1.5, 3][round % 5], k: round % 5, mood: P.moods[round % 4].id, temp: [null, 'warm', 'cool'][round % 3] });
    for (let n = 0, done = false; n < 60 && !done && inLineNow(s); n++) { const out = g.run(g.secs(0.5)); ev.push(...out); const sv = out.filter(e => e.type === 'served' && e.how === 'bar'); served.push(...sv); done = sv.some(e => e.sid === s.id); }
    s.state = 'wander'; s.z = 9999;   // done with this one either way
  }
  assert.ok(S.cafe.open, 'the cafe stood open');
  const mine = served.filter(e => e.by === 'brew');
  assert.ok(mine.length >= 14, `the Brewor served ${mine.length} to order`);
  assert.ok(mine.some(e => !e.plain && e.stars === 3), 'mostly it gets it right');
  assert.ok(mine.some(e => e.plain || e.stars < 3) || ev.some(e => e.type === 'barWrong' || e.type === 'barSmash'), 'but not always');
  assert.ok(!ev.some(e => e.type === 'streak') && !ev.some(e => e.type === 'pebble' && e.why === 'bar'), 'no streak or delight pebbles for a bot');
  // a person steps up: the Brewor's order is dropped and the Bar is theirs
  const s = inLine(g, { want: 0, along: 1.5 }); let n = 0;
  while (!(S.bar.order?.by === 'brew') && n++ < 200) g.run(3);
  assert.equal(S.bar.order?.by, 'brew');
  assert.ok(types(g.cmd('enter', { station: 'bar' }).concat(g.run(2))).includes('barDropped'));
  g.run(g.secs(P.next + 0.3)); assert.equal(S.bar.order?.by, 'p1', 'the person takes the line');
  assert.equal(S.bar.order.sid, s.id);
});
function inLineNow(s) { return s.state === 'wait' || s.state === 'impatient'; }
