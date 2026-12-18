// The Counter's screen (Moss, 2026-12-16: make serving "better and more significant"; rules in sim/orders.js,
// sim/regulars.js, sim/linger.js). Everything here only reads the state and sends commands.
//
//   order bubbles   one over each patron in line, with its patience as a ring. A speech bubble means its order
//                   hasn't been taken: tap it to take the order. Then it shows the ticket: the drinks it wants, a
//                   topping it asks for (lit when the pantry has one), a regular's name. Tapping a ticketed patron
//                   gives it a taster sip (once each).
//   hand over       drag a bottle from the drink buttons onto a patron (its bubble or its body) to hand it that
//                   drink. An Inchling sips slowly: keep the bottle on it until the ring fills. A plain tap on a
//                   button still serves the first patron in line who wants it.
//   the bell        right side, with its cooldown as a ring
//   ticket strip    the rail by the cauldron, along the bottom middle, at the Counter and at Brew (where the
//                   Brewer can't see the line), with the streak at its start
//   the cabin rail  the same tickets hanging on a string over the cauldron, in the cabin
//   Map pins        what the regulars told, as speech bubbles on the Map's chart
// Keys at the Counter: T takes the next order, B rings the bell.
import * as THREE from 'three';
import { icon, bottle } from './icons.js';
import { clamp, queue, ticketOf, patienceOf } from '../sim/index.js';
import { wire, polyline, halo } from '../art/assets.js';

const CSS = `
#serveLayer{position:fixed;inset:0;pointer-events:none;z-index:2}
.sb{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:2px;padding:0;border:0;background:none;color:var(--c);pointer-events:auto;cursor:pointer;
  touch-action:manipulation;-webkit-tap-highlight-color:transparent;will-change:transform}
.sb .bub{position:relative;display:flex;align-items:center;justify-content:center;gap:2px;min-width:58px;height:52px;padding:0 8px;border-radius:26px;background:rgba(4,6,8,.78);
  border:2px solid color-mix(in srgb,var(--c) 55%,transparent)}
.sb .bub::before{content:"";position:absolute;inset:-6px;border-radius:30px;padding:3px;background:conic-gradient(var(--c) calc(var(--p) * 1turn),rgba(233,243,241,.12) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
.sb .bub .ic{width:30px;height:30px}
.sb .bub .tp{color:var(--g);opacity:.45}.sb .bub .tp.have{opacity:1;filter:drop-shadow(0 0 5px var(--g))}
.sb .bub .more{font:600 14px "Pixelify Sans",system-ui;color:var(--ink)}
.sb.new .bub{border-style:dashed;animation:p 1.2s infinite}
.sb.sip .bub{border-color:#ff7a7a;animation:p2 .8s infinite}
.sb.shy{opacity:.45}
.sb.tgt .bub{transform:scale(1.18);box-shadow:0 0 0 3px var(--c),0 0 18px var(--c)}
.sb .nm{order:-1;font:600 13px/1 "Pixelify Sans",system-ui;color:#ffc070;background:rgba(0,0,0,.7);padding:2px 6px;border-radius:7px;white-space:nowrap}
.sb .nm:empty{display:none}
.sb::after{content:"";width:0;height:0;border:7px solid transparent;border-top-color:color-mix(in srgb,var(--c) 55%,transparent);margin-top:-2px}
#rail{position:fixed;left:50%;bottom:var(--B);transform:translateX(-50%);display:flex;gap:8px;align-items:flex-end;pointer-events:none;z-index:2}
#rail .tk{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:52px;padding:6px 6px 8px;background:rgba(233,226,205,.08);border:2px solid #6a5a48;
  border-radius:4px 4px 10px 10px;color:var(--c)}
#rail .tk .ic{width:26px;height:26px}
#rail .tk .tp{color:var(--g);opacity:.4}#rail .tk .tp.have{opacity:1}#rail .tk .tp.done{opacity:1;filter:drop-shadow(0 0 4px var(--g))}
#rail .tk small{font:600 12px/1 "Pixelify Sans",system-ui;color:#ffc070}
#rail .tk b{font:600 13px/1 "Pixelify Sans",system-ui;color:var(--ink)}
#rail .stk{display:flex;align-items:center;gap:3px;height:40px;padding:0 10px;border-radius:20px;border:2px solid #ffd36b;color:#ffd36b;background:rgba(0,0,0,.6);
  font:600 18px "Pixelify Sans",system-ui;box-shadow:0 0 calc(var(--k) * 22px) #ffb040}
#rail .stk .ic{width:24px;height:24px}
#bBell{position:fixed;right:calc(var(--R) + 8px);top:calc(var(--T) + var(--insetH, 190px) + 22px);width:84px;height:84px;color:#ffd36b;border-color:#ffd36b}
#bBell .ic{width:52%;height:52%}
#bBell::before{content:"";position:absolute;inset:-7px;border-radius:50%;padding:4px;background:conic-gradient(#ffd36b calc(var(--p) * 1turn),rgba(233,243,241,.1) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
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
  const O = BAL.orders, CAST = BAL.regulars?.cast || [], PS = looks.patrons.scale;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const layer = document.body.appendChild(mk('div', { id: 'serveLayer' }));
  const rail = document.body.appendChild(mk('div', { id: 'rail' }));
  const bell = document.body.appendChild(mk('button', { id: 'bBell', className: 'btn', innerHTML: icon('bell') }));
  bell.setAttribute('aria-label', 'Ring the bell'); bell.hidden = true;
  const ghost = document.body.appendChild(mk('div', { className: 'dragBottle' })); ghost.hidden = true;
  let mode = 'title', S0 = null, meId = null;

  // ---------------------------------------------------------------- order bubbles
  const bubbles = new Map(), spots = [], v3 = new THREE.Vector3();
  const nameOf = s => (s.reg >= 0 ? CAST[s.reg]?.name : '') || '';
  function bubbleKey(S, s) {
    const t = ticketOf(S, s.id);
    if (!t) return 'new/' + s.want + '/' + nameOf(s);
    const left = t.list.slice(t.got), have = t.top >= 0 && S.cafe.pantry?.[t.top] > 0;
    return `t/${left.join(',')}/${t.top}/${have ? 1 : 0}/${nameOf(s)}`;
  }
  function bubbleHTML(S, s) {
    const t = ticketOf(S, s.id), nm = `<span class="nm">${nameOf(s)}</span>`;
    if (!t) return `<span class="bub">${icon('rumour')}</span>${nm}`;
    const left = t.list.slice(t.got), shown = left.slice(0, 3).map(i => bottle(DRINKS[i])).join('');
    const top = t.top >= 0 ? `<span class="tp${S.cafe.pantry?.[t.top] > 0 ? ' have' : ''}" style="--g:${ING[t.top].css}">${icon(ING[t.top].id)}</span>` : '';
    return `<span class="bub">${shown}${left.length > 3 ? `<span class="more">+${left.length - 3}</span>` : ''}${top}</span>${nm}`;
  }
  layer.addEventListener('click', e => {
    const b = e.target.closest('.sb'); if (!b || !S0 || mode !== 'counter') return;
    const sid = +b.dataset.sid;
    send(ticketOf(S0, sid) ? { type: 'taster', sid } : { type: 'order', sid });
  });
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
        if (!b) { b = { el: layer.appendChild(mk('button', { className: 'sb' })), key: '', x, y }; b.el.dataset.sid = s.id; bubbles.set(s.id, b); }
        const key = bubbleKey(S, s);
        if (key !== b.key) { b.key = key; b.el.innerHTML = bubbleHTML(S, s); b.el.style.setProperty('--c', DRINKS[s.want].css); b.el.setAttribute('aria-label', ticketOf(S, s.id) ? 'Taster sip' : 'Take order'); }
        const cls = 'sb' + (ticketOf(S, s.id) ? '' : ' new') + (s.state === 'impatient' ? ' sip' : '') + (s.kind === 'pillbug' && s.curl > 0 ? ' shy' : '') + (drag?.sid === s.id ? ' tgt' : '');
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

  // ---------------------------------------------------------------- the bell, keys
  bell.addEventListener('click', () => send({ type: 'bell' }));
  addEventListener('keydown', e => {
    if (mode !== 'counter' || e.repeat || !S0) return;
    if (e.code === 'KeyB') send({ type: 'bell' });
    else if (e.code === 'KeyT') { const s = queue(S0).find(o => !ticketOf(S0, o.id)); if (s) send({ type: 'order', sid: s.id }); }
  });

  // ---------------------------------------------------------------- the ticket strip (and the streak)
  let railKey = '';
  function syncRail(S) {
    const X = S.orders, show = (mode === 'counter' || mode === 'brew') && !!X;
    const st = X?.streak.n || 0, tks = show ? X.rail : [];
    const key = show ? st + '|' + tks.map(t => `${t.list.slice(t.got).join(',')}/${t.top}/${t.topped ? 1 : 0}/${t.top >= 0 && S.cafe.pantry?.[t.top] > 0 ? 1 : 0}/${t.reg}`).join(';') : '';
    if (key === railKey) return; railKey = key;
    rail.hidden = !key || (!tks.length && st < 2);
    if (rail.hidden) { rail.innerHTML = ''; return; }
    const streak = st >= 2 ? `<span class="stk" style="--k:${Math.min(1, st / 8)}" aria-label="${st} in a row">${icon('streak')}${st}</span>` : '';
    rail.innerHTML = streak + tks.map(t => {
      const left = t.list.slice(t.got), d = DRINKS[left[0]];
      const top = t.top >= 0 ? `<span class="tp${t.topped ? ' done' : S.cafe.pantry?.[t.top] > 0 ? ' have' : ''}" style="--g:${ING[t.top].css}">${icon(ING[t.top].id)}</span>` : '';
      return `<span class="tk" style="--c:${d.css}">${bottle(d)}${left.length > 1 ? `<b>×${left.length}</b>` : ''}${top}${t.reg >= 0 ? `<small>${CAST[t.reg]?.name || ''}</small>` : ''}</span>`;
    }).join('');
  }

  // ---------------------------------------------------------------- the rail over the cauldron, in the cabin
  const cab = new THREE.Group(); cab.name = 'ticketRail';
  const Br = world.content.stations.find(s => s.id === 'brew'), rx = (Br?.x ?? 4) + 1.0, rz = (Br?.z ?? -1.4) - 1.4;
  const R0 = [rx - 1.4, 3.0, rz + 0.5], R1 = [rx + 1.2, 3.0, rz + 0.5];
  cab.add(polyline([R0, [(R0[0] + R1[0]) / 2, R0[1] - 0.12, R0[2]], R1], 0x8a7a60));
  const slips = Array.from({ length: O.rail }, (_, k) => {
    const g = new THREE.Group(), u = (k + 0.5) / O.rail;
    g.position.set(R0[0] + (R1[0] - R0[0]) * u, R0[1] - Math.sin(u * Math.PI) * 0.12, R0[2]);
    const slip = wire(new THREE.PlaneGeometry(0.34, 0.5).translate(0, -0.27, 0), 0xe9e2cd, 0x2a2318); g.add(slip);
    const dot = wire(new THREE.CircleGeometry(0.1, 6).translate(0, -0.2, 0.01), 0xffffff, 0xffffff); g.add(dot);
    const top = wire(new THREE.CircleGeometry(0.07, 5).translate(0, -0.4, 0.01), 0xffffff, 0xffffff); g.add(top);
    g.rotation.x = -2.0;   // swung up toward the deck camera (high, behind), so they read from above
    g.visible = false; cab.add(g); return { g, dot, top, key: '' };
  });
  deck?.cabin?.root?.add(cab);
  const tint = (o, c) => o.traverse(m => { if (m.material?.color) m.material.color.setHex(c); });
  function syncCabin(S, time) {
    const tks = S.orders?.rail || [];
    slips.forEach((sl, k) => {
      const t = tks[k]; sl.g.visible = !!t; if (!t) return;
      const key = `${t.list[t.got]}/${t.top}`;
      if (key !== sl.key) { sl.key = key; tint(sl.dot, DRINKS[t.list[t.got]]?.color ?? 0xffffff); sl.top.visible = t.top >= 0; if (t.top >= 0) tint(sl.top, ING[t.top].color); }
      sl.g.rotation.z = Math.sin(time * 1.7 + k * 1.3) * 0.08;   // swaying
    });
  }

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
    S0 = S; meId = me?.id; mode = S.phase === 'play' ? m : 'off';
    if (drag && mode !== 'counter') { drag = null; ghost.hidden = true; }
    if (drag?.moved && drag.sid != null) { drag.held += dt; ghost.style.setProperty('--h', Math.min(1, drag.held / (HOLD[spots.find(o => o.sid === drag.sid)?.kind] || 1e9)).toFixed(3)); }
    else ghost.style.setProperty('--h', 0);
    syncBubbles(S, I, W, H);
    syncRail(S);
    syncCabin(S, S.time);
    syncPins(S);
    bell.hidden = mode !== 'counter' || !S.orders;
    if (!bell.hidden) {
      const t = S.orders.bellT; bell.disabled = t > 0; bell.style.setProperty('--p', (1 - t / O.bell.cooldown).toFixed(3));
      const ins = document.getElementById('inset'); if (ins) bell.style.setProperty('--insetH', ins.offsetHeight + 'px');
    }
  }
  return {
    frame,
    // tests: where each order bubble sits (CSS px, its bottom middle) and what it shows
    get bubbles() { return [...bubbles].filter(([, b]) => !b.el.hidden).map(([sid, b]) => ({ sid, x: b.x, y: b.y, ticket: !b.el.classList.contains('new') })); },
    get spots() { return spots.map(p => ({ ...p })); },
    get cabinSlips() { return slips.filter(sl => sl.g.visible && cab.parent).length; },
  };
}
