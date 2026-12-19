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

test('at Brew the asked jar gets a bubble (tap it to brew) and a new ask pops a banner', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await start(page);
    await page.evaluate(() => { __game.S.cafe.rack = [0, 0]; __game.S.cafe.glow = 100; __game.enterStation('brew'); });
    await page.waitForFunction(() => __game.me.mode === 'brew', null, { timeout: 15000 });
    // another player's ask from the Counter (a solo page has one player, so it is put in by hand)
    await page.evaluate(() => { __game.S.asks.push({ i: 1, from: 'counter', by: 'p9', t: 45 }); __game.askAlerts.onEvent({ type: 'askBrew', i: 1, from: 'counter', by: 'p9' }, __game.me); });
    await page.waitForFunction(() => { const b = document.querySelector('#askBanner'); return !b.hidden && b.querySelector('svg') && b.textContent.includes('Dew'); }, null, { timeout: 15000 });
    const bub = '#askLayer .askB[data-i="1"]';
    await page.waitForFunction(s => { const b = document.querySelector(s); return b && !b.hidden && b.querySelector('svg'); }, bub, { timeout: 15000 });
    assert.equal(await page.$eval('#askLayer .askB[data-i="0"]', b => b.hidden), true, 'no bubble on a jar nobody asked for');
    // the bubble sits over its jar, in the top half of the screen
    const y = await page.$eval(bub, b => b.getBoundingClientRect().bottom);
    assert.ok(y > 60 && y < 820 / 2, `bubble at ${y}`);
    // your own ask makes no banner
    await page.evaluate(() => { document.querySelector('#askBanner').hidden = true; __game.askAlerts.onEvent({ type: 'askBrew', i: 2, from: 'launch', by: __game.me.id }, __game.me); });
    assert.equal(await page.$eval('#askBanner', b => b.hidden), true);
    // tapping the bubble brews that drink
    await page.click(bub, { force: true });   // the nook's camera drifts a little, so it is never quite still
    await page.waitForFunction(() => __game.S.cafe.brew?.type === 1, null, { timeout: 15000 });
    // away from Brew, no bubbles
    await page.evaluate(() => { __game.S.cafe.brew = null; __game.send({ type: 'leave' }); });
    await page.waitForFunction(s => __game.me.mode === 'deck' && document.querySelector(s).hidden, bub, { timeout: 15000 });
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
