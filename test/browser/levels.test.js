// Spirit levels in the page (game/levels-ui.js, sim/levels.js): the Level pill shows the team's level and my points;
// its card spends my points on my own stats, one rank per +.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('the Level pill shows the team level and my points; the card spends them on my stats', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    assert.equal(await page.$eval('#lvlBox', b => b.hidden), true, 'no Level pill before the run');
    await page.click('#sm [data-a="close"]');
    // in a run the Level pill sits in the menu; it comes out into the HUD only with points to spend
    await page.waitForFunction(() => __game.S.phase === 'play' && !document.getElementById('mLvl').hidden, null, { timeout: 15000 });
    assert.equal(await page.$eval('#lvlBox', b => b.hidden), true, 'no points: not in the HUD');
    assert.equal(await page.$eval('#lvlN', b => b.textContent), '1');
    assert.equal(await page.$eval('#lvlPts', b => b.textContent), '');
    // two levels up (the tester's command): two points for me
    await page.evaluate(() => { __game.send({ type: 'devLevel' }); });
    await page.waitForFunction(() => __game.S.levels.lvl === 2, null, { timeout: 15000 });
    await page.evaluate(() => { __game.send({ type: 'devLevel' }); });
    await page.waitForFunction(() => document.getElementById('lvlN').textContent === '3' && document.getElementById('lvlPts').textContent === '2' && !document.getElementById('lvlBox').hidden, null, { timeout: 15000 });
    assert.equal(await page.$eval('#lvlBox', b => b.classList.contains('ready')), true, 'it pulses while I have points');
    await page.click('#lvlBox');
    await page.waitForFunction(() => !document.getElementById('lvlCard').hidden, null, { timeout: 15000 });
    assert.equal(await page.$$eval('#lvlList [data-train]', b => b.length), await page.evaluate(() => __game.CONTENT.balance.levels.stats.length), 'one row per stat');
    await page.click('#lvlList [data-train="swift"]');
    await page.waitForFunction(() => (__game.S.levels.by[__game.pid]?.swift | 0) === 1, null, { timeout: 15000 });
    await page.click('#lvlList [data-train="swift"]');
    await page.waitForFunction(() => (__game.S.levels.by[__game.pid]?.swift | 0) === 2 && document.getElementById('lvlPts').textContent === '', null, { timeout: 15000 });
    // no points left: only the Bird's towers can still be picked, because the first one is free
    const open = () => page.$$eval('#lvlList [data-train]:not([disabled])', l => l.map(b => b.dataset.train).sort().join());
    await page.waitForFunction(() => [...document.querySelectorAll('#lvlList [data-train]:not([disabled])')].length === 4, null, { timeout: 15000 });
    assert.equal(await open(), 'beacon,kettle,net,scout');
    await page.click('#lvlList [data-train="net"]');
    await page.waitForFunction(() => document.querySelectorAll('#lvlList [data-train][disabled]').length === __game.CONTENT.balance.levels.stats.length, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.levels.by[__game.pid].net), 1, 'the free tower is mine');
    assert.equal(await page.$$eval('#lvlList .row:first-child .pips i.on', l => l.length), 2);
    await page.click('#bLvlClose');
    await page.waitForFunction(() => document.getElementById('lvlCard').hidden, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
