// The old Counter's screen (Moss, 2026-12-16; rules in sim/orders.js, sim/regulars.js, sim/linger.js). The Counter
// station is hidden since the Bar (sim/bar.js, game/bar-ui.js) took its place, and its ticket rail, bell and taster
// sips are retired (Moss, 2026-12-20), but tests and bots can still stand there. Everything here only reads the
// state and sends commands.
//
//   rack bubbles    one over each patron in line, with the drink it wants and its patience as a ring, and a
//                   regular's name
//   hand over       drag a bottle from the drink buttons onto a patron (its bubble or its body) to hand it that
//                   drink. An Inchling sips slowly: keep the bottle on it until the ring fills. A plain tap on a
//                   button still serves the first patron in line who wants it.
//   Map pins        what the regulars told, as speech bubbles on the Map's chart
import * as THREE from 'three';
import { bottle } from './icons.js';
import { clamp, queue, patienceOf } from '../sim/index.js';
import { polyline, halo } from '../art/assets.js';

const CSS = `
#serveLayer{position:fixed;inset:0;pointer-events:none;z-index:2}
.sb{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:0;border:0;background:none;color:var(--c);pointer-events:auto;cursor:pointer;
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;will-change:transform}
.sb .bub{position:relative;display:flex;align-items:center;justify-content:center;gap:2px;min-width:58px;height:52px;padding:0 8px;border-radius:26px;background:rgba(4,6,8,.78);
  border:2px solid color-mix(in srgb,var(--c) 55%,transparent)}
.sb .bub::before{content:"";position:absolute;inset:-6px;border-radius:30px;padding:3px;background:conic-gradient(var(--c) calc(var(--p) * 1turn),rgba(233,243,241,.12) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.sb .bub .ic{width:30px;height:30px}
.sb.sip .bub{border-color:#ff7a7a;animation:p2 .8s infinite}
.sb.shy{opacity:.45}
.sb.tgt .bub{transform:scale(1.18);box-shadow:0 0 0 3px var(--c),0 0 18px var(--c)}
.sb .nm{order:-1;font:600 13px/1 "Pixelify Sans",system-ui;color:#ffc070;background:rgba(0,0,0,.7);padding:2px 6px;border-radius:7px;white-space:nowrap}
.sb .nm:empty{display:none}
.sb::after{content:"";width:0;height:0;border:7px solid transparent;border-top-color:color-mix(in srgb,var(--c) 55%,transparent);margin-top:-2px}
body[data-m=counter] .drink{touch-action:none}
.dragBottle{position:fixed;left:0;top:0;width:76px;height:76px;margin:-38px 0 0 -38px;border-radius:50%;color:var(--c);border:2px solid var(--c);background:rgba(0,0,0,.55);
  pointer-events:none;z-index:9;display:flex;align-items:center;justify-content:center}
.dragBottle .ic{width:60%;height:60%}
.dragBottle::before{content:"";position:absolute;inset:-6px;border-radius:50%;padding:4px;background:conic-gradient(var(--c) calc(var(--h) * 1turn),transparent 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
`;
// where the 3D drink icon floats over each kind (world-view.js ICON_Y), x the patron scale: bubbles go just above it
const ICON_Y = { strider: 2.6, hollow: 3.4, duskwing: 1.6, drifter: 1.7 };
const HOLD = { inchling: 0.6 };   // seconds a bottle must stay on a slow sipper before letting go hands it over
const PIN_COLOR = { hollow: 0x8be36b, cache: 0xffcf6b, brambles: 0xc08aff };

export function makeCounterUI({ world, send, camera, outside, deck, mapView, drinksEl }) {
  const { drinks: DRINKS, ingredients: ING = [], balance: BAL, looks } = world.content;
  const CAST = BAL.regulars?.cast || [], PS = looks.patrons.scale;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const layer = document.body.appendChild(mk('div', { id: 'serveLayer' }));
  const ghost = document.body.appendChild(mk('div', { className: 'dragBottle' })); ghost.hidden = true;
  let mode = 'title';

  // ---------------------------------------------------------------- order bubbles
  const bubbles = new Map(), spots = [], v3 = new THREE.Vector3();
  const nameOf = s => (s.reg >= 0 ? CAST[s.reg]?.name : '') || '';
  const bubbleKey = s => s.want + '/' + nameOf(s);
  const bubbleHTML = s => `<span class="bub">${bottle(DRINKS[s.want])}</span><span class="nm">${nameOf(s)}</span>`;
  function syncBubbles(S, I, W, H) {
    spots.length = 0;
    const show = mode === 'counter', seen = new Set();
    if (show) {
      camera.updateMatrixWorld();
      for (const s of queue(S)) {
        const p = outside.spiritPos(S, I, s.id, v3); if (!p) continue;
        const up = (ICON_Y[s.kind] ?? 1.5) * PS + 0.55 - world.content.balance.avatar.targetH;
        p.y += up; p.project(camera);
        if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) continue;
        const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
        let b = bubbles.get(s.id);
        if (!b) { b = { el: layer.appendChild(mk('div', { className: 'sb' })), key: '', x, y }; b.el.dataset.sid = s.id; bubbles.set(s.id, b); }
        const key = bubbleKey(s);
        if (key !== b.key) { b.key = key; b.el.innerHTML = bubbleHTML(s); b.el.style.setProperty('--c', DRINKS[s.want].css); }
        const cls = 'sb' + (s.state === 'impatient' ? ' sip' : '') + (s.kind === 'pillbug' && s.curl > 0 ? ' shy' : '') + (drag?.sid === s.id ? ' tgt' : '');
        if (b.el.className !== cls) b.el.className = cls;
        b.el.style.setProperty('--p', s.state === 'impatient' ? 0 : clamp(s.patience / patienceOf(world, s), 0, 1).toFixed(3));
        const k = Math.hypot(x - b.x, y - b.y) > 120 ? 1 : 0.35; b.x += (x - b.x) * k; b.y += (y - b.y) * k;
        b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) translate(-50%,-100%)`;
        b.el.hidden = false; seen.add(s.id);
        // the patron's body on screen too, for drops that miss the bubble
        const q = outside.spiritPos(S, I, s.id, v3); q.project(camera);
        spots.push({ sid: s.id, x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, bx: b.x, by: b.y, kind: s.kind, want: s.want });
      }
    }
    for (const [sid, b] of bubbles) if (!seen.has(sid)) { b.el.remove(); bubbles.delete(sid); }
  }

  // ---------------------------------------------------------------- dragging a bottle onto a patron
  let drag = null, eatClick = false;
  drinksEl.addEventListener('pointerdown', e => {
    if (mode !== 'counter' || drag) return;
    const b = e.target.closest('.drink'); if (!b || b.disabled || b.hidden || b.classList.contains('empty')) return;   // (an empty one asks the brewer instead)
    drag = { id: e.pointerId, i: +b.dataset.i, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, sid: null, held: 0 };
    try { b.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests */ }
  }, true);
  // what a drag at (x, y) is over: a bubble under the finger, else the nearest patron body (or bubble) close by
  function targetAt(x, y) {
    const el = document.elementFromPoint(x, y)?.closest?.('.sb');
    if (el) return +el.dataset.sid;
    let best = null, bd = 80;
    for (const p of spots) { const d = Math.min(Math.hypot(p.x - x, p.y - y), Math.hypot(p.bx - x, p.by - 30 - y)); if (d < bd) { bd = d; best = p.sid; } }
    return best;
  }
  addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    drag.x = e.clientX; drag.y = e.clientY;
    if (!drag.moved && Math.hypot(drag.x - drag.x0, drag.y - drag.y0) > 12) {
      drag.moved = true; const d = DRINKS[drag.i];
      ghost.innerHTML = bottle(d); ghost.style.setProperty('--c', d.css); ghost.hidden = false;
    }
    if (drag.moved) {
      ghost.style.transform = `translate(${drag.x}px,${drag.y - 30}px)`;
      const sid = targetAt(drag.x, drag.y - 30); if (sid !== drag.sid) { drag.sid = sid; drag.held = 0; }
    }
  });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; ghost.hidden = true;
    if (!d.moved) return;   // a plain tap: the button's click serves as before
    eatClick = true; setTimeout(() => { eatClick = false; }, 400);
    if (e.type !== 'pointerup' || d.sid == null) return;
    const p = spots.find(o => o.sid === d.sid), need = HOLD[p?.kind] || 0;
    if (d.held >= need) send({ type: 'drink', i: d.i, sid: d.sid });
  };
  addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
  drinksEl.addEventListener('click', e => { if (eatClick) { e.stopImmediatePropagation(); e.preventDefault(); eatClick = false; } }, true);

  const tint = (o, c) => o.traverse(m => { if (m.material?.color) m.material.color.setHex(c); });

  // ---------------------------------------------------------------- what the regulars told, on the Map
  const pinG = new THREE.Group(); pinG.renderOrder = 7; mapView?.scene?.add(pinG);
  const pinViews = [];
  function pinView(i) {
    if (pinViews[i]) return pinViews[i];
    const g = new THREE.Group(), w = 2.2, h = 1.5;
    const shape = polyline([[-h, 0, -w], [h, 0, -w], [h, 0, w], [-h, 0, w], [-h, 0, -0.3], [-h - 1.2, 0, -0.9], [-h, 0, -1.0]].map(([x, y, z]) => [x + 2.6, y, z]), 0xffffff, { loop: true });
    const glow = halo(0xffffff, 7, 0.35); glow.position.x = 2.6;
    g.add(shape, glow); g.traverse(o => { if (o.material) { o.material.depthTest = false; o.material.transparent = true; } o.renderOrder = 7; });
    g.position.y = 3; pinG.add(g); pinViews[i] = { g, key: '' }; return pinViews[i];
  }
  function syncPins(S) {
    const pins = S.regulars?.pins || [];
    pinViews.forEach((p, i) => { p.g.visible = i < pins.length; });
    pins.forEach((q, i) => {
      const p = pinView(i), c = q.what === 'plant' ? ING[q.ing]?.color ?? 0xffffff : PIN_COLOR[q.what] ?? 0xffffff, key = q.what + c;
      if (p.key !== key) { p.key = key; tint(p.g, c); }
      p.g.visible = true; p.g.position.set(q.x, 3, q.z);
    });
  }

  // ---------------------------------------------------------------- every frame (main.js, after the views are drawn)
  function frame(S, me, I, m, W, H, dt) {
    mode = S.phase === 'play' ? m : 'off';
    if (drag && mode !== 'counter') { drag = null; ghost.hidden = true; }
    if (drag?.moved && drag.sid != null) { drag.held += dt; ghost.style.setProperty('--h', Math.min(1, drag.held / (HOLD[spots.find(o => o.sid === drag.sid)?.kind] || 1e9)).toFixed(3)); }
    else ghost.style.setProperty('--h', 0);
    syncBubbles(S, I, W, H);
    syncPins(S);
  }
  return {
    frame,
    // tests: where each order bubble sits (CSS px, its bottom middle) and what it shows
    get bubbles() { return [...bubbles].filter(([, b]) => !b.el.hidden).map(([sid, b]) => ({ sid, x: b.x, y: b.y })); },
    get spots() { return spots.map(p => ({ ...p })); },
  };
}
