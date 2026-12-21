// The Bar (game/bar-ui.js, sim/bar.js, sim/line.js): the patron who is up gets the big bubble and its order starts by
// itself; the spot button turns you round to the cauldron, which fills the view and brews it; once brewed you are back
// at the window, where a tap on the pantry shelf above the bar garnishes it (the portion's trait for the mood, its
// nature, warm or cool, for the temperature), a flick slides it down the bar to the patron, and a three-star serve shows
// the star card. A boss special waits on the launcher's button.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage, leaveGlade } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('bar: the order starts by itself, brew it at the cauldron, garnish from the shelf, slide it to the patron', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    await page.evaluate(() => { const C = __game.CONTENT.balance; C.crowds.group.first = C.crowds.rush.first = 1e9; __game.S.crowd.groupT = __game.S.crowd.rushT = 1e9; __game.S.regulars.t = 1e9; });
    await leaveGlade(page);
    // Counter and Brew are hidden: the cabin offers the Bar instead
    assert.deepEqual(await page.evaluate(() => __game.CONTENT.stations.filter(s => s.hidden).map(s => s.id).sort()), ['brew', 'counter']);
    await page.evaluate(() => { const S = __game.S; S.cafe.glow = S.cafe.max; S.cafe.pantry.fill(0); S.cafe.pantry[3] = 2; __game.enterStation('bar'); });
    await page.waitForFunction(() => __game.me.mode === 'bar' && __game.S.cafe.open, null, { timeout: 15000 });
    await page.waitForFunction(() => __game.outside.scene.getObjectByName('barStrip').visible, null, { timeout: 15000 });   // the long bar, from the window
    // one patron in line for Ember, sleepy (Moonpetal, jar 3, is bright: it wakes it up) and toasty (Moonpetal is cool)
    const sid = await page.evaluate(() => {
      const S = __game.S, sp = S.spirits.filter(o => !o.decor);
      for (const s of sp) if (s.state === 'wait' || s.state === 'impatient') { s.state = 'wander'; s.z = 9999; }
      const s = sp[0];
      Object.assign(s, { kind: 'spirit', want: 0, left: 1, state: 'wait', since: S.time, patience: 999, need: 50, drain: 0, x: S.beetle.x, z: S.beetle.z, mood: 'sleepy', temp: 'cool' });
      return s.id;
    });
    // its bubble, the one that is up, once it has walked to its spot and stands still
    await page.waitForFunction(id => {
      const el = document.querySelector(`#barLayer .bb.up[data-sid="${id}"]`); if (!el || el.hidden) return false;
      const r = el.getBoundingClientRect(), prev = window.__lastBb; window.__lastBb = r;
      return prev && Math.hypot(r.x - prev.x, r.y - prev.y) < 1;
    }, sid, { timeout: 15000, polling: 250 });
    // its order starts by itself: no tap
    await page.waitForFunction(id => __game.S.bar.order?.sid === id && __game.S.cafe.brew?.order === id, sid, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('#barPrep').length), 0, 'no hot or iced buttons');
    // the window first: the shelf shows the pantry with its counts (an empty slot says 0)
    assert.equal(await page.evaluate(() => __game.barUI.spot), 'serve');
    await page.waitForFunction(() => document.querySelectorAll('#pantryShelf .pc')[3]?.textContent === '2' && document.querySelectorAll('#pantryShelf .pc')[0]?.textContent === '0', null, { timeout: 15000 });
    // the spot button turns you round to the cauldron, which fills the view (no shelf there)
    await page.click('#bBarSpot');
    await page.waitForFunction(() => __game.barUI.spot === 'brew' && __game.me.barSpot === 'brew' && document.body.classList.contains('barBrew'), null, { timeout: 15000 });
    assert.equal(await page.isVisible('#pantryShelf'), false, 'no shelf at the cauldron');
    assert.equal(await page.isVisible('#barTicket'), true, 'the order ticket at the cauldron');
    // brew it: play its mini game from the sim's side until the Bar hears it's brewed
    for (let t = Date.now(); Date.now() - t < 30000;) {
      const q = await page.evaluate(() => {
        const o = __game.S.bar.order, b = __game.S.cafe.brew; if (o.q >= 0) return o.q;
        if (b?.game === 'pour') __game.send({ type: 'brewHold', on: !window.__held }), window.__held = !window.__held;
        else if (b) __game.send({ type: 'brewTap' });
        return -1;
      });
      if (q >= 0) break;
      await page.waitForTimeout(150);
    }
    assert.ok(await page.evaluate(() => __game.S.bar.order.q >= 0), 'the brew finished for the order');
    // brewed: you are back at the window by yourself
    await page.waitForFunction(() => __game.barUI.spot === 'serve' && __game.me.barSpot !== 'brew' && !document.body.classList.contains('barBrew'), null, { timeout: 15000 });
    // garnish: tap the Moonpetal portion on the shelf
    await page.waitForSelector('#pantryShelf:not([hidden])', { timeout: 15000 });
    const jar = await page.evaluate(() => __game.barUI.pantryOnScreen(3));
    await page.waitForTimeout(100);
    await page.mouse.click(jar.x, jar.y);
    await page.waitForFunction(() => __game.S.bar.order.g === 3, null, { timeout: 15000 });
    assert.equal(await page.isVisible('#barBottle'), true, 'the bottle to flick');
    // flick it just hard enough to stop in front of the patron
    await page.evaluate(id => {
      const S = __game.S, o = S.bar.order, s = S.spirits.find(x => x.id === id), B = S.beetle, F = __game.CONTENT.balance.bar.slide.friction;
      const along = (s.x - B.x) * Math.sin(B.h) + (s.z - B.z) * Math.cos(B.h), d = along - o.at, v = Math.sign(d) * Math.sqrt(2 * F * Math.abs(d));
      const u = __game.barUI.pxPerUnit; __game.barUI.flick(v * u.x, v * u.y);
    }, sid);
    await page.waitForFunction(id => __game.S.spirits.find(s => s.id === id)?.state !== 'wait', sid, { timeout: 15000 });
    // the star card: the garnish (Moonpetal) fixed the mood and its nature (cool) suited it; the brew star depends on the taps above
    await page.waitForSelector('#barLayer .star', { timeout: 15000 });
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('#barLayer .star .row span.ok')].map(e => e.getAttribute('style')).join()), 'color:#e6dcff,color:#9fe2ff');
    assert.equal(await page.evaluate(() => __game.S.bar.order), null, 'the order is done');
    assert.equal(await page.evaluate(() => __game.S.cafe.pantry[3]), 1, 'the garnish came out of the pantry');
    await page.waitForFunction(() => document.querySelectorAll('#pantryShelf .pc')[3]?.textContent === '1', null, { timeout: 15000 });
    // a boss special waits on the launcher's special button
    assert.equal(await page.isVisible('#bSpecial'), false);
    await page.evaluate(() => { __game.S.bar.specials.push({ i: 0, ing: 6, bid: 'b1', q: 3 }); __game.send({ type: 'leave' }); __game.enterStation('launch'); });
    await page.waitForFunction(() => __game.me.mode === 'launch', null, { timeout: 15000 });
    // from anywhere but the Bar's window the cafe shows only its own small counter: no long bar out there (Moss 2026-12-21)
    await page.waitForFunction(() => __game.S.cafe.open && !__game.outside.scene.getObjectByName('barStrip').visible, null, { timeout: 15000 });
    await page.waitForSelector('#bSpecial:not([hidden])', { timeout: 15000 });
    await page.click('#bSpecial');
    await page.waitForFunction(() => __game.me.ammo === __game.CONTENT.balance.bar.specialAmmo, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
