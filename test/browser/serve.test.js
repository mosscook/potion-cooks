// Serving at the Counter in the prototype (game/counter-ui.js): an order bubble over each patron in line, a tap on
// it takes the order (the ticket shows on the strip at the Counter and at Brew), a bottle dragged onto a patron is
// handed to it, a plain tap on a drink button still serves, and the bell rings.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// three patrons in line at the window, wanting drinks 0, 1, 2, with time to spare
const lineUp = page => page.evaluate(() => {
  const S = __game.S, sp = S.spirits.filter(o => !o.decor);
  for (const s of sp) if (s.state === 'wait' || s.state === 'impatient') { s.state = 'wander'; s.z = 9999; }
  sp.slice(0, 3).forEach((s, k) => Object.assign(s, { kind: 'spirit', want: k, left: 1, state: 'wait', since: S.time + k * 0.01, patience: 999, need: 50, drain: 0, x: S.beetle.x, z: S.beetle.z }));
  S.cafe.rack = [0, 1, 2, 0, 1, 2];
  return sp.slice(0, 3).map(s => s.id);
});

test('counter: take an order, hand a bottle over, ring the bell', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const C = __game.CONTENT.balance; C.crowds.group.first = C.crowds.rush.first = 1e9; __game.S.crowd.groupT = __game.S.crowd.rushT = 1e9; __game.S.regulars.t = 1e9; });
    await page.evaluate(() => __game.enterStation('counter'));
    await page.waitForFunction(() => __game.me.mode === 'counter' && __game.S.cafe.open, null, { timeout: 15000 });
    const ids = await lineUp(page);
    await page.waitForFunction(n => __game.counterUI.bubbles.length >= n, ids.length, { timeout: 15000 });
    assert.equal(await page.isVisible('#bBell'), true, 'the bell at the Counter');
    // a tap on the first patron's bubble takes its order
    const b0 = (await page.evaluate(() => __game.counterUI.bubbles)).find(b => b.sid === ids[0]);
    await page.mouse.click(b0.x, b0.y - 30);
    await page.waitForFunction(id => __game.S.orders.rail.some(t => t.sid === id), ids[0], { timeout: 15000 });
    await page.waitForFunction(() => !document.getElementById('rail').hidden && document.querySelectorAll('#rail .tk').length === 1, null, { timeout: 15000 });
    // drag drink 1 onto the second patron: handed over
    const sp = (await page.evaluate(() => __game.counterUI.spots)).find(p => p.sid === ids[1]);
    const btn = await page.locator('#drinks .drink[data-i="1"]').boundingBox();
    await page.mouse.move(btn.x + btn.width / 2, btn.y + btn.height / 2); await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(btn.x + btn.width / 2 + (sp.x - btn.x - btn.width / 2) * k / 8, btn.y + btn.height / 2 + (sp.y + 30 - btn.y - btn.height / 2) * k / 8);
    await page.waitForTimeout(150); await page.mouse.up();
    await page.waitForFunction(id => __game.S.spirits.find(s => s.id === id)?.state !== 'wait', ids[1], { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.cafe.rack.filter(i => i === 1).length), 1, 'one Dew handed over, no extra tap');
    assert.equal(await page.evaluate(id => __game.S.spirits.find(s => s.id === id).state, ids[0]), 'wait', 'the first in line still waits');
    // a plain tap on a button serves the first who wants it, as before
    await page.click('#drinks .drink[data-i="2"]');
    await page.waitForFunction(id => __game.S.spirits.find(s => s.id === id)?.state !== 'wait', ids[2], { timeout: 15000 });
    // the bell
    await page.click('#bBell');
    await page.waitForFunction(() => __game.S.orders.bellT > 0, null, { timeout: 15000 });
    // Brew shows the strip too (the Brewer can't see the line)
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.enterStation('brew'); });
    await page.waitForFunction(() => __game.me.mode === 'brew', null, { timeout: 15000 });
    await page.waitForFunction(() => !document.getElementById('rail').hidden, null, { timeout: 15000 });
    assert.equal(await page.isVisible('#bBell'), false, 'the bell is the Counter\'s');
    assert.equal(await page.evaluate(() => __game.counterUI.bubbles.length), 0, 'no bubbles away from the window');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
