// Asks reaching the brewer (sim/asks.js). Moss asked for this on 2026-12-18 and again on 2026-12-19 ("make launcher
// and server tapping empty potions send alerts to brewer"): the first pass (PR 102) showed an ask only as a toast,
// a chip in the alerts and a badge on the HUD's Brew buttons, which the brewer, watching the cauldron in the nook
// (and with those buttons hidden while a batch is on), hardly saw. Now the ask also reaches the brewer where they look:
//   in the nook    the asked jar rings and bobs on the shelf (nook-view.js), with a bubble over it: the asking
//                  station and a bell. Tap the bubble to brew that drink.
//   at Brew        a new ask from someone else pops a big banner over the cauldron, station -> drink
//   in the cabin   the asked bottles bob, glowing, over the cauldron, so anyone on the deck sees Brew is wanted
// Everything here only reads the state and sends commands.
import * as THREE from 'three';
import { icon, bottle } from './icons.js';
import { makeBottle, halo } from '../art/assets.js';
import { FROM } from './features/asks.js';

const CSS = `
#askLayer{position:fixed;inset:0;pointer-events:none;z-index:2}
.askB{position:absolute;left:0;top:0;display:flex;align-items:center;gap:2px;height:50px;padding:0 10px;border-radius:25px;color:var(--c);background:rgba(4,6,8,.82);
  border:2.5px solid var(--c);box-shadow:0 0 16px var(--c);pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;
  animation:askB 1s infinite;will-change:transform}
.askB .ic{width:30px;height:30px}.askB .ic.bell{color:#ffd36b}
.askB::after{content:"";position:absolute;left:50%;bottom:-12px;margin-left:-7px;border:7px solid transparent;border-top-color:var(--c)}
@keyframes askB{50%{box-shadow:0 0 30px var(--c),0 0 6px #fff}}
#askBanner{position:fixed;bottom:calc(var(--B) + 150px);left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:8px;padding:8px 20px 8px 14px;border-radius:30px;
  color:var(--c);background:rgba(0,0,0,.8);border:3px solid var(--c);box-shadow:0 0 28px var(--c);pointer-events:none;z-index:3;font:600 24px "Pixelify Sans",system-ui}
#askBanner[hidden]{display:none}
#askBanner .ic{width:40px;height:40px}#askBanner .ic.bell{color:#ffd36b}#askBanner .ar{opacity:.7}
#askBanner.go{animation:askIn 3.2s forwards}
@keyframes askIn{0%{opacity:0;transform:translateX(-50%) scale(.6)}8%{opacity:1;transform:translateX(-50%) scale(1.12)}14%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.askB,#askBanner.go{animation:none}}
body.watching #askLayer .askB{pointer-events:none}
`;

export function makeAskAlerts({ drinks, nook, send }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const layer = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'askLayer' }));
  const banner = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'askBanner', hidden: true }));
  banner.setAttribute('role', 'status');
  let brewNow = false, S0 = null;
  const bubbles = drinks.map((d, i) => {
    const el = layer.appendChild(Object.assign(document.createElement('button'), { className: 'askB', hidden: true }));
    el.style.setProperty('--c', d.css); el.dataset.i = i; el.dataset.k = '';
    el.addEventListener('click', () => { if (S0 && !S0.cafe.brew) send({ type: 'drink', i }); });   // brew it (with no batch of yours on the fire)
    return { el, x: 0, y: 0 };
  });
  const v = new THREE.Vector3();

  // each frame: bubbles over the asked jars while you are at Brew
  function frame(S, me, mode, W, H) {
    S0 = S; brewNow = mode === 'brew';
    const asks = brewNow ? S.asks || [] : [];
    if (asks.length) nook.cam.updateMatrixWorld();
    bubbles.forEach((b, i) => {
      const a = asks.find(q => q.i === i), p = a && nook.jarTop(i, v);
      if (p) p.project(nook.cam);
      const on = !!p && p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05;
      if (b.el.hidden === on) b.el.hidden = !on;
      if (!on) return;
      const k = a.from + (S.cafe.brew ? '/busy' : '');
      if (b.el.dataset.k !== k) {
        b.el.dataset.k = k; b.el.innerHTML = icon(a.from) + icon('bell', 'bell');
        b.el.setAttribute('aria-label', `${FROM[a.from] || 'Someone'} needs ${drinks[i].name}${S.cafe.brew ? '' : ': brew it'}`);
      }
      const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
      b.x += (x - b.x) * 0.5; b.y += (y - b.y) * 0.5;
      b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) translate(-50%,-100%)`;
    });
  }
  // a new ask (or one rung again) while you are at Brew: the banner, unless you asked it yourself
  let bannerT = 0;
  function onEvent(e, me) {
    if (e.type !== 'askBrew' || !brewNow || e.by === me?.id) return;
    const d = drinks[e.i]; if (!d) return;
    banner.style.setProperty('--c', d.css);
    banner.innerHTML = `${icon(e.from)}<span class="ar">→</span>${bottle(d)}<span>${d.name}</span>${icon('bell', 'bell')}`;
    banner.setAttribute('aria-label', `${FROM[e.from] || 'Someone'} needs ${d.name}`);
    banner.hidden = false; banner.classList.remove('go'); void banner.offsetWidth; banner.classList.add('go');
    clearTimeout(bannerT); bannerT = setTimeout(() => { banner.hidden = true; banner.classList.remove('go'); }, 3300);
  }
  return { frame, onEvent, layer, banner };
}

// In the cabin: a bottle for each ask bobbing over the cauldron in a soft glow. at: the cauldron's middle (deck space).
export function makeDeckAsks(drinks, at, parent) {
  const g = new THREE.Group(); g.position.set(at.x, 0, at.z); parent.add(g);
  const marks = drinks.map(d => {
    const m = new THREE.Group(), b = makeBottle(d.id); b.scale.setScalar(2.2); m.add(b);
    const h = halo(d.color, 2.4, 0.7); h.position.y = 0.4; m.add(h);
    m.visible = false; g.add(m); return { m, h };
  });
  function sync(S, t) {
    const asked = (S.asks || []).map(a => a.i);
    marks.forEach((k, i) => {
      const n = asked.indexOf(i); k.m.visible = n >= 0; if (n < 0) return;
      k.m.position.set((n - (asked.length - 1) / 2) * 1.0, 3.0 + Math.abs(Math.sin(t * 3.5 + i)) * 0.25, 0);
      k.m.rotation.y = Math.sin(t * 2 + i) * 0.4; k.h.material.opacity = 0.55 + 0.3 * Math.abs(Math.sin(t * 5 + i));
    });
  }
  return { group: g, sync };
}
