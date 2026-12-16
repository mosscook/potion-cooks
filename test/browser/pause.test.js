// The shared pause (game/pause.js, sim/pause.js) in the page: the button sits in the top bar during a run, pauses the
// game (the veil comes up, the sim stops ticking), shows Play, and carries on; P on the keyboard does the same.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('the pause button freezes the game behind a veil, and pressing it again carries on', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    assert.equal(await page.$eval('#bPause', b => b.hidden), true, 'no pause on the spirit maker / title');
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play' && !document.getElementById('bPause').hidden, null, { timeout: 15000 });
    // up in the top bar, out of the thumbs' way
    const r = await page.$eval('#bPause', b => ({ ...b.getBoundingClientRect().toJSON(), W: innerWidth }));
    assert.ok(r.top < 80 && r.left > 300 && r.right < r.W - 300, `top bar, away from the corners: ${JSON.stringify(r)}`);
    await page.click('#bPause');
    await page.waitForFunction(() => __game.S.pause.on && !document.getElementById('pauseVeil').hidden, null, { timeout: 15000 });
    assert.equal(await page.$eval('#bPause', b => b.getAttribute('aria-pressed')), 'true');
    const t = await page.evaluate(() => __game.S.tick);
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => __game.S.tick), t, 'the sim stands still');
    // the veil is on top of the game, the pause button on top of the veil
    assert.equal(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight * 0.7)?.closest('#pauseVeil') !== null), true);
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('#bPause') !== null, [r.left + r.width / 2, r.top + r.height / 2]), true);
    await page.click('#bPause');
    await page.waitForFunction(() => !__game.S.pause.on && document.getElementById('pauseVeil').hidden && __game.S.tick > 0, null, { timeout: 15000 });
    await page.waitForFunction(t => __game.S.tick > t + 5, t, { timeout: 15000 });
    // P on a keyboard
    await page.keyboard.press('KeyP');
    await page.waitForFunction(() => __game.S.pause.on, null, { timeout: 15000 });
    await page.keyboard.press('KeyP');
    await page.waitForFunction(() => !__game.S.pause.on, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
