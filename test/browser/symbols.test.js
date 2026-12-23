// Fewer symbols (game/symbols.js; asked 2026-12-20: "too many icons on the map ... show them only when you get closer
// or in special view modes"): the Map station's chart keeps traps, mines, travellers and plants in its bag until a lens
// is on, the minimap round an avatar shows them as plain dots, and in the forest an icon badge shows only up close,
// except for the scouts (the Bird).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// a game in play just past the glade, with the whole map uncovered, every trap and mine spotted and every traveller met
async function start(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 10000 });
  await leaveGlade(page);
  await page.evaluate(() => {
    const g = __game, S = g.S; g.send({ type: 'devReveal' });
    for (const t of S.traps || []) t.s = 1;
    for (const m of S.mines || []) m.s = 1;
    if (S.quests?.st) S.quests.st = S.quests.st.map(() => 1);
  });
}
const frames = (page, n = 3) => page.evaluate(n => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const shown = (page, lens) => page.evaluate(l => __game.symbols.shown(l), lens);

test('map: traps, mines, travellers and plants wait in the bag until a lens shows them', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await start(page);
    await page.evaluate(() => __game.enterStation('map'));
    await page.waitForFunction(() => __game.me.mode === 'map', null, { timeout: 10000 });
    await page.waitForSelector('#bBag:not([hidden])', { timeout: 5000 });
    await frames(page);
    // the quiet chart: nothing from the bag's layers
    for (const lens of ['traps', 'mines', 'folk']) assert.deepEqual(await shown(page, lens), { badge: 0, dot: 0 }, `no ${lens} on the chart`);
    assert.equal(await page.evaluate(() => __game.mapView.plantsShown), false, 'no plants on the chart');
    // the bag: each lens counts what it would show
    await page.click('#bBag');
    await page.waitForSelector('#bagCard:not([hidden])', { timeout: 5000 });
    const counts = await page.evaluate(() => __game.mapView.counts(__game.S));
    const nTraps = await page.evaluate(() => __game.S.traps.length), nMines = await page.evaluate(() => __game.S.mines.length);
    assert.equal(counts.traps, nTraps); assert.equal(counts.mines, nMines);
    assert.ok(counts.forage > 0 && counts.folk > 0, JSON.stringify(counts));
    await page.waitForFunction(n => document.querySelector('#bagCard [data-lens="traps"] .n').textContent === String(n), nTraps, { timeout: 5000 });
    // the Traps lens: every spotted trap shows with its badge; the card stays open, the lens lit and remembered
    await page.click('#bagCard [data-lens="traps"]');
    await page.waitForFunction(n => __game.symbols.shown('traps').badge === n, nTraps, { timeout: 5000 });
    assert.equal(await page.isVisible('#bagCard'), true);
    assert.equal(await page.getAttribute('#bagCard [data-lens="traps"]', 'aria-pressed'), 'true');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('potionCooks.lenses'))), ['traps']);
    assert.equal(await page.evaluate(() => document.getElementById('bBag').classList.contains('on')), true, 'the bag shows a lens is on');
    assert.deepEqual(await shown(page, 'mines'), { badge: 0, dot: 0 }, 'other layers stay in the bag');
    // Forage: the plants
    await page.click('#bagCard [data-lens="forage"]');
    await page.waitForFunction(() => __game.mapView.plantsShown, null, { timeout: 5000 });
    // off again; Esc puts the bag away (and doesn't leave the Map)
    await page.click('#bagCard [data-lens="traps"]');
    await page.waitForFunction(() => __game.symbols.shown('traps').badge === 0, null, { timeout: 5000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('#bagCard', { state: 'hidden', timeout: 5000 });
    assert.equal(await page.evaluate(() => __game.me.mode), 'map');
    // B opens it again; leaving the Map hides the bag
    await page.keyboard.press('KeyB');
    await page.waitForSelector('#bagCard:not([hidden])', { timeout: 5000 });
    await page.evaluate(() => __game.send({ type: 'leave' }));
    await page.waitForSelector('#bBag', { state: 'hidden', timeout: 5000 });
    assert.equal(await page.isVisible('#bagCard'), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('map: an urgent mark shows with its lens off, as a plain dot', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
    const r = await page.evaluate(async () => {
      const { chartStyle } = await import('./game/symbols.js');
      const chart = { local: false, lens: id => id === 'mines' }, mini = { local: true };
      return [chartStyle(chart, 'traps'), chartStyle(chart, 'traps', { alert: true }), chartStyle(chart, 'mines'), chartStyle(mini, 'traps'), chartStyle(mini, 'mines')];
    });
    assert.deepEqual(r, [null, 'dot', 'badge', 'dot', 'dot']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('minimap: spotted traps round an avatar show as plain dots, never badges', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { init: () => localStorage.setItem('potionCooks.lenses', '["traps","mines","folk","forage","nests"]') });
  try {
    await start(page);
    await page.evaluate(() => { __game.S.cafe.glow = 140; __game.send({ type: 'enter', station: 'exit', kind: 'beast' }); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'beast', null, { timeout: 10000 });
    await page.waitForFunction(() => __game.miniKind === 'map', null, { timeout: 10000 });
    await frames(page);
    const n = await page.evaluate(() => __game.S.traps.length);
    assert.deepEqual(await shown(page, 'traps'), { badge: 0, dot: n }, 'every trap a dot, even with the lens on at the Map');
    assert.equal(await page.evaluate(() => __game.mapView.plantsShown), true, 'plants show round you');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the trap badges in the forest that are showing (visible, with some opacity)
const badges = page => page.evaluate(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'trapBadge' && o.visible && o.material.opacity > 0.05) n++; }); return n; });
// put my avatar `d` units from trap k, and every other trap at least `far` away from it
async function standBy(page, d) {
  return page.evaluate(d => {
    const g = __game, L = g.world.traps, a = g.me.av, B = g.S.beetle;
    // a trap with nothing else near it (so the test is about one badge)
    const k = L.findIndex((t, i) => L.every((u, j) => j === i || Math.hypot(u.x - t.x, u.z - t.z) > 30));
    const t = L[k], x = t.x, z = t.z - d;
    B.x = t.x + (t.x > 0 ? -9 : 9); B.z = t.z - 6; B.y = g.world.hgt(B.x, B.z);
    Object.assign(a, { x, z, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(x, z) + (a.kind === 'overseer' ? 5 : 0);
    return k;
  }, d);
}

test('forest: a trap badge shows only up close, and to the Bird from far off', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await start(page);
    await page.evaluate(() => { __game.S.cafe.glow = 140; __game.send({ type: 'enter', station: 'exit', kind: 'waiter' }); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
    const near = await page.evaluate(() => __game.CONTENT.looks.symbols);
    // up close: the badge
    await standBy(page, near.near[0] - 3);
    await page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'trapBadge' && o.visible && o.material.opacity > 0.95) n++; }); return n >= 1; }, null, { timeout: 10000 });
    // farther than near[1]: its colour only (the trap itself), no badge
    await standBy(page, near.near[1] + 4);
    await page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'trapBadge' && o.visible && o.material.opacity > 0.05) n++; }); return n === 0; }, null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => __game.symbols.sight.scout), false);
    // the Bird, a scout, sees it from there
    await page.evaluate(() => { __game.toHatch(); __game.send({ type: 'leave' }); });
    await page.waitForFunction(() => __game.me.mode !== 'exit', null, { timeout: 10000 });
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'overseer' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
    await standBy(page, near.near[1] + 4);
    await page.waitForFunction(() => __game.symbols.sight.scout, null, { timeout: 10000 });
    assert.ok(near.near[1] + 4 < near.scout[0], 'the test distance is inside the scouts\' range');
    await page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'trapBadge' && o.visible && o.material.opacity > 0.95) n++; }); return n >= 1; }, null, { timeout: 10000 });
    assert.ok(await badges(page) >= 1);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
