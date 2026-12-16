// The Lantern Glade (sim/glade.js) in the prototype: the ring is drawn round the cafe at the start, the cafe stands
// in it, walking out through the gate says the run is off, and the ring is hidden once the cafe is far along.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('glade: drawn round the start, safe inside, a toast when the run sets off', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.ok(await page.evaluate(() => __game.S.glade.in), 'the cafe wakes up in the glade');
    await page.evaluate(() => __game.enterStation('steer'));
    await page.waitForFunction(() => __game.outside.scene.getObjectByName('glade')?.visible, null, { timeout: 10000 });
    await leaveGlade(page);
    await page.waitForFunction(() => [...document.querySelectorAll('#toasts div')].some(d => d.textContent.includes('Off into the night')), null, { timeout: 15000 });
    // far along the route: not drawn
    await page.evaluate(() => { const B = __game.S.beetle; B.z = 300; B.y = __game.world.hgt(B.x, B.z); });
    await page.waitForFunction(() => !__game.outside.scene.getObjectByName('glade').visible, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
