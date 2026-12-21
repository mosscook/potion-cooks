// Mushroom Hollow in the game (src/game/town-view.js, town-ui.js; rules in src/sim/town.js): from the end card into
// town, walk up to a shop, talk to its keeper, buy an upgrade (kept in this browser's save), and board the cafe to
// set off on the next run with it, down the road picked at the signpost.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('into town after a win: talk, shop, buy, board and set off', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820, stage: null,
    init: () => { if (!localStorage.getItem('potion-cooks.save')) localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 3, stage: 'beetle', pebbles: 40 })); } });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { __game.S.beetle.z = __game.world.route.town.z + 1; });   // reach town
    await page.waitForSelector('#overlay:not(.off) #bTown.go', { timeout: 15000 });
    await page.click('#bTown');
    await page.waitForFunction(() => __game.S.phase === 'town' && document.body.dataset.m === 'town' && __game.me.tw, null, { timeout: 15000 });
    // the family's 40 (a save from before purses) and the run's were shared out as it ended: all into your purse
    await page.waitForFunction(() => __game.S.prog.purses?.p1 >= 40 && document.querySelector('#pebbleN').textContent === String(__game.S.prog.purses.p1), null, { timeout: 15000 });
    const mine = await page.evaluate(() => __game.S.prog.purses.p1);
    assert.ok(await page.$eval('#hud', e => e.hidden), 'the run HUD is put away');
    // the road pill up top holds the next town's whole name, clear of the evolution button beside it
    await page.waitForFunction(() => !document.querySelector('#roadPill').hidden && document.querySelector('#roadPill span')?.textContent, null, { timeout: 15000 });
    const pill = await page.evaluate(() => { const p = document.querySelector('#roadPill'), t = p.querySelector('span'); return { text: t.scrollWidth, box: t.clientWidth, pill: p.scrollWidth - p.clientWidth, right: p.getBoundingClientRect().right, evo: document.querySelector('#bTownEvo').getBoundingClientRect().left }; });
    assert.ok(pill.text <= pill.box + 1 && pill.pill <= 1 && pill.right <= pill.evo, `road pill ${JSON.stringify(pill)}`);
    // the evolution tree is there to look over between runs too
    await page.click('#bTownEvo');
    await page.waitForSelector('#evoCard:not([hidden]) [data-evo="stride"]', { timeout: 15000 });
    await page.click('#bEvoClose');
    await page.waitForFunction(() => document.querySelector('#evoCard').hidden, null, { timeout: 15000 });   // the next frame hides it
    // walk (the stick, held) toward the weaver's stall, then stand right at it
    const stall = await page.evaluate(async () => { const { townSpots } = await import('/sim/index.js'); const s = townSpots(__game.world).shops.weaver.stall; return [s.x + Math.sin(s.h) * 1.5, s.z + Math.cos(s.h) * 1.5]; });
    const z0 = await page.evaluate(() => __game.me.tw.z);
    await page.keyboard.down('KeyW');
    await page.waitForFunction(z => __game.me.tw.z > z + 1, z0, { timeout: 15000 });
    await page.keyboard.up('KeyW');
    await page.evaluate(([x, z]) => Object.assign(__game.me.tw, { x, z }), stall);
    await page.waitForSelector('#bTownAct:not([hidden])', { timeout: 15000 });
    await page.click('#bTownAct');
    await page.waitForFunction(() => __game.townUI.bubble?.npc === 'loop' && !document.querySelector('#talkBubble').hidden, null, { timeout: 15000 });
    await page.waitForSelector('#shopCard:not([hidden]) [data-item="pack"]:not([disabled])', { timeout: 15000 });
    await page.click('#shopCard [data-item="pack"]');
    await page.waitForFunction(m => __game.S.prog.purses.p1 === m - 12 && __game.S.prog.town?.pack === 1 && document.querySelector('#pebbleN').textContent === String(m - 12), mine, { timeout: 15000 });
    const save = await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')));
    assert.equal(save.town.pack, 1); assert.deepEqual(save.purses, { p1: mine - 12 });
    // the close button shuts the card; walking off would too
    await page.click('#bShopClose'); assert.ok(await page.$eval('#shopCard', e => e.hidden));
    // the signpost by the gate: on along the Mistfen, or back to the Lantern Glade (sim/travel.js)
    await page.evaluate(() => { const [x, z] = __game.world.content.balance.town.gate.sign; Object.assign(__game.me.tw, { x: x + 1.2, z }); });
    await page.waitForFunction(() => !document.querySelector('#bTownAct').hidden && __game.townUI && document.querySelector('#bTownAct').getAttribute('aria-label') === 'Roads', null, { timeout: 15000 });
    await page.click('#bTownAct');
    await page.waitForSelector('#roadsCard:not([hidden]) [data-road="mistfen"]', { timeout: 15000 });
    assert.deepEqual(await page.$$eval('#roadsCard [data-road]', l => l.map(b => b.dataset.road)), ['mistfen', 'hollow-run:back']);
    assert.equal(await page.evaluate(() => __game.S.travel.dest), 'mistfen', 'onward by default');
    await page.click('#bRoadsClose');
    // board at the hatch: alone, that sets off at once down the Mistfen (the page loads its forest), with the bigger pack
    await page.evaluate(() => { const [x, z] = __game.world.content.balance.town.gate.board; Object.assign(__game.me.tw, { x, z }); });
    await page.waitForFunction(() => document.querySelector('#bTownAct').getAttribute('aria-label') === 'Board the cafe', null, { timeout: 15000 });
    await page.keyboard.press('KeyE');
    const end = Date.now() + 30000; let ok = false;
    while (!ok && Date.now() < end) { ok = await page.evaluate(() => window.__game?.worldKey === 'mistfen' && __game.S.phase === 'play').catch(() => false); if (!ok) await page.waitForTimeout(250); }
    assert.ok(ok, 'off down the Mistfen');
    assert.equal(await page.evaluate(() => __game.S.cafe.stats.pack), await page.evaluate(() => __game.CONTENT.balance.forage.pack + 2));
    assert.ok(await page.$eval('#townUI', e => getComputedStyle(e).display === 'none'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
