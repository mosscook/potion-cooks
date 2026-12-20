// Asks reaching the brewer (sim/asks.js). Moss asked for this on 2026-12-18 and again on 2026-12-19 ("make launcher
// and server tapping empty potions send alerts to brewer"): the first pass (PR 102) showed an ask only as a toast,
// a chip in the alerts and a badge on the HUD's Brew buttons, which the brewer, watching the cauldron in the nook,
// hardly saw. Moss then asked for them to be simple, "like live stream icon bubbles that bubble up from the bottom and
// fade like when you hit like or send an emote on an ig livestream". So at Brew:
//   a new ask     a little burst of bubbles (the wanted bottle, the first wearing the asking station's badge) floats up
//                 from that drink's button, swaying, and fades
//   while it's up one more bubble drifts up every few seconds, until the drink is back on the rack
// Only reads the state; nothing here sends a command.
import { icon, bottle } from './icons.js';

const BURST = 5, TRICKLE = 3.5, LIFE = 2.6;   // bubbles in a new ask's burst; seconds between the reminder ones; how long one floats
const CSS = `
#askLayer{position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.askB{position:absolute;left:0;top:0;width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  color:var(--c);background:rgba(4,6,8,.7);border:2px solid var(--c);box-shadow:0 0 10px color-mix(in srgb,var(--c) 60%,transparent);opacity:0;
  animation:askUp var(--life) cubic-bezier(.2,.6,.4,1) both;will-change:transform,opacity}
.askB .ic{width:64%;height:64%}
.askB .from{position:absolute;right:-7px;top:-7px;width:22px;height:22px;padding:2px;border-radius:50%;background:#000;border:1.5px solid var(--c)}
.askB .from .ic{width:100%;height:100%}
@keyframes askUp{
  0%{transform:translate(0,0) scale(.3);opacity:0}
  12%{transform:translate(calc(var(--sx) * .3),-40px) scale(1.1);opacity:1}
  40%{transform:translate(var(--sx),calc(var(--h) * -.4)) scale(1)}
  70%{transform:translate(calc(var(--sx) * -.4),calc(var(--h) * -.7)) scale(.95);opacity:.85}
  100%{transform:translate(calc(var(--sx) * .5),calc(var(--h) * -1)) scale(.8);opacity:0}}
@keyframes askFade{0%,70%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.askB{animation-name:askFade}}
`;

export function makeAskAlerts({ drinks }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const layer = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'askLayer' }));
  let brewNow = false, H = 820;
  const next = new Map();   // drink -> seconds to its next reminder bubble

  // where drink i's bubbles start: its button at the bottom left, or that spot when the buttons are hidden
  function from(i) {
    const b = document.querySelector(`#drinks .drink[data-i="${i}"]`), r = b && !b.hidden && b.offsetParent ? b.getBoundingClientRect() : null;
    return r ? [r.left + r.width / 2, r.top] : [70 + i * 96, H - 120];
  }
  function bubble(i, by, delay = 0) {
    const d = drinks[i]; if (!d) return;
    const [x, y] = from(i), el = layer.appendChild(document.createElement('div'));
    el.className = 'askB'; el.dataset.i = i; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = bottle(d) + (by ? `<span class="from">${icon(by)}</span>` : '');
    el.style.cssText = `left:${(x + (Math.random() - 0.5) * 24).toFixed(0)}px;top:${y.toFixed(0)}px;--c:${d.css};--life:${LIFE}s;animation-delay:${delay}s;` +
      `--sx:${((Math.random() - 0.5) * 50).toFixed(0)}px;--h:${Math.round(Math.min(380, y * 0.55) + Math.random() * 60)}px`;
    el.addEventListener('animationend', () => el.remove());
    setTimeout(() => el.remove(), (LIFE + delay + 0.5) * 1000);   // a page in the background may never end the animation
  }

  // each frame: the reminder bubbles while asks stay up
  function frame(S, me, mode, W, h, dt = 0) {
    H = h; brewNow = mode === 'brew' || mode === 'bar';
    const asks = brewNow ? S.asks || [] : [];
    for (const i of [...next.keys()]) if (!asks.some(a => a.i === i)) next.delete(i);
    for (const a of asks) {
      const t = (next.get(a.i) ?? TRICKLE) - dt;
      if (t <= 0) { bubble(a.i, a.from); next.set(a.i, TRICKLE); } else next.set(a.i, t);
    }
  }
  // a new ask (or one rung again) while you are at Brew: the burst, unless you asked it yourself
  function onEvent(e, me) {
    if (e.type !== 'askBrew' || !brewNow || e.by === me?.id) return;
    for (let k = 0; k < BURST; k++) bubble(e.i, k === 0 ? e.from : null, k * 0.18);
    next.set(e.i, TRICKLE);
  }
  return { frame, onEvent, layer };
}
