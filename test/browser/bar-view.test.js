// The view from the Bar's window is kept clear: tall grass between the window and the patrons is not drawn (art/assets.js
// makeGrass, gap; 2026-12-21: one clump hid the right half of the line in the practice lobby). From outside it is all there.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(async () => { await browser?.close(); });

// the gap the grass is drawn with, and how many blades have their foot in the strip right in front of the window
const gap = page => page.evaluate(() => {
  const g = [], S = __game.S, B = S.beetle, rx = -Math.cos(B.h), rz = Math.sin(B.h); let near = 0;
  __game.outside.scene.traverse(o => { if (o.name === 'grass') g.push(o); });
  for (const m of g) { const b = m.geometry.attributes.aB; for (let i = 0; i < b.count; i++) { const x = b.getX(i) - B.x, z = b.getY(i) - B.z, out = x * rx + z * rz; if (out > 0 && out < 10 && Math.abs(x * rz - z * rx) < 3) near++; } }
  return { meshes: g.length, near, all: g.every(m => m.material.uniforms.uGap.value === g[0].material.uniforms.uGap.value), v: g[0].material.uniforms.uGap.value.toArray(), want: [B.x, B.z, rx, rz] };
});

test('in the practice lobby no grass stands between the Bar and its patrons; back outside it is there', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?lobby', { stage: null });
  try {
    await page.waitForFunction(() => window.__game?.S.lobby, null, { timeout: 30000 });
    const before = await gap(page);
    assert.ok(before.meshes > 1 && before.all, 'every stretch of grass shares the gap');
    assert.ok(before.near > 0, 'there is grass in front of the window to hide');
    assert.deepEqual(before.v, [0, 0, 0, 0], 'on the deck all of it is drawn');
    await page.evaluate(() => __game.enterStation('bar'));
    await page.waitForFunction(() => { let u; __game.outside.scene.traverse(o => { if (o.name === 'grass') u ??= o.material.uniforms.uGap.value; }); return Math.hypot(u.z, u.w) > 0.9; }, null, { timeout: 15000 });
    const at = await gap(page); at.v.forEach((n, i) => assert.ok(Math.abs(n - at.want[i]) < 0.01, `gap ${at.v} vs ${at.want}`));
    await page.evaluate(() => __game.send({ type: 'leave' }));
    await page.waitForFunction(() => { let u; __game.outside.scene.traverse(o => { if (o.name === 'grass') u ??= o.material.uniforms.uGap.value; }); return u.z === 0 && u.w === 0; }, null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close?.(); }
});
