// Prep on the road (sim/prep.js, game/bar-ui.js): while the cafe walks, the Bar's shutters swing shut and it becomes a
// prep bench. The round window where the shutters meet shows the road ahead (the patrons' tells, chilly/toasty, a wave's
// pods); a tap on the pantry shelf puts a portion in the mortar, three taps on the view as the rings close in grind it,
// and a good grind fills a prepared jar of two serves (a gold jar badge on the shelf). Opened up again, the jars stand at
// the front of the bar. The "Shutters shut" dev toggle (devShut) holds the cafe still and shut, as a walking cafe is.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('prep bench: shutters shut, the road ahead in the round window, grind a garnish into a jar of two', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const C = __game.CONTENT.balance; C.crowds.group.first = C.crowds.rush.first = 1e9; __game.S.crowd.groupT = __game.S.crowd.rushT = 1e9; __game.S.regulars.t = 1e9; });
    await leaveGlade(page);
    // nobody in line, three of one garnish in the pantry (slot 5) and none of the rest
    await page.evaluate(() => {
      const S = __game.S; S.cafe.glow = S.cafe.max; S.cafe.pantry.fill(0); S.cafe.pantry[5] = 3;
      for (const s of S.spirits) if (!s.decor && s.state !== 'wander') { s.state = 'wander'; s.z = 9999; }
      __game.enterStation('bar');
    });
    // the cafe stands still, so it opens and the shutters swing (or stay) open
    await page.waitForFunction(() => __game.me.mode === 'bar' && __game.barUI.spot === 'serve' && __game.S.cafe.open && __game.barUI.shut < 0.05, null, { timeout: 15000 });
    // two sleepy patrons on the road ahead, one of them chilly; the shutters shut
    await page.evaluate(() => {
      const S = __game.S, B = S.beetle, sp = S.spirits.filter(o => !o.decor && !o.wave && o.kind !== 'strider');
      sp.slice(0, 2).forEach((s, j) => { Object.assign(s, { state: 'crave', z: B.z + 10 + j * 8, x: B.x + (j ? 3 : -3), mood: 'sleepy', temp: j ? 'warm' : null, need: 40, drain: 0 }); });
      __game.send({ type: 'devShut', on: true });
    });
    await page.waitForFunction(() => !__game.S.cafe.open && __game.barUI.shut > 0.95, null, { timeout: 15000 });
    // the round window shows them: the sleepy tell with its count, and one chilly
    await page.waitForFunction(() => { const r = __game.barUI.road; return r && r.tells.some(t => t.mood === 'sleepy' && t.n >= 2) && r.warm >= 1; }, null, { timeout: 15000 });
    await page.waitForFunction(() => { const el = document.querySelector('#roadAhead'); return el && !el.hidden && el.querySelectorAll('.t').length > 0; }, null, { timeout: 15000 });
    // the shelf: no patron's order on, so a tap on the portion puts it in the mortar
    const slot = await page.evaluate(() => __game.barUI.pantryOnScreen(5));
    await page.mouse.click(slot.x, slot.y);
    await page.waitForFunction(() => __game.S.prep.job?.k === 5 && __game.S.prep.job.by === __game.me.id, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.cafe.pantry[5]), 2, 'the portion left the pantry for the mortar');
    // grind it: a tap on the view as each ring closes on the rim (the sim's clock: CI's runner is slow). A spoiled
    // grind gives the portion back, so try again (up to three times) until one fills a jar
    const m = await page.evaluate(() => __game.barUI.mortarOnScreen());
    assert.ok(m.x > 0 && m.x < 1180 && m.y > 0 && m.y < 820, `the mortar is on screen (${m.x}, ${m.y})`);
    for (let tries = 0, t0 = Date.now(); Date.now() - t0 < 60000 && !(await page.evaluate(() => __game.S.prep.jars[5] > 0));) {
      const st = await page.evaluate(() => {
        const S = __game.S, j = S.prep.job, G = __game.CONTENT.balance.prep.games.grind;
        if (!j) return 'idle';
        return j.t >= G.first + j.presses * G.every + G.close - 0.05 ? 'tap' : 'wait';
      });
      if (st === 'tap') { await page.mouse.click(m.x, m.y); await page.waitForTimeout(250); }
      else if (st === 'idle') {
        assert.ok(++tries <= 3, 'a grind fills a jar within three tries');
        const s = await page.evaluate(() => __game.barUI.pantryOnScreen(5)); await page.mouse.click(s.x, s.y);
        await page.waitForFunction(() => !!__game.S.prep.job, null, { timeout: 15000 });
      } else await page.waitForTimeout(16);
    }
    assert.equal(await page.evaluate(() => __game.S.prep.jars[5]), 2, 'a jar of two serves');
    // the shelf's gold jar badge counts it
    await page.waitForFunction(() => (b => b && !b.hidden && b.textContent.includes('2'))(document.querySelectorAll('#pantryShelf .pj')[5]), null, { timeout: 15000 });
    // open up again: the shutters fold back and the round window goes
    await page.evaluate(() => __game.send({ type: 'devShut', on: false }));
    await page.waitForFunction(() => __game.S.cafe.open && __game.barUI.shut < 0.05, null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('#roadAhead')?.hidden !== false, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
