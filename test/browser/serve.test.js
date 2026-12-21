// Serving rack drinks at the old Counter (game/counter-ui.js): a bubble over each patron in line with the drink it
// wants, a bottle dragged onto a patron is handed to it, and a plain tap on a drink button still serves. (The ticket
// rail, the bell and the taster sip are retired.)
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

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

test('counter: a bubble over each patron, hand a bottle over, tap to serve', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const C = __game.CONTENT.balance; C.crowds.group.first = C.crowds.rush.first = 1e9; __game.S.crowd.groupT = __game.S.crowd.rushT = 1e9; __game.S.regulars.t = 1e9; });
    await leaveGlade(page);   // no patron comes into the Lantern Glade round the start
    // the old Counter's fan of patrons, not the Bar's line (sim/line.js puts the next ones behind the one who's up, where
    // their bubbles can overlap from the Counter's view), and no Brewor taking their orders
    await page.evaluate(() => { __game.CONTENT.balance.bar.line = null; __game.S.cafe.bots.brew = false; });
    await page.evaluate(() => __game.enterStation('counter'));
    await page.waitForFunction(() => __game.me.mode === 'counter' && __game.S.cafe.open, null, { timeout: 15000 });
    const ids = await lineUp(page);
    await page.waitForFunction(n => __game.counterUI.bubbles.length >= n, ids.length, { timeout: 15000 });
    // they start in one heap and walk to their places in line: wait until their bubbles stand apart and still
    await page.waitForFunction(ids => {
      const b = ids.map(id => __game.counterUI.bubbles.find(o => o.sid === id));
      if (b.some(o => !o)) return false;
      const prev = window.__lastBubbles; window.__lastBubbles = b;
      const apart = b.every((o, k) => b.every((p, j) => j <= k || Math.hypot(o.x - p.x, o.y - p.y) > 70));
      const still = prev && b.every((o, k) => Math.hypot(o.x - prev[k].x, o.y - prev[k].y) < 1);
      return apart && still;
    }, ids, { timeout: 15000, polling: 250 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('#bBell, #rail').length), 0, 'no bell, no ticket rail');
    // drag drink 1 onto the second patron: handed over
    // (the patrons are still walking into line on a slow runner, so follow the bubble until it lights as the target)
    const spotOf = id => page.evaluate(id => __game.counterUI.spots.find(p => p.sid === id), id);
    // (the spot list is rebuilt every frame from the patrons on screen: wait until the second one is in it)
    await page.waitForFunction(id => __game.counterUI.spots.some(p => p.sid === id), ids[1], { timeout: 15000 });
    let sp = await spotOf(ids[1]);
    const btn = await page.locator('#drinks .drink[data-i="1"]').boundingBox();
    const x0 = btn.x + btn.width / 2, y0 = btn.y + btn.height / 2;
    await page.mouse.move(x0, y0); await page.mouse.down();
    for (let k = 1; k <= 8; k++) await page.mouse.move(x0 + (sp.x - x0) * k / 8, y0 + (sp.y + 30 - y0) * k / 8);
    const lit = id => page.evaluate(id => document.querySelector('#serveLayer .sb.tgt')?.dataset.sid === String(id), id);
    for (let t = Date.now(); !(await lit(ids[1])) && Date.now() - t < 15000;) {
      await page.waitForTimeout(100); sp = await spotOf(ids[1]); if (sp) await page.mouse.move(sp.x, sp.y + 30);
    }
    assert.equal(await lit(ids[1]), true, 'the second patron lights as the drop target');
    await page.mouse.up();
    await page.waitForFunction(id => __game.S.spirits.find(s => s.id === id)?.state !== 'wait', ids[1], { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.cafe.rack.filter(i => i === 1).length), 1, 'one Dew handed over, no extra tap');
    assert.equal(await page.evaluate(id => __game.S.spirits.find(s => s.id === id).state, ids[0]), 'wait', 'the first in line still waits');
    // a plain tap on a button serves the first who wants it, as before
    await page.click('#drinks .drink[data-i="2"]');
    await page.waitForFunction(id => __game.S.spirits.find(s => s.id === id)?.state !== 'wait', ids[2], { timeout: 15000 });
    await page.evaluate(() => { __game.send({ type: 'leave' }); __game.enterStation('brew'); });
    await page.waitForFunction(() => __game.me.mode === 'brew', null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.counterUI.bubbles.length), 0, 'no bubbles away from the window');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
