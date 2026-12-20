// Dev mode (game/dev.js): with ?dev the menu gets a wrench that opens the dev panel (the cafe-wide controls and every
// feature's own); the device remembers dev mode until it is turned off; without it, no wrench and no panel.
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
// the panel: menu -> wrench
async function openDev(page) {
  await page.click('#bMenu'); await page.click('#bDev');
  await page.waitForSelector('#devCard:not([hidden])', { timeout: 5000 });
}

test('?dev: the Automate toggle opens it on a larva, the bots work, and turning it off locks it again', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?dev', { stage: null });
  try {
    await play(page);
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'larva');
    await openDev(page);
    assert.equal(await page.$eval('[data-dev="automate"]', b => b.getAttribute('aria-pressed')), 'false');
    await page.click('[data-dev="automate"]');
    await page.waitForFunction(() => __game.S.dev.unlock.includes('automate'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('potionCooks.dev.automate')), '1');
    await page.click('#bDevClose');
    await page.evaluate(() => __game.enterStation('automate'));
    await page.waitForFunction(() => __game.me.mode === 'automate', null, { timeout: 15000 });
    // every bot, none of them owned: all five buttons work
    await page.waitForFunction(() => [...document.querySelectorAll('#bots [data-bot]')].every(b => !b.disabled), null, { timeout: 15000 });
    for (let i = 0; i < await page.evaluate(() => __game.CONTENT.bots.length); i++) await page.click(`[data-bot="${i}"]`);
    await page.waitForFunction(() => Object.values(__game.S.cafe.bots).every(Boolean), null, { timeout: 15000 });
    await openDev(page); await page.click('[data-dev="automate"]');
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
    await openDev(page);
    await page.click('[data-dev="reset"]');
    assert.equal(await page.$eval('[data-dev="reset"]', b => b.dataset.armed), '1');
    assert.equal(await page.evaluate(() => __game.S.prog.stage), 'beetle', 'one tap only arms it');
    await page.click('[data-dev="reset"]');
    await page.waitForFunction(() => __game.S.prog.stage === 'larva' && __game.S.prog.evo.length === 0, null, { timeout: 15000 });
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')));
    assert.equal(save.stage, 'larva'); assert.deepEqual(save.evo, []);
    await page.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/dev-reset.png` : '/dev/null' }).catch(() => {});
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('without ?dev there is no wrench and no panel', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { stage: null });
  try {
    await play(page);
    assert.equal(await page.$('#bDev'), null); assert.equal(await page.$('#devCard'), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the panel lists the cafe-wide controls and the features\' own; its tools work; dev mode stays until turned off', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo&dev', { stage: 'larva' });
  try {
    await play(page);
    await openDev(page);
    const ids = await page.$$eval('#devList [data-dev]', bs => bs.map(b => b.dataset.dev));
    for (const id of ['automate', 'glow', 'keepGlow', 'rack', 'pantry', 'growth', 'stage', 'reset', 'skip', 'clear', 'speed', 'perf', 'zoomlog', 'off',
      'thornback', 'matriarch', 'wave', 'reveal', 'level', 'ferry']) assert.ok(ids.includes(id), id);
    // Glow stays full: kept on this device, and the run follows it
    await page.evaluate(() => { __game.S.cafe.glow = 3; });
    await page.click('[data-dev="keepGlow"]');
    await page.waitForFunction(() => __game.S.dev.keepGlow && __game.S.cafe.glow === __game.S.cafe.max, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => localStorage.getItem('potionCooks.dev.keepGlow')), '1');
    // the next life stage, Growth ready, the map
    await page.click('[data-dev="stage"]');
    await page.waitForFunction(() => __game.S.prog.stage === 'beetle', null, { timeout: 15000 });
    await page.click('[data-dev="growth"]');
    await page.waitForFunction(() => !document.getElementById('growBox').hidden, null, { timeout: 15000 });
    await page.click('[data-dev="reveal"]');
    await page.waitForFunction(() => __game.S.map.seen.every(r => r !== 0), null, { timeout: 15000 });
    // the page's own tools: twice the speed (playing alone), the frame stats
    await page.click('[data-dev="speed"]');
    assert.equal(await page.$eval('[data-dev="speed"] em', e => e.textContent), '2x');
    await page.click('[data-dev="perf"]');
    await page.waitForSelector('#perfHud', { timeout: 5000 });
    // the Zoom log: the page-zoom guard's last touches (the menu shows it without ?dev once a zoom was saved on the device)
    await page.click('[data-dev="zoomlog"]');
    await page.waitForSelector('#zoomCard:not([hidden])', { timeout: 5000 });
    assert.match(await page.$eval('#zoomText', el => el.textContent), /^Now: x1\.00, guard (log only|on), 0 saved/);
    await page.click('#bZoomClose');
    assert.equal(await page.$eval('#zoomCard', el => el.hidden), true);
    // a reload without ?dev is still in dev mode, with the kept choices back
    await page.goto(page.url().replace(/[?&]dev\b/, '').replace('index.html&', 'index.html?'));
    await play(page);
    assert.ok(await page.$('#bDev'), 'remembered');
    await page.waitForFunction(() => __game.S.dev.keepGlow, null, { timeout: 15000 });
    assert.ok(await page.$('#perfHud'));
    // Dev mode off: gone, and gone after a reload too
    await openDev(page);
    await Promise.all([page.waitForNavigation(), page.click('[data-dev="off"]')]);
    await play(page);
    assert.equal(await page.$('#bDev'), null);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
