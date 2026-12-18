// The Overseer's sleepy brew button (Moss 2026-12-18: "Drop soothing sleepy white potion brews to stun patrons";
// sim/sleepy.js). One round button left of the tower buttons (clear of the waymark column on the right edge): a white bottle with a z, a pip for each
// bottle in hand, and a ring that fills as the next one brews. A tap (or F, or the pad's LT) lets one fall from the
// carriage onto the ground under it; with none in hand the button is dimmed.
//
//   const drop = makeSleepyButton({ send, world });
//   each frame: drop.sync(me, S) while you are the Overseer outside, drop.hide() otherwise
import { icon } from './icons.js';
import { sleepyCarry } from '../sim/index.js';

const CSS = `
.sd-btn{position:fixed;right:calc(var(--R,18px) + 200px);bottom:calc(var(--B,18px) + 112px);width:72px;height:72px;border-radius:50%;z-index:7;
  border:3px solid #eaf6ff;background:rgba(10,14,18,.55);color:#eaf6ff;padding:0;display:flex;align-items:center;justify-content:center;
  touch-action:none;-webkit-user-select:none;user-select:none}
.sd-btn[hidden]{display:none}
.sd-btn .ic{width:54%;height:54%}
.sd-btn.none{opacity:.4}
.sd-btn.go{background:rgba(234,246,255,.25)}
.sd-btn svg.ring{position:absolute;inset:-3px;width:calc(100% + 6px);height:calc(100% + 6px);transform:rotate(-90deg);pointer-events:none}
.sd-btn .pips{position:absolute;bottom:-9px;left:50%;transform:translateX(-50%);display:flex;gap:4px}
.sd-btn .pips i{width:9px;height:9px;border-radius:50%;border:1.5px solid #eaf6ff;background:#0b0f13}
.sd-btn .pips i.on{background:#eaf6ff}
body.watching .sd-btn{display:none}
`;

export function makeSleepyButton({ send, world, host = document.body }) {
  if (!document.getElementById('sd-css')) { const st = document.createElement('style'); st.id = 'sd-css'; st.textContent = CSS; document.head.append(st); }
  const C = world.content.balance.sleepy;
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn sd-btn'; btn.id = 'bSleepy'; btn.hidden = true;
  btn.setAttribute('aria-label', 'Drop sleepy brew');
  btn.innerHTML = icon('sleepy') + '<svg class="ring" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18.5" fill="none" stroke="#eaf6ff" stroke-width="2" stroke-opacity=".55" pathLength="100" stroke-dasharray="0 100"/></svg>'
    + `<span class="pips">${'<i></i>'.repeat(C?.carry || 3)}</span>`;
  host.append(btn);
  const ring = btn.querySelector('svg.ring circle'), pips = [...btn.querySelectorAll('.pips i')];
  const o = { active: false };
  let flash = 0, last = '';
  const go = () => { if (!o.active) return; send({ type: 'sleepyDrop' }); btn.classList.add('go'); clearTimeout(flash); flash = setTimeout(() => btn.classList.remove('go'), 150); };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); go(); });
  addEventListener('keydown', e => { if (o.active && !e.repeat && e.code === 'KeyF') go(); });

  o.hide = () => { if (!o.active) return; o.active = false; btn.hidden = true; };
  o.sync = (me, S) => {
    if (!me || me.mode !== 'exit' || me.av?.kind !== 'overseer' || !C) { o.hide(); return; }
    if (!o.active) { o.active = true; btn.hidden = false; }
    const c = sleepyCarry(S, world, me.id), fill = c.n < C.carry && c.t > 0 ? Math.round((1 - c.t / C.refill) * 100) : 0;
    const key = c.n + '/' + fill; if (key === last) return; last = key;
    pips.forEach((p, i) => p.classList.toggle('on', i < c.n));
    btn.classList.toggle('none', c.n < 1);
    ring.setAttribute('stroke-dasharray', `${fill} 100`);
  };
  return o;
}
