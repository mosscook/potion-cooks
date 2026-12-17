// The Waiter's kit selector (Moss 2026-12-17): one small round button under the minimap shows the brew the mace,
// arrows and bombs carry (a bottle in its colour; White by default). A tap opens a little tray beside it: a bottle per
// brew (White, then each drink with how many the cafe's rack holds; none left = dimmed) and, after a thin divider, the
// mace and the bulb squeezer (a test idea: it takes the mace's place). A tap on one picks it and closes the tray; a
// tap anywhere else closes it. The kit lives in the sim (sim/waiter-kit.js, command waiterKit), so it stays the same
// from one trip outside to the next and works online.
//
//   const kit = makeKitPicker({ send, content, host });
//   each frame while you are the Waiter outside: kit.sync(me, S)    kit.hide() otherwise
//   kit.pick(i) (a drink index, or content.whiteAmmo for White) · kit.toggleGear()
import { bottle } from './icons.js';
import { ICONS } from './waiter-play.js';

const CSS = `
.wk-btn{position:fixed;width:56px;height:56px;border-radius:50%;border:3px solid rgba(233,243,241,.5);background:rgba(10,14,18,.55);z-index:7;touch-action:none;
  display:flex;align-items:center;justify-content:center;color:var(--c,#f2efe6);padding:0;-webkit-user-select:none;user-select:none}
.wk-btn .ic{width:60%;height:60%}
.wk-btn.open{background:rgba(233,243,241,.18)}
.wk-tray{position:fixed;z-index:7;display:flex;align-items:center;gap:6px;padding:6px 8px;border-radius:34px;background:rgba(10,14,18,.82);border:2px solid rgba(233,243,241,.28);touch-action:none}
.wk-tray[hidden]{display:none}
.wk-opt{position:relative;width:48px;height:48px;border-radius:50%;border:2px solid rgba(233,243,241,.22);background:transparent;color:var(--c,#f2efe6);padding:0;display:flex;align-items:center;justify-content:center;touch-action:none}
.wk-opt .ic,.wk-opt svg{width:62%;height:62%}
.wk-opt.on{border-color:var(--c,#f2efe6);background:rgba(233,243,241,.14);box-shadow:0 0 10px color-mix(in srgb,var(--c,#fff) 45%,transparent)}
.wk-opt.none{opacity:.35}
.wk-opt b{position:absolute;right:-3px;bottom:-3px;min-width:18px;height:18px;border-radius:9px;background:#0b0f13;border:1.5px solid var(--c,#f2efe6);
  font:600 11px/15px "Pixelify Sans",system-ui,sans-serif;color:#e9f3f1;text-align:center;padding:0 3px;box-sizing:border-box}
.wk-sep{width:2px;height:34px;background:rgba(233,243,241,.22);margin:0 2px}
`;

export function makeKitPicker({ send, content, host = document.body }) {
  if (!document.getElementById('wk-css')) { const st = document.createElement('style'); st.id = 'wk-css'; st.textContent = CSS; document.head.append(st); }
  const W = content.whiteAmmo, drinks = content.drinks, white = content.white;
  const brews = [{ i: W, d: white }, ...drinks.map((d, i) => ({ i, d }))];   // White first
  const mk = (tag, cls, label) => { const e = document.createElement(tag); e.className = cls; if (label) { e.setAttribute('aria-label', label); e.type = 'button'; } return e; };
  const btn = mk('button', 'wk-btn', 'Brew'); btn.id = 'bKit'; btn.hidden = true;
  const tray = mk('div', 'wk-tray'); tray.id = 'kitTray'; tray.hidden = true;
  const opts = brews.map(({ i, d }) => {
    const o = mk('button', 'wk-opt', d.name); o.dataset.i = i; o.style.setProperty('--c', d.css); o.innerHTML = bottle(d) + (i === W ? '' : '<b></b>');
    o.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); k.pick(i); close(); });
    tray.append(o); return o;
  });
  tray.append(mk('div', 'wk-sep'));
  const gears = [['mace', 'Mace'], ['squeezer', 'Squeezer']].map(([g, label]) => {
    const o = mk('button', 'wk-opt', label); o.dataset.gear = g; o.innerHTML = ICONS[g];
    o.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (k.gear !== g) send({ type: 'waiterKit', gear: g }); close(); });
    tray.append(o); return o;
  });
  host.append(btn, tray);
  const close = () => { tray.hidden = true; btn.classList.remove('open'); };
  btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (tray.hidden) { tray.hidden = false; btn.classList.add('open'); place(); } else close(); });
  // a tap anywhere else closes the tray
  addEventListener('pointerdown', e => { if (!tray.hidden && !tray.contains(e.target) && e.target !== btn && !btn.contains(e.target)) close(); }, true);

  // under the minimap at its right edge; the tray opens to the left of the button
  const place = () => {
    const m = document.getElementById('inset'), r = m && m.style.display !== 'none' ? m.getBoundingClientRect() : null;
    const right = r && r.width ? innerWidth - r.right : 14, top = r && r.height ? r.bottom + 12 : 120;
    btn.style.right = right + 'px'; btn.style.top = top + 'px';
    tray.style.right = (right + 64) + 'px'; tray.style.top = (top - 2) + 'px';
  };
  addEventListener('resize', () => { if (!btn.hidden) place(); });

  let shownKey = '';
  const k = {
    btn, tray, potion: null, gear: 'mace',
    pick(i) { const p = i === W || i == null ? null : i; if (p !== k.potion) send({ type: 'waiterKit', potion: i ?? W }); },
    toggleGear() { send({ type: 'waiterKit', gear: k.gear === 'squeezer' ? 'mace' : 'squeezer' }); },
    get open() { return !tray.hidden; },
    sync(me, S) {
      if (btn.hidden) { btn.hidden = false; place(); }
      k.potion = me.kit?.potion ?? null; k.gear = me.kit?.gear ?? 'mace';
      const rack = S.cafe?.rack || [], counts = drinks.map((_, i) => rack.filter(r => r === i).length);
      const key = `${k.potion}|${k.gear}|${counts.join(',')}`; if (key === shownKey) return; shownKey = key;
      const cur = k.potion == null ? white : drinks[k.potion];
      btn.style.setProperty('--c', cur.css); btn.innerHTML = bottle(cur); btn.dataset.potion = k.potion ?? 'white';
      for (const o of opts) {
        const i = +o.dataset.i, on = i === W ? k.potion == null : k.potion === i;
        o.classList.toggle('on', on);
        if (i !== W) { o.querySelector('b').textContent = counts[i]; o.classList.toggle('none', counts[i] === 0); }
      }
      for (const o of gears) o.classList.toggle('on', o.dataset.gear === k.gear);
    },
    hide() { if (btn.hidden) return; btn.hidden = true; close(); shownKey = ''; },
  };
  return k;
}
