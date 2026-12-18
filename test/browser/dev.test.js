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

test('?dev: the reset button arms on the first tap and starts the cafe over (and its save) on the second', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?dev', { stage: 'beetle', evo: ['stride', 'bigsac'] });
  try {
    await play(page);
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'beetle');
    await page.click('#bDevReset');
    assert.equal(await page.$eval('#bDevReset', b => b.dataset.armed), '1');
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'beetle', 'one tap only arms it');
    await page.click('#bDevReset');
    await page.waitForFunction(() => __game.S.prog.stage === 'larva' && __game.S.prog.evo.length === 0, null, { timeout: 15000 });
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')));
    assert.equal(save.stage, 'larva'); assert.deepEqual(save.evo, []);
    await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dev-reset.png` : '/dev/null' }).catch(() => {});
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('without ?dev there is no dev button', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { stage: null });
  try {
    await play(page);
    assert.equal(await page.$('#bDevAutomate'), null); assert.equal(await page.$('#bDevReset'), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
