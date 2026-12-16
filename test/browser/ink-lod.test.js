// Adaptive ink detail (src/art/ink-lod.js): off until a game drives it; small-on-screen spirits trace coarser; a
// crowd re-traces spread over frames; busy frames step everyone down a level (the family's spirits less) and quiet
// ones step back up; the game turns it on (and ?nolod off) and shows it in the ?perf readout.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('ink lod: size on screen, spreading, busy levels and heroes', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#rock');
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    const r = await page.evaluate(async () => {
      const THREE = await import('three'), { makeInkSpirit, INK_DEFAULTS } = await import('./art/ink.js');
      const L = await import('./art/ink-lod.js'), out = {};
      const camAt = d => { const c = new THREE.PerspectiveCamera(36); c.position.set(0, 0.3, d); c.updateMatrixWorld(); return c; };
      const near = camAt(2), far = camAt(60);
      // off: every spirit keeps its own settings (the viewer and spirit maker never call inkLodFrame)
      L.inkLodOff();
      const a = makeInkSpirit({ ...INK_DEFAULTS, seed: 3 }); a.tick(0.1, 1 / 60, far); out.offRes = a.body.resE;
      // on: near keeps full Detail, far traces coarser
      L.configureInkLod({}); L.inkLodFrame(1 / 60, 560, 36);
      const b = makeInkSpirit({ ...INK_DEFAULTS, seed: 4 }), c = makeInkSpirit({ ...INK_DEFAULTS, seed: 5 });
      for (let i = 1; i < 30; i++) { L.inkLodFrame(1 / 60); b.tick(i / 60, 1 / 60, near); c.tick(i / 60, 1 / 60, far); }
      out.res = INK_DEFAULTS.res; out.nearRes = b.body.resE; out.farRes = c.body.resE;
      // spreading: 40 spirits at Frame rate 8 re-trace on different frames (after the first frame, when all trace)
      const crowd = Array.from({ length: 40 }, (_, i) => makeInkSpirit({ ...INK_DEFAULTS, seed: 10 + i }));
      let most = 0;
      for (let i = 0; i < 90; i++) { L.inkLodFrame(1 / 60); const t = 2 + i / 60; crowd.forEach(e => e.tick(t, 1 / 60, near)); if (i > 10) most = Math.max(most, L.INK_LOD.frameTraced); }
      out.most = most;
      // busy: a tiny budget steps the level down within a second; heroes stay at most heroFloor down
      L.configureInkLod({ budgetMs: 1e-6 });
      const hero = makeInkSpirit({ ...INK_DEFAULTS, seed: 7, lod: 'hero' }), plain = makeInkSpirit({ ...INK_DEFAULTS, seed: 8 });
      for (let i = 0; i < 150; i++) { L.inkLodFrame(1 / 60); const t = 4 + i / 60; hero.tick(t, 1 / 60, near); plain.tick(t, 1 / 60, near); }
      out.busyLevel = L.INK_LOD.level; out.heroFps = hero.body.fpsE; out.plainFps = plain.body.fpsE; out.fps = INK_DEFAULTS.fps;
      out.heroFloorFps = INK_DEFAULTS.fps * L.INK_LOD_DEFAULTS.levels[L.INK_LOD_DEFAULTS.heroFloor].fps;
      // quiet again: back up to full
      L.configureInkLod({ budgetMs: 1e6 });
      for (let i = 0; i < 60 * 14; i++) { L.inkLodFrame(1 / 60); const t = 7 + i / 60; plain.tick(t, 1 / 60, near); }
      out.quietLevel = L.INK_LOD.level; out.quietFps = plain.body.fpsE;
      L.inkLodOff();
      return out;
    });
    assert.equal(r.offRes, undefined, 'off: own settings');
    assert.equal(r.nearRes, r.res, 'a spirit close up keeps its full Detail');
    assert.ok(r.farRes < r.res, `a far spirit traces coarser (${r.farRes} < ${r.res})`);
    assert.ok(r.most <= 20, `a crowd of 40 spreads its re-traces (at most ${r.most} in one frame)`);
    assert.ok(r.busyLevel >= 2, `busy frames step the level down (${r.busyLevel})`);
    assert.ok(r.plainFps < r.fps, 'patrons slow their frame rate when busy');
    assert.ok(Math.abs(r.heroFps - r.heroFloorFps) < 1e-9, `the family's spirits drop at most heroFloor levels (${r.heroFps})`);
    assert.equal(r.quietLevel, 0, 'quiet frames step back up to full');
    assert.equal(r.quietFps, r.fps);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('ink lod: the game drives it and shows it in ?perf; ?nolod turns it off', async () => {
  for (const [q, on] of [['?solo&perf', true], ['?solo&perf&nolod', false]]) {
    const { page, errors, close } = await openPage(browser, 'src', 'index.html' + q, { width: 1180, height: 820 });
    try {
      await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
      await page.click('#sm [data-a="close"]');
      await page.waitForFunction(() => __game.S.phase === 'play', null, { timeout: 5000 });
      await page.waitForTimeout(1500);
      const s = await page.evaluate(() => ({ on: __game.inkLod.on, stats: __game.inkLod.stats, hud: document.getElementById('perfHud').textContent }));
      assert.equal(s.on, on, q);
      if (on) { assert.match(s.hud, /ink [\d.]+ ms {2}level \d/); assert.ok(s.stats.spirits > 0, 'spirits counted'); }
      else assert.match(s.hud, /full detail/);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});
