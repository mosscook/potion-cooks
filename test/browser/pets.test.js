// Pets (content/pets.js, sim/pets.js, game/pets.js): buy one at Tansy's pet burrow in Mushroom Hollow and it follows
// your spirit about town; put it away and take it along again from the shop card; the device remembers the pick; and
// in a run it potters about the cabin and goes out after the Waiter.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// wait for fn(arg) to hold in the page, across a reload (going to a town on another road loads the page again)
async function until(page, fn, label, arg = null, timeout = 20000) {
  for (const end = Date.now() + timeout; ;) {
    try { if (await page.evaluate(fn, arg)) return; } catch { /* the page is loading again */ }
    if (Date.now() > end) throw new Error('timed out waiting: ' + label);
    await page.waitForTimeout(200);
  }
}
// wait until my pet is drawn (faded in, in the scene) by a view's pet pack (game/pets.js): 'town' or 'deck'
const petShown = (page, view) => page.waitForFunction(v => { const pack = v === 'town' ? __game.townView.pets : __game.deck.pets, r = pack?.at(__game.pid);
  return !!(r && r.parent && r.scale.x > 0.01); }, view, { timeout: 15000 });

test('buy a pet in town, it follows; put it away and take it along again; remembered after a reload', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820, stage: null,
    init: () => { if (!localStorage.getItem('potion-cooks.save')) localStorage.setItem('potion-cooks.save', JSON.stringify({ v: 3, stage: 'beetle', pebbles: 100, at: 'hollow' })); } });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.evaluate(() => __game.goto({ place: 'hollow' }));
    await until(page, () => window.__game?.S.phase === 'town' && !!__game.me?.tw, 'in town');
    assert.ok(!(await page.evaluate(() => __game.me.pet)), 'nobody starts with a pet');
    // every pet waits in the pen beside the stall
    const n = await page.evaluate(() => __game.world.content.balance.pets.list.length);
    await page.waitForFunction(k => __game.townView.penPets.size === k, n, { timeout: 15000 });
    // walk up to Tansy and open the shop
    await page.evaluate(async () => { const { townSpots } = await import('/sim/index.js'); const s = townSpots(__game.world).shops.pets.stall; Object.assign(__game.me.tw, { x: s.x + Math.sin(s.h) * 1.5, z: s.z + Math.cos(s.h) * 1.5 }); });
    await page.waitForSelector('#bTownAct:not([hidden])', { timeout: 15000 });
    await page.click('#bTownAct');
    await page.waitForSelector('#shopCard:not([hidden]) [data-item="firefly"]:not([disabled])', { timeout: 15000 });
    assert.equal(await page.$$eval('#shopCard [data-item]', l => l.length), n, 'a row for every pet');
    await page.waitForFunction(k => [...document.querySelectorAll('#shopCard .row img')].filter(i => i.src.startsWith('data:image/png')).length === k, n, { timeout: 15000 });   // their portraits
    // buy the firefly: your pebbles go, the save keeps it, and it comes along at once
    await page.click('#shopCard [data-item="firefly"]');
    await page.waitForFunction(() => __game.me.pet === 'firefly' && __game.S.prog.town?.firefly === 1, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.prog.purses.p1), 85, 'from your own purse: the family\'s 100 were shared out to you on arrival (sim/purses.js)');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('potion-cooks.save')).town.firefly), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('potion-cooks.pet')), 'firefly');
    await petShown(page, 'town');
    // the bought row now takes it along or puts it away instead of a price
    await page.waitForSelector('#shopCard [data-pet=""][aria-pressed="true"]', { timeout: 15000 });
    await page.click('#shopCard [data-pet=""]');
    await page.waitForFunction(() => !__game.me.pet && !__game.townView.pets.at(__game.pid), null, { timeout: 15000 });
    await page.click('#shopCard [data-pet="firefly"]');
    await page.waitForFunction(() => __game.me.pet === 'firefly', null, { timeout: 15000 });
    // a second pet swaps in; only one at a time
    await page.click('#shopCard [data-item="mossling"]');
    await page.waitForFunction(() => __game.me.pet === 'mossling' && __game.S.prog.town?.mossling === 1, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.townView.pets.size === 1 && __game.townView.pets.at(__game.pid)?.name === 'pet:mossling', null, { timeout: 15000 });
    assert.equal(await page.$$eval('#shopCard [data-pet][aria-pressed="true"]', l => l.length), 1);
    // walk off: it keeps up
    await page.click('#bShopClose');
    const z0 = await page.evaluate(() => __game.me.tw.z);
    await page.keyboard.down('KeyS');
    await page.waitForFunction(z => __game.me.tw.z < z - 2, z0, { timeout: 15000 });
    await page.keyboard.up('KeyS');
    await page.waitForFunction(() => { const r = __game.townView.pets.at(__game.pid), t = __game.me.tw; return r && Math.hypot(r.position.x - t.x, r.position.z - t.z) < 2; }, null, { timeout: 15000 });
    // this device remembers the pick
    await page.reload();
    await until(page, () => window.__game?.me?.pet === 'mossling', 'the pet again after a reload');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('in a run the pet potters about the cabin and goes out after the Waiter', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820,
    init: () => { localStorage.setItem('potion-cooks.pet', 'pillpup'); const s = JSON.parse(localStorage.getItem('potion-cooks.save') || '{}'); s.town = { ...s.town, pillpup: 1 }; localStorage.setItem('potion-cooks.save', JSON.stringify(s)); } });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play' && __game.me?.pet === 'pillpup', null, { timeout: 15000 });
    await petShown(page, 'deck');
    await leaveGlade(page);
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'waiter' }));
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'waiter', null, { timeout: 15000 });
    // out of the hatch, into the forest beside the Waiter
    await page.waitForFunction(() => { let r = null; __game.outside.scene.traverse(o => { if (o.name === 'pet:pillpup') r = o; });
      const a = __game.me.av; return r && r.scale.x > 0.01 && Math.hypot(r.position.x - a.x, r.position.z - a.z) < 3; }, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
