// The asset viewer (src/viewer.html): it shows every model the game draws, every asset and variant builds without
// errors, the list folds and filters, and on a phone the list is a sheet and the controls one row.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openPage } from './harness.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
// art modules that are helpers, not models
const NOT_MODELS = ['batch.js', 'ink-lod.js', 'ink-edge.js', 'paper.js', 'clay.js', 'claymesh.js', 'clay-spirit.js', 'halos.js', 'strips.js',
  'cloud-kit.js', 'clouds.js', 'cloud-floor.js', 'dream-sky.js'];   // helpers, not models (the cloud material has its own page, src/clouds.html)

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('viewer: every art module has a page in the asset viewer', async () => {
  const html = await readFile(join(SRC, 'viewer.html'), 'utf8');
  const missing = (await readdir(join(SRC, 'art'))).filter(f => f.endsWith('.js') && !NOT_MODELS.includes(f) && !html.includes(`'./art/${f}'`));
  assert.deepEqual(missing, [], 'add these models to ASSETS in src/viewer.html');
});

test('viewer: every asset, variant and line-up builds without errors', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html');
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    const all = await page.evaluate(() => window.__viewer.assets.filter(a => !a.play).map(a => ({ id: a.id, vs: (a.variants || []).map(v => v.id) })));
    assert.ok(all.length >= 30, `${all.length} assets`);
    for (const a of all) {
      for (const v of a.vs.length ? [...a.vs, '*'] : [null]) {
        await page.evaluate(([id, v]) => { const w = window.__viewer; if (v === '*') document.getElementById('vAll').click(); else w.select(v ? id + '/' + v : id); }, [a.id, v]);
        await page.waitForTimeout(60);
        const s = await page.evaluate(() => ({ stats: document.getElementById('iStats').textContent, r: window.__viewer.fitR }));
        assert.match(s.stats, /[1-9]\d* (faces|lines)|^\d+ patrons/, `${a.id}/${v} draws something (${s.stats})`);
        assert.ok(Number.isFinite(s.r), `${a.id}/${v} has a size`);
        assert.deepEqual(errors, [], `${a.id}/${v}`);
      }
    }
  } finally { await close(); }
});

test('viewer: the list folds, finds and opens variants', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#patron/drifter');
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    const items = () => page.evaluate(() => [...document.querySelectorAll('#list .item')].map(b => b.dataset.id));
    assert.ok((await items()).includes('patron'));
    // the open asset lists its variants; picking one shows it
    await page.locator('#list .vars button', { hasText: 'Hopper' }).click();
    assert.equal(await page.evaluate(() => window.__viewer.V.pkind), 'hopper');
    assert.equal(await page.evaluate(() => location.hash), '#patron/hopper');
    // find: a word from a variant brings its asset up with that variant to tap
    await page.fill('#find', 'thornback');
    assert.deepEqual(await items(), ['boss']);
    await page.locator('#list .vars button', { hasText: 'Thornback' }).click();
    assert.equal(await page.evaluate(() => location.hash), '#boss/thornback');
    await page.fill('#find', '');
    // a group folds shut and opens again
    const spirits = page.locator('#list .gh', { hasText: 'Spirits' });
    await spirits.click(); assert.equal(await spirits.getAttribute('aria-expanded'), 'false');
    await spirits.click(); assert.equal(await spirits.getAttribute('aria-expanded'), 'true');
    // the list can be put away and brought back
    await page.click('#sideClose'); assert.ok(await page.evaluate(() => document.body.classList.contains('sideOff')));
    await page.click('#sideOpen'); assert.ok(!(await page.evaluate(() => document.body.classList.contains('sideOff'))));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('viewer on a phone: the list is a sheet, the controls one row', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#tower/sprinkler', { width: 390, height: 844 });
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    assert.ok(await page.evaluate(() => document.body.classList.contains('sideOff')), 'list starts put away');
    const ctl = await page.evaluate(() => { const r = document.getElementById('ctl').getBoundingClientRect(); return { h: r.height, w: r.width }; });
    assert.ok(ctl.h < 70 && ctl.w <= 390, `controls are one row (${ctl.h} tall)`);
    const info = await page.evaluate(() => document.getElementById('info').getBoundingClientRect().height);
    assert.ok(info < 60, `info is a title strip (${info} tall)`);
    await page.click('#sideOpen');
    await page.locator('#list .item', { hasText: 'Bramble maze' }).click();
    assert.equal(await page.evaluate(() => location.hash), '#maze');
    assert.ok(await page.evaluate(() => document.body.classList.contains('sideOff')), 'picking closes the sheet');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
