// Every published page boots without errors, from src/ and from the built artifact folders in dist/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { build } from '../../scripts/build-artifacts.mjs';

let browser;
before(async () => { browser = await openBrowser(); await build([]); });
after(() => browser?.close());

const PAGES = [['prototype', 'index.html', () => !!window.__game], ['viewer', 'viewer.html', () => !!window.__viewer], ['diorama', 'diorama.html', () => !!document.querySelector('canvas')], ['sfx', 'sfx.html', () => !!window.__sfx],
  ['spirit', 'spirit.html', () => !!window.__maker]];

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
test('on Safari, two-finger touch moves are cancelled on every page', async () => {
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
