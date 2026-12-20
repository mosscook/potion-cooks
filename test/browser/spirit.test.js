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
    // it opens on the base looks: their picture tiles get drawn, and picking one changes the flame's silhouette
    await page.waitForFunction(() => document.querySelectorAll('#sm .tile img[src^="data:image"]').length >= 11, null, { timeout: 30000 });
    assert.equal(await page.evaluate(() => __maker.style.form), STYLE_DEFAULT.form);
    await page.click('#sm [data-tile="crown"]');
    assert.equal(await page.evaluate(() => __maker.style.form), 'crown');
    // the spirit is built from the look's parts and outlined by the edge tracer: three sharp tips, a dark fill
    await page.waitForFunction(() => { const B = __maker.spirit.body; return B.F.form && B.F.emit.length === 3 && (B.ns > 0 || (B.loops.length > 0 && B.loops.every(l => !l.closed) && B.tris.length > 0)); }, null, { timeout: 15000 });
    // the Fire tab's presets set how it burns
    await page.click('#sm .tabs [data-tab="fire"]'); await page.click('#sm [data-tile="still"]');
    assert.deepEqual(await page.evaluate(() => [__maker.style.crackle, __maker.style.licks, __maker.style.blobs]), [0, 0, 0]);
    await page.click('#sm [data-a="undo"]'); await page.click('#sm [data-a="undo"]');
    assert.equal(await page.evaluate(() => __maker.code), encodeStyle(STYLE_DEFAULT));
    // no hair tab any more: the Wear tab's wire accessories (one strand each) get their picture tiles, and one goes on
    assert.equal(await page.$('#sm .tabs [data-tab="hair"]'), null);
    await page.click('#sm .tabs [data-tab="wear"]');
    await page.waitForFunction(() => document.querySelectorAll('#sm .tile img[src^="data:image"]').length >= 11, null, { timeout: 30000 });
    await page.click('#sm [data-tile="crown"]');
    assert.equal(await page.evaluate(() => __maker.style.acc), 'crown');
    await page.waitForFunction(() => (__maker.spirit.body.wirePts() || []).length > 8, null, { timeout: 15000 });
    // its wire colour swatches sit in a row (the game page's .sw switches once stacked them: Moss 2026-12-19)
    const row = await page.evaluate(() => [...document.querySelectorAll('#sm [data-sw="wire"] button')].slice(0, 4).map(b => Math.round(b.getBoundingClientRect().top)));
    assert.equal(new Set(row).size, 1, `swatches in a row: ${row}`);
    // the framing holds still through hops, flares, sparks and small tweaks; it only moves for a real size change
    await page.waitForFunction(() => { const v = __maker.view; return v && (window.__v = window.__v || []).push(JSON.stringify(v)) > 3 && new Set(window.__v.slice(-3)).size === 1; }, null, { timeout: 10000, polling: 300 });
    const v0 = await page.evaluate(() => __maker.view);
    await page.click('#sm [data-a="hop"]'); await page.click('#sm [data-a="flare"]'); await page.click('#sm [data-a="strut"]');
    await page.evaluate(() => __maker.apply({ accSize: __maker.style.accSize + 0.05 }));
    await page.waitForTimeout(1500);
    assert.deepEqual(await page.evaluate(() => __maker.view), v0);
    await page.evaluate(() => __maker.apply({ height: 2, legLen: 0.6 }));
    await page.waitForFunction(t => __maker.view.top > t * 1.2, v0.top, { timeout: 10000 });
    // the cobra slither holds its head up, higher than walking on the same short legs
    await page.evaluate(() => __maker.apply({ height: 1, legLen: 0.5, move: 'legs' }));
    await page.waitForTimeout(300);
    const walk = await page.evaluate(() => __maker.spirit.body.lift);
    await page.evaluate(() => __maker.apply({ move: 'slither' }));
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => __maker.spirit.body.lift) > walk, 'cobra stands taller than walking legs');
    // colour swatch, slider, undo
    await page.click('#sm .tabs [data-tab="colour"]');
    await page.click('#sm [data-sw="color"] [data-c="' + 0x5cc8ff + '"]');
    assert.equal(await page.evaluate(() => __maker.style.color), 0x5cc8ff);
    await page.click('#sm [data-a="undo"]');
    assert.equal(await page.evaluate(() => __maker.style.color), STYLE_DEFAULT.color);
    // two colours (2026-12-20): the fill runs up from the bottom colour to a top colour; Warm puts it back
    await page.click('#sm [data-sw="color2"] [data-c="' + 0xffe066 + '"]');
    assert.equal(await page.evaluate(() => __maker.style.color2), 0xffe066);
    await page.click('#sm [data-sw="color2"] [data-c="-1"]');
    assert.equal(await page.evaluate(() => __maker.style.color2), -1);
    // the legs have a colour of their own, picked on the Moves tab; Match goes back to the flame's
    await page.click('#sm .tabs [data-tab="legs"]');
    await page.click('#sm [data-sw="legColor"] [data-c="' + 0xff7ad9 + '"]');
    assert.equal(await page.evaluate(() => [__maker.style.legColor, __maker.spirit.opts.legColor].join()), [0xff7ad9, 0xff7ad9].join());
    await page.click('#sm [data-sw="legColor"] [data-c="-1"]');
    assert.equal(await page.evaluate(() => __maker.style.legColor), -1);
    // the Save tab shows this look's code; pasting another code wears it
    await page.click('#sm .tabs [data-tab="save"]');
    const shown = await page.inputValue('#sm [data-code]');
    assert.equal(shown, await page.evaluate(() => __maker.code));
    const other = encodeStyle({ ...STYLE_DEFAULT, acc: 'halo', color: 0xb070ff, legs: false });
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

test('the game opens on the maker wearing the saved spirit and name, Play goes in, others see names', async () => {
  const saved = encodeStyle({ ...STYLE_DEFAULT, acc: 'bow', color: 0xffe066 });
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo', { init: `localStorage.setItem('potion-cooks.spirit', '${saved}'); localStorage.setItem('potion-cooks.name', 'Pip')` });
  try {
    await page.waitForFunction(() => window.__game?.me?.look && __game.maker?.apply, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => __game.me.look), saved);
    assert.equal(await page.inputValue('#sm [data-name]'), 'Pip');
    // the colour swatches sit in rows on the game page too (its practice switches are .sw: they once stacked them)
    await page.evaluate(() => __game.maker.setTab('colour'));
    const row = await page.evaluate(() => [...document.querySelectorAll('#sm [data-sw="color"] button')].slice(0, 4).map(b => Math.round(b.getBoundingClientRect().top)));
    assert.equal(new Set(row).size, 1, `swatches in a row: ${row}`);
    await page.evaluate(() => __game.maker.apply({ acc: 'scarf' }));
    await page.fill('#sm [data-name]', '  Sprout <b>  ');
    await page.click('#sm [data-a="close"]');
    const now = await page.evaluate(() => __game.myLook);
    assert.notEqual(now, saved);
    await page.waitForFunction(c => __game.S.phase === 'play' && __game.me.look === c && __game.me.name === 'Sprout b', now, { timeout: 15000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('potion-cooks.name')), 'Sprout b');
    assert.equal(await page.evaluate(() => document.getElementById('sm')), null);
    assert.equal(await page.isVisible('#overlay'), false);
    // another spirit on the deck wears its name over its flame; yours has none
    await page.evaluate(() => { const me = __game.me; __game.S.players.p2 = { ...structuredClone(me), id: 'p2', name: 'Fern', ax: me.ax + 1.2 }; });
    await page.waitForFunction(() => __game.nameTags.length === 1 && __game.nameTags[0].pid === 'p2', null, { timeout: 10000 });
    const tag = await page.evaluate(() => { const t = __game.nameTags[0], el = document.querySelector('#tags span:not([hidden])'); return { ...t, text: el.textContent, W: innerWidth, H: innerHeight }; });
    assert.equal(tag.text, 'Fern'); assert.ok(tag.x > 0 && tag.x < tag.W && tag.y > 0 && tag.y < tag.H, JSON.stringify(tag));
    await page.evaluate(() => { delete __game.S.players.p2; });
    // a new run keeps it
    await page.evaluate(() => __game.startGame());
    await page.waitForFunction(c => __game.S.phase === 'play' && __game.me.look === c, now, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
