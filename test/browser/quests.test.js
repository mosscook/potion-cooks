// Trinket quests in the game (Moss, 2026-12-17): a traveller beside the path talks to the Waiter in a bubble over
// their head, the lost trinket glints, standing on it puts it in the family bag, and bringing it back swaps it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('quests: a traveller asks the Waiter in a bubble, the trinket glints and goes in the bag, the swap pays', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await leaveGlade(page);
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'waiter' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
    // put the Waiter (and the cafe near it) at a spot: 'folk' k, or the lost item of traveller k
    const put = (k, what) => page.evaluate(async ([k, what]) => {
      const { questsOf } = await import('./sim/quests.js');
      const g = __game, L = questsOf(g.world), f = L.folk[k], p = what === 'item' ? L.items[f.lost] : { x: f.x + 1.2, z: f.z + 0.6 }, B = g.S.beetle;
      B.x = p.x * 0.5; B.z = p.z - 8; B.y = g.world.hgt(B.x, B.z);
      Object.assign(g.me.av, { x: p.x, z: p.z, y: g.world.hgt(p.x, p.z), vx: 0, vz: 0 });
    }, [k, what]);
    // Dot (traveller 0) asks: the bubble shows over the hopper, with the marble she wants
    await put(0, 'folk');
    await page.waitForFunction(() => __game.S.quests.st[0] === 1, null, { timeout: 15000 });
    await page.waitForFunction(() => { const b = document.getElementById('questBubble'); return b && !b.hidden && /marble/i.test(b.textContent); }, null, { timeout: 10000 });
    assert.ok(await page.evaluate(() => !!__game.outside.scene.getObjectByName('questCamp')), 'her camp is drawn');
    // her marble glints; standing on it picks it up into the bag (shown in the HUD)
    await put(0, 'item');
    await page.waitForFunction(() => __game.S.quests.bag.includes('marble'), null, { timeout: 15000 });
    await page.waitForFunction(() => { const b = document.getElementById('trinketBox'); return b && !b.hidden && b.querySelectorAll('svg').length === 1; }, null, { timeout: 5000 });
    // back to Dot: the swap pays Glow and a copper button
    await put(0, 'folk');
    await page.waitForFunction(() => __game.S.quests.st[0] === 2 && __game.S.quests.bag.includes('button'), null, { timeout: 15000 });
    await page.waitForSelector('#toasts div:has-text("Copper button")', { timeout: 5000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
