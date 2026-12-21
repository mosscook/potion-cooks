// Foraging in the prototype: the Harvest button shows next to a ripe plant, picks it into the Beast's pack, the pack
// empties onto the pantry when the player comes back in, and Brew shows which drinks get a bigger batch.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('forage: harvest a ripe Mossbulb, carry it in, see it at the Bar', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');   // the spirit maker's Play
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    // park the beetle beside a Mossbulb and step out as the Beast
    const k = await page.evaluate(() => {
      const g = __game, ING = g.CONTENT.ingredients, k = g.world.plants.findIndex(p => ING[p.g].id === 'mossbulb' && p.z > 80), p = g.world.plants[k];
      Object.assign(g.S.beetle, { x: p.x + 6, z: p.z - 4, y: g.world.hgt(p.x + 6, p.z - 4) });
      g.send({ type: 'enter', station: 'exit', kind: 'beast' });
      return k;
    });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av, null, { timeout: 10000 });
    assert.equal(await page.isVisible('#packBox'), true, 'the pack shows while outside');
    await page.evaluate(k => { const g = __game, p = g.world.plants[k], a = g.me.av; Object.assign(a, { x: p.x + 0.5, z: p.z - 0.5, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(a.x, a.z); }, k);
    await page.waitForSelector('#bHarvest:not([hidden])', { timeout: 15000 });
    await page.click('#bHarvest');
    await page.waitForFunction(() => __game.me.pack?.length === 1, null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('#pack span[style*="background"]').length === 1, null, { timeout: 15000 });
    // back in through the hatch (Leave works only there): the pack empties onto the shelves
    await page.waitForSelector('#bLeave[disabled]', { timeout: 15000 });
    await page.evaluate(() => __game.toHatch());
    await page.click('#bLeave');
    await page.waitForFunction(() => __game.me.mode === 'deck' && __game.S.cafe.pantry.reduce((a, b) => a + b, 0) === 1, null, { timeout: 15000 });
    // the pantry is the jars on the Bar now (game/bar-ui.js), not a pill in the top bar. The HUD catches up with the
    // sim on its next frame (ui.js reads the mode then), which on a slow runner can come after the check above
    await page.waitForFunction(() => document.getElementById('pantryBox').hidden, null, { timeout: 5000 }).catch(() => {});
    assert.equal(await page.isVisible('#pantryBox'), false, 'no pantry pill inside the cafe');
    // at the Bar's cauldron the Moss button wears the Mossbulb badge
    await page.evaluate(() => __game.enterStation('bar'));
    await page.waitForFunction(() => __game.me.mode === 'bar', null, { timeout: 10000 });
    await page.evaluate(() => __game.barUI.goSpot('brew'));
    await page.waitForFunction(() => __game.me.barSpot === 'brew', null, { timeout: 10000 });
    await page.waitForFunction(() => document.querySelector('.drink[data-i="2"] .ing')?.dataset.k === 'mossbulb', null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelector('.drink[data-i="0"] .ing').dataset.k || ''), '', 'no Emberberry, no badge');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('forage: the Waiter harvests too, from a Harvest button clear of its own buttons', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    const k = await page.evaluate(() => {
      const g = __game, ING = g.CONTENT.ingredients, k = g.world.plants.findIndex(p => ING[p.g].id === 'mossbulb' && p.z > 80), p = g.world.plants[k];
      Object.assign(g.S.beetle, { x: p.x + 6, z: p.z - 4, y: g.world.hgt(p.x + 6, p.z - 4) });
      g.send({ type: 'enter', station: 'exit', kind: 'waiter' });
      return k;
    });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 10000 });
    assert.equal(await page.isVisible('#packBox'), true, 'the Waiter has a pack too');
    await page.evaluate(k => { const g = __game, p = g.world.plants[k], a = g.me.av; Object.assign(a, { x: p.x + 0.5, z: p.z - 0.5, vx: 0, vz: 0, speed: 0 }); a.y = g.world.hgt(a.x, a.z); }, k);
    await page.waitForSelector('#bHarvest:not([hidden])', { timeout: 15000 });
    // no Waiter button sits on top of it
    const overlap = await page.evaluate(() => {
      const h = document.getElementById('bHarvest').getBoundingClientRect();
      return [...document.querySelectorAll('.wp-btn, #bJump')].filter(e => e.offsetParent !== null).map(e => e.getBoundingClientRect())
        .some(r => r.left < h.right && r.right > h.left && r.top < h.bottom && r.bottom > h.top);
    });
    assert.equal(overlap, false, 'Harvest is clear of the Waiter buttons');
    await page.click('#bHarvest');
    await page.waitForFunction(() => __game.me.pack?.length === 1, null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelectorAll('#pack span[style*="background"]').length === 1, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
