// Prep on the road (src/sim/prep.js, content/prep.js; the unified design's PR 3): the cafe walks with its shutters shut
// and the Bar is a prep bench; a person at the Bar never stops a walking cafe; prepared jars fill two garnishes and
// nothing wilts; patrons walking beside lose patience at half speed; the road ahead; the Brewor shares the bench.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types, withBots } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { grindRing, garnishLeft, roadAhead, aheadWants, jarsOut, onPrep, lineMoving, garnishFits, slideStop, gameOf, alongBar, statDef } from '../../src/sim/index.js';

const P = CONTENT.balance.prep, BAR = CONTENT.balance.bar;
const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 }, glow: { start: 140 } } };

// nobody about: every patron far off and full
function empty(g) { for (const s of g.S.spirits) if (!s.decor) { s.state = 'wander'; s.need = 100; s.drain = 0; s.z = 9999; } }
// a plain patron in line beside the window, as test/sim/bar.test.js does it
function inLine(g, { want = 0, along = 0, mood = 'gloomy', temp = null, k = 0, patience = 40 } = {}) {
  const { S } = g, B = S.beetle, s = S.spirits.filter(o => !o.decor)[k];
  const out = 2.9, x = B.x - Math.cos(B.h) * out + Math.sin(B.h) * along, z = B.z + Math.sin(B.h) * out + Math.cos(B.h) * along;
  Object.assign(s, { kind: 'spirit', want, left: 1, state: 'wait', since: S.time - 1 + k * 0.01, patience, need: 50, drain: 0, x, z, mood, temp });
  for (const f of ['reg', 'hop', 'curl', 'alt', 'cling']) delete s[f]; return s;
}
// p1 at the Bar of a parked cafe with its shutters shut (a tester's devShut): the prep bench
function bench(o = {}) {
  const g = setup({ over: quiet, ...o }); empty(g);
  g.cmd('enter', { station: 'bar' }); g.cmd('devShut', { on: true }); g.run(g.secs(1));
  assert.ok(onPrep(g.S) && !g.S.cafe.open, 'shut: a prep bench');
  return g;
}
// play the grind: tap each ring as it meets the rim (good), or a beat early (bad), from a list per ring
function grind(g, plan = ['good', 'good', 'good'], pid = 'p1') {
  const { S, world } = g, out = [];
  for (let j = 0; j < plan.length && S.prep.job; j++) {
    const r = grindRing(world, S.prep.job, j), at = plan[j] === 'good' ? r.at : plan[j] === 'early' ? r.at - P.games.grind.window * 3 : null;
    if (at === null) { while (S.prep.job && S.prep.job.presses === j) out.push(...g.run(1)); continue; }   // 'late': let it pass
    while (S.prep.job.t < at - 1 / 60) out.push(...g.run(1));
    out.push(...g.cmd('prepTap', {}, pid));
  }
  return out;
}
// brew the order's game well, any way that scores
function brew(g) {
  const { S } = g;
  for (let n = 0; n < 4000 && S.cafe.brew; n++) {
    const b = S.cafe.brew;
    if (gameOf(b) === 'stir') { const off = ((b.a - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (off <= b.w * 0.5) g.cmd('brewTap'); else g.run(1); }
    else if (gameOf(b) === 'pour') { if (!b.hold) g.cmd('brewHold', { on: true }); else if (b.level >= (b.band[0] + b.band[1]) / 2) g.cmd('brewHold', { on: false }); else g.run(1); }
    else { const k = b.spores.findIndex(s => s.res === null && b.t >= s.born + s.grow + 0.05); if (k >= 0) g.cmd('pickSpore', { k }); else g.run(1); }
  }
}

test('a person at the Bar no longer stops a walking cafe: its shutters shut, and nobody steps up', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), { S } = g; empty(g);
  g.cmd('enter', { station: 'bar' }); g.run(g.secs(1));
  assert.ok(S.cafe.open, 'parked, the Bar opens the cafe at once');
  g.cmd('enter', { station: 'steer' }, 'p2'); g.cmd('stick', { x: 0, y: -1 }, 'p2'); g.run(g.secs(3));
  assert.ok(!S.cafe.open && onPrep(S), 'walking: shut, a prep bench'); assert.ok(lineMoving(S, g.world), 'it walks');
  const s = inLine(g, { patience: 99 }); const ev = g.run(g.secs(3));
  assert.ok(!S.bar.order && !types(ev).includes('barOrder'), 'nobody steps up to a shut bar');
  assert.equal(g.cmd('barTake', { sid: s.id }).some(e => e.type === 'barOrder'), false, 'nor can you call one up');
  g.cmd('stick', { x: 0, y: 0 }, 'p2'); g.run(g.secs(4));
  assert.ok(S.cafe.open, 'stopped: open'); assert.ok(S.bar.order && S.bar.order.sid === s.id, 'the line steps up');
});

test('with the Navigator walking, the Bar keeps an open cafe open only while someone is in line', () => {
  const g = withBots(setup({ over: quiet })), { S } = g; empty(g);
  S.cafe.bots.nav = true; S.cafe.navOpenCD = 1e9;   // (it never stops by itself here)
  g.cmd('enter', { station: 'bar' });
  const z0 = S.beetle.z; g.run(g.secs(8));
  assert.ok(S.beetle.z > z0 + 2 && !S.cafe.open, 'nobody to serve: the Navigator walks on, shutters shut');
  // it stops (as the Navigator does for a line); with someone in line the Bar holds it there
  S.beetle.speed = 0; S.cafe.open = true; inLine(g, { patience: 99 });
  const z1 = S.beetle.z; g.run(g.secs(4));
  assert.ok(S.cafe.open && Math.abs(S.beetle.z - z1) < 0.3, 'held still and open while the line waits');
});

test('patrons walking beside a moving cafe lose patience at half speed', () => {
  const drop = walk => {
    const g = setup({ over: quiet, players: ['p1', 'p2'] }), { S } = g; empty(g);
    g.cmd('enter', { station: walk ? 'steer' : 'kite' }, 'p2');
    if (walk) { g.cmd('stick', { x: 0, y: -1 }, 'p2'); g.run(g.secs(3)); }
    else { g.cmd('devShut', { on: true }); g.run(g.secs(1)); }
    assert.ok(!S.cafe.open);
    const s = inLine(g, { patience: 30 }), p0 = s.patience; g.run(g.secs(4));
    return p0 - s.patience;
  };
  const walking = drop(true), parked = drop(false);
  assert.ok(Math.abs(parked - 4) < 0.2, `shut and parked: full speed (${parked.toFixed(2)})`);
  assert.ok(Math.abs(walking - 4 * P.walkPatience) < 0.2, `walking beside: x${P.walkPatience} (${walking.toFixed(2)})`);
});

test('prepare a garnish: the grind makes a prepared jar that fills two garnishes, fresh ones come after', () => {
  const g = bench(), { S } = g, k = ING('ambersap');
  S.cafe.pantry[k] = 2;
  const st = g.cmd('prepGarnish', { k }); assert.ok(types(st).includes('prepStart'));
  assert.equal(S.cafe.pantry[k], 1, 'into the mortar'); assert.equal(garnishLeft(S, k), 1);
  const ev = grind(g);
  const done = ev.find(e => e.type === 'prepDone'); assert.ok(done?.ok && done.hits === 3, 'three good grinds');
  assert.equal(S.prep.jars[k], P.serves, 'a prepared jar'); assert.equal(S.prep.job, null);
  assert.equal(garnishLeft(S, k), P.serves + 1, 'one fresh item became two garnishes');
  // it keeps (nothing wilts), and fills the garnishes first: open up and serve a gloomy patron with it
  g.run(g.secs(120)); assert.equal(S.prep.jars[k], P.serves, 'nothing wilts');
  g.cmd('devShut', { on: false }); const s = inLine(g, { want: 1, mood: 'gloomy', temp: null, patience: 60 }); g.run(g.secs(2));
  assert.ok(S.cafe.open && S.bar.order?.sid === s.id, 'open: the order starts');
  brew(g); g.cmd('barGarnish', { k });
  // flick it to the patron's spot along the bar
  const to = alongBar(S, s), d = to - S.bar.order.at, fv = Math.sign(d) * Math.sqrt(2 * BAR.slide.friction * Math.abs(d));
  const out = [...g.cmd('barSlide', { v: fv }), ...g.run(g.secs(slideStop(g.world, S.bar.order.at, fv).T + 0.3))];
  const sv = out.find(e => e.type === 'served' && e.how === 'bar'); assert.ok(sv && sv.garnish, 'served, the garnish fixed it');
  assert.equal(S.prep.jars[k], P.serves - 1, 'from the prepared jar'); assert.equal(S.cafe.pantry[k], 1, 'the fresh one still on the shelf');
});

test('a grind with too few good taps spoils nothing: the item goes back on the shelf, fresh', () => {
  const g = bench(), { S } = g, k = ING('dewdrop');
  S.cafe.pantry[k] = 1; g.cmd('prepGarnish', { k });
  const ev = grind(g, ['late', 'late', 'late']);
  assert.deepEqual(ev.filter(e => e.type === 'prepStep').map(e => e.kind), ['late', 'late', 'late'], 'every ring went past untapped');
  const done = ev.find(e => e.type === 'prepDone'); assert.ok(done && !done.ok && done.serves === 0);
  assert.equal(S.cafe.pantry[k], 1, 'back as it was'); assert.equal(S.prep.jars[k], 0);
  // a tap well before a ring meets the rim counts against it; one good tap of three is enough (PREP.need)
  S.cafe.pantry[k] = 1; g.cmd('prepGarnish', { k });
  const ev2 = grind(g, ['early', 'good', 'late']);
  assert.deepEqual(ev2.filter(e => e.type === 'prepStep').map(e => e.kind), ['early', 'ground', 'late']);
  assert.ok(ev2.find(e => e.type === 'prepDone').ok, `${P.need} good tap makes the jar`); assert.equal(S.prep.jars[k], P.serves);
});

test('the jars: one per ingredient at the front of the bar, PREP.jars at once; more of one tops its jar up', () => {
  const g = bench(), { S } = g;
  const ks = CONTENT.ingredients.map((x, k) => k).slice(0, P.jars + 1);
  for (const k of ks) S.cafe.pantry[k] = 2;
  for (const k of ks.slice(0, P.jars)) { g.cmd('prepGarnish', { k }); grind(g); }
  assert.equal(jarsOut(S), P.jars);
  const full = g.cmd('prepGarnish', { k: ks[P.jars] });
  assert.ok(types(full).includes('prepFull') && !S.prep.job, 'no room for another jar'); assert.equal(S.cafe.pantry[ks[P.jars]], 2);
  g.cmd('prepGarnish', { k: ks[0] }); grind(g);
  assert.equal(S.prep.jars[ks[0]], 2 * P.serves, 'topped up'); assert.equal(jarsOut(S), P.jars);
});

test('walking off the Bar mid-grind puts the item back; a garnish tap with an order on garnishes, it does not prep', () => {
  const g = bench(), { S } = g, k = ING('mossbulb');
  S.cafe.pantry[k] = 1; g.cmd('prepGarnish', { k }); g.run(5);
  const out = [...g.cmd('leave'), ...g.run(2)];
  assert.ok(types(out).includes('prepDropped')); assert.equal(S.cafe.pantry[k], 1); assert.equal(S.prep.job, null);
  // open, with an order on: prepGarnish does nothing (the shelf garnishes the drink: barGarnish)
  g.cmd('devShut', { on: false }); g.cmd('enter', { station: 'bar' }); inLine(g, { patience: 60 }); g.run(g.secs(2));
  assert.ok(S.bar.order); g.cmd('prepGarnish', { k }); assert.equal(S.prep.job, null); assert.equal(S.cafe.pantry[k], 1);
});

test('mid-grind with the cafe open, the next patron waits for the mortar', () => {
  const g = setup({ over: quiet }), { S } = g; empty(g);
  g.cmd('enter', { station: 'bar' }); g.run(g.secs(1)); assert.ok(S.cafe.open);
  const k = ING('puffcap'); S.cafe.pantry[k] = 1; g.cmd('prepGarnish', { k }); assert.ok(S.prep.job, 'an empty line: you can prep at an open bar too');
  inLine(g, { patience: 60 }); g.run(g.secs(1));
  assert.ok(!S.bar.order, 'it waits while you grind'); grind(g); g.run(g.secs(2));
  assert.ok(S.bar.order, 'then it steps up');
});

test('the shutters shut on an order: one not yet begun is dropped (Glow back), a bottle brewed and waiting goes on the rack', () => {
  const g = setup({ over: quiet, players: ['p1', 'p2'] }), { S } = g; empty(g);
  g.cmd('enter', { station: 'bar' }); const s = inLine(g, { want: 2, patience: 60 }); g.run(g.secs(2));
  assert.equal(S.bar.order?.sid, s.id); const glow = S.cafe.glow;
  g.cmd('enter', { station: 'steer' }, 'p2');
  const ev = [...g.cmd('stick', { x: 0, y: -1 }, 'p2'), ...g.run(g.secs(2))];
  assert.ok(types(ev).includes('barShut') && !S.bar.order && !S.cafe.brew, 'dropped'); assert.ok(S.cafe.glow > glow - 1, 'its Glow back (less the walking)');
  // stop, brew it, then walk off before sliding it: it goes on the rack
  g.cmd('stick', { x: 0, y: 0 }, 'p2'); g.run(g.secs(4)); assert.ok(S.bar.order?.sid === s.id);
  brew(g); assert.ok(S.bar.order.q >= 0); const rack = S.cafe.rack.filter(i => i === 2).length;
  const ev2 = [...g.cmd('stick', { x: 0, y: -1 }, 'p2'), ...g.run(g.secs(2))];
  assert.ok(types(ev2).includes('barRacked') && !S.bar.order, 'off the bar'); assert.equal(S.cafe.rack.filter(i => i === 2).length, rack + 1, 'onto the rack');
});

test('the Brewor shares the bench: with nobody at the Bar it prepares what the road ahead wants; a person takes the mortar over', () => {
  const g = withBots(setup({ over: quiet })), { S, world } = g; empty(g);
  S.cafe.bots.brew = true; g.cmd('devShut', { on: true }); g.run(g.secs(1));
  // patrons ahead that are gloomy: amber sap fixes them, moss bulb doesn't
  const a = ING('ambersap'), m = ING('mossbulb'); S.cafe.pantry[a] = 1; S.cafe.pantry[m] = 3;
  for (let j = 0; j < 3; j++) { const s = S.spirits.filter(o => !o.decor)[j]; Object.assign(s, { state: 'crave', z: S.beetle.z + 10 + j, x: S.beetle.x, mood: 'gloomy', temp: null, need: 40, drain: 0 }); delete s.wave; }
  assert.ok(garnishFits(world, 'gloomy', a) && !garnishFits(world, 'gloomy', m));
  const ev = g.run(g.secs(P.brewor.think + 0.5));
  const st = ev.find(e => e.type === 'prepStart'); assert.ok(st && st.pid === 'brew' && st.k === a, 'it picks the gloomy fix');
  g.run(g.secs(P.brewor.time + 0.5));
  assert.ok(S.prep.jars[a] === P.serves || S.cafe.pantry[a] === 1, 'a jar, or (a slip of the claw) the item back');
  // a person steps up: the Brewor's grind goes back, the mortar is theirs; with them there it only batches
  g.run(g.secs(P.brewor.think + 0.5)); assert.equal(S.prep.job?.by, 'brew', 'on to the next one');
  const n = S.cafe.pantry[S.prep.job.k] + 1;
  const out = [...g.cmd('enter', { station: 'bar' }), ...g.run(2)];
  const dr = out.find(e => e.type === 'prepDropped'); assert.ok(dr && !S.prep.job); assert.equal(S.cafe.pantry[dr.k], n, 'its item back on the shelf');
  g.run(g.secs(P.brewor.think * 3)); assert.equal(S.prep.job, null, 'it leaves the mortar to the person');
});

test('the road ahead: the moods coming (a guess for the wanderers), who wants warm or cool, the next wave\'s colours; Keen sees farther', () => {
  const g = setup({ over: { balance: { ...quiet.balance, waves: { first: 1e9, on: true } } } }), { S, world } = g; empty(g);
  const B = S.beetle, sp = S.spirits.filter(o => !o.decor);
  Object.assign(sp[0], { state: 'wait', mood: 'sleepy', temp: 'warm', z: B.z + 1, x: B.x });
  Object.assign(sp[1], { state: 'crave', mood: 'sleepy', temp: null, z: B.z + 20, x: B.x });
  Object.assign(sp[2], { state: 'crave', mood: 'peckish', temp: 'cool', z: B.z + 40, x: B.x });
  Object.assign(sp[3], { state: 'wander', z: B.z + 30, x: B.x }); delete sp[3].mood; delete sp[3].temp;
  Object.assign(sp[4], { state: 'crave', mood: 'gloomy', z: B.z + P.ahead.reach + 8, x: B.x });   // just past the window's reach
  for (const s of sp.slice(0, 5)) { delete s.wave; s.kind = 'spirit'; }
  const r = roadAhead(S, world);
  assert.equal(r.n, 4); assert.equal(r.tells[0].mood, 'sleepy'); assert.ok(r.tells[0].n >= 2, 'two sleepy ones (and the wanderer, if it would be sleepy too)');
  assert.equal(r.warm, 1); assert.equal(r.cool, 1);
  assert.equal(sp[3].mood, undefined, 'a guess, not a pick: the wanderer\'s mood is still its own to get');
  assert.ok(!r.tells.some(t => t.mood === 'gloomy'), 'past the reach');
  // Keen sees farther
  S.levels.by.p1 = { keen: 5 }; const far = roadAhead(S, world, 'p1');
  assert.ok(statDef(world, 'keen').per * 5 * P.ahead.reach > 8 && far.tells.some(t => t.mood === 'gloomy'), 'with Keen it shows');
  // which jars answer it
  const want = aheadWants(S, world, r); assert.ok(want.get(ING('moonpetal')) >= 2, 'moonpetal fixes the sleepy ones');
  // the next wave's pods: its drinks, by colour
  S.waves.armed = true; S.waves.active = null; S.waves.preview = { n: 1, queue: ['spirit', 'spirit', 'spirit'], wants: [0, 2, 0] };
  assert.deepEqual(roadAhead(S, world).pods, [{ i: 0, n: 2 }, { i: 2, n: 1 }]);
});

test('the bench state stays plain data, and a run with the bench and the Brewor replays the same', () => {
  const mk = () => { const g = withBots(setup({ seed: 5, over: quiet })); g.S.cafe.bots.brew = true; for (const k of [0, 1, 2, 3]) g.S.cafe.pantry[k] = 2; g.cmd('devShut', { on: true }); return g; };
  const a = mk(), b = mk(); a.run(a.secs(40)); b.run(b.secs(40));
  assert.ok(a.S.prep.jars.some(n => n > 0), 'the Brewor prepared some');
  assert.equal(JSON.stringify(a.S), JSON.stringify(b.S));
  const j = JSON.stringify(a.S.prep); assert.equal(JSON.stringify(JSON.parse(j)), j);
});
