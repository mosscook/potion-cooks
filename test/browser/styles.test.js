// The style lab (styles.html): every style builds and draws the whole sample cheaply, and its effect switches work.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// the lab publishes its numbers every 15 frames: clear them and wait for a fresh set (slow runners draw few frames a second)
const stats = async (page) => { await page.evaluate(() => { window.__lab.stats = null; }); return (await page.waitForFunction(() => window.__lab.stats, null, { timeout: 20000 })).jsonValue(); };

test('style lab: each style draws the sample in a few dozen draw calls', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'styles.html');
  try {
    await page.waitForFunction(() => window.__lab?.ready && window.__lab.stats, null, { timeout: 30000 });
    for (const id of ['toybox', 'papercut', 'glass']) {
      await page.evaluate((id) => window.__lab.setStyle(id), id);
      await page.waitForFunction((id) => window.__lab.current === id && window.__lab.views[id], id, { timeout: 15000 });
      const s = await stats(page);
      assert.ok(s.calls > 5 && s.calls <= 30, `${id}: ${s.calls} draw calls`);
      assert.ok(s.tris > 10000 && s.tris < 60000, `${id}: ${s.tris} triangles`);
      const parts = await page.evaluate((id) => window.__lab.views[id].data.parts.map(p => p.name), id);
      for (const name of ['floor', 'forest', 'cafe', 'golem', 'spirit', 'beast', 'hopper', 'drifter', 'pillbug', 'strider']) assert.ok(parts.includes(name), `${id} has ${name}`);
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('style lab: an outline switch halves the model draw calls, and the pixel look draws a small picture', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'styles.html?style=glass');
  try {
    await page.waitForFunction(() => window.__lab?.ready && window.__lab.stats, null, { timeout: 30000 });
    const on = await stats(page);
    assert.match(on.px, / x 500$/, 'the pixel look draws 500 lines');
    await page.evaluate(() => window.__lab.setFx('glass', 'outline', false));
    const off = await stats(page);
    assert.ok(off.calls <= on.calls - 8, `outline off: ${on.calls} -> ${off.calls} draw calls`);
    await page.evaluate(() => window.__lab.setFx('glass', 'pixel', false));
    const full = await stats(page);
    assert.match(full.px, / x 820$/, 'without it, the full picture');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('style lab: all three side by side, and a focus button moves the camera', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'styles.html?compare');
  try {
    await page.waitForFunction(() => window.__lab?.ready && window.__lab.stats && Object.keys(window.__lab.views).length === 3, null, { timeout: 30000 });
    const s = await stats(page);
    assert.ok(s.calls > 40 && s.calls <= 90, `three views: ${s.calls} draw calls`);
    await page.click('#chips button[data-k=cafe]');
    await page.waitForFunction(() => Math.abs(window.__lab.cam.dist - 17) < 0.5, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
