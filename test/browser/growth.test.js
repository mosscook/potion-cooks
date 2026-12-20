// The cafe grows, in the prototype: the Growth bar pulses when full, its card offers the evolutions, a pick molts
// the cafe once it stands still, the molt lasts, and solo play keeps the save in this browser (the title card shows it).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('Growth: the bar fills, the card picks Bigger sac, the cafe molts and the save keeps it', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    // the bar sits in the menu until there's an evolution to pick; then it comes out into the HUD, pulsing
    assert.ok(await page.$eval('#growBox', el => el.hidden), 'tucked away while the bar fills');
    await page.click('#bMenu');
    await page.waitForSelector('#mGrow:not([hidden])', { timeout: 10000 });
    assert.ok(!(await page.$eval('#mGrow', el => el.classList.contains('ready'))));
    await page.click('#bMenu');
    await page.evaluate(() => { __game.S.grow.pts = 45; });
    await page.waitForFunction(() => document.querySelector('#growBox').classList.contains('ready'), null, { timeout: 15000 });
    await page.click('#growBox');
    await page.waitForSelector('#evoCard:not([hidden]) [data-evo="bigsac"]', { timeout: 15000 });
    const ids = await page.$$eval('#evoList [data-evo].pick', bs => bs.map(b => b.dataset.evo).sort());
    assert.deepEqual(ids, ['bigsac', 'brewor', 'foragor', 'navigator', 'servor', 'shelves', 'stride', 'thick']);
    await page.click('[data-evo="bigsac"]');
    await page.waitForFunction(() => __game.S.grow.next === 'bigsac', null, { timeout: 15000 });
    assert.ok(await page.$eval('#evoCard', el => el.hidden), 'the card closes');
    // the beetle stands still on its own: the molt starts, runs its time, and the sac is bigger
    await page.waitForFunction(() => !!__game.S.grow.molt, null, { timeout: 20000 });
    await page.evaluate(() => __game.stepTicks(Math.ceil(__game.CONTENT.balance.growth.molt.time * 30) + 5));
    await page.waitForFunction(() => __game.S.prog.evo.includes('bigsac'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.cafe.max), 175);
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')));
    assert.deepEqual(saved.evo, ['bigsac'], 'solo keeps the save in this browser');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the evolution card shows the whole tree any time, to plan ahead: from the Growth bar and the end card', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.evaluate(() => localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 3, stage: 'larva', evo: ['stride'], pebbles: 5 })));
    await page.reload();
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.ok(await page.$eval('#growBox', el => el.hidden), 'not in the HUD while the bar fills');
    await page.click('#bMenu');
    await page.waitForSelector('#mGrow:not([hidden])', { timeout: 10000 });
    assert.ok(!(await page.$eval('#mGrow', el => el.classList.contains('ready'))), 'the bar is not full');
    await page.click('#mGrow');
    await page.waitForSelector('#evoCard:not([hidden]) [data-evo]', { timeout: 15000 });
    const states = await page.$$eval('#evoList [data-evo]', bs => Object.fromEntries(bs.map(b => [b.dataset.evo, b.dataset.state])));
    const all = await page.evaluate(() => __game.CONTENT.evolutions.map(e => e.id));
    assert.deepEqual(Object.keys(states).sort(), [...all].sort(), 'every node of the tree is on the card');
    assert.equal(states.stride, 'own');
    assert.equal(states.bigsac, 'open', 'a tier 1 the larva can take next');
    assert.equal(states.surefoot, 'stage', 'tier 2 waits for the beetle');
    assert.equal(states.burrow, 'soon');
    assert.ok(!Object.values(states).includes('pick'), 'nothing to pick before the bar is full');
    // tapping a node only shows what it does and needs: nothing is picked
    await page.click('[data-evo="surefoot"]');
    await page.waitForFunction(() => document.querySelector('#evoInfo').textContent.includes('Sure-footed'), null, { timeout: 5000 });
    assert.ok((await page.$eval('#evoInfo', el => el.textContent)).includes('Needs the Beetle'));
    await page.click('[data-evo="bigsac"]');
    await page.waitForFunction(() => /more Growth/.test(document.querySelector('#evoInfo').textContent), null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => __game.S.grow.next), null, 'nothing picked');
    assert.ok(!(await page.$eval('#evoCard', el => el.hidden)), 'the card stays open');
    // when the bar fills, the open nodes turn pickable, with the card already open
    await page.evaluate(() => { __game.S.grow.pts = 70; });   // the 2nd molt's cost
    await page.waitForSelector('[data-evo="bigsac"].pick', { timeout: 15000 });
    await page.click('#bEvoClose');
    await page.waitForFunction(() => document.querySelector('#evoCard').hidden, null, { timeout: 15000 });   // the next frame hides it
    // after the run: the end card's grow button
    await page.evaluate(() => { const S = __game.S; S.cafe.glow = 40; S.beetle.z = __game.world.route.town.z + 1; });
    await page.waitForFunction(() => __game.S.phase === 'won', null, { timeout: 15000 });
    await page.waitForSelector('#bEvoEnd:not([hidden])', { timeout: 15000 });
    await page.click('#bEvoEnd');
    await page.waitForSelector('#evoCard:not([hidden]) [data-evo="stride"].own', { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the end card banks the run\'s pebbles onto the save\'s, into your purse', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.evaluate(() => localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 3, stage: 'beetle', evo: ['stride', 'thick'], pebbles: 37 })));
    await page.reload();
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.deepEqual(await page.evaluate(() => __game.S.prog.evo), ['stride', 'thick'], 'the run starts from the save');
    await page.evaluate(() => { const S = __game.S; S.prog.got = 8; S.cafe.glow = 40; S.beetle.z = __game.world.route.town.z + 1; });
    await page.waitForFunction(() => __game.S.phase === 'won', null, { timeout: 15000 });
    await page.waitForSelector('#overlay:not(.off) [aria-label="Pebbles"]', { timeout: 15000 });
    const txt = await page.$eval('#overlay [aria-label="Pebbles"]', el => el.textContent);
    assert.ok(txt.includes('+12') && txt.includes('49'), txt);
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')));
    assert.deepEqual([save.purses, save.pebbles], [{ p1: 49 }, 0], 'all into the one player\'s purse (src/sim/purses.js)');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
