// Game sounds: sim events play their bank sound, other players' own moves stay quiet for you, and the
// mute button (or M) silences everything and is remembered.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('sound: game events play, someone else\'s moves do not, and mute sticks', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');   // the spirit maker's Play; the first tap also unlocks audio
    const played = await page.evaluate(() => {
      const g = __game; g.sound.played.length = 0;
      g.enterStation('brew'); g.stepTicks(5); g.drinkAction(0); g.stepTicks(10);
      g.sound.onEvent({ type: 'av', act: 'jump', pid: 'someone-else' }, g.pid);
      g.sound.onEvent({ type: 'rackFull', pid: 'someone-else' }, g.pid);
      g.sound.onEvent({ type: 'av', act: 'jump', pid: g.pid }, g.pid);
      g.sound.onEvent({ type: 'feral', sid: 1 }, g.pid);
      return g.sound.played.slice();
    });
    assert.deepEqual(played, ['entered', 'brewStart', 'jump', 'feral']);
    assert.equal(await page.evaluate(() => __game.sound.sfx.ctx?.state), 'running');

    await page.click('#bSound');
    assert.equal(await page.evaluate(() => __game.sound.muted), true);
    assert.equal(await page.evaluate(() => __game.sound.play('served')), null, 'nothing plays while muted');
    await page.reload();
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => __game.sound.muted && document.getElementById('bSound').classList.contains('muted')), true);
    await page.click('#sm [data-a="close"]');   // M is for the game, not the spirit maker (its name box takes letters)
    await page.keyboard.press('m');
    assert.equal(await page.evaluate(() => __game.sound.muted), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
