// The Foragor in the prototype: with the evolution in the save and switched on at Automate, the golem climbs out of the stopped larva, picks a
// scouted plant nearby and brings it back to the pantry, with no errors from its view.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('the Foragor fetches a scouted plant for the pantry', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820, stage: null,
    init: `if (!localStorage.getItem('potion-cooks.save')) localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 2, stage: 'larva', evo: ['foragor'] }))` });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    const g = await page.evaluate(() => {
      const { S, world, CONTENT } = __game;
      const K = world.plants.findIndex(p => { const g = CONTENT.ingredients[p.g]; return !g.moonlit && p.y - world.hgt(p.x, p.z) < 0.5 && p.z > 40 && Math.abs(p.x) < 18 && g.ripe[0] === 0; });
      const p = world.plants[K]; S.beetle.x = p.x + (p.x > 0 ? -7 : 7); S.beetle.z = p.z - 3;
      return p.g;
    });
    // switch it on at Automate (bots are upgrades: the save owns this one), then someone at Steer, holding still
    await page.evaluate(() => __game.enterStation('automate'));
    await page.waitForFunction(() => __game.me.mode === 'automate', null, { timeout: 15000 });
    assert.equal(await page.$eval('[data-bot="4"]', b => b.disabled), false);
    assert.equal(await page.$eval('[data-bot="0"]', b => b.disabled), true, 'the Navigator is not theirs yet');
    await page.click('[data-bot="4"]');
    await page.waitForFunction(() => __game.S.cafe.bots.forage === true, null, { timeout: 15000 });
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.enterStation('steer'); });
    await page.waitForFunction(() => __game.S.foragor.st !== 'in', null, { timeout: 20000 });
    await page.waitForFunction(i => __game.S.cafe.pantry[i] > 0, g, { timeout: 30000 });
    assert.equal(await page.evaluate(() => __game.S.foragor.st), 'in');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
