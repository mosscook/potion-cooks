// Every published page boots without errors, from src/ and from the built artifact folders in dist/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { build } from '../../scripts/build-artifacts.mjs';

let browser;
before(async () => { browser = await openBrowser(); await build([]); });
after(() => browser?.close());

const PAGES = [['prototype', 'index.html', () => !!window.__game], ['viewer', 'viewer.html', () => !!window.__viewer], ['diorama', 'diorama.html', () => !!document.querySelector('canvas')], ['sfx', 'sfx.html', () => !!window.__sfx],
  ['spirit', 'spirit.html', () => !!window.__maker], ['styles', 'styles.html', () => !!window.__lab?.ready],
  ['dream', 'dream.html', () => !!window.__dream?.ready], ['clouds', 'clouds.html', () => !!window.__clouds?.ready]];

// iPad: no page pinch-zoom or double-tap zoom. Safari ignores user-scalable=no, so each page cancels
// Safari's pinch gesture events itself; touch-action stops the rest (none on the page, manipulation on taps).
function zoomGuards() {
  const g = new Event('gesturestart', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(g);
  const b = document.querySelector('button');
  return {
    viewport: /user-scalable=no/.test(document.querySelector('meta[name=viewport]').content),
    gesture: g.defaultPrevented, page: getComputedStyle(document.body).touchAction,
    button: b && getComputedStyle(b).touchAction,
  };
}

for (const [name, file, ready] of PAGES) {
  for (const [root, path] of [['src', file], [`dist/${name}`, 'index.html']]) {
    test(`${name} boots from ${root}/`, async () => {
      const { page, errors, close } = await openPage(browser, root, path);
      try {
        await page.waitForFunction(ready, null, { timeout: 20000 });
        await page.waitForTimeout(1500);
        assert.deepEqual(errors, []);
        assert.deepEqual(await page.evaluate(zoomGuards), { viewport: true, gesture: true, page: 'none', button: 'manipulation' });
      } finally { await close(); }
    });
  }
}

// Safari (pretended here by defining GestureEvent): two thumbs on two controls must not pinch the page, so
// multi-touch moves are cancelled; one finger still drags. Chromium keeps them (the Beast test covers that).
test('on Safari, two-finger moves and double taps on controls are cancelled on every page', async () => {
  for (const [, file, ready] of PAGES) {
    const { page, errors, close } = await openPage(browser, 'src', file, { init: () => { window.GestureEvent = class extends UIEvent {}; } });
    try {
      await page.waitForFunction(ready, null, { timeout: 20000 });
      const got = await page.evaluate(() => {
        const move = n => {
          const touches = Array.from({ length: n }, (_, i) => new Touch({ identifier: i, target: document.body, clientX: 100 + 300 * i, clientY: 300 }));
          const e = new TouchEvent('touchmove', { touches, bubbles: true, cancelable: true });
          document.body.dispatchEvent(e);
          return e.defaultPrevented;
        };
        return { two: move(2), one: move(1), unzoom: typeof window.__unzoom === 'function' && window.__unzoom() === false };
      });
      assert.deepEqual(got, { two: true, one: false, unzoom: true }, file);
      // Safari double-tap zooms on touch-action: none controls (the Waiter's stick and buttons): the second tap's
      // touchend is cancelled there and clicked by hand; other elements (touch-action: manipulation) are left alone
      const taps = await page.evaluate(async () => {
        const mk = css => { const d = document.body.appendChild(document.createElement('div')); d.style.cssText = 'position:fixed;left:0;top:0;width:40px;height:40px;' + css;
          const inner = d.appendChild(document.createElement('span')); d.clicks = 0; d.addEventListener('click', () => d.clicks++); return [d, inner]; };
        const tap = el => { const t = new Touch({ identifier: 9, target: el, clientX: 10, clientY: 10 });
          const e = new TouchEvent('touchend', { touches: [], changedTouches: [t], bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
        const [plain, plainIn] = mk(''), [ctl, ctlIn] = mk('touch-action:none');
        const r = { plain: [tap(plainIn), tap(plainIn)] };
        await new Promise(res => setTimeout(res, 600));
        r.control = [tap(ctlIn), tap(ctlIn)]; r.clicks = ctl.clicks;
        plain.remove(); ctl.remove(); return r;
      });
      assert.deepEqual(taps, { plain: [false, false], control: [false, true], clicks: 1 }, file);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

// potioncooks.com/ is the diorama in landing mode (the Worker marks the page; ?landing does the same locally)
test('diorama landing mode shows no options', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'diorama.html?landing');
  try {
    await page.waitForFunction(() => !!window.__dio, null, { timeout: 20000 });
    await page.waitForTimeout(500);
    const got = await page.evaluate(() => ({
      landing: window.__dio.LANDING, preset: window.__dio.S.preset, orbit: window.__dio.S.orbit, title: document.title,
      shown: ['panel', 'top', 'cams', 'show'].filter(id => { const el = document.getElementById(id); return el && el.offsetParent !== null; }),
      saved: localStorage.getItem('spiritCafeDiorama.v1'),
    }));
    assert.deepEqual(got, { landing: true, preset: 'moss01', orbit: 1, title: 'Potion Cooks', shown: [], saved: null });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the landing never flashes the dev page: before the scene's module has run (readyState 'interactive' comes before any
// module script runs) the panels, title and loading text are already hidden and the canvas is see-through; the canvas
// fades in once a frame is drawn. A Learn link to the guidebook sits top right.
test('diorama landing hides the dev UI from the first paint, fades in, and links to Learn', async () => {
  const early = () => document.addEventListener('readystatechange', () => {
    if (document.readyState !== 'interactive' || window.__early) return;
    const disp = id => getComputedStyle(document.getElementById(id)).display;
    window.__early = { title: document.title, shown: ['panel', 'top', 'cams', 'show', 'loading'].filter(id => disp(id) !== 'none'),
      canvas: getComputedStyle(document.getElementById('c')).opacity, dio: !!window.__dio };
  });
  const { page, errors, close } = await openPage(browser, 'src', 'diorama.html?landing', { width: 1180, height: 820, init: early });
  try {
    assert.deepEqual(await page.evaluate(() => window.__early), { title: 'Potion Cooks', shown: [], canvas: '0', dio: false });
    await page.waitForFunction(() => document.documentElement.classList.contains('drawn'), null, { timeout: 20000 });
    // the fade and the button's entrance (slow CI runners draw few frames, so wait on the styles, not the clock)
    await page.waitForFunction(() => getComputedStyle(document.getElementById('c')).opacity === '1' && getComputedStyle(document.getElementById('learn')).opacity === '1', null, { timeout: 20000 });
    const got = await page.evaluate(() => {
      const a = document.getElementById('learn'), r = a.getBoundingClientRect();
      return { canvas: getComputedStyle(document.getElementById('c')).opacity, href: new URL(a.href).pathname, label: a.getAttribute('aria-label'),
        shown: getComputedStyle(a).display !== 'none' && getComputedStyle(a).opacity === '1', topRight: r.right > innerWidth - 40 && r.top < 40, size: r.width >= 44 && r.height >= 44 };
    });
    assert.deepEqual(got, { canvas: '1', href: '/learn/', label: 'Learn', shown: true, topRight: true, size: true });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the landing's logo sits at the bottom centre (its own see-through layer) with a Play link to the game under it
test('diorama landing shows the logo and a Play link to /play', async () => {
  for (const [w, h, layout] of [[1180, 820, 'row'], [820, 1180, 'stack']]) {
    const { page, errors, close } = await openPage(browser, 'src', 'diorama.html?landing', { width: w, height: h });
    try {
      // let every letter pop in (slow CI runners draw few frames, so wait on the logo, not the clock)
      await page.waitForFunction(() => window.__dio?.LOGO?.logo.settled, null, { timeout: 20000 });
      const got = await page.evaluate(() => {
        const { LOGO, renderer } = window.__dio, rt = LOGO.rt, px = new Uint8Array(rt.width * rt.height * 4);
        renderer.readRenderTargetPixels(rt, 0, 0, rt.width, rt.height, px);
        // where the logo drew: covered pixels, and their bounding box as a fraction of the screen (y from the bottom)
        let n = 0, x0 = 1, x1 = 0, y1 = 0;
        for (let y = 0; y < rt.height; y++) for (let x = 0; x < rt.width; x++) if (px[(y * rt.width + x) * 4 + 3] > 128) { n++; x0 = Math.min(x0, x / rt.width); x1 = Math.max(x1, x / rt.width); y1 = Math.max(y1, y / rt.height); }
        const play = document.getElementById('play'), r = play.getBoundingClientRect();
        return { layout: LOGO.layout, covered: n / (rt.width * rt.height), centre: (x0 + x1) / 2, top: y1,
          play: { href: new URL(play.href).pathname, shown: getComputedStyle(play).display !== 'none', centre: (r.left + r.right) / 2 / innerWidth, bottom: r.bottom / innerHeight } };
      });
      assert.equal(got.layout, layout);
      assert.ok(got.covered > 0.01 && got.covered < 0.2, `logo covers ${got.covered}`);
      assert.ok(Math.abs(got.centre - 0.5) < 0.05 && got.top < 0.5, `logo at centre ${got.centre}, top ${got.top}`);
      assert.deepEqual({ ...got.play, centre: Math.round(got.play.centre * 100) / 100 }, { href: '/play/', shown: true, centre: 0.5, bottom: got.play.bottom });
      assert.ok(got.play.bottom > 0.95);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

// the plain diorama (not the landing) has no logo layer, Play or Learn link, and keeps its panels
test('diorama without landing has no logo, Play or Learn link', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'diorama.html');
  try {
    await page.waitForFunction(() => !!window.__dio, null, { timeout: 20000 });
    assert.deepEqual(await page.evaluate(() => ({ logo: window.__dio.LOGO, play: getComputedStyle(document.getElementById('play')).display !== 'none',
      learn: getComputedStyle(document.getElementById('learn')).display !== 'none', panel: getComputedStyle(document.getElementById('panel')).display !== 'none' })),
      { logo: null, play: false, learn: false, panel: true });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the asset viewer shows the logo in each layout
test('viewer shows the Potion Cooks logo in every layout', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#logo/row');
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    const names = [];
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(300); names.push(await page.evaluate(() => document.getElementById('iName').textContent)); await page.evaluate(() => window.__viewer.cycle(1)); }
    assert.deepEqual(names, ['Logo · Row', 'Logo · Stacked', 'Logo · Emblem', 'Logo · Title']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the diorama shows the game's latest models: patron types in the line and in the grass, and the Plain spirits knob
test('diorama draws the line and the lurkers as the game patron types', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'diorama.html');
  try {
    await page.waitForFunction(() => !!window.__dio, null, { timeout: 20000 });
    const kinds = () => window.__dio.slots.filter(s => s.pkind).map(s => s.impl.root.name);
    const got = await page.evaluate(kinds);
    assert.equal(got.length, 24);
    assert.ok(got.every(n => n.startsWith('patron:')), got.join());
    assert.ok(new Set(got).size >= 6);
    await page.evaluate(() => window.__dio.setKnob('patrons', 'plain'));
    assert.ok((await page.evaluate(kinds)).every(n => !n.startsWith('patron:')));
    await page.waitForTimeout(300);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// iPad zoom reports: the 3D view is sized from the canvas's own box (not innerWidth/innerHeight, which Safari can
// report differently), so its picture is never stretched or cropped; ?perf shows the sizes and page zoom on the device
test('the game sizes its 3D view from the canvas box, and ?perf shows the view sizes', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo&perf');
  try {
    await page.waitForFunction(() => !!window.__game && /zoom 1\.00/.test(document.getElementById('perfHud')?.textContent || ''), null, { timeout: 20000 });
    await page.evaluate(() => { document.getElementById('c').style.height = '600px'; });   // the canvas no longer fills the window
    await page.waitForFunction(() => { const c = document.getElementById('c'), pr = __game.renderer.getPixelRatio(); return c.height === Math.round(600 * pr); }, null, { timeout: 5000 });
    const got = await page.evaluate(() => { const c = document.getElementById('c'), pr = __game.renderer.getPixelRatio(); return { w: c.width / pr, h: c.height / pr, rt: __game.renderHeight }; });
    assert.deepEqual(got, { w: 1180, h: 600, rt: 480 });   // the paper look draws at most 480 px tall
    await page.waitForFunction(() => /canvas 1180x600 buf \d+x\d+ 3D 1180x600/.test(document.getElementById('perfHud').textContent), null, { timeout: 5000 });   // it updates twice a second
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
