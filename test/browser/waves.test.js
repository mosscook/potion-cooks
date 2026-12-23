// A swarm wave in the prototype: it shows its warning beacon, its dot and, once cleared, the ledger.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('waves: the warning beacon and dot, the wave, and the ledger after it is cleared', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.waitForSelector('#waveBox:not([hidden])', { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('#waveDots span').length), await page.evaluate(() => __game.CONTENT.balance.waves.count));
    // skip the calm: the warning comes, then the wave (out of the Lantern Glade round the start, where the night waits)
    await leaveGlade(page);
    await page.evaluate(() => { __game.S.waves.t = __game.CONTENT.balance.waves.warn + 0.5; });
    await page.waitForFunction(() => !!__game.S.waves.warn, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.outside.scene.children.some(o => o.isGroup && o.visible && o.children.length === 8 && o.userData.ring), null, { timeout: 15000 });
    // the beacon is up: skip the rest of the warning too (12 s of game time is over 30 s on a slow CI runner)
    await page.evaluate(() => { const X = __game.S.waves; if (X.warn) X.t = Math.min(X.t, 0.5); });
    await page.waitForFunction(() => !!__game.S.waves.active, null, { timeout: 30000 });
    // everyone in it is content: it clears, pays, and the ledger card shows
    await page.waitForFunction(() => { const A = __game.S.waves.active; return A && A.made >= A.queue.length; }, null, { timeout: 30000 });
    await page.evaluate(() => { for (const s of __game.S.spirits) if (s.wave) { s.state = 'content'; s.fade = 0.99; } });
    await page.waitForSelector('#ledger:not([hidden])', { timeout: 15000 });
    await page.waitForSelector('#waveDots span.done', { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
