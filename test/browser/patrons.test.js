// Patron types (art/patrons.js): every kind builds, walks, does its signature move and changes mood without errors.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('viewer patrons: all kinds wander, act and change mood', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#patron/drifter');
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    await page.evaluate(() => { const v = window.__viewer; v.V.pmove = 1; document.getElementById('vAll').click(); });
    await page.waitForTimeout(1500);
    const start = await page.evaluate(() => window.__viewer.patrons.map(p => ({ kind: p.kind, x: p.pos.x, z: p.pos.z })));
    assert.deepEqual(start.map(p => p.kind), ['drifter', 'hopper', 'strider', 'inchling', 'pillbug', 'duskwing', 'hollow', 'thornback', 'matriarch']);
    await page.evaluate(() => window.__viewer.patrons.forEach(p => { p.act('move'); p.setMood('feral'); }));
    await page.waitForTimeout(1500);
    const end = await page.evaluate(() => window.__viewer.patrons.map(p => ({ kind: p.kind, x: p.pos.x, z: p.pos.z, mood: p.mood, finite: Number.isFinite(p.pos.x + p.pos.z) })));
    for (const [i, p] of end.entries()) {
      assert.ok(p.finite, `${p.kind} position is a number`);
      assert.ok(Math.hypot(p.x - start[i].x, p.z - start[i].z) > 0.05, `${p.kind} moved while wandering`);
      assert.equal(p.mood, 'feral');
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
