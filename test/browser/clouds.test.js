// The cloud lab (clouds.html): every cloud technique draws the test scene, the cloud layer module (art/clouds.js)
// works in the lab and in the dream diorama, and the airship parts the cloud sea.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// the lab publishes its numbers every 20 frames: clear them and wait for a fresh set (software rendering is slow)
const stats = async (page) => { await page.evaluate(() => { window.__clouds.stats = null; }); return (await page.waitForFunction(() => window.__clouds.stats, null, { timeout: 120000 })).jsonValue(); };

test('cloud lab: every technique draws the patron scene in a couple of dozen draw calls', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?still&t=3&lines=480');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 60000 });
    const ids = await page.evaluate(() => Object.keys(window.__clouds.methods));
    assert.deepEqual(ids, ['spheres', 'fray', 'rim', 'shell', 'puff', 'layer', 'fluff', 'volume']);
    const tris = {};
    for (const id of ids) {
      await page.evaluate((id) => window.__clouds.set({ m: id }), id);
      const s = await stats(page);
      assert.ok(s.calls >= 15 && s.calls <= 30, `${id}: ${s.calls} draw calls`);
      assert.equal(s.blobs, 72, `${id}: the same 72 balls`);
      tris[id] = s.tris;
    }
    assert.ok(tris.shell > tris.spheres * 5, 'shells multiply the triangles');
    assert.ok(tris.layer <= tris.spheres + 2, 'the soft layer adds no triangles but its one quad');
    assert.ok(tris.volume < 2000, 'a volume is a box');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('cloud lab: the soft layer draws less cloud per pixel than shells, and the puffs add to it', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?still&t=3&lines=480&m=layer');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 60000 });
    const fill = {};
    for (const id of ['layer', 'fluff', 'shell']) { await page.evaluate((id) => window.__clouds.set({ m: id }), id); await stats(page); fill[id] = await page.evaluate(() => window.__clouds.measureFill()); }
    assert.ok(fill.layer.cover > 0.1 && fill.layer.cover < 0.6, `clouds cover ${fill.layer.cover} of the picture`);
    assert.ok(fill.layer.perPixel < fill.fluff.perPixel && fill.fluff.perPixel < fill.shell.perPixel, JSON.stringify([fill.layer.perPixel, fill.fluff.perPixel, fill.shell.perPixel]));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('cloud lab: the airship pushes the cloud sea aside and leaves a fading wake', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?scene=sea&lines=480&m=layer');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 60000 });
    // the hull is pusher 0 at full strength; the wake fills in behind it, each point weaker than the one before
    await page.waitForFunction(() => { const k = window.__clouds.SKY.uPushK.value; return k[0] === 1 && k[3] > 0; }, null, { timeout: 120000 });
    const p = await page.evaluate(() => ({ k: [...window.__clouds.SKY.uPushK.value], hull: window.__clouds.SKY.uPush.value[0].toArray(), ship: window.__clouds.views.layer.ship.position.toArray(), balls: window.__clouds.views.layer.sea.length }));
    assert.ok(p.k[1] <= 1 && p.k[1] > p.k[2] && p.k[2] > p.k[3], `the wake fades: ${p.k}`);
    assert.ok(Math.hypot(p.hull[0] - p.ship[0], p.hull[2] - p.ship[2]) < 0.01 && p.hull[3] > 2, 'the hull pusher rides with the ship');
    assert.ok(p.balls > 300, `${p.balls} balls in the sea`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('cloud lab: all eight side by side', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?compare&still&t=3&lines=480');
  try {
    await page.waitForFunction(() => window.__clouds?.ready && Object.keys(window.__clouds.views).length === 8, null, { timeout: 120000 });
    const s = await stats(page);
    assert.ok(s.calls > 120 && s.calls < 240, `eight views: ${s.calls} draw calls`);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.tag').length), 8);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: the Soft and Fluffy cloud methods draw through the cloud layer', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html?clouds=soft');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: 90000 });
    const names = await page.evaluate(() => [...document.querySelectorAll('#clouds button')].map(b => b.dataset.k));
    assert.deepEqual(names, ['spheres', 'faceted', 'soft', 'fluffy']);
    const layer = () => page.evaluate(() => { let quad = null, onLayer = 0, clouds = 0; window.__dream.world.root.parent.traverse(o => { if (o.isMesh && o.material.uniforms?.tCol) quad = o; if (o.isMesh && o.geometry.getAttribute?.('iBlob')) { clouds++; if (o.layers.mask === 4) onLayer++; } }); return { quad: quad && quad.visible, clouds, onLayer }; });
    const soft = await layer();
    assert.ok(soft.quad && soft.clouds > 10 && soft.onLayer === soft.clouds, JSON.stringify(soft));
    await page.evaluate(() => window.__dream.setClouds('spheres'));
    await page.waitForFunction(() => { let q = null; window.__dream.world.root.parent.traverse(o => { if (o.isMesh && o.material.uniforms?.tCol) q = o; }); return q && !q.visible; }, null, { timeout: 30000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
