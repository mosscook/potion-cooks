// The Bar's screen and its bar out in the world (rules in sim/bar.js; Moss 2026-12-20: brew to order, read the
// patron, slide it down the bar, and "the brewer can see more of the world around them"). Only reads the state and
// sends commands.
//
//   the view      from inside the cafe, over the bar, out at the line and the forest: no window frame, and the look
//                 stick turns it a long way round (main.js barCamera)
//   the bar       a long bar top along the cafe's right flank, out in the world, so the line stands along it and the
//                 family outside sees it too. The pantry lives on it (Moss 2026-12-20: "the pantry should become a
//                 viewable area that the brewer and others can see"): a jar per ingredient on a shelf behind the bar
//                 top, filled to how many the pantry holds, the fruit on its lid. At the Bar, tap a jar to garnish
//   bubbles       over each patron in line: the drink it wants and its patience. Tap one to take its order. Boss
//                 tickets (Thornback's head, the Lantern Matriarch) wait along the top: tap one to brew its special
//   the cauldron  in the bottom middle, drawn over the view (nook-view.js in its bar mode), with its game
//   hot / iced    two buttons to pick how the order is served
//   the bottle    once brewed it stands on the bar at the brewer's end: drag it and let go to flick it down the bar.
//                 A boss's special goes to the launcher instead (any flick)
//   stars         when it lands: the stars it earned and what the patron wanted, so the tells can be learned
import * as THREE from 'three';
import { icon, bottle } from './icons.js';
import { clamp, queue, beetleToWorld, slideAt, starsFor, garnishFits, bossWants, kitTickets } from '../sim/index.js';
import { wire, polyline, halo, makeBottle } from '../art/assets.js';
import { makeFruit } from '../art/plants.js';

const CSS = `
#barLayer{position:fixed;inset:0;pointer-events:none;z-index:2}
#barLayer .bb{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;width:58px;height:58px;padding:0;border-radius:50%;
  background:rgba(4,6,8,.72);border:2px solid color-mix(in srgb,var(--c) 60%,transparent);color:var(--c);pointer-events:auto;cursor:pointer;touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;will-change:transform}
#barLayer .bb .ic{width:34px;height:34px}
#barLayer .bb::before{content:"";position:absolute;inset:-6px;border-radius:50%;padding:3px;background:conic-gradient(var(--c) calc(var(--p) * 1turn),rgba(233,243,241,.12) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
#barLayer .bb.sip{border-color:#ff7a7a}
#barLayer .bb.mine{transform-origin:center;box-shadow:0 0 0 3px var(--c),0 0 22px var(--c)}
#barLayer .bb.busy{opacity:.45}
#barLayer .tk{position:fixed;top:calc(var(--T) + 64px);display:flex;align-items:center;gap:2px;height:56px;padding:0 12px;border-radius:28px;background:rgba(4,6,8,.78);
  border:2px dashed #ffd36b;color:#ffd36b;pointer-events:auto;cursor:pointer;touch-action:manipulation}
#barLayer .tk .ic{width:32px;height:32px}
#barLayer .tk .g{color:var(--g)}
#barLayer .tk.mine{border-style:solid;box-shadow:0 0 16px #ffb040}
#barLayer .star{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 10px;border-radius:14px;background:rgba(4,6,8,.82);
  border:2px solid #ffd36b;transform:translate(-50%,-100%);animation:barStar 3.2s ease-out forwards;pointer-events:none}
#barLayer .star b{font:600 24px/1 system-ui;color:#ffd36b;letter-spacing:2px}
#barLayer .star .row{display:flex;gap:4px;align-items:center}
#barLayer .star .ic{width:26px;height:26px}
#barLayer .star .row span{display:flex;opacity:.4}#barLayer .star .row span.ok{opacity:1;filter:drop-shadow(0 0 4px currentColor)}
@keyframes barStar{0%{opacity:0;margin-top:10px}10%{opacity:1;margin-top:0}75%{opacity:1}100%{opacity:0;margin-top:-30px}}
#barPrep{position:fixed;left:var(--L);bottom:var(--B);display:flex;gap:14px;pointer-events:none}
#barPrep button{pointer-events:auto;width:84px;height:84px}
#barPrep button .ic{width:52%;height:52%}
#barPrep [data-hot="1"]{color:#ffa060;border-color:#ffa060}#barPrep [data-hot="0"]{color:#9fe2ff;border-color:#9fe2ff}
#barPrep button.on{box-shadow:0 0 0 3px currentColor,0 0 18px currentColor;background:rgba(0,0,0,.75)}
#barBottle{position:fixed;left:0;top:0;width:86px;height:86px;margin:-43px 0 0 -43px;border-radius:50%;color:var(--c);border:3px solid var(--c);background:rgba(0,0,0,.5);
  display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab;z-index:3;animation:p 1.2s infinite}
#barBottle .ic{width:64%;height:64%}
#barBottle .g{position:absolute;right:-6px;top:-6px;width:32px;height:32px;border-radius:50%;background:#000;border:2px solid var(--g);color:var(--g);display:flex;align-items:center;justify-content:center}
#barBottle .g .ic{width:80%;height:80%}
#barBottle.boss{border-style:dashed}
#bSpecial{position:fixed;left:var(--L);bottom:calc(var(--B) + 296px);width:84px;height:84px;color:var(--c);border:3px dashed var(--c)}
#bSpecial .ic{width:58%;height:58%}
#bSpecial.sel{border-style:solid;box-shadow:0 0 0 3px var(--c),0 0 18px var(--c)}
#bSpecial .g{position:absolute;right:-6px;top:-6px;width:30px;height:30px;border-radius:50%;background:#000;border:2px solid var(--g);color:var(--g);display:flex;align-items:center;justify-content:center}
#bSpecial .g .ic{width:80%;height:80%}
#bSpecial .n{position:absolute;left:-4px;bottom:-4px;font:600 15px/22px system-ui;min-width:22px;border-radius:11px;background:#000;color:#ffd36b}
`;
const ICON_Y = { strider: 2.6, hollow: 3.4, duskwing: 1.6, drifter: 1.7 };   // as world-view.js
// where the bar is on the cafe (beetle-local: x out to the right is negative, along = +z toward the bow)
export const BAR_AT = { out: 2.25, y: 0.8, depth: 0.62, shelf: { out: 1.62, y: 0.62 } };
// the view from behind the bar (beetle-local), and how far the look stick turns and tilts it
export const BAR_CAM = { at: [2.7, 4.3, -0.3], look: [-1, -0.4, 0.03], fov: 70, yaw: [-1.7, 1.7], pitch: [-0.45, 0.5] };

export function makeBarUI({ world, send, camera, outside }) {
  const { drinks: DRINKS, ingredients: ING = [], balance: BAL } = world.content, P = BAL.bar;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const layer = document.body.appendChild(mk('div', { id: 'barLayer' }));
  const prep = document.body.appendChild(mk('div', { id: 'barPrep', innerHTML: `<button class="btn" data-hot="1" aria-label="Serve it hot">${icon('hot')}</button><button class="btn" data-hot="0" aria-label="Serve it iced">${icon('iced')}</button>` }));
  prep.hidden = true;
  const tok = document.body.appendChild(mk('div', { id: 'barBottle' })); tok.hidden = true;
  // at the launcher: the bosses' specials waiting there (load one, then fire it like any drink)
  const spBtn = document.body.appendChild(mk('button', { id: 'bSpecial', className: 'btn' })); spBtn.hidden = true;
  spBtn.addEventListener('click', () => send({ type: 'drink', i: P.specialAmmo }));
  let spKey = '';
  function syncSpecial(S, me) {
    const sp = S.bar?.specials || [], show = mode === 'launch' && sp.length > 0; spBtn.hidden = !show; if (!show) return;
    const t = sp[0], key = `${t.i}/${t.ing}/${sp.length}`;
    if (key !== spKey) { spKey = key; spBtn.innerHTML = bottle(DRINKS[t.i]) + `<span class="g" style="--g:${ING[t.ing].css}">${icon(ING[t.ing].id)}</span><span class="n">${sp.length}</span>`; spBtn.style.setProperty('--c', DRINKS[t.i].css); spBtn.setAttribute('aria-label', `Load the special: ${DRINKS[t.i].name} with ${ING[t.ing].name}`); }
    spBtn.classList.toggle('sel', me.ammo === P.specialAmmo);
  }
  let mode = 'title', S0 = null, me0 = null;
  const myOrder = () => S0?.bar?.order && S0.bar.order.by === me0?.id ? S0.bar.order : null;

  // ---------------------------------------------------------------- the bar and the pantry jars, out in the world
  const G = new THREE.Group(); G.name = 'bar'; outside.scene.add(G);
  const L = 2 * P.slide.half + 0.8, A = BAR_AT;
  const top = wire(new THREE.BoxGeometry(A.depth, 0.12, L), 0xb07a48, 0x2a1a10); top.position.set(-A.out, A.y, 0); G.add(top);
  const front = wire(new THREE.BoxGeometry(0.1, A.y, L), 0x6a4a30, 0x140c08); front.position.set(-A.out - A.depth / 2 + 0.05, A.y / 2, 0); G.add(front);
  for (const z of [-L / 2 + 0.2, L / 2 - 0.2]) { const leg = wire(new THREE.BoxGeometry(0.5, A.y, 0.16), 0x6a4a30, 0x140c08); leg.position.set(-A.out, A.y / 2, z); G.add(leg); }
  // the cafe's floor on this side of the bar (the beetle itself isn't drawn from in here)
  const floor = wire(new THREE.BoxGeometry(6.2, 0.06, L + 5), 0x4a3424, 0x1a120c); floor.position.set(-A.out + 0.25 + 3.1, 0.32, 0); G.add(floor);
  // the brewer's end: a lip the bottle sets off from
  const lip = polyline([[-A.out - 0.28, A.y + 0.07, P.slide.start - 0.25], [-A.out + 0.28, A.y + 0.07, P.slide.start - 0.25]], 0xffd36b, { o: 0.8 }); G.add(lip);
  // an ingredient's fruit (art/plants.js grows it where its plant's tips are), centred on its own middle and sized to fit
  function fruitModel(k, size) {
    const f = makeFruit(ING[k].id, ING[k].color).root, box = new THREE.Box3().setFromObject(f), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const w = new THREE.Group(), k2 = size * 0.4 / Math.max(0.05, s.x, s.y, s.z); f.position.sub(c); f.visible = true; w.add(f); w.scale.setScalar(k2); return w;
  }
  // the pantry: a shelf behind the bar top with a jar per ingredient
  const sh = wire(new THREE.BoxGeometry(0.42, 0.08, L - 0.6), 0x8a6a48, 0x1a120a); sh.position.set(-A.shelf.out, A.shelf.y, 0); G.add(sh);
  const jarGap = (L - 1.4) / Math.max(1, ING.length - 1);
  const jars = ING.map((g, k) => {
    const j = new THREE.Group(); j.position.set(-A.shelf.out, A.shelf.y + 0.04, (L - 1.4) / 2 - k * jarGap); G.add(j);
    const glass = wire(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 7, 1, true), 0xd9e6e6, null); j.scale.setScalar(0.85); glass.position.y = 0.21; j.add(glass);
    const fill = wire(new THREE.CylinderGeometry(0.14, 0.13, 1, 7), g.color, g.color, { add: true, fo: 0.7 }); fill.position.y = 0.02; j.add(fill);
    const fruit = fruitModel(k, 0.8); fruit.position.y = 0.5; j.add(fruit);
    const glow = halo(g.color, 0.9, 0); glow.position.y = 0.3; j.add(glow);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.7, 6), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.3; hit.userData.k = k; j.add(hit);
    return { j, fill, glow, hit, fruit, n: -1 };
  });
  // the order's bottle on the bar (resting or sliding), its garnish on top, and a puff of steam or frost
  let bot = null, botKind = -1;
  const garn = new THREE.Group(); garn.position.y = 0.55;
  const steam = halo(0xffffff, 0.6, 0), frost = halo(0x9fe2ff, 0.6, 0);
  const shards = [];   // a smashed bottle's bits
  function bottleFor(i) {
    if (botKind === i) return bot;
    if (bot) G.remove(bot); botKind = i; bot = new THREE.Group(); const b = makeBottle(DRINKS[i].id); b.scale.setScalar(0.9); bot.add(b, garn, steam, frost);
    steam.position.y = frost.position.y = 0.7; G.add(bot); return bot;
  }
  let garnK = -2;
  function setGarnish(k) { if (k === garnK) return; garnK = k; garn.clear(); if (k >= 0) garn.add(fruitModel(k, 0.9)); }
  const v3 = new THREE.Vector3();
  function syncWorld(S, I, dt, time, show) {
    const B = I.beetle; G.visible = !!show && S.phase === 'play';
    if (!G.visible) return;
    G.position.set(B.x, B.y, B.z); G.rotation.set(0, B.h, 0);
    const pan = S.cafe.pantry || [], cap = Math.max(4, ...pan), o = S.bar?.order, mine = o && o.by === me0?.id;
    jars.forEach((J, k) => {
      const n = pan[k] || 0, lit = mine && o.g === k;
      if (n !== J.n) { J.n = n; J.fill.visible = n > 0; J.fill.scale.y = Math.max(0.02, 0.36 * n / cap); J.fill.position.y = 0.02 + J.fill.scale.y / 2; J.fruit.visible = n > 0; }
      J.j.position.y = A.shelf.y + 0.04 + (lit ? 0.18 + Math.sin(time * 6) * 0.03 : 0);
      J.glow.material.opacity = lit ? 0.85 : mine && n > 0 && o.q >= 0 ? 0.25 + 0.1 * Math.sin(time * 3 + k) : 0;
    });
    // the bottle
    const show2 = !!o && o.q >= 0;
    if (bot) bot.visible = show2;
    if (show2) {
      const b = bottleFor(o.i), at = o.sl ? slideAt(world, o.sl, o.sl.t + (I.alpha || 0) / 30) : o.at;
      b.position.set(-A.out, A.y + 0.06, at); b.rotation.y = o.sl ? o.sl.t * 2 : 0;
      setGarnish(o.g);
      steam.material.opacity = o.hot === true ? 0.5 + 0.2 * Math.sin(time * 5) : 0; frost.material.opacity = o.hot === false ? 0.55 : 0;
    }
    for (const s of [...shards]) { s.t += dt; s.v.y -= 12 * dt; s.m.position.addScaledVector(s.v, dt); if (s.t > 1.2) { G.remove(s.m); shards.splice(shards.indexOf(s), 1); } }
  }
  function smash(at, i) {
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: DRINKS[i]?.color ?? 0xffffff }));
      m.position.set(-A.out, A.y + 0.1, at); G.add(m);
      shards.push({ m, t: 0, v: new THREE.Vector3(-1 - Math.random() * 2, 2 + Math.random() * 2, Math.sign(at) * (1 + Math.random() * 2)) });
    }
  }
  // where a point along the bar top is, in the world
  const barPoint = (B, along, out = v3) => { const p = beetleToWorld(B, -A.out, A.y + 0.3, along); return out.set(p.x, p.y, p.z); };

  // ---------------------------------------------------------------- patron bubbles + boss tickets
  const bubbles = new Map(), tickets = new Map();
  layer.addEventListener('click', e => {
    if (!S0 || mode !== 'bar') return;
    const b = e.target.closest('.bb'); if (b) { if (!S0.bar?.order && !S0.cafe.brew) send({ type: 'barTake', sid: +b.dataset.sid }); return; }
    const t = e.target.closest('.tk'); if (t && !S0.bar?.order && !S0.cafe.brew) send({ type: 'barTake', bid: t.dataset.bid });
  });
  function syncBubbles(S, I, W, H) {
    const seen = new Set(), o = S.bar?.order;
    if (mode === 'bar') {
      camera.updateMatrixWorld();
      for (const s of queue(S)) {
        const p = outside.spiritPos(S, I, s.id, v3); if (!p) continue;
        p.y += (ICON_Y[s.kind] ?? 1.5) * 0.75 + 0.2 - BAL.avatar.targetH; p.project(camera);
        if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) continue;
        const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
        let b = bubbles.get(s.id);
        if (!b) { b = { el: layer.appendChild(mk('button', { className: 'bb' })), want: -1, x, y }; b.el.dataset.sid = s.id; bubbles.set(s.id, b); }
        if (b.want !== s.want) { b.want = s.want; b.el.innerHTML = bottle(DRINKS[s.want]); b.el.style.setProperty('--c', DRINKS[s.want].css); b.el.setAttribute('aria-label', `Take the order: ${DRINKS[s.want].name}`); }
        const cls = 'bb' + (s.state === 'impatient' ? ' sip' : '') + (o?.sid === s.id ? ' mine' : o ? ' busy' : '');
        if (b.el.className !== cls) b.el.className = cls;
        const pat = world.patrons[s.kind]?.patience ?? BAL.spirits.patience;
        b.el.style.setProperty('--p', s.state === 'impatient' ? 0 : clamp(s.patience / pat, 0, 1).toFixed(3));
        const k = Math.hypot(x - b.x, y - b.y) > 120 ? 1 : 0.35; b.x += (x - b.x) * k; b.y += (y - b.y) * k;
        b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) translate(-50%,-100%)`; b.el.hidden = false; seen.add(s.id);
      }
    }
    for (const [id, b] of bubbles) if (!seen.has(id)) { b.el.remove(); bubbles.delete(id); }
    // boss tickets: what each boss here wants, brewed at the Bar and sent to the launcher
    const bseen = new Set();
    if (mode === 'bar') bossTickets(S).forEach((t, n) => {
      let el = tickets.get(t.bid);
      if (!el) { el = layer.appendChild(mk('button', { className: 'tk' })); el.dataset.bid = t.bid; tickets.set(t.bid, el);
        el.innerHTML = `${icon('star')}${bottle(DRINKS[t.i])}<span class="g" style="--g:${ING[t.ing].css}">${icon(ING[t.ing].id)}</span>`;
        el.setAttribute('aria-label', `Brew the ${world.patrons[t.kind]?.name || t.name || 'boss'}'s special`); }
      el.style.left = `calc(50% + ${(n - 0.5) * 150}px)`; el.style.transform = 'translateX(-50%)';
      el.classList.toggle('mine', o?.boss === t.bid); bseen.add(t.bid);
    });
    for (const [id, el] of tickets) if (!bseen.has(id)) { el.remove(); tickets.delete(id); }
  }
  function bossTickets(S) {
    return (S.bosses?.list || []).filter(b => b.st !== 'leave' && (b.kind === 'thornback' ? !b.head?.ok : b.kind === 'matriarch')).map(b => {
      const w = bossWants(world, b.kind); return { bid: b.id, kind: b.kind, i: DRINKS.findIndex(d => d.id === w.want), ing: ING.findIndex(g => g.id === w.top) };
    }).filter(t => t.i >= 0 && t.ing >= 0).concat(kitTickets(S, world));   // and the boss kit's (sim/boss-kit.js)
  }

  // ---------------------------------------------------------------- hot / iced, and the bottle to flick
  prep.addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !myOrder()) return; const hot = b.dataset.hot === '1'; send({ type: 'barPrep', hot: myOrder().hot === hot ? null : hot }); });
  let drag = null, tokKey = '';
  tok.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!myOrder() || myOrder().q < 0 || myOrder().sl) return;
    try { tok.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests */ }
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
  });
  tok.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); while (drag.pts.length > 2 && drag.pts[drag.pts.length - 1].t - drag.pts[0].t > 120) drag.pts.shift(); drag.dx = e.clientX - drag.x0; drag.dy = e.clientY - drag.y0; });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    const a = d.pts[0], b = d.pts[d.pts.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000);
    flick((b.x - a.x) / dt, (b.y - a.y) / dt);
  };
  tok.addEventListener('pointerup', endDrag); tok.addEventListener('pointercancel', endDrag);
  // a flick of (vx, vy) screen px a second: its part along the bar, in units a second
  let pxPerUnit = { x: -60, y: 0 };
  function flick(vx, vy) {
    const o = myOrder(); if (!o) return;
    const u = pxPerUnit, l2 = u.x * u.x + u.y * u.y || 1, v = (vx * u.x + vy * u.y) / l2;
    if (o.boss) { send({ type: 'barSlide', v: 1 }); return; }   // a special goes to the launcher
    if (Math.abs(v) > 0.3) send({ type: 'barSlide', v: +v.toFixed(3) });
  }
  function syncControls(S, I, W, H) {
    const o = myOrder(), at = mode === 'bar';
    prep.hidden = !at || !o || !!o.sl;
    if (!prep.hidden) prep.querySelectorAll('button').forEach(b => b.classList.toggle('on', o.hot === (b.dataset.hot === '1')));
    tok.hidden = !at || !o || o.q < 0 || !!o.sl;
    if (tok.hidden) return;
    const key = `${o.i}/${o.g}/${o.boss ? 1 : 0}`;
    if (key !== tokKey) { tokKey = key; tok.innerHTML = bottle(DRINKS[o.i]) + (o.g >= 0 ? `<span class="g" style="--g:${ING[o.g].css}">${icon(ING[o.g].id)}</span>` : ''); tok.style.setProperty('--c', DRINKS[o.i].css); tok.classList.toggle('boss', !!o.boss); tok.setAttribute('aria-label', o.boss ? 'Send the special to the launcher' : 'Flick the bottle down the bar'); }
    // over the bottle on the bar, following the finger while it's held
    const B = I.beetle, p = barPoint(B, o.at).clone().project(camera), q = barPoint(B, o.at + 1).clone().project(camera);
    pxPerUnit = { x: (q.x - p.x) / 2 * W, y: -(q.y - p.y) / 2 * H };
    let x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H - 50;
    if (p.z > 1 || x < 50 || x > W - 50) { x = W * 0.66; y = H * 0.55; }   // turned away: keep it in reach
    if (drag) { x += clamp(drag.dx || 0, -140, 140); y += clamp(drag.dy || 0, -60, 60); }
    tok.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }

  // ---------------------------------------------------------------- stars, and what it wanted
  function starCard(S, I, e) {
    const s = S.spirits.find(o => o.id === e.sid), p = s && outside.spiritPos(S, I, s.id, new THREE.Vector3()); if (!p) return;
    p.y += 1.6; p.project(camera); if (p.z > 1) return;
    const W = innerWidth, H = innerHeight, x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
    const fits = ING.map((g, k) => k).filter(k => garnishFits(world, e.mood, k) && !P.fancy.includes(ING[k].trait)).slice(0, 3);
    const gl = fits.map(k => `<span class="${e.garnish && e.g === k ? 'ok' : ''}" style="color:${ING[k].css}">${icon(ING[k].id)}</span>`).join('');
    const tp = `<span class="${e.serve ? 'ok' : ''}" style="color:${e.temp === 'hot' ? '#ffa060' : '#9fe2ff'}">${icon(e.temp)}</span>`;
    const el = layer.appendChild(mk('div', { className: 'star', innerHTML: `<b>${'★'.repeat(e.stars)}${'☆'.repeat(3 - e.stars)}</b><div class="row">${gl}${tp}</div>` }));
    el.style.left = x + 'px'; el.style.top = y + 'px';
    setTimeout(() => el.remove(), 3400);
  }

  let lastI = null;
  return {
    BAR_CAM, layer,
    // the cauldron's spot on screen at the Bar (CSS px, from the bottom left as WebGL counts)
    potRect(W, H) { const w = Math.round(clamp(W * 0.28, 210, 360)), h = Math.round(w * 0.8); return { x: Math.round(W - w - 150), y: 0, w, h }; },
    // a tap on the view at the Bar: a pantry jar garnishes the order; returns true if it took the tap
    tapAt(ndc) {
      const o = myOrder(); if (!o || o.sl) return false;
      const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
      const h = ray.intersectObjects(jars.map(J => J.hit))[0]; if (!h) return false;
      send({ type: 'barGarnish', k: h.object.userData.k }); return true;
    },
    // every frame. show: the bar out in the world (someone is at the Bar or the cafe is open)
    frame(S, me, I, m, W, H, dt) {
      S0 = S; me0 = me; mode = m; lastI = I;
      document.body.classList.toggle('atBar', m === 'bar');
      syncWorld(S, I, dt, S.time, S.bar && (m === 'bar' || S.cafe.open || Object.values(S.players).some(p => p.mode === 'bar')));
      syncBubbles(S, I, W, H); syncControls(S, I, W, H); syncSpecial(S, me);
    },
    onEvent(e, me) {
      if (e.type === 'served' && e.how === 'bar' && !e.plain && e.by === me?.id && S0 && lastI) starCard(S0, lastI, e);
      if (e.type === 'barSmash') smash(e.at, S0?.bar?.order?.i ?? botKind);
    },
    // tests
    get pxPerUnit() { return pxPerUnit; }, flick, jars: () => jars.map(J => J.hit),
    jarOnScreen(k) { const p = jars[k].hit.getWorldPosition(new THREE.Vector3()).project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z: p.z }; },
  };
}
