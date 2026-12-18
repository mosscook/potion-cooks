// Asking for a brew and the way back in, in the page (sim/asks.js, game/features/asks.js, game/features/hatch.js):
// an empty drink at the Launcher stays tappable and asks the brewer, whose Brew button for it pulses with the asking
// station; outside, a halo marks the hatch and Leave lights up while you stand in it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const start = async page => {
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 15000 });
};

test('tapping an empty drink at the Launcher asks the brewer, who sees it at Brew', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await start(page);
    await page.evaluate(() => { __game.S.cafe.rack = [0, 0]; __game.enterStation('launch'); });
    const empty = '#drinks .drink[data-i="1"]';
    await page.waitForFunction(s => { const b = document.querySelector(s); return b && !b.hidden && b.classList.contains('empty') && !b.disabled; }, empty, { timeout: 15000 });
    assert.equal(await page.$eval('#drinks .drink[data-i="0"]', b => b.classList.contains('empty')), false, 'a stocked one is not');
    await page.click(empty);
    await page.waitForFunction(() => __game.S.asks.some(a => a.i === 1 && a.from === 'launch'), null, { timeout: 15000 });
    await page.waitForFunction(s => { const b = document.querySelector(s); return b.classList.contains('asked') && b.querySelector('.ask svg'); }, empty, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.players[__game.pid].ammo !== 1), true, 'an empty one is not loaded');
    // everyone sees the ask in the alerts; at Brew, the asked drink pulses and wears the Launcher's icon
    await page.waitForFunction(() => document.querySelector('#alerts span.ask'), null, { timeout: 15000 });
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.enterStation('brew'); });
    await page.waitForFunction(() => { const b = document.querySelector('#drinks .drink[data-i="1"]'); return __game.me.mode === 'brew' && b && !b.hidden && b.classList.contains('wanted') && b.querySelector('.ask svg'); }, null, { timeout: 15000 });
    // brewing it clears the ask
    await page.evaluate(() => __game.S.cafe.rack.push(1));
    await page.waitForFunction(() => !__game.S.asks.length && !document.querySelector('#alerts span.ask'), null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('outside, a halo marks the hatch and Leave lights up while you stand in it', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await start(page);
    const halo = () => page.evaluate(() => __game.outside.scene.getObjectByName('hatch-halo').visible);
    assert.equal(await halo(), false, 'no halo while everyone is in');
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'beast' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.outside.scene.getObjectByName('hatch-halo').visible, null, { timeout: 15000 });
    await page.evaluate(() => __game.toHatch());
    await page.waitForFunction(() => document.getElementById('bLeave').classList.contains('home') && !document.getElementById('bLeave').disabled, null, { timeout: 15000 });
    // away from the hatch: dim again
    await page.evaluate(() => { const a = __game.me.av, B = __game.S.beetle; a.x = B.x + 20; a.z = B.z + 20; a.y = __game.world.hgt(a.x, a.z); });
    await page.waitForFunction(() => !document.getElementById('bLeave').classList.contains('home') && document.getElementById('bLeave').disabled, null, { timeout: 15000 });
    // back at it, Leave takes you in, and the halo goes
    await page.evaluate(() => __game.toHatch());
    await page.waitForFunction(() => document.getElementById('bLeave').classList.contains('home'), null, { timeout: 15000 });
    await page.click('#bLeave');
    await page.waitForFunction(() => __game.me.mode === 'deck', null, { timeout: 15000 });
    await page.waitForFunction(() => !__game.outside.scene.getObjectByName('hatch-halo').visible, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
