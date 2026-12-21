// Groups and waves at the Bar (the unified design's PR 4): a group shares one kind, drink and mood, so one brew fills a
// round for all of it in line, slid as a tray and capped by the cauldron (3 for the larva, 5 for the beetle); one round
// fills all of an Inchling's segments; during a swarm wave a drink tapped at the Bar pours a rack batch at once.
// (src/sim/rounds.js, src/sim/bar.js; numbers in content/bar.js round and rackPour)
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, ALL_BOTS } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { readPatron, slideStop, gameOf, partyOf, bottlesOf, queue, alongBar } from '../../src/sim/index.js';

const P = CONTENT.balance.bar, R = P.round, BR = CONTENT.balance.brew;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };

// at the Bar with the cafe open and nobody in line
function bar(o = {}) {
  const g = setup({ over: quiet, ...o }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  g.cmd('enter', { station: 'bar' }); g.run(g.secs(1));
  return g;
}
// the k-th patron, standing in line at `along`, of group `grp` (null: on its own)
function inLine(g, { want = 0, along = 0, mood = 'gloomy', temp = null, k = 0, patience = 40, grp = null, kind = 'spirit', left = 1 } = {}) {
  const { S } = g, B = S.beetle, s = S.spirits.filter(o => !o.decor)[k];
  const out = 2.9 + (k ? 3 : 0), x = B.x - Math.cos(B.h) * out + Math.sin(B.h) * along, z = B.z + Math.sin(B.h) * out + Math.cos(B.h) * along;
  Object.assign(s, { kind, want, left, state: 'wait', since: S.time - 1 + k * 0.01, patience, need: 50, drain: 0, x, z, mood, temp });
  if (grp != null) s.grp = grp; else delete s.grp;
  delete s.reg; return s;
}
// a group of n in line, the first one up at `along`
function group(g, n, o = {}) { const grp = 9000 + n; return Array.from({ length: n }, (_, k) => inLine(g, { ...o, k, grp })); }
// play the order's brew game (3 hits), to the end
function brew(g) {
  const { S } = g;
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {
    const b = S.cafe.brew;
    if (gameOf(b) === 'stir') { const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (off <= b.w * 0.5) g.cmd('brewTap'); else g.run(1); }
    else if (gameOf(b) === 'pour') { if (!b.hold) g.cmd('brewHold', { on: true }); else if (b.level >= (b.band[0] + b.band[1]) / 2) g.cmd('brewHold', { on: false }); else g.run(1); }
    else { const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + s.grow + 0.05); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); }
  }
  assert.equal(S.cafe.brew, null, 'brewed');
}
const flickTo = (g, to) => { const from = g.S.bar.order.at, d = to - from; return Math.sign(d) * Math.sqrt(2 * P.slide.friction * Math.abs(d)); };
const slideAndWait = (g, v) => { const out = g.cmd('barSlide', { v }); out.push(...g.run(g.secs(slideStop(g.world, g.S.bar.order?.at ?? 0, v).T + 0.2))); return out; };

test('a group in line is one round: one brew, one garnish, a bottle each on a tray, each bottle tipping the round tip', () => {
  const g = bar(), { S } = g, [a, b, c] = group(g, 3, { want: 1, along: 1.5, mood: 'gloomy' });
  S.cafe.pantry[ING('ambersap')] = 1;
  const glow = S.cafe.glow;
  const take = g.cmd('barTake', { sid: a.id }), ord = take.find(e => e.type === 'barOrder');
  assert.equal(ord?.n, 3, 'a round of three'); assert.equal(S.bar.order.n, 3);
  assert.ok(Math.abs(S.cafe.glow - (glow - P.cost - 2 * R.extra)) < 0.01, 'each bottle past the first costs a little more');
  g.run(g.secs(20));
  assert.ok([b, c].every(s => s.state === 'wait' && s.patience >= P.patience), 'the whole party waits while its round brews');
  brew(g);
  g.cmd('barGarnish', { k: ING('ambersap') });
  const out = slideAndWait(g, flickTo(g, alongBar(S, a))), served = out.filter(e => e.type === 'served' && e.how === 'bar');
  assert.equal(served.length, 3, 'three bottles');
  assert.deepEqual(served.map(e => e.sid).sort(), [a.id, b.id, c.id].sort());
  const stars = served[0].stars; assert.ok(served.every(e => e.stars === stars && e.round === 3), 'one set of stars for the round');
  assert.deepEqual(served.map(e => e.k), [0, 1, 2]);
  const base = R.tip.base + stars * R.tip.star;
  assert.ok(served.slice(1).every(e => e.tip === base), `each bottle after the first tips ${base}`);
  assert.equal(S.cafe.pantry[ING('ambersap')], 0, 'one garnish for the round');
  assert.ok([a, b, c].every(s => s.state === 'content'));
  if (stars === 3) assert.equal(out.filter(e => e.type === 'barDelight').length, 1, 'a delighted round is one delight');
});

test('a group shares one mood: the first of it read picks it for them all', () => {
  const g = bar(), { S, world } = g, ms = group(g, 4, { want: 0 });
  for (const s of ms) { delete s.mood; delete s.temp; }
  ms[2].x += 30;   // even one standing somewhere else
  for (const s of ms) readPatron(S, world, s);
  assert.ok(ms.every(s => s.mood === ms[0].mood && s.temp === ms[0].temp), ms.map(s => s.mood).join());
});

test('the cauldron caps a round: 5 bottles for the beetle, 3 for the larva', () => {
  const g = bar(); group(g, 5, { want: 2 }); const q = queue(g.S);
  assert.equal(bottlesOf(partyOf(g.S, g.world, q[0], 2, q)), 5);
  const l = bar({ progress: { stage: 'larva', evo: [] } }); group(l, 5, { want: 2 }); const ql = queue(l.S);
  assert.equal(l.S.cafe.stats.cauldron, 3);
  assert.equal(bottlesOf(partyOf(l.S, l.world, ql[0], 2, ql)), 3, 'the larva pours three');
  const take = l.cmd('barTake', { sid: ql[0].id }).find(e => e.type === 'barOrder');
  assert.equal(take?.n, 3);
});

test('only the party: a patron on its own, or a group mate wanting another drink, is not in the round', () => {
  const g = bar(), [a, b, c] = group(g, 3, { want: 0 }); c.want = 1;
  const solo = inLine(g, { k: 4, want: 0, along: -0.5 });
  const q = queue(g.S), party = partyOf(g.S, g.world, a, 0, q).map(m => m.s);
  assert.deepEqual(party, [a, b]);
  assert.deepEqual(partyOf(g.S, g.world, solo, 0, q).map(m => m.s), [solo], 'on its own: an order, not a round');
});

test('one round fills all of an Inchling\'s segments (the larva\'s cauldron: three of them)', () => {
  const g = bar(), { S } = g, s = inLine(g, { kind: 'inchling', left: 4, want: 0, along: 1 });
  const ord = g.cmd('barTake', { sid: s.id }).find(e => e.type === 'barOrder');
  assert.equal(ord?.n, 4, 'a round of four for its four segments');
  brew(g);
  const served = slideAndWait(g, flickTo(g, alongBar(S, s))).filter(e => e.type === 'served' && e.sid === s.id);
  assert.equal(served.length, 4); assert.equal(s.state, 'content', 'all four segments filled');
  const l = bar({ progress: { stage: 'larva', evo: [] } }), t = inLine(l, { kind: 'inchling', left: 4, want: 0, along: 1 });
  assert.equal(l.cmd('barTake', { sid: t.id }).find(e => e.type === 'barOrder')?.n, 3);
});

test('a mate gone before the tray lands is skipped: its bottle is spare', () => {
  const g = bar(), [a, b, c] = group(g, 3, { want: 0, along: 1 });
  g.cmd('barTake', { sid: a.id }); brew(g);
  c.state = 'leave';
  const out = slideAndWait(g, flickTo(g, alongBar(g.S, a)));
  assert.equal(out.filter(e => e.type === 'served').length, 2);
  assert.equal(out.find(e => e.type === 'roundSpare')?.n, 1);
  assert.ok(a.state === 'content' && b.state === 'content');
});

test('the Brewor pours rounds too', () => {
  const g = setup({ over: quiet, progress: ALL_BOTS, players: [] }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  S.cafe.bots.brew = true; S.cafe.open = true; S.cafe.glow = 140;
  const ms = group(g, 3, { want: 0, along: 1 });
  let ord = null; for (let n = 0; n < g.secs(5) && !ord; n++) ord = g.run(1).find(e => e.type === 'barOrder');
  assert.equal(ord?.pid, 'brew'); assert.equal(ord.n, 3);
  g.run(g.secs(15));
  assert.ok(g.events.filter(e => e.type === 'served' && e.how === 'bar' && e.round === 3).length >= 2, 'its tray reached the party (now and then it slips)');
  void ms;
});

// a wave on (sim/waves.js active), without running the waves feature
const waveOn = g => { g.S.waves.active = { n: 1, t: 0, a: 0, queue: [], wants: [], made: 0, nest: -1 }; };

test('in a wave a drink tapped at the Bar pours a rack batch at once; an order not yet begun steps back for it', () => {
  const g = bar(), { S } = g; waveOn(g);
  S.cafe.rack = []; const glow = S.cafe.glow;
  const out = g.cmd('drink', { i: 2 });
  const br = out.find(e => e.type === 'brewed');
  assert.ok(br?.pour, 'poured'); assert.equal(br.kept, BR.yields[P.rackPour.hits]);
  assert.equal(S.cafe.brew, null, 'no brew game'); assert.deepEqual(S.cafe.rack, Array(br.kept).fill(2));
  assert.ok(Math.abs(S.cafe.glow - (glow - BR.cost)) < 0.01, 'a batch\'s cost');
  assert.ok(!g.cmd('drink', { i: 1 }).some(e => e.type === 'brewed'), 'one pour at a time');
  g.run(g.secs(P.rackPour.every));
  assert.ok(g.cmd('drink', { i: 1 }).some(e => e.type === 'brewed' && e.pour));
  // the patron who's up still steps up by itself; its order, not yet begun, steps back for a pour (its Glow back)
  const s = inLine(g, { want: 0, along: 1 });
  g.run(g.secs(P.next + 0.5));
  assert.equal(S.bar.order?.sid, s.id, 'the line still steps up in a wave');
  const before = S.cafe.glow, back = g.cmd('drink', { i: 0 });
  assert.ok(back.some(e => e.type === 'brewed' && e.pour)); assert.equal(S.bar.order, null);
  assert.ok(Math.abs(S.cafe.glow - (before + P.cost - BR.cost)) < 0.01, 'the order\'s Glow back, the batch\'s paid');
  // ...and one being brewed doesn't: finish the game first
  g.run(g.secs(P.next + 0.5)); assert.equal(S.bar.order?.sid, s.id);
  const b = S.cafe.brew; b.presses = 1;
  assert.ok(!g.cmd('drink', { i: 0 }).some(e => e.type === 'brewed'), 'no pour mid-game'); assert.equal(S.bar.order?.sid, s.id);
});

test('in a wave the Servor hands rack drinks out at the window beside a person at the Bar', () => {
  const g = setup({ over: quiet, progress: ALL_BOTS }), { S } = g;
  for (const s of S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; }
  S.cafe.bots.serv = true; g.cmd('enter', { station: 'bar' }); g.run(g.secs(1));
  inLine(g, { k: 0, want: 0, along: 1 }); const back = inLine(g, { k: 1, want: 1, along: -0.5 });
  S.cafe.rack = [1, 1];
  g.run(g.secs(4));
  assert.ok(!g.events.some(e => e.type === 'served' && e.by === 'serv'), 'out of a wave, a person at the Bar has the line');
  waveOn(g); g.run(g.secs(4));
  assert.ok(g.events.some(e => e.type === 'served' && e.by === 'serv' && e.sid === back.id), 'in a wave the Servor helps');
});

test('out of a wave the drink buttons at the Bar brew a batch with the game, as before', () => {
  const g = bar(), { S } = g;
  const out = g.cmd('drink', { i: 0 });
  assert.ok(types(out).includes('brewStart')); assert.ok(S.cafe.brew, 'the game is on');
});
