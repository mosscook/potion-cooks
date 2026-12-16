// The larva and resting, in the prototype: a new family's cafe is the larva (its own body out in the forest, the
// launcher's pad locked), and the Steer player's Rest button beds it down until the stick gets it up again.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('a new family plays the larva: its body, a locked Launch pad, and Rest at Steer', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820, stage: null });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'larva');
    await page.waitForFunction(() => __game.outside.beetle.kind === 'larva', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save') || 'null')?.stage ?? 'larva'), 'larva');
    // on the Launch pad: a greyed lock instead of Enter
    await page.evaluate(() => { const st = __game.CONTENT.stations.find(s => s.id === 'launch'); Object.assign(__game.me, { ax: st.x, az: st.z }); });
    await page.waitForFunction(() => document.querySelector('#act').getAttribute('aria-label') === 'Locked Launch', null, { timeout: 15000 });
    assert.ok(await page.$eval('#act', b => b.disabled));
    // Steer: Rest beds it down, the stick gets it up
    await page.evaluate(() => __game.enterStation('steer'));
    await page.waitForSelector('#bRest:not([hidden])', { timeout: 15000 });
    await page.click('#bRest');
    await page.waitForFunction(() => __game.S.rest.on && document.querySelector('#bRest').getAttribute('aria-pressed') === 'true', null, { timeout: 15000 });
    await page.evaluate(() => __game.send({ type: 'stick', x: 0, y: -1 }));
    await page.waitForFunction(() => !__game.S.rest.on, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a larva with three evolutions, resting in a hollow, becomes the beetle: its body, the save, the launcher', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820, stage: null });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(async () => {
      const { evoChoices, hollows } = await import('/sim/index.js'), { S, world } = __game;
      S.prog.evo = evoChoices(world, S.prog).slice(0, world.content.balance.metamorph.evolutions);
      world.content.balance.metamorph.time = 3;   // quicker for the test
      const h = hollows(world)[0]; Object.assign(S.beetle, { x: h.x, z: h.z, speed: 0 });
      __game.enterStation('steer');
    });
    await page.waitForSelector('#bRest:not([hidden])', { timeout: 15000 });
    await page.click('#bRest');
    await page.waitForFunction(() => __game.S.metamorph.t > 0, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.S.prog.stage === 'beetle', null, { timeout: 30000 });
    await page.waitForFunction(() => __game.outside.beetle.kind !== 'larva', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')).stage), 'beetle');
    // Launch opens; Automate stays shut, since these three evolutions bring no bot (bots are upgrades)
    assert.deepEqual(await page.evaluate(() => __game.S.cafe.stats.locked), ['automate'], 'Launch is open');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
