// The Overseer's lure and glowcap buttons, and a sky treasure caught in the game: four drop buttons round the corner
// that don't overlap each other, the look stick or Leave; a lure dropped with its button; a puff of Glow drawn high
// over the route and swept up by the balloon.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const rect = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
const overlap = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

async function outAsOverseer(page) {
  await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
  await page.evaluate(() => { const g = __game; g.S.cafe.glow = 140; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); });
  await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, { timeout: 10000 });
}

test('Overseer: four drop buttons apart, a lure dropped with its button', async () => {
  for (const [width, height] of [[1180, 820], [1024, 768]]) {
    const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width, height });
    try {
      await outAsOverseer(page);
      await page.evaluate(() => { const g = __game, B = g.S.beetle, a = g.me.av; Object.assign(a, { x: B.x + 8, z: B.z + 2, vx: 0, vz: 0 }); });
      await page.waitForSelector('#bLure:not([hidden]):not([disabled])', { timeout: 15000 });
      const ids = ['#bSprinkler', '#bSnare', '#bLure', '#bGlowcap', '#bLeave', '#swivel .ring'], R = {};
      for (const id of ids) R[id] = await rect(page, id);
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) assert.ok(!overlap(R[ids[i]], R[ids[j]]), `${ids[i]} and ${ids[j]} apart at ${width}x${height}`);
      for (const id of ids.slice(0, 4)) assert.ok(R[id].r <= width && R[id].b <= height && R[id].l >= 0 && R[id].t >= 0, `${id} on screen`);
      await page.click('#bLure');
      await page.waitForFunction(() => __game.S.towers.some(t => t.kind === 'lure'), null, { timeout: 15000 });
      await page.waitForFunction(() => __game.outside.scene.children.some(o => o.name === 'tower-lure'), null, { timeout: 15000 });
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

test('a sky treasure drifts high over the route and the balloon sweeps it up', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html', { width: 1180, height: 820 });
  try {
    await outAsOverseer(page);
    // walk the cafe up to the first puff and float the balloon under it
    const k = await page.evaluate(async () => {
      const { skyOf, skyPos } = await import('./sim/sky.js'), g = __game, list = skyOf(g.world), k = list.findIndex(it => it.kind === 'puff'), it = list[k];
      const B = g.S.beetle; B.x = it.x * 0.5; B.z = it.z - 8; B.y = g.world.hgt(B.x, B.z);
      window.__skyTo = () => { const p = skyPos(g.world, it, g.S.time); const a = g.me.av; Object.assign(a, { x: p.x + 6, z: p.z, vx: 0, vz: 0 }); };
      window.__skyTo(); return k;
    });
    await page.waitForFunction(() => __game.outside.scene.children.some(o => o.name === 'sky-puff' && o.visible), null, { timeout: 15000 });
    const high = await page.evaluate(() => { const g = __game, o = g.outside.scene.children.find(o => o.name === 'sky-puff' && o.visible); return o.position.y - g.world.hgt(o.position.x, o.position.z); });
    assert.ok(high > 5, `drifting high over the ground (${high.toFixed(1)})`);
    const glow = await page.evaluate(() => __game.S.cafe.glow);
    await page.evaluate(async k => { const { skyOf, skyPos } = await import('./sim/sky.js'), g = __game, it = skyOf(g.world)[k];
      window.__skyHold = setInterval(() => { const p = skyPos(g.world, it, g.S.time); Object.assign(g.me.av, { x: p.x, z: p.z, vx: 0, vz: 0 }); }, 30); }, k);
    await page.waitForFunction(k => __game.S.sky[k] === 1, k, { timeout: 15000 });
    await page.evaluate(() => clearInterval(window.__skyHold));
    assert.ok(await page.evaluate(g0 => __game.S.cafe.glow > g0, glow), 'its Glow went into the sac');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
