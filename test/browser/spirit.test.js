// The spirit maker (src/spirit.html, src/game/spirit-maker.js): picking options, picture tiles, copy/paste style
// codes, and the game wearing the saved look (also when opened from the game's title card).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { encodeStyle, STYLE_DEFAULT } from '../../src/content/spirit-style.js';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('spirit maker: tiles change the look, codes copy and paste, the look is saved', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'spirit.html');
  try {
    await page.waitForFunction(() => window.__maker, null, { timeout: 20000 });
    // the hair tab's picture tiles get drawn
    await page.waitForFunction(() => document.querySelectorAll('#sm .tile img[src^="data:image"]').length >= 14, null, { timeout: 30000 });
    await page.click('#sm [data-tile="ponytail"]');
    assert.equal(await page.evaluate(() => __maker.style.hair), 'ponytail');
    await page.waitForFunction(() => __maker.spirit.body.F.hairTo > __maker.spirit.body.F.hairFrom, null, { timeout: 15000 });
    // colour swatch, slider, undo
    await page.click('#sm .tabs [data-tab="colour"]');
    await page.click('#sm [data-sw="color"] [data-c="' + 0x5cc8ff + '"]');
    assert.equal(await page.evaluate(() => __maker.style.color), 0x5cc8ff);
    await page.click('#sm [data-a="undo"]');
    assert.equal(await page.evaluate(() => __maker.style.color), STYLE_DEFAULT.color);
    // the Save tab shows this look's code; pasting another code wears it
    await page.click('#sm .tabs [data-tab="save"]');
    const shown = await page.inputValue('#sm [data-code]');
    assert.equal(shown, await page.evaluate(() => __maker.code));
    const other = encodeStyle({ ...STYLE_DEFAULT, hair: 'mohawk', color: 0xb070ff, legs: false });
    await page.fill('#sm [data-paste]', other); await page.click('#sm [data-a="load"]');
    assert.equal(await page.evaluate(() => __maker.code), other);
    await page.fill('#sm [data-paste]', 'not a code'); await page.click('#sm [data-a="load"]');
    assert.equal(await page.evaluate(() => __maker.code), other);
    // kept on this device for the game
    await page.waitForFunction(c => localStorage.getItem('potion-cooks.spirit') === c, other, { timeout: 5000 });
    // keep it in the wardrobe
    await page.click('#sm [data-a="keep"]');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.spirit.kept'))), [other]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the game wears the saved spirit, and the title card opens the maker', async () => {
  const saved = encodeStyle({ ...STYLE_DEFAULT, hair: 'buns', color: 0xffe066 });
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo', { init: `localStorage.setItem('potion-cooks.spirit', '${saved}')` });
  try {
    await page.waitForFunction(() => window.__game?.me?.look, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => __game.me.look), saved);
    await page.click('#bSpirit');
    await page.waitForFunction(() => __game.maker?.apply, null, { timeout: 20000 });
    await page.evaluate(() => __game.maker.apply({ hair: 'braid' }));
    await page.click('#sm [data-a="close"]');
    const now = await page.evaluate(() => __game.myLook);
    assert.notEqual(now, saved);
    await page.waitForFunction(c => __game.me.look === c, now, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.getElementById('sm')), null);
    // a new run keeps it
    await page.evaluate(() => __game.startGame());
    await page.waitForFunction(c => __game.S.phase === 'play' && __game.me.look === c, now, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
