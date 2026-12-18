// The UFO's morph in the prototype: out of the hatch as the UFO (tower buttons, view from above), the morph button
// turns it into the glider (tower buttons gone, climb button, a close chase view that can look up), Jump climbs, and
// the button turns it back.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const visible = (page, sel) => page.evaluate(s => { const el = document.querySelector(s); if (!el) return false; for (let e = el; e; e = e.parentElement) if (e.hidden) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, sel);
const camAbove = page => page.evaluate(() => { const g = __game, c = g.outCam, a = g.me.av; return { d: c.position.distanceTo(new c.position.constructor(a.x, a.y, a.z)), down: (() => { const v = new c.position.constructor(); c.getWorldDirection(v); return -v.y; })() }; });

test('UFO: the morph button turns it into the glider and back', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
    assert.equal(await page.evaluate(() => document.querySelector('#avPick [data-k="overseer"]').getAttribute('aria-label')), 'UFO');
    await page.evaluate(() => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); });
    await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
    await page.evaluate(() => { const g = __game, B = g.S.beetle, a = g.me.av; Object.assign(a, { x: B.x + 8, z: B.z + 2, vx: 0, vz: 0 }); });
    await page.waitForSelector('#bSprinkler:not([hidden])', { timeout: 15000 });
    assert.ok(await visible(page, '#bMorph'), 'the morph button shows');
    assert.ok(!(await visible(page, '#bJump')), 'no climb as the UFO');
    // morph: the glider
    await page.click('#bMorph');
    await page.waitForFunction(() => __game.me.av.form === 'glide' && __game.me.av.morph === 0, null, { timeout: 15000 });
    await page.waitForFunction(() => document.querySelector('#bSprinkler').hidden, null, { timeout: 5000 });
    assert.ok(await visible(page, '#bJump'), 'a climb button for the glider');
    assert.equal(await page.evaluate(() => document.querySelector('#bMorph').getAttribute('aria-label')), 'UFO', 'the button turns it back into the UFO');
    await page.waitForFunction(() => __game.oout.gliding(), null, { timeout: 5000 });
    await page.waitForTimeout(1500);   // the view settles in behind it
    const cam = await camAbove(page);
    assert.ok(cam.d < 11, `the view is close behind the glider (${cam.d.toFixed(1)})`);
    // Jump climbs
    const h0 = await page.evaluate(() => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z); });
    await page.keyboard.down('Space');
    await page.waitForFunction(h => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z) > h + 3; }, h0, { timeout: 15000 });
    await page.keyboard.up('Space');
    // and the look stick (arrows/mouse here: the swivel) can tip the view up past level, under the glider
    // (waits for the view to ease round: CI's slow runner can take well over 300 ms to draw it there)
    await page.evaluate(() => { __game.oout.pitch = -0.5; });
    await page.waitForFunction(() => { const v = new __game.outCam.position.constructor(); __game.outCam.getWorldDirection(v); return v.y > 0; }, null, { timeout: 15000 })
      .catch(() => {});
    assert.ok((await camAbove(page)).down < 0, 'looking up at the sky');
    // back to the UFO: tower buttons again
    await page.click('#bMorph');
    await page.waitForFunction(() => __game.me.av.form === 'tower' && __game.me.av.morph === 1, null, { timeout: 15000 });
    await page.waitForSelector('#bSprinkler:not([hidden]), #bPour:not([hidden])', { timeout: 15000 });
    assert.ok(!(await visible(page, '#bJump')));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
