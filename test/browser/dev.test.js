// Dev toggles (game/dev.js): with ?dev the HUD gets a button that forces Automate open on a larva; without it, no button.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function play(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
}

test('?dev: the Automate toggle opens it on a larva, the bots work, and turning it off locks it again', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?dev', { stage: null });
  try {
    await play(page);
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'larva');
    assert.equal(await page.$eval('#bDevAutomate', b => b.getAttribute('aria-pressed')), 'false');
    await page.click('#bDevAutomate');
    await page.waitForFunction(() => __game.S.dev.unlock.includes('automate'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('potionCooks.dev.automate')), '1');
    await page.evaluate(() => __game.enterStation('automate'));
    await page.waitForFunction(() => __game.me.mode === 'automate', null, { timeout: 15000 });
    // every bot, none of them owned: all five buttons work
    await page.waitForFunction(() => [...document.querySelectorAll('#bots [data-bot]')].every(b => !b.disabled), null, { timeout: 15000 });
    for (let i = 0; i < await page.evaluate(() => __game.CONTENT.bots.length); i++) await page.click(`[data-bot="${i}"]`);
    await page.waitForFunction(() => Object.values(__game.S.cafe.bots).every(Boolean), null, { timeout: 15000 });
    await page.click('#bDevAutomate');
    await page.waitForFunction(() => !__game.S.dev.unlock.includes('automate') && __game.me.mode === 'deck', null, { timeout: 15000 });
    assert.ok(await page.evaluate(() => Object.values(__game.S.cafe.bots).every(on => !on)));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('without ?dev there is no dev button', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { stage: null });
  try {
    await play(page);
    assert.equal(await page.$('#bDevAutomate'), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
