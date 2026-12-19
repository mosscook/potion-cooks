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
    assert.deepEqual(ids, ['spheres', 'facet', 'fray', 'rim', 'shell', 'lean', 'puff', 'layer', 'fluff', 'volume']);
    const tris = {};
    for (const id of ids) {
      await page.evaluate((id) => window.__clouds.set({ m: id }), id);
      const s = await stats(page);
      assert.ok(s.calls >= 15 && s.calls <= 30, `${id}: ${s.calls} draw calls`);
      assert.equal(s.blobs, 72, `${id}: the same 72 balls`);
      tris[id] = s.tris;
    }
    assert.ok(tris.facet < tris.spheres * 0.6, `faceted balls are coarser: ${tris.facet} of ${tris.spheres}`);
    assert.ok(tris.shell > tris.spheres * 5, 'shells multiply the triangles');
    assert.ok(tris.lean < tris.shell / 2, `lean shells halve them again: ${tris.lean} of ${tris.shell}`);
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

test('cloud lab: lean shells run a fraction of the pixel work of full shells', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?still&t=3&lines=480&m=shell');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 60000 });
    const run = {};
    for (const id of ['shell', 'lean']) { await page.evaluate((id) => window.__clouds.set({ m: id }), id); await stats(page); run[id] = await page.evaluate(() => window.__clouds.measureFill('tested')); }
    // fragments that get past the solid balls and run a shader: the balls are drawn first, so buried skins never do
    assert.ok(run.lean.perPixel < run.shell.perPixel / 2, JSON.stringify([run.lean.perPixel, run.shell.perPixel]));
    assert.ok(Math.abs(run.lean.cover - run.shell.cover) < 0.05, 'and they cover the same picture');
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

test('cloud lab: the cloud floor is one sheet with puffs only where it is open, and the airship drags a comet-shaped hole', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?scene=floor&still&t=14&lines=480&m=spheres');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 120000 });
    const s = await stats(page);
    const f = await page.evaluate(() => {
      const L = window.__clouds, v = L.views.spheres, fl = v.floor, stir = fl.u.uStir.value.map(p => p.toArray()), ship = v.ship.position;
      const puffs = v.fields.flatMap(q => q.list), inOpen = puffs.filter(b => fl.open(b[0], b[2]) > 0.15).length;
      let open = 0, all = 0; for (let x = -60; x <= 60; x += 3) for (let z = -60; z <= 60; z += 3) { all++; if (fl.gapAt(x, z) > 0.5) open++; }
      return { tris: fl.tris, sites: v.sites, puffs: puffs.length, inOpen, open: open / all, stir, ship: ship.toArray(), atShip: fl.open(ship.x, ship.z), under: L.SKY.uUnder.value.x, fogFar: L.SKY.uFogFar.value };
    });
    assert.ok(s.calls <= 32, `${s.calls} draw calls`);
    assert.ok(f.tris > 12000 && f.tris < 32000, `the whole floor is ${f.tris} triangles`);
    assert.ok(f.open > 0.01 && f.open < 0.4, `${f.open} of the floor is open`);
    assert.ok(f.puffs > 20 && f.puffs < f.sites * 0.4, `${f.puffs} puffs up of ${f.sites} places`);
    assert.ok(f.inOpen >= f.puffs * 0.9, `puffs stand where the floor is open: ${f.inOpen} of ${f.puffs}`);
    // the hull is stir 0 at full strength, under the ship; the trail behind it weakens point by point
    assert.ok(Math.hypot(f.stir[0][0] - f.ship[0], f.stir[0][1] - f.ship[2]) < 0.01 && f.stir[0][3] === 1 && f.atShip === 1, JSON.stringify(f.stir[0]));
    for (let i = 2; i < f.stir.length; i++) assert.ok(f.stir[i][3] < f.stir[i - 1][3] && f.stir[i][2] > f.stir[i - 1][2], `trail point ${i} is weaker and wider: ${f.stir[i]}`);
    assert.ok(f.under > 0 && f.fogFar < 1000, 'lit from below, hazed with distance');
    // less cloud drawn per pixel than the sea of balls, though it reaches the horizon
    const floorFill = await page.evaluate(() => window.__clouds.measureFill('tested'));
    await page.evaluate(() => window.__clouds.set({ kind: 'sea' })); await stats(page);
    const sea = await page.evaluate(() => ({ fill: window.__clouds.measureFill('tested'), under: window.__clouds.SKY.uUnder.value.x, fogFar: window.__clouds.SKY.uFogFar.value }));
    assert.ok(floorFill.perPixel < sea.fill.perPixel * 0.8, JSON.stringify([floorFill.perPixel, sea.fill.perPixel]));
    assert.ok(sea.under === 0 && sea.fogFar > 1e5, 'the other scenes keep their own light and air');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});


test('cloud lab: puffs swell, turn and sink smoothly, and each keeps its own shape while others come and go', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?scene=sea&still&t=14&lines=480&m=spheres');
  try {
    await page.waitForFunction(() => window.__clouds?.ready, null, { timeout: 120000 });
    // 15 seconds at 60 frames a second, late on the clock, with a hull and its trail ploughing through
    const r = await page.evaluate(async () => {
      const { CloudFloor } = await import('./art/cloud-floor.js'), SKY = window.__clouds.SKY, keep = SKY.uTime.value;
      const fl = new CloudFloor({ radius: 60 }), sites = fl.sites(46, 46), list = [], prev = new Map(), seen = new Set();
      let size = 0, move = 0, born = 0, changes = 0, lastLen = -1, noSlot = 0;
      for (let f = 0; f < 900; f++) {
        const t = 600 + f / 60; SKY.uTime.value = t;
        for (let i = 0; i < 6; i++) { const a = (t - i * 0.55) * 0.34; fl.stir(i, Math.sin(a) * 9, Math.sin(a * 2) * 4.8, 4.4 * (1 + 0.05 * i), Math.pow(1 - i / 6, 0.6)); }
        fl.puffs(sites, list);
        if (f && list.length !== lastLen) changes++; lastLen = list.length;
        const now = new Map();
        for (const b of list) { if (!Number.isInteger(b[6]) || now.has(b[6])) noSlot++; now.set(b[6], b.slice()); seen.add(b[6]); }
        if (f) for (const [slot, b] of now) {
          const p = prev.get(slot), full = sites[slot].r * 1.45;
          if (!p) { born = Math.max(born, b[3] / full); continue; }
          size = Math.max(size, Math.abs(b[3] - p[3]) / full); move = Math.max(move, Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]));
        }
        prev.clear(); for (const [k, v] of now) prev.set(k, v);
      }
      SKY.uTime.value = keep; fl.dispose();
      return { size, move, born, changes, noSlot, seen: seen.size, sites: sites.length };
    });
    assert.ok(r.changes > 50 && r.seen > 40 && r.seen < r.sites, `puffs came and went: ${JSON.stringify(r)}`);
    assert.equal(r.noSlot, 0, 'every puff says which place it is, and no two say the same');
    assert.ok(r.size < 0.08, `no puff changes size by more than 8% of its full size in a frame: ${r.size}`);
    assert.ok(r.move < 0.08, `no puff moves more than 0.08 in a frame: ${r.move}`);
    assert.ok(r.born < 0.2, `puffs come up small: ${r.born}`);
    // the sea's wake: its points slide behind the ship, and none changes strength or size from frame to frame
    const wake = await page.evaluate(async () => {
      const L = window.__clouds, v = L.views.spheres, out = [];
      for (const t of [14, 14.31, 14.62]) { L.SKY.uTime.value = t; v.update(t, null); out.push({ k: [...L.SKY.uPushK.value], r: L.SKY.uPush.value.map(p => p.w), x: L.SKY.uPush.value.map(p => p.x) }); }
      return out;
    });
    assert.deepEqual(wake[1].k, wake[0].k); assert.deepEqual(wake[2].r, wake[0].r);
    for (let i = 1; i < 6; i++) assert.ok(Math.abs(wake[1].x[i] - wake[0].x[i]) < 1.5 && wake[1].x[i] !== wake[0].x[i], `wake point ${i} slides: ${wake[0].x[i]} to ${wake[1].x[i]}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('cloud lab: all ten side by side', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'clouds.html?compare&still&t=3&lines=480');
  try {
    await page.waitForFunction(() => window.__clouds?.ready && Object.keys(window.__clouds.views).length === 10, null, { timeout: 120000 });
    const s = await stats(page);
    assert.ok(s.calls > 160 && s.calls < 290, `ten views: ${s.calls} draw calls`);
    assert.equal(await page.evaluate(() => document.querySelectorAll('.tag').length), 10);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: Soft and Fluffy draw through the cloud layer, Fuzzy straight into the scene', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html?clouds=soft');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: 90000 });
    const names = await page.evaluate(() => [...document.querySelectorAll('#clouds button')].map(b => b.dataset.k));
    assert.deepEqual(names, ['spheres', 'faceted', 'soft', 'fluffy', 'fuzzy']);
    const layer = () => page.evaluate(() => { let quad = null, onLayer = 0, clouds = 0; window.__dream.world.root.parent.traverse(o => { if (o.isMesh && o.material.uniforms?.tCol) quad = o; if (o.isMesh && o.geometry.getAttribute?.('iBlob')) { clouds++; if (o.layers.mask === 4) onLayer++; } }); return { quad: quad && quad.visible, clouds, onLayer }; });
    const soft = await layer();
    assert.ok(soft.quad && soft.clouds > 10 && soft.onLayer === soft.clouds, JSON.stringify(soft));
    // fuzzy: shell skins over a solid ball, two meshes a cloud, in the scene itself (the layer's quad is hidden)
    // (the software renderer on CI draws these at under a frame a second, and the page reports every 15 frames)
    await page.evaluate(() => { window.__dream.setClouds('fuzzy'); window.__dream.stats = null; });
    await page.waitForFunction(() => window.__dream.stats, null, { timeout: 120000 });
    const fuzzy = await layer();
    assert.ok(!fuzzy.quad && fuzzy.onLayer === 0 && fuzzy.clouds === soft.clouds * 2, JSON.stringify(fuzzy));
    await page.evaluate(() => window.__dream.setClouds('spheres'));
    await page.waitForFunction(() => { let q = null; window.__dream.world.root.parent.traverse(o => { if (o.isMesh && o.material.uniforms?.tCol) q = o; }); return q && !q.visible; }, null, { timeout: 30000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
