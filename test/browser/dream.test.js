// The dream diorama (dream.html): the dreamworld style test draws every toy cheaply, the airship sails through the
// cloud ground and pushes the puffs aside, and the sky, cloud and effect switches work.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// the page publishes its numbers every 15 frames: clear them and wait for a fresh set (slow runners draw few frames a second)
const stats = async (page) => { await page.evaluate(() => { window.__dream.stats = null; }); return (await page.waitForFunction(() => window.__dream.stats, null, { timeout: 20000 })).jsonValue(); };

test('dream diorama: every toy is there, in a few dozen draw calls', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: 30000 });
    const s = await stats(page);
    assert.ok(s.calls > 10 && s.calls <= 45, `${s.calls} draw calls`);
    assert.ok(s.tris < 220000, `${s.tris} triangles`);
    const parts = await page.evaluate(() => Object.keys(__dream.world.parts));
    for (const name of ['island', 'skyworld', 'elf', 'potions', 'patron', 'bot', 'airship']) assert.ok(parts.includes(name), `has ${name}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: the airship sails off its dock and parts the cloud ground; moored it stays put', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html?sail=0');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: 30000 });
    const dock = await page.evaluate(() => __dream.world.parts.airship.position.toArray());
    // even moored, the saucer sits in the cloud and holds the puffs off
    assert.ok(await page.evaluate(() => __dream.world.parts.skyworld.userData.wake()) > 0.3, 'puffs pushed aside at the dock');
    await page.waitForTimeout(1500);
    const still = await page.evaluate(() => __dream.world.parts.airship.position.toArray());
    assert.ok(Math.hypot(still[0] - dock[0], still[2] - dock[2]) < 0.05, 'moored: stays at the dock');
    await page.evaluate(() => __dream.setSail(true));
    await page.waitForFunction((d) => { const p = __dream.world.parts.airship.position; return Math.hypot(p.x - d[0], p.z - d[2]) > 2; }, dock, { timeout: 30000 });
    assert.ok(await page.evaluate(() => __dream.world.parts.skyworld.userData.wake()) > 0.8, 'the hull shoves puffs out of its way');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: sky moods, cloud methods, facets and focus all switch', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: 30000 });
    await page.click('#skies button[data-k=dusk]');
    await page.click('#clouds button[data-k=faceted]');
    assert.equal(await page.evaluate(() => __dream.world.parts.patron.children[0].children[0].userData.obj.geometry.parameters.detail), 0, 'faceted clouds rebuilt');
    await page.evaluate(() => __dream.setFx('facets', true));
    await page.click('#chips button[data-k=elf]');
    await page.waitForFunction(() => Math.abs(window.__dream.cam.dist - 5.2) < 0.4, null, { timeout: 15000 });
    await stats(page);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
