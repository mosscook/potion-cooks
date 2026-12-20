// Every published page boots without errors, from src/ and from the built artifact folders in dist/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { build } from '../../scripts/build-artifacts.mjs';

let browser;
before(async () => { browser = await openBrowser(); await build([]); });
after(() => browser?.close());

const PAGES = [['prototype', 'index.html', () => !!window.__game], ['viewer', 'viewer.html', () => !!window.__viewer], ['diorama', 'diorama.html', () => !!document.querySelector('canvas')], ['sfx', 'sfx.html', () => !!window.__sfx],
  ['spirit', 'spirit.html', () => !!window.__maker], ['styles', 'styles.html', () => !!window.__lab?.ready]];

// iPad: no page pinch-zoom or double-tap zoom. Safari ignores user-scalable=no, so every page loads the zoom guard
// (src/zoom-guard.js, tested further down); touch-action is what stops it elsewhere (none on the page, manipulation on taps).
function zoomGuards() {
  const g = new Event('gesturestart', { bubbles: true, cancelable: true });
  document.body.dispatchEvent(g);
  const b = document.querySelector('button'), guard = document.querySelector('head script[src="./zoom-guard.js"]'), style = document.querySelector('style,link[rel=stylesheet]');
  return {
    viewport: /user-scalable=no/.test(document.querySelector('meta[name=viewport]').content),
    gesture: g.defaultPrevented, page: getComputedStyle(document.body).touchAction,
    button: b && getComputedStyle(b).touchAction,
    // one shared guard (src/zoom-guard.js), a plain script ahead of the page's styles so it runs before the first paint;
    // where there is no GestureEvent (Chromium) it only keeps its log: the cancelling is Safari's
    shared: !!guard && !guard.async && !guard.defer && guard.type !== 'module' && !!(guard.compareDocumentPosition(style) & Node.DOCUMENT_POSITION_FOLLOWING),
    log: typeof window.__zoom?.text === 'function' && window.__zoom.safari === !!window.GestureEvent && window.__zoom.reports.length === 0,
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
        assert.deepEqual(await page.evaluate(zoomGuards), { viewport: true, gesture: true, page: 'none', button: 'manipulation', shared: true, log: true });
      } finally { await close(); }
    });
  }
}

// ---------------------------------------------------------------- the zoom guard (src/zoom-guard.js)
// What these can and cannot show. Only an iPad runs WebKit's gesture recognizers, and Chromium does not zoom these pages
// whatever the guard does (it honours touch-action). So Safari is pretended by defining GestureEvent, which switches the
// guard's cancelling on, and the tests prove what the guard does with each touch: which events it cancels, that a tap it
// cancelled is clicked exactly once, that fields and scrolling are left alone, that a zoomed page stands the guard down
// and is logged. They cannot prove that Safari then keeps the page at 1: that takes the iPad (and the Zoom log).
const pretendSafari = () => { window.GestureEvent = class extends UIEvent {}; };

// made-up touch events: Chromium keeps them (the Beast test covers real two-thumb drags there)
test('on Safari the guard cancels control touches, second taps and multi-touch on every page, and clicks cancelled taps once', async () => {
  for (const [, file, ready] of PAGES) {
    const { page, errors, close } = await openPage(browser, 'src', file, { init: pretendSafari });
    try {
      await page.waitForFunction(ready, null, { timeout: 20000 });
      const got = await page.evaluate(async () => {
        const wait = () => new Promise(res => setTimeout(res, 800));   // longer than the guard's second-tap window
        const mk = (left, css = '', tag = 'div') => { const d = document.body.appendChild(document.createElement(tag));
          d.style.cssText = `position:fixed;left:${left}px;top:10px;width:60px;height:60px;z-index:99999;${css}`; d.x = left + 30;
          d.clicks = []; d.addEventListener('click', e => d.clicks.push(e.detail)); return d; };
        const T = (el, id, x) => new Touch({ identifier: id, target: el, clientX: x, clientY: 40 });
        const fire = (type, el, changed, touches) => { const e = new TouchEvent(type, { touches, targetTouches: touches, changedTouches: changed, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; };
        const tap = (el, slide = 0) => [fire('touchstart', el, [T(el, 1, el.x)], [T(el, 1, el.x)]), fire('touchend', el, [T(el, 1, el.x + slide)], [])];
        const r = {};
        // two fingers moving are cancelled, one finger on the page is not (a panel has to scroll)
        const move = n => { const ts = Array.from({ length: n }, (_, i) => T(document.body, i, 100 + 300 * i)); return fire('touchmove', document.body, ts, ts); };
        r.move = [move(2)]; fire('touchend', document.body, [T(document.body, 0, 100), T(document.body, 1, 400)], []); r.move.push(move(1)); r.unzoom = window.__unzoom() === false;
        // a click button (touch-action: manipulation): the first tap is the browser's, a second one right after is cancelled
        // at its touchend and clicked here, as a real tap (detail 1); one that slid away is not a tap
        const plain = mk(10); await wait();
        r.plain = [tap(plain), tap(plain), tap(plain, 90), plain.clicks];
        // a game control (touch-action: none): cancelled from the touchstart, every tap, and clicked here
        const ctl = mk(110, 'touch-action:none'), inner = ctl.appendChild(document.createElement('span')); inner.style.cssText = 'display:block;height:100%'; inner.x = ctl.x; await wait();
        r.control = [tap(inner), tap(inner), ctl.clicks];
        // but not a panel that scrolls inside a control: the scroll is the browser's (only a second tap there is cancelled)
        const pane = ctl.appendChild(document.createElement('div')); pane.style.cssText = 'position:absolute;inset:0;overflow-y:auto;touch-action:pan-y'; pane.x = ctl.x; await wait();
        r.pane = [tap(pane), tap(pane)]; pane.remove(); ctl.clicks.length = 2;
        // a disabled button (what Safari zooms on: it takes no click): the second tap is cancelled, and nothing is clicked
        const off = mk(210, '', 'button'); off.disabled = true; await wait();
        r.disabled = [tap(off), tap(off), off.clicks];
        // a text field is the browser's: focus, the keyboard, double tap to pick a word
        const field = mk(310, '', 'input'); await wait();
        r.field = [tap(field), tap(field)];
        // two thumbs on two click buttons: the second touchstart is cancelled (no pinch), which fails both taps, so both are clicked here
        const a = mk(410), b = mk(510); await wait();
        r.two = [fire('touchstart', a, [T(a, 1, a.x)], [T(a, 1, a.x)]), fire('touchstart', b, [T(b, 2, b.x)], [T(a, 1, a.x), T(b, 2, b.x)]),
          fire('touchend', a, [T(a, 1, a.x)], [T(b, 2, b.x)]), fire('touchend', b, [T(b, 2, b.x)], []), a.clicks, b.clicks];
        // as the browser's click: a control redrawn under the finger is still clicked; one that closes under it does not pass the click on to what it covered
        const under = mk(610), redrawn = mk(710, 'touch-action:none'), closes = mk(610, 'touch-action:none'); redrawn.innerHTML = '<b style="display:block;height:100%"></b>'; await wait();
        const press = (el, from, then) => { const s = fire('touchstart', from, [T(from, 1, el.x)], [T(from, 1, el.x)]); then(); return [s, fire('touchend', from, [T(from, 1, el.x)], [])]; };
        r.gone = [press(redrawn, redrawn.firstChild, () => { redrawn.innerHTML = '<b style="display:block;height:100%"></b>'; }), redrawn.clicks, press(closes, closes, () => { closes.hidden = true; }), closes.clicks, under.clicks];
        for (const el of [under, redrawn, closes]) el.remove();
        r.log = window.__zoom.safari && window.__zoom.log.some(l => l.e === 'start' && /touch-action|none|manipulation/.test(l.ta)) && window.__zoom.log.some(l => /clicked by hand/.test(l.did));
        r.saved = window.__zoom.reports.length;
        for (const el of [plain, ctl, off, field, a, b]) el.remove();
        return r;
      });
      assert.deepEqual(got, { move: [true, false], unzoom: true,
        plain: [[false, false], [false, true], [false, false], [1]],
        control: [[true, true], [true, true], [1, 1]], pane: [[false, false], [false, true]],
        disabled: [[false, false], [false, true], []],
        field: [[false, false], [false, false]],
        two: [false, true, true, true, [1], [1]], gone: [[true, true], [1], [true, true], [], []],
        log: true, saved: 0 }, file);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

// a zoom can't be made in Chromium, so the page's scale is pretended too
test('a zoomed page stands the guard down so it can be pinched out, retries the viewport, and is logged on every page', async () => {
  const init = () => {
    window.GestureEvent = class extends UIEvent {};
    let s = 1; Object.defineProperty(window.visualViewport, 'scale', { get: () => s, configurable: true });
    window.__scale = v => { s = v; window.visualViewport.dispatchEvent(new Event('resize')); };
    window.__metas = []; window.__zooms = 0; addEventListener('pagezoom', () => window.__zooms++);
    document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => window.__metas.push(document.querySelector('meta[name=viewport]').content))
      .observe(document.querySelector('meta[name=viewport]'), { attributes: true }));
  };
  for (const [, file, ready] of PAGES) {
    const { page, errors, close } = await openPage(browser, 'src', file, { init });
    try {
      await page.waitForFunction(ready, null, { timeout: 20000 });
      const base = await page.$eval('meta[name=viewport]', m => m.content);
      const touch = () => page.evaluate(() => {
        const c = document.querySelector('canvas'), T = (id, x) => new Touch({ identifier: id, target: c, clientX: x, clientY: 300 });
        const fire = (type, changed, touches) => { const e = new TouchEvent(type, { touches, targetTouches: touches, changedTouches: changed, bubbles: true, cancelable: true }); c.dispatchEvent(e); return e.defaultPrevented; };
        const r = [fire('touchstart', [T(1, 300)], [T(1, 300)]), fire('touchstart', [T(2, 600)], [T(1, 300), T(2, 600)]), fire('touchmove', [T(1, 320), T(2, 580)], [T(1, 320), T(2, 580)])];
        fire('touchend', [T(1, 500), T(2, 400)], []); return r;
      });
      // at 1: two fingers on the canvas (a control everywhere but the sound page) are cancelled from the first touchstart
      assert.deepEqual(await touch(), file === 'sfx.html' ? [false, true, true] : [true, true, true], file);
      // zoomed (a double tap's 1.6): logged, the guard stands aside and touch-action lets a pinch through
      await page.evaluate(() => window.__scale(1.6));
      assert.deepEqual(await touch(), [false, false, false], file);
      assert.deepEqual(await page.evaluate(() => {   // nor is a second tap cancelled: on a zoomed page Safari's double tap zooms back out
        const d = document.body.appendChild(document.createElement('div')); d.style.cssText = 'position:fixed;left:10px;top:10px;width:60px;height:60px;z-index:99999';
        const T = () => new Touch({ identifier: 1, target: d, clientX: 40, clientY: 40 }), fire = (type, touches) => { const e = new TouchEvent(type, { touches, targetTouches: touches, changedTouches: [T()], bubbles: true, cancelable: true }); d.dispatchEvent(e); return e.defaultPrevented; };
        const r = [fire('touchstart', [T()]), fire('touchend', []), fire('touchstart', [T()]), fire('touchend', [])]; d.remove(); return r;
      }), [false, false, false, false], file);
      const z = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('page-zoomed'), body: getComputedStyle(document.body).touchAction,
        button: getComputedStyle(document.querySelector('button')).touchAction, zooms: window.__zooms, saved: JSON.parse(localStorage.getItem('potionCooks.zoomLog')).map(r => [r.first, r.guard, r.why, r.back]) }));
      assert.deepEqual(z, { cls: true, body: 'pinch-zoom', button: 'pinch-zoom', zooms: 1, saved: [[1.6, 'on', 'touch', null]] }, file);
      // with the fingers up it tries the viewport, twice at most (both limits at the zoomed scale, then the real one back), and leaves it at that
      await page.waitForTimeout(3600);
      const pinned = base.replace(',maximum-scale=1', '') + ',minimum-scale=1.600,maximum-scale=1.600';
      assert.deepEqual(await page.evaluate(() => window.__metas), [pinned, base, pinned, base], file);
      // back at 1 (the player pinched it out): the guard is on again, and the log says how long it took and what led up to it
      await page.evaluate(() => window.__scale(1));
      assert.deepEqual(await touch(), file === 'sfx.html' ? [false, true, true] : [true, true, true], file);
      const after = await page.evaluate(() => ({ cls: document.documentElement.classList.contains('page-zoomed'), body: getComputedStyle(document.body).touchAction, back: window.__zoom.reports[0].back > 0, text: window.__zoom.text() }));
      assert.deepEqual({ cls: after.cls, body: after.body, back: after.back }, { cls: false, body: 'none', back: true }, file);
      assert.match(after.text, /^Page zoom x1\.6 \(first seen x1\.6\), back at 1 after \d+ ms\n.*browser tab {2}guard on {2}by touch\n/, file);
      assert.match(after.text, /start +2 down {2}x1 {2}\S+ .*-> cancelled\n.*ZOOM.*the page is zoomed\n.*start +1 down {2}x1\.6 {2}\S+ .*\[pinch-zoom\]/s, file);
      assert.match(after.text, /unzoom.*viewport re-applied[^]*BACK.*the page is back at 1/, file);
      await page.evaluate(() => window.__zoom.clear());
      assert.equal(await page.evaluate(() => localStorage.getItem('potionCooks.zoomLog')), '[]', file);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

// real touches (sent through the browser's own input pipeline, so its taps, clicks, focus and scrolling are real)
const touchKit = async page => {
  const cdp = await page.context().newCDPSession(page);
  // Every touch carries the finger's own time (its event's timeStamp, which the guard's double-tap window measures): the
  // time it is sent, less any time the page took to handle an earlier one. A busy CI runner can take most of a second to
  // handle a touchend, and the next tap, sent only once that returns, would otherwise land that much later than the
  // finger meant, outside the 700 ms window.
  let stalled = 0;
  const send = async (type, touchPoints) => {
    const t = Date.now() / 1000;
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: t - stalled });
    const took = Date.now() / 1000 - t; if (took > 0.05) stalled += took - 0.01;
  };
  const tap = async (x, y, gap = 60) => { await send('touchStart', [{ x, y, id: 1 }]); await page.waitForTimeout(30); await send('touchEnd', []); await page.waitForTimeout(gap); };
  return { send, tap };
};
const centre = (page, sel) => page.$eval(sel, el => { const r = el.getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)]; });

test('with the guard on, mashed buttons still click once a tap, a field still focuses and a panel still scrolls', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'viewer.html#patron/drifter', { init: pretendSafari });
  try {
    await page.waitForFunction(() => !!window.__viewer, null, { timeout: 20000 });
    const { send, tap } = await touchKit(page);
    await page.evaluate(() => { window.__clicks = []; addEventListener('click', e => window.__clicks.push([e.target.closest('button,canvas,input')?.id || e.target.tagName, e.isTrusted, e.detail]), true); });
    // six fast taps on a click button (the next variant): the first is the browser's click, the rest are cancelled and clicked by the guard
    const kinds = await page.evaluate(() => window.__viewer.assets.find(a => a.id === 'patron').variants.map(v => v.id)), at = () => page.evaluate(() => window.__viewer.V.pkind);
    const next = await centre(page, '#vNext'), from = kinds.indexOf(await at());
    for (let i = 0; i < 6; i++) await tap(...next);
    await page.waitForTimeout(700);
    const clicks = await page.evaluate(() => window.__clicks.splice(0));
    assert.deepEqual(clicks, [['vNext', true, 1], ...Array(5).fill(['vNext', false, 1])]);
    assert.equal(await at(), kinds[(from + 6) % kinds.length]);
    // the canvas (a control): each tap cancelled whole and clicked once by the guard; a drag across it is no click
    await page.waitForTimeout(800);
    const cv = await page.evaluate(() => { const side = document.getElementById('side').getBoundingClientRect(); return [Math.round(side.right + 120), Math.round(innerHeight / 2)]; });
    assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).id, cv), 'c');
    for (let i = 0; i < 3; i++) await tap(...cv);
    await send('touchStart', [{ x: cv[0], y: cv[1], id: 1 }]); for (let i = 1; i <= 6; i++) await send('touchMove', [{ x: cv[0] + i * 15, y: cv[1], id: 1 }]); await send('touchEnd', []);
    await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => window.__clicks.splice(0)), Array(3).fill(['c', false, 1]));
    // should the browser click too for a tap the guard has clicked (a mouse click stands in for that here), it is swallowed; a later click is not
    await tap(cv[0], cv[1], 0); await page.mouse.click(...cv); await page.waitForTimeout(700); await page.mouse.click(...cv);
    assert.deepEqual(await page.evaluate(() => window.__clicks.splice(0)), [['c', false, 1], ['c', true, 1]]);
    assert.ok(await page.evaluate(() => window.__zoom.log.some(l => l.e === 'click' && /swallowed/.test(l.did))));
    // the side list: one finger still scrolls it
    await page.waitForTimeout(800);
    const list = await page.evaluate(() => { const r = document.getElementById('side').getBoundingClientRect(); return [Math.round(r.left + r.width / 2), Math.round(r.top + r.height * 0.7)]; });
    const top = await page.$eval('#side', el => el.scrollTop);
    await send('touchStart', [{ x: list[0], y: list[1], id: 1 }]);
    for (let i = 1; i <= 10; i++) { await send('touchMove', [{ x: list[0], y: list[1] - i * 25, id: 1 }]); await page.waitForTimeout(16); }
    await send('touchEnd', []);
    await page.waitForFunction(t => document.getElementById('side').scrollTop > t + 50, top, { timeout: 5000 });
    assert.deepEqual(await page.evaluate(() => window.__clicks.splice(0)), [], 'a scroll is no click');
    // the search field: tapped twice, it has the focus and takes typing (the guard leaves fields to the browser)
    await page.waitForTimeout(800);
    await page.$eval('#side', el => { el.scrollTop = 0; });
    const find = await centre(page, '#find'); await tap(...find); await tap(...find);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'find');
    await page.keyboard.type('thornback');
    assert.equal(await page.$eval('#find', el => el.value), 'thornback');
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#list .item')].map(b => b.dataset.id)), ['boss']);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the game: its own buttons through real touches, and the Zoom log card
test('the game with the guard on: the menu button toggles once a tap, a double tap on the HUD is cancelled, and a saved zoom shows the Zoom log', async () => {
  const init = () => {
    window.GestureEvent = class extends UIEvent {};
    let s = 1; Object.defineProperty(window.visualViewport, 'scale', { get: () => s, configurable: true });
    window.__scale = v => { s = v; window.visualViewport.dispatchEvent(new Event('resize')); };
  };
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo', { init });
  try {
    await page.waitForFunction(() => !!window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => __game.S.phase === 'play' && document.getElementById('bMenu').offsetParent !== null, null, { timeout: 20000 });
    const { tap } = await touchKit(page);
    // the Glow pill lets touches through to the canvas under it, a control: a double tap there is cancelled from each touchstart
    await page.waitForTimeout(800);
    const pill = await centre(page, '#glowBox'); await tap(...pill); await tap(...pill);
    const pair = await page.evaluate(() => window.__zoom.log.filter(l => l.e === 'start' || l.e === 'end'));
    assert.deepEqual(pair.map(l => [l.e, l.el ? /^canvas#c .*\[none \(control\)\]$/.test(l.el + ' [' + l.ta + ']') : null, l.again || 0, l.did.replace(/:.*/, '')]),
      [['start', true, 0, 'cancelled'], ['end', null, 0, 'clicked by hand'], ['start', true, 1, 'cancelled'], ['end', null, 0, 'clicked by hand']]);
    // the menu button (click): three fast taps leave it open (open, shut, open), five leave it open again
    const menu = await centre(page, '#bMenu');
    await page.waitForTimeout(800);
    for (let i = 0; i < 3; i++) await tap(...menu);
    await page.waitForTimeout(600);
    assert.equal(await page.$eval('#menuCard', el => el.hidden), false);
    assert.equal(await page.$eval('#bZoomLog', el => el.hidden), true, 'no zoom saved: no button');
    for (let i = 0; i < 4; i++) await tap(...menu);
    await page.waitForTimeout(600);
    assert.equal(await page.$eval('#menuCard', el => el.hidden), false);
    await tap(...menu); await page.waitForTimeout(800);
    assert.equal(await page.$eval('#menuCard', el => el.hidden), true);
    // a zoom is saved: the menu has the Zoom log, which shows it, and Clear takes the button away
    await page.evaluate(() => window.__scale(1.6)); await page.evaluate(() => window.__scale(1));
    await page.waitForTimeout(800);
    await tap(...menu); await page.waitForTimeout(300);
    assert.equal(await page.$eval('#bZoomLog', el => el.hidden), false);
    await tap(...await centre(page, '#bZoomLog')); await page.waitForTimeout(300);
    assert.equal(await page.$eval('#zoomCard', el => el.hidden), false);
    assert.match(await page.$eval('#zoomText', el => el.textContent), /^Page zoom x1\.6[^]*Last touches:\n[^]*button#bMenu/);
    await page.waitForTimeout(800);
    await tap(...await centre(page, '#bZoomClear')); await page.waitForTimeout(300);
    assert.match(await page.$eval('#zoomText', el => el.textContent), /^Now: x1\.00, guard on, 0 saved/);
    await page.waitForTimeout(800);
    await tap(...await centre(page, '#bZoomClose')); await page.waitForTimeout(300);
    assert.equal(await page.$eval('#zoomCard', el => el.hidden), true);
    assert.equal(await page.$eval('#bZoomLog', el => el.hidden), true);
    assert.deepEqual(errors, []);
  } finally { await close(); }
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
