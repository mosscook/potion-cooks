// Content configs are plain data and internally consistent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CONTENT } from '../../src/content/index.js';

test('content is plain JSON-safe data', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(CONTENT)), CONTENT);
});

test('drinks: three, unique ids, each has a brewing game', () => {
  assert.equal(CONTENT.drinks.length, 3);
  assert.equal(new Set(CONTENT.drinks.map(d => d.id)).size, 3);
  for (const d of CONTENT.drinks) {
    assert.ok(['stir', 'pour', 'pick'].includes(d.game), d.id);
    assert.equal(d.css, '#' + d.color.toString(16).padStart(6, '0'), `${d.id} css matches color`);
  }
});

test('stations: the nine the game needs, pads on the deck and apart (the Counter and Brew have none: the Bar took them over)', () => {
  const S = CONTENT.stations, D = CONTENT.balance.deck, pads = S.filter(s => !s.hidden);
  assert.deepEqual(S.map(s => s.id).sort(), ['automate', 'bar', 'brew', 'counter', 'exit', 'kite', 'launch', 'map', 'steer']);
  assert.deepEqual(S.filter(s => s.hidden).map(s => s.id).sort(), ['brew', 'counter']);
  for (const s of S) assert.ok((s.x / D.rx) ** 2 + (s.z / D.rz) ** 2 <= 1, `${s.id} pad is on the deck`);
  for (const a of pads) for (const b of pads) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > D.padRadius * 2, `${a.id} and ${b.id} pads overlap`);
});

test('bots: the five the sim knows, posts in the cabin, each one an upgrade', () => {
  assert.deepEqual(CONTENT.bots.map(b => b.id), ['nav', 'serv', 'brew', 'lob', 'forage']);
  for (const b of CONTENT.bots) {
    if (b.id !== 'forage') assert.ok(CONTENT.stations.some(s => s.id === b.station), `${b.id} works a real station`);   // the Foragor works outside
    for (const [x, z] of [b.deck, b.bay]) assert.ok((x / 7) ** 2 + (z / 10) ** 2 <= 1, `${b.id} stands inside the cabin`);   // cabin ellipse, art/cabin.js
    const e = CONTENT.evolutions.find(o => o.id === b.evo);
    assert.ok(e && e.branch === 'crew' && e.bot === b.id && !e.soon, `${b.id} comes with a playable Crew evolution`);
  }
});

test('balance: yields, rack and glow make sense', () => {
  const B = CONTENT.balance;
  assert.equal(B.brew.yields.length, 4);
  for (let i = 1; i < 4; i++) assert.ok(B.brew.yields[i] >= B.brew.yields[i - 1], 'more hits never make fewer drinks');
  assert.ok(B.rack.start.length <= B.rack.max);
  assert.ok(B.glow.start <= B.glow.max);
  assert.equal(B.brew.pour.bands.length, 3);
});

test('route: path heads to town, looks point at real presets', () => {
  const R = CONTENT.route;
  assert.ok(R.town.z > R.start.z);
  assert.ok(R.path.at(-1)[1] >= R.town.z, 'path reaches the town');
  assert.ok(CONTENT.beetles[CONTENT.looks.cafe.beetle], 'cafe beetle preset exists');
});

test('patrons: unique ids, tastes name real drinks, each has a favourite', () => {
  const P = CONTENT.patrons, ids = [...CONTENT.drinks.map(d => d.id), CONTENT.white.id];
  assert.equal(new Set(P.map(p => p.id)).size, P.length);
  for (const p of P) {
    assert.ok(['common', 'augmented', 'boss'].includes(p.tier), p.id);
    assert.deepEqual(Object.keys(p.tastes).sort(), [...ids].sort(), `${p.id} rates every drink`);
    assert.ok(Math.max(...Object.values(p.tastes)) > 0, `${p.id} likes something`);
    assert.ok(p.servings >= 1 && p.patience > 0 && p.group[0] <= p.group[1], p.id);
    assert.equal(!!p.augment, p.tier !== 'common', `${p.id}: augmented and boss patrons wear an augment`);
  }
});

test('ingredients: unique ids, real drinks and habitats, sane windows', async () => {
  const { HABITATS } = await import('../../src/content/ingredients.js');
  const I = CONTENT.ingredients, drinks = CONTENT.drinks.map(d => d.id);
  assert.equal(new Set(I.map(g => g.id)).size, I.length);
  for (const g of I) {
    assert.ok(g.drink === null || drinks.includes(g.drink), `${g.id} brews into a real drink`);
    assert.ok(HABITATS.includes(g.habitat), g.id);
    assert.ok(g.ripe[0] >= 0 && g.ripe[1] <= 1 && g.ripe[0] < g.ripe[1], g.id);
    assert.equal(g.css, '#' + g.color.toString(16).padStart(6, '0'), `${g.id} css matches color`);
    if (g.count) assert.ok(g.regrow > 0, `${g.id} regrows`);
  }
  for (const d of drinks) assert.ok(I.some(g => g.drink === d), `${d} has a matching ingredient`);
});
