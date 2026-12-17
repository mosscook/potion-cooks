// Spirit levels in the client (Moss, 2026-12-17; rules in sim/levels.js, numbers in content/levels.js): a Level pill in
// the HUD's second row shows the team's level and its XP bar, with a badge counting my points to spend (it pulses
// while I have some). Tapping it opens my level card: one row per stat with its ranks and a + that spends a point.
// The card shows only my own spirit's stats; everyone else has their own. Opens any time in a run, to plan ahead.
//
//   const levels = makeLevelsUI({ world, send, row })   row: the HUD row the pill goes in
//   levels.sync(S, me)    every frame       levels.menu()   the open card (for the gamepad's focus ring), or null
//
// Its markup and styles are made here, so the feature stays in its own file.
import { icon } from './icons.js';
import { levelNeed, pointsLeft, rankOf } from '../sim/index.js';
import { devPage } from './dev.js';

export const LEVEL_CSS = '#9fb4ff';
const STYLE = `
#lvlBox{color:${LEVEL_CSS};font:inherit;cursor:pointer;pointer-events:auto;position:relative}
#lvlBox .bar{width:60px}
#lvlBox b{font:600 16px "Pixelify Sans",system-ui;color:var(--ink);min-width:10px}
#lvlBox .n{position:absolute;right:-8px;top:-8px;min-width:22px;height:22px;padding:0 5px;border-radius:11px;background:${LEVEL_CSS};color:#0a0c10;font:600 14px/22px "Pixelify Sans",system-ui;text-align:center}
#lvlBox .n:empty{display:none}
#lvlBox.ready{border-color:currentColor;animation:p 1.1s infinite}
#lvlCard{position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:6;display:flex;flex-direction:column;gap:10px;padding:14px 18px 16px;border-radius:18px;
  background:rgba(5,8,10,.94);border:2px solid ${LEVEL_CSS};width:min(420px,calc(100vw - 16px));max-height:calc(100vh - 16px);overflow:auto;box-sizing:border-box;pointer-events:auto}
#lvlHead{display:flex;align-items:center;gap:10px;margin-right:56px;min-height:48px;color:${LEVEL_CSS};font:600 18px "Pixelify Sans",system-ui}
#lvlHead .ic{width:28px;height:28px;flex:none}#lvlHead .st{color:var(--ink)}
#lvlHead .bar{flex:1;min-width:60px}#lvlHead small{color:var(--dim);font:600 15px "Pixelify Sans",system-ui}
#lvlHead .pts{display:flex;align-items:center;justify-content:center;min-width:30px;height:30px;padding:0 6px;border-radius:15px;background:${LEVEL_CSS};color:#0a0c10;font:600 17px "Pixelify Sans",system-ui;box-sizing:border-box}
#lvlHead .pts.none{background:none;color:var(--dim);border:2px solid var(--line)}
#bLvlClose{position:absolute;right:12px;top:12px;width:52px;height:52px;color:var(--dim);border-color:var(--line)}
#bLvlDev{width:44px;height:44px;border-style:dashed;color:${LEVEL_CSS};flex:none}
#lvlList{display:flex;flex-direction:column;gap:8px}
#lvlList .row{display:grid;grid-template-columns:40px 1fr auto 60px;align-items:center;gap:10px;color:var(--c);min-height:60px}
#lvlList .row>.ic{width:32px;height:32px}
#lvlList .row b{display:block;font:600 17px "Pixelify Sans",system-ui}
#lvlList .row small{display:block;color:var(--ink);font-size:13px;opacity:.85}
#lvlList .pips{display:flex;gap:4px}
#lvlList .pips i{width:10px;height:10px;border-radius:50%;border:2px solid currentColor;box-sizing:border-box}
#lvlList .pips i.on{background:currentColor;box-shadow:0 0 6px currentColor}
#lvlList .plus{width:56px;height:56px;color:var(--c);border-color:var(--c)}
#lvlList .plus.go{animation:p 1.1s infinite}
body.watching #lvlBox,body.watching #lvlCard{display:none!important}
`;

export function makeLevelsUI({ world, send, row }) {
  const L = world.content.balance.levels;
  if (!L) return { sync() {}, menu: () => null, get open() { return false; } };
  const style = document.createElement('style'); style.textContent = STYLE; document.head.appendChild(style);
  // the HUD pill
  const pill = document.createElement('button');
  pill.className = 'pill'; pill.id = 'lvlBox'; pill.hidden = true; pill.setAttribute('aria-label', 'Level');
  pill.innerHTML = `${icon('spirit')}<div class="bar"><i id="lvlBar"></i></div><b id="lvlN">1</b><span class="n" id="lvlPts"></span>`;
  row.appendChild(pill);
  // the card
  const card = document.createElement('div');
  card.id = 'lvlCard'; card.hidden = true; card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'Level');
  card.innerHTML = `<div id="lvlHead"></div><div id="lvlList"></div><button class="btn" id="bLvlClose" aria-label="Close" data-close>${icon('close')}</button>`;
  document.body.appendChild(card);
  const $ = id => document.getElementById(id);
  let open = false, lastPill = '', lastCard = '';
  pill.addEventListener('click', () => { open = !open; lastCard = ''; });
  $('bLvlClose').addEventListener('click', () => { open = false; });
  card.addEventListener('click', e => {
    const b = e.target.closest('[data-train]'); if (b && !b.disabled) { send({ type: 'train', stat: b.dataset.train }); return; }
    if (e.target.closest('#bLvlDev')) send({ type: 'devLevel' });
  });
  const dev = devPage();

  function drawCard(S, me) {
    const X = S.levels, pts = pointsLeft(S, world, me.id), max = X.lvl >= L.maxLevel, need = levelNeed(world, X.lvl);
    const key = [X.lvl, Math.floor(X.xp), pts, L.stats.map(s => rankOf(S, me.id, s.id)).join(',')].join('/');
    if (key === lastCard) return; lastCard = key;
    $('lvlHead').innerHTML = `${icon('spirit')}<span class="st">${X.lvl}</span>` +
      (max ? '' : `<div class="bar" aria-label="Team XP"><i style="width:${Math.min(1, X.xp / need) * 100}%"></i></div><small>${Math.floor(X.xp)} / ${need}</small>`) +
      `<span class="pts${pts ? '' : ' none'}" aria-label="Points to spend">${pts}</span>` +
      (dev ? `<button class="btn" id="bLvlDev" aria-label="Dev: level up">${icon('grow')}</button>` : '');
    $('lvlList').innerHTML = L.stats.map(s => {
      const r = rankOf(S, me.id, s.id), full = r >= s.max, can = pts > 0 && !full;
      return `<div class="row" style="--c:${s.c}">${icon(s.icon)}<div><b>${s.name}</b><small>${s.desc}</small></div>` +
        `<div class="pips" aria-label="${r} of ${s.max}">${Array.from({ length: s.max }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('')}</div>` +
        `<button class="btn plus${can ? ' go' : ''}" data-train="${s.id}" aria-label="${s.name} +1"${can ? '' : ' disabled'}>${icon('plus')}</button></div>`;
    }).join('');
  }

  return {
    get open() { return open; },
    menu: () => (open ? card : null),
    sync(S, me) {
      const on = S?.phase === 'play' && !!S.levels && !!me?.id;
      pill.hidden = !on; if (!on) { open = false; card.hidden = true; return; }
      const X = S.levels, pts = pointsLeft(S, world, me.id), need = levelNeed(world, X.lvl);
      const key = `${X.lvl}/${Math.floor(X.xp)}/${pts}`;
      if (key !== lastPill) {
        lastPill = key;
        $('lvlBar').style.width = (X.lvl >= L.maxLevel ? 1 : Math.min(1, X.xp / need)) * 100 + '%';
        $('lvlN').textContent = String(X.lvl); $('lvlPts').textContent = pts ? String(pts) : '';
        pill.classList.toggle('ready', pts > 0);
      }
      if (open) drawCard(S, me);
      card.hidden = !open;
    },
  };
}
