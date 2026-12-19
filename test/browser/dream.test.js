// The dream diorama (dream.html): the dreamworld style test draws every toy cheaply, the airship sails through the
// cloud ground and pushes the puffs aside, and the sky, cloud and effect switches work.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

// the page publishes its numbers every 15 frames: clear them and wait for a fresh set. CI has no graphics chip, and
// its software renderer draws the default fuzzy clouds (cut-out skins on every ball) at under a frame a second, so
// 15 frames can take most of a minute there.
const SLOW = 90000;
const stats = async (page) => { await page.evaluate(() => { window.__dream.stats = null; }); return (await page.waitForFunction(() => window.__dream.stats, null, { timeout: SLOW })).jsonValue(); };

test('dream diorama: every toy is there, in a few dozen draw calls', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html');
  try {
    // the default clouds are fuzzy (lean shells): two draw calls a cloud, and skins on top of every ball
    const s = await (await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: SLOW })).jsonValue();
    assert.ok(s.calls > 10 && s.calls <= 52, `${s.calls} draw calls`);
    assert.ok(s.tris < 360000, `${s.tris} triangles`);
    await page.evaluate(() => { __dream.setClouds('spheres'); __dream.stats = null; });
    const plain = await stats(page);
    assert.ok(plain.calls <= 45 && plain.tris < 220000, `plain spheres: ${plain.calls} draw calls, ${plain.tris} triangles`);
    const parts = await page.evaluate(() => Object.keys(__dream.world.parts));
    for (const name of ['island', 'skyworld', 'elf', 'potions', 'patron', 'bot', 'airship']) assert.ok(parts.includes(name), `has ${name}`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: the airship sails off its dock and parts the cloud ground; moored it stays put', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html?sail=0');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: SLOW });
    const dock = await page.evaluate(() => __dream.world.parts.airship.position.toArray());
    // even moored, the saucer sits in the cloud and holds the puffs off
    assert.ok(await page.evaluate(() => __dream.world.parts.skyworld.userData.wake()) > 0.3, 'puffs pushed aside at the dock');
    await page.waitForTimeout(1500);
    const still = await page.evaluate(() => __dream.world.parts.airship.position.toArray());
    assert.ok(Math.hypot(still[0] - dock[0], still[2] - dock[2]) < 0.05, 'moored: stays at the dock');
    // CI's software GPU draws a few frames a second (dt is capped, so the sim crawls): rather than wait for the ship to
    // speed up and sail off, set it partway round its loop at full speed and let a few frames run
    await page.evaluate(() => { __dream.setSail(true); const s = __dream.world.parts.airship.userData.sail; s.a -= 0.5; s.v = 1.5; });
    await stats(page);
    const at = await page.evaluate(() => __dream.world.parts.airship.position.toArray());
    assert.ok(Math.hypot(at[0] - dock[0], at[2] - dock[2]) > 2, 'sailing: off round its loop');
    assert.ok(await page.evaluate(() => __dream.world.parts.skyworld.userData.wake()) > 0.8, 'the hull shoves puffs out of its way');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('dream diorama: sky moods, cloud methods, facets and focus all switch', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'dream.html');
  try {
    await page.waitForFunction(() => window.__dream?.ready && window.__dream.stats, null, { timeout: SLOW });
    await page.click('#skies button[data-k=dusk]');
    await page.click('#clouds button[data-k=faceted]');
    assert.equal(await page.evaluate(() => __dream.world.parts.patron.children[0].children[0].userData.obj.geometry.parameters.detail), 0, 'faceted clouds rebuilt');
    await page.evaluate(() => __dream.setFx('facets', true));
    await page.click('#chips button[data-k=elf]');
    assert.ok(Math.abs(await page.evaluate(() => __dream.goal.dist) - 5.2) < 0.01, 'the camera heads for the elf');
    await stats(page);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
