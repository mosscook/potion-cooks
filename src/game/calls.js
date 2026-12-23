// Calls across the room (sim/calls.js, sim/book.js; the unified design's PR 5): what the Bar needs and what is coming,
// as little picture bubbles that float up the right side of every iPad and fade, in the style of the asks at the
// Bar (game/ask-alerts.js: "like live stream icon bubbles"), so a child who can't shout across the room still gets
// the message. No words:
//   pinUp      the Bar's shelf lacks this garnish: a jar with it, in its colour (a few bubbles: someone fetch it)
//   pinMet     it reached the shelf: one bubble with a mint ring
//   aheadCall  a tell coming up the road (with how many), or a wave's colours: not for whoever is at the Bar's window,
//              which shows the same in its round window
//   bookNew    a new entry in the bar book: its picture with a little book on it
// Only reads events; nothing here sends a command.
import { icon, bottle } from './icons.js';
import { TELL_SVG } from './tells.js';

const LIFE = 3.0, GAP = 0.35;   // how long a bubble floats; seconds between bubbles queued together
const CSS = `
#callLayer{position:fixed;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.callB{position:absolute;left:0;top:0;width:50px;height:50px;margin:-25px 0 0 -25px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  color:var(--c);background:rgba(4,6,8,.72);border:2px solid var(--c);box-shadow:0 0 12px color-mix(in srgb,var(--c) 60%,transparent);opacity:0;
  animation:callUp var(--life) cubic-bezier(.2,.6,.4,1) both;will-change:transform,opacity}
.callB .ic,.callB svg.t{width:62%;height:62%}
.callB.jar{border-radius:14px 14px 18px 18px;border-top-width:6px}
.callB.met{border-color:#6dffb0;box-shadow:0 0 14px #6dffb0}
.callB .n{position:absolute;right:-8px;bottom:-6px;min-width:22px;height:22px;padding:0 4px;border-radius:11px;background:#000;border:1.5px solid #e9f3f1;color:#fff;font:800 13px/19px system-ui;text-align:center}
.callB .bk{position:absolute;right:-8px;top:-8px;width:22px;height:22px;padding:3px;border-radius:50%;background:#ffd36b;color:#1a1206}
.callB .bk .ic{width:100%;height:100%}
.callB .two{display:flex;gap:1px;align-items:center;justify-content:center;width:78%;height:78%}
.callB .two>*{width:50%;height:auto}
@keyframes callUp{
  0%{transform:translate(0,0) scale(.3);opacity:0}
  10%{transform:translate(calc(var(--sx) * .3),-30px) scale(1.1);opacity:1}
  45%{transform:translate(var(--sx),calc(var(--h) * -.45)) scale(1)}
  75%{transform:translate(calc(var(--sx) * -.4),calc(var(--h) * -.75)) scale(.95);opacity:.85}
  100%{transform:translate(calc(var(--sx) * .5),calc(var(--h) * -1)) scale(.8);opacity:0}}
@keyframes callFade{0%,70%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.callB{animation-name:callFade}}
`;

export function makeCalls({ content }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const layer = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'callLayer' }));
  const ING = content.ingredients || [], DR = content.drinks, cast = content.balance.regulars?.cast || [];
  let queued = 0;   // seconds until the queue is free (bubbles that come together leave one after another)
  let last = performance.now();
  const tell = mood => `<svg class="t" viewBox="0 0 16 16">${TELL_SVG[mood] || ''}</svg>`;
  const ingIc = id => icon(id);

  function bubble({ html, color, cls = '', n = null, book = false }) {
    const now = performance.now(); queued = Math.max(0, queued - (now - last) / 1000); last = now;
    const delay = queued; queued += GAP;
    const W = innerWidth, H = innerHeight, y = H * 0.6;
    const seeds = document.getElementById('seedBtns')?.getBoundingClientRect();   // the Bird's towers sit down this side (game/bird-ui.js): float up beside them
    const x = (seeds?.width && seeds.height > seeds.width ? seeds.left - 28 : W - 58) - Math.random() * 22;
    const el = layer.appendChild(document.createElement('div'));
    el.className = 'callB ' + cls; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = html + (n != null ? `<b class="n">${n}</b>` : '') + (book ? `<span class="bk">${icon('book')}</span>` : '');
    el.style.cssText = `left:${x.toFixed(0)}px;top:${y.toFixed(0)}px;--c:${color};--life:${LIFE}s;animation-delay:${delay.toFixed(2)}s;` +
      `--sx:${((Math.random() - 0.5) * 40).toFixed(0)}px;--h:${Math.round(Math.min(360, y * 0.6) + Math.random() * 50)}px`;
    el.addEventListener('animationend', () => el.remove());
    setTimeout(() => el.remove(), (LIFE + delay + 0.5) * 1000);   // a page in the background may never end the animation
  }
  // what a book entry looks like (sim/book.js pages)
  function bookPic(e) {
    if (e.page === 'ing') { const g = ING.find(o => o.id === e.id); return g && { html: ingIc(g.id), color: g.css }; }
    if (e.page === 'drink') { const d = DR.find(o => o.id === e.id); return d && { html: bottle(d), color: d.css }; }
    if (e.page === 'fix') { const [mood, id] = e.id.split(':'), g = ING.find(o => o.id === id); return g && { html: `<span class="two">${tell(mood)}${ingIc(id)}</span>`, color: g.css }; }
    if (e.page === 'fav') { const c = cast.find(o => o.name === e.id), g = c && ING.find(o => o.id === c.topping); return g && { html: ingIc(g.id), color: '#ffd36b' }; }
    return null;
  }

  // atWindow: this player is at the Bar's window (game/bar-ui.js spot 'serve'), which shows the road ahead itself
  function onEvent(e, me, atWindow = false) {
    if (e.type === 'pinUp') { const g = ING[e.k]; if (g) for (let j = 0; j < 3; j++) bubble({ html: ingIc(g.id), color: g.css, cls: 'jar' }); return; }
    if (e.type === 'pinMet') { const g = ING[e.k]; if (g) bubble({ html: ingIc(g.id), color: g.css, cls: 'jar met' }); return; }
    if (e.type === 'aheadCall') {
      if (atWindow) return;
      if (e.mood) bubble({ html: tell(e.mood), color: '#e9f3f1', n: e.n });
      else for (const i of e.pods || []) if (DR[i]) bubble({ html: bottle(DR[i]), color: DR[i].css });
      return;
    }
    if (e.type === 'bookNew') { const p = bookPic(e); if (p) bubble({ ...p, book: true }); }
  }
  return { onEvent, layer, get bubbles() { return layer.querySelectorAll('.callB').length; } };
}
