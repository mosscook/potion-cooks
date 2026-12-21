// Calls across the room and the bar book (sim/calls.js, sim/book.js, game/calls.js, game/features/calls.js,
// game/book-ui.js): a patron in line whose tell the Bar's shelf can't answer pins a garnish that answers it. Every iPad
// gets jar bubbles floating up its right side, the Map shows a jar badge on the nearest ripe plant of it, and the book
// button at the Bar's window opens the bar book, its tabs counting what the family has found.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('a tell the shelf can\'t answer pins a garnish: bubbles, a Map badge, and the bar book at the window', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const C = __game.CONTENT.balance; C.crowds.group.first = C.crowds.rush.first = 1e9; __game.S.crowd.groupT = __game.S.crowd.rushT = 1e9; __game.S.regulars.t = 1e9; });
    await leaveGlade(page);
    // an empty shelf, the whole valley seen, a book with a little in it
    await page.evaluate(() => {
      const S = __game.S; S.cafe.glow = S.cafe.max; S.cafe.pantry.fill(0); S.prep.jars.fill(0);
      S.map.seen = S.map.seen.map(() => 0xffffffff >>> 0);
      S.prog.book = { fix: ['sleepy:moonpetal'], ing: ['moonpetal', 'dewdrop'], drink: [__game.CONTENT.drinks[0].id] };
      for (const s of S.spirits) if (!s.decor && s.state !== 'wander') { s.state = 'wander'; s.z = 9999; }
      __game.enterStation('bar');
    });
    await page.waitForFunction(() => __game.me.mode === 'bar' && __game.barUI.spot === 'serve' && __game.S.cafe.open, null, { timeout: 15000 });
    // the book button shows at the window; it opens the book with its counts
    await page.waitForFunction(() => !document.querySelector('#bBook').hidden, null, { timeout: 5000 });
    await page.click('#bBook');
    await page.waitForFunction(() => !document.querySelector('#bookCard').hidden, null, { timeout: 5000 });
    const tabs = await page.evaluate(() => [...document.querySelectorAll('#bookCard [data-t]')].map(b => [b.dataset.t, b.textContent]));
    assert.deepEqual(tabs.map(t => t[0]), ['fix', 'ing', 'drink', 'fav']);
    assert.match(tabs[0][1], /^1\/\d+$/, 'one tell found'); assert.match(tabs[1][1], /^2\/\d+$/, 'two garnishes');
    await page.click('#bookCard [data-t="ing"]');
    assert.equal(await page.evaluate(() => document.querySelectorAll('#bookCard .page .tile:not(.no)').length), 2, 'the garnishes page shows the two found');
    await page.click('#bookCard [data-x]');
    await page.waitForFunction(() => document.querySelector('#bookCard').hidden, null, { timeout: 5000 });
    // a patron in line with a tell the shelf can't answer (one with a ripe plant of a garnish for it in reach, so its pin
    // has a spot on the Map): a garnish is pinned and the bubbles float up
    const mood = await page.evaluate(async () => {
      const { pinPlant } = await import('./sim/index.js'), S = __game.S, C = __game.CONTENT, w = __game.world;
      const m = C.balance.bar.moods.find(m => C.ingredients.some((g, k) => m.traits.includes(g.trait) && !C.balance.bar.fancy.includes(g.trait) && pinPlant(S, w, k) >= 0));
      const B = S.beetle, s = S.spirits.find(o => !o.decor && !o.wave && o.kind !== 'strider');
      Object.assign(s, { kind: 'spirit', want: 0, left: 1, state: 'wait', since: S.time, patience: 999, need: 50, drain: 0, x: B.x, z: B.z, mood: m.id, temp: null });
      return m.id;
    });
    await page.waitForFunction(() => __game.S.calls.pins.some(p => p.why === 'line'), null, { timeout: 15000 });
    const pin = await page.evaluate(() => __game.S.calls.pins.find(p => p.why === 'line'));
    const fixes = await page.evaluate(([k, mood]) => { const C = __game.CONTENT, g = C.ingredients[k], m = C.balance.bar.moods.find(o => o.id === mood); return m.traits.includes(g.trait); }, [pin.k, mood]);
    assert.ok(fixes, `the pinned garnish answers the ${mood} tell`);
    assert.ok(pin.p >= 0, 'the pin has a ripe plant in sight');
    await page.waitForFunction(() => document.querySelectorAll('#callLayer .callB.jar').length > 0, null, { timeout: 5000 });
    // the Map shows a jar badge on that plant, without a lens
    await page.evaluate(() => __game.enterStation('map'));
    await page.waitForFunction(() => __game.me.mode === 'map', null, { timeout: 15000 });
    await page.waitForFunction(() => __game.symbols.shown('pins').badge >= 1, null, { timeout: 10000 });
    // the garnish reaches the shelf: the pin goes with a mint bubble
    await page.evaluate(k => { __game.S.cafe.pantry[k] = 2; }, pin.k);
    await page.waitForFunction(k => !__game.S.calls.pins.some(p => p.k === k), pin.k, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('#callLayer .callB.met').length > 0, null, { timeout: 5000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
