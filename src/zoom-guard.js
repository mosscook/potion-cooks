// No page zoom on the iPad: one guard for every page (the game, viewer, diorama, sfx, spirit, styles), loaded by a plain
// <script src="./zoom-guard.js"> in the head, before the styles, so it is running before the first paint. It also keeps
// a small log of the last touches, saved whenever the page does end up zoomed (the menu's Zoom log; see the bottom).
//
// Why by hand. Safari has ignored user-scalable=no and maximum-scale since iOS 10 (WKWebView's
// ignoresViewportScaleLimits), and touch-action alone does not stop it. How WebKit decides, read from its source (the same from Safari 18.0 to 26.2:
// UIProcess/ios/WKContentViewInteraction.mm, WKTouchActionGestureRecognizer.mm, WebPage::commitPotentialTap):
//   - Double tap. On a width=device-width page the double-tap recognizer that touch-action governs is switched off
//     (fast clicks), and a second, "non-blocking" one takes its place that touch-action does not reach. When it sees two
//     taps and the second one was not handled as a click, the page zooms to fit whatever is under the finger, up to
//     1.6x. Not handled as a click: nothing there listens for click (a pointerdown-only control, a card, a pill), or the
//     button is disabled (out of Glow, the bell cooling down), or the first tap hid or rebuilt it.
//   - Pinch. touch-action: none stops it for touches WebKit has matched to an element, but a pinch has been seen here with
//     two thumbs on two none controls, so that is not relied on.
//   - A touch event the page cancels fails the browser's own gestures (tap, double tap, pan, pinch) for those fingers.
//     For the first finger's touchstart, any touchend and the first touchmove the browser waits for the page's answer; for
//     a finger that joins later it does not wait, so cancelling there can lose a race with a pinch that has begun.
// So, where GestureEvent exists (Safari; elsewhere touch-action is honoured, nothing is cancelled and the listeners are
// passive):
//   1. A touch that starts on a game control (computed touch-action: none: the canvas, sticks, held buttons) has its
//      touchstart cancelled: nothing of the browser's runs for that finger or any that joins it. No race.
//   2. A touchstart with another finger already down, and every multi-touch touchmove, is cancelled too (a pinch across
//      two click buttons).
//   3. A tap that begins within AGAIN ms of the last finger lifting (the second tap of a double tap, wherever it lands)
//      has its touchend cancelled.
//   4. A cancelled tap gets no click from the browser, so it is clicked here, once, as the browser would: on what is
//      under the finger if that is what the finger went down on, detail 1 like a real tap, nothing on a disabled
//      button. Should the browser click as well, that click is swallowed.
//   Left to the browser: text fields and sliders (focus, the keyboard, the thumb), a first tap on a click button or a
//   link, and scrolling a panel with one finger. Pointer events never depend on any of this.
//   5. If the page is zoomed anyway, 1 to 3 stand aside and touch-action becomes pinch-zoom everywhere, so two fingers
//      can pinch it back out (Safari stops at 1) and a double tap is Safari's again (on what it zoomed to, it zooms back
//      out); and the viewport is re-applied, which snaps it back only where the viewport's limits are honoured (Safari
//      up to 26.2 keeps a zoom the user made, across reloads too).
(() => {
  const doc = document, root = doc.documentElement, vv = window.visualViewport, vp = doc.querySelector('meta[name=viewport]'), base = vp ? vp.content : '';
  const SAFARI = !!window.GestureEvent;
  const AGAIN = 700;   // ms from one finger lifting to the next landing: Safari's double tap allows 350; wider costs nothing
  const SLOP = 40;     // px a finger may slide and still be a tap (Safari's own is 45)
  const zoomed = () => !!vv && vv.scale > 1.01, now = () => performance.now();
  const elOf = n => (n && n.nodeType !== 1 ? n.parentElement : n) || null;
  const field = n => !!elOf(n)?.closest('input,textarea,select,[contenteditable]');
  // a game control: touch-action none on it or on what it sits in, up to the panel that scrolls it (a scrolling panel is the browser's)
  const control = n => {
    for (let el = elOf(n); el && el !== doc.body && el !== root; el = el.parentElement) {
      const cs = getComputedStyle(el); if (cs.touchAction === 'none') return true;
      if (/auto|scroll/.test(cs.overflowX + cs.overflowY)) return false;
    }
    return false;
  };
  doc.head.appendChild(doc.createElement('style')).textContent = 'html.page-zoomed,html.page-zoomed *{touch-action:pinch-zoom!important}';

  // ---------------------------------------------------------------- the log: the last touches and what was done with them
  const KEY = 'potionCooks.zoomLog', LOG = [];
  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  let reports = load(), rep = null;
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(reports)); } catch { /* private mode, full */ } };
  // a line for an element: the button, link or field it belongs to, its size (what a double tap would zoom to fit)
  const name = n => {
    const hit = elOf(n); if (!hit) return '?';
    const el = hit.closest('button,a,input,textarea,select,label,[id]') || hit, r = el.getBoundingClientRect(), cls = (el.getAttribute('class') || '').trim().split(/\s+/).filter(Boolean).slice(0, 3);
    return (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls.map(c => '.' + c).join('')).slice(0, 48) + (hit.closest(':disabled') ? '[disabled]' : '') + ` ${Math.round(r.width)}x${Math.round(r.height)}`;
  };
  function note(e, n, o) {
    const last = LOG[LOG.length - 1];
    if (e === 'move' && last?.e === 'move' && last.n === n && last.did === o.did) { last.k = (last.k || 1) + 1; return; }   // one line for a run of moves
    LOG.push({ t: Math.round(now()), e, n, z: vv ? +vv.scale.toFixed(2) : 1, ...o }); if (LOG.length > 60) LOG.shift();
  }

  // ---------------------------------------------------------------- the guard
  const T = new Map();   // fingers down: id -> { x, y, up (the element and its parents), t0, again, scrolling, own (the browser won't click for it), far }
  let own = false, lastEnd = -1e9, lastScroll = -1e9, hand = null, backT = 0;
  const cancel = e => { if (!e.cancelable) return false; e.preventDefault(); return e.defaultPrevented; };
  const take = () => { own = true; for (const r of T.values()) r.own = true; };   // cancelling one finger's event fails the taps of all that are down
  const slid = (r, t) => Math.hypot(t.clientX - r.x, t.clientY - r.y) > SLOP;
  // the click a cancelled tap lost. As the browser does it: on what is under the finger, and only if that is still what
  // the finger went down on (or what is left of it: buttons here are redrawn in place), not what a card that closed
  // under the finger has uncovered.
  function click(t, r) {
    const el = doc.elementFromPoint(t.clientX, t.clientY); if (!el) return 'tap on nothing';
    const at = r.up.find(n => n.isConnected && n.getClientRects().length);
    if (!(at && at.contains(el)) && !r.up.includes(el)) return 'what was tapped has gone: no click';
    const a = doc.activeElement; if (a && a !== doc.body && field(a) && !a.contains(el)) a.blur();   // as a tap beside a text field puts the keyboard away
    if (el.closest(':disabled')) return 'tap on a disabled control: no click';
    hand = { at: now(), x: t.clientX, y: t.clientY, z: zoomed() };
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: t.clientX, clientY: t.clientY, screenX: t.screenX, screenY: t.screenY }));
    return 'clicked by hand: ' + name(el);
  }
  // A finger's later events go to the element it went down on, even once that has left the page (a button's face redrawn
  // under the finger), and from there they never reach the document: so they are listened for on that element too.
  const seen = new WeakSet(), watched = new WeakSet(), once = fn => e => { if (!seen.has(e)) { seen.add(e); fn(e); } };
  function watch(n) {
    if (!n || watched.has(n)) return; watched.add(n);
    n.addEventListener('touchmove', onMove, { passive: !SAFARI }); n.addEventListener('touchend', onEnd, { passive: !SAFARI }); n.addEventListener('touchcancel', onEnd, { passive: !SAFARI });
  }
  function start(e) {
    if (backT) restore();   // a finger is down: put the real viewport back before it can hold a pinch at the zoomed scale
    if (e.touches.length === e.changedTouches.length) { T.clear(); own = false; }   // a fresh sequence (should an end have gone missing)
    const fld = field(e.target), ctl = control(e.target), again = e.timeStamp - lastEnd < AGAIN, t0 = now(), scrolling = t0 - lastScroll < 150;
    let did = '';
    if (SAFARI && !zoomed() && !fld && (ctl || own || e.touches.length > 1)) { if (cancel(e)) { did = 'cancelled'; own = true; } else did = 'could not cancel'; }
    for (const t of e.changedTouches) {
      const up = []; for (let n = elOf(t.target); n && n !== doc.body && n !== root; n = n.parentElement) up.push(n);   // what it went down on
      T.set(t.identifier, { x: t.clientX, y: t.clientY, up, t0, again, scrolling, own: false, far: false }); watch(t.target);
    }
    if (own) take();
    note('start', e.touches.length, { el: name(e.target), ta: getComputedStyle(elOf(e.target) || root).touchAction + (ctl ? ' (control)' : fld ? ' (field)' : ''), again: again ? 1 : 0, did });
  }
  function move(e) {
    for (const t of e.changedTouches) { const r = T.get(t.identifier); if (r && !r.far && slid(r, t)) r.far = true; }
    let did = '';
    if (SAFARI && !zoomed() && (own || e.touches.length > 1 || (e.scale && e.scale !== 1))) { if (cancel(e)) { did = 'cancelled'; take(); } else did = 'could not cancel'; }
    note('move', e.touches.length, { did });
  }
  function end(e) {
    const out = [];
    for (const t of e.changedTouches) {
      const r = T.get(t.identifier); T.delete(t.identifier);
      if (!r || e.type === 'touchcancel' || r.far || slid(r, t)) continue;
      // a second tap (not one that stops a panel still gliding or nudged it along, and not two fingers lifting together)
      const second = SAFARI && !zoomed() && r.again && !r.scrolling && lastScroll < r.t0 && !field(e.target) && e.changedTouches.length === 1;
      if (r.own) { cancel(e); out.push(click(t, r)); }
      else if (second && cancel(e)) out.push('cancelled, ' + click(t, r));
      else { hand = null; if (second) out.push('second tap, could not cancel'); }   // this tap's click is the browser's to give
    }
    lastEnd = e.timeStamp; if (!e.touches.length) own = false;
    note(e.type === 'touchcancel' ? 'cancel' : 'end', e.touches.length, { did: out.join('; ') });
    settle();
  }
  const onMove = once(move), onEnd = once(end);
  for (const [type, fn] of [['touchstart', start], ['touchmove', onMove], ['touchend', onEnd], ['touchcancel', onEnd]]) doc.addEventListener(type, fn, { capture: true, passive: !SAFARI });
  doc.addEventListener('scroll', () => { lastScroll = now(); }, { capture: true, passive: true });
  // Safari's own pinch events; cancelling them is harmless elsewhere
  for (const t of ['gesturestart', 'gesturechange', 'gestureend']) doc.addEventListener(t, e => { if (!zoomed()) e.preventDefault(); if (t === 'gesturestart') note('pinch', T.size, { did: e.defaultPrevented ? 'cancelled' : '' }); }, { capture: true, passive: false });
  // The browser's own clicks go in the log (a tap with none is what a double tap zooms on). One for a tap already clicked
  // by hand, whose cancelled touch should have stopped it, is swallowed: once is enough. Not while zoomed: there Safari
  // holds a first tap's click back to wait for a double tap, and it can arrive this late.
  addEventListener('click', e => {
    if (!e.isTrusted || !e.detail) return;   // (a key's click has no detail)
    const twice = !!hand && !hand.z && now() - hand.at < 500 && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) < 30;
    if (twice) { e.stopImmediatePropagation(); e.preventDefault(); }
    note('click', T.size, { el: name(e.target), ta: getComputedStyle(elOf(e.target) || root).touchAction, did: twice ? 'the browser clicked too: swallowed' : '' });
  }, true);

  // ---------------------------------------------------------------- zoomed anyway: say so, let it be pinched out, try to undo it
  const restore = () => { clearTimeout(backT); backT = 0; if (vp && vp.content !== base) vp.content = base; };
  // WebKit keeps a zoom the user made when the viewport changes, clamped to the new limits: where the limits are honoured
  // (not in Safari itself) the real viewport's maximum-scale=1 pulls it back; newer WebKit also keeps a page that sat at
  // its minimum scale at the new minimum, hence first pinning both limits to the scale it is at.
  const unzoom = window.__unzoom = () => {
    if (!vp || !zoomed() || T.size) return false;
    const s = vv.scale.toFixed(3);
    vp.content = base.replace(/,?\s*(minimum|maximum)-scale=[^,]*/g, '') + `,minimum-scale=${s},maximum-scale=${s}`;
    clearTimeout(backT); backT = setTimeout(restore, 300);
    note('unzoom', 0, { did: 'viewport re-applied' });
    return true;
  };
  let was = false, tries = 0, settleT = 0;
  function sync() {
    const z = zoomed();
    if (rep && z) rep.max = Math.max(rep.max, +vv.scale.toFixed(2));
    if (z === was) return; was = z; root.classList.toggle('page-zoomed', z);
    if (z) {
      tries = 0; note('ZOOM', T.size, { did: 'the page is zoomed' });
      const t = Math.round(now()), touched = LOG.some(l => l.e !== 'ZOOM' && t - l.t < 3000);
      rep = { when: new Date().toISOString(), path: location.pathname, app: !!(navigator.standalone || window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches),
        why: touched ? 'touch' : 'no touch (zoomed when the page opened, or by the browser)', guard: SAFARI ? 'on' : 'log only', win: `${innerWidth}x${innerHeight} @${devicePixelRatio}`,
        ua: navigator.userAgent, t, first: +vv.scale.toFixed(2), max: +vv.scale.toFixed(2), back: null, log: [] };
      reports.push(rep); reports = reports.slice(-5); keep();
      const r = rep; setTimeout(() => { if (rep === r) keep(); }, 2500);   // and what came just after
      window.dispatchEvent(new CustomEvent('pagezoom', { detail: r }));
    } else if (rep) { note('BACK', T.size, { did: 'the page is back at 1' }); rep.back = Math.round(now()) - rep.t; keep(); rep = null; }
  }
  const keep = () => { rep.log = LOG.filter(l => l.t > rep.t - 6000); save(); };
  // once the fingers are up and the zoom has stopped changing, try the viewport (twice at most: where it does nothing, leave it)
  function settle() {
    sync(); clearTimeout(settleT);
    if (zoomed() && tries < 2) settleT = setTimeout(() => { if (zoomed() && !T.size) { tries++; unzoom(); settleT = setTimeout(settle, 900); } }, 500);
  }
  vv?.addEventListener('resize', settle); vv?.addEventListener('scroll', sync);
  addEventListener('pageshow', settle);

  // ---------------------------------------------------------------- reading the log (game/zoom-log.js shows it; any page: __zoom.text())
  const line = (l, t0) => `${String(l.t - t0).padStart(6)} ms  ${(l.e + (l.k ? ' x' + l.k : '')).padEnd(9)} ${l.n} down  x${l.z}${l.el ? '  ' + l.el + ' [' + l.ta + ']' : ''}${l.again ? '  second tap' : ''}${l.did ? '  -> ' + l.did : ''}`;
  window.__zoom = {
    safari: SAFARI, zoomed, unzoom, log: LOG,
    get reports() { return reports; },
    clear() { reports = []; rep = null; save(); },
    // every saved zoom, newest first, then the touches of the last few seconds (times in ms from the zoom, or from now)
    text() {
      const out = reports.slice().reverse().map(r => `Page zoom x${r.max} (first seen x${r.first}), ${r.back == null ? 'not back yet' : 'back at 1 after ' + r.back + ' ms'}\n${r.when}  ${r.path}  ${r.app ? 'Home Screen app' : 'browser tab'}  guard ${r.guard}  by ${r.why}\n${r.win}  ${r.ua}\n`
        + r.log.map(l => line(l, r.t)).join('\n'));
      const t = Math.round(now()), tail = LOG.filter(l => l.t > t - 15000);
      out.push(`Now: x${vv ? vv.scale.toFixed(2) : '?'}, guard ${SAFARI ? 'on' : 'log only'}, ${reports.length} saved. Last touches:\n` + (tail.map(l => line(l, t)).join('\n') || '(none in the last 15 s)'));
      return out.join('\n\n');
    },
  };
})();
