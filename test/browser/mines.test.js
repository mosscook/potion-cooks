// Floating mines and the Bird's potions in the game page: its corner button (tap: a bottle
// falls and the patrons under it doze off), the ring where it would land, and flying into a mine bursts it with a toast.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function start(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
  await page.evaluate(() => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); });
  await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
}

test('the Bird drops a potion with its button: the patron under it dozes off', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await start(page);
    await page.waitForSelector('#bSleepy:not([hidden])', { timeout: 10000 });
    const sid = await page.evaluate(() => {
      const g = __game, s = g.S.spirits.find(o => !o.decor && o.state !== 'content' && o.state !== 'leave'), a = g.me.av, B = g.S.beetle;
      B.x = s.x + (s.x > 0 ? -30 : 30); B.z = s.z; B.y = g.world.hgt(B.x, B.z);   // far enough that it doesn't go for the cafe
      Object.assign(a, { x: s.x, z: s.z, y: g.world.hgt(s.x, s.z) + 3.5, vx: 0, vy: 0, vz: 0 }); s.state = 'wander'; s.need = 90; s.vx = 0; s.vz = 0;
      const x = s.x, z = s.z; window.__hold = setInterval(() => { Object.assign(s, { x, z, vx: 0, vz: 0 }); }, 15);   // it stays put while the bottle falls
      return s.id;
    });
    await page.waitForFunction(() => { const r = __game.outside.scene.getObjectByName('bombsight'); return !!r && r.visible; }, null, { timeout: 10000 });
    await page.click('#bSleepy');
    await page.waitForFunction(id => __game.S.spirits.find(o => o.id === id)?.sleep > 0, sid, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.querySelectorAll('#bSleepy .pips i.on').length >= 1), true);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('the Bird flies into a mine: it bursts, with a toast', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html');
  try {
    await start(page);
    await page.evaluate(async () => {
      const { minesOf, minePos } = await import(new URL('sim/index.js', location.href).href);
      const g = __game, m = minesOf(g.world)[0], a = g.me.av, B = g.S.beetle, at = minePos(g.world, m, g.S.mines[0], g.S.time);
      B.x = m.x + (m.x > 0 ? -9 : 9); B.z = m.z - 6; B.y = g.world.hgt(B.x, B.z);
      Object.assign(a, { x: at.x, z: at.z - 3, y: at.y, vx: 0, vy: 0, vz: 0 });
      g.send({ type: 'avatar', x: 0, z: 1 });
    });
    await page.waitForFunction(() => document.getElementById('toasts').innerText.includes('Mine!'), null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => __game.S.mines[0].a), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
