// The bar book (sim/book.js; the unified design's PR 5): it sits at the Bar's window and fills in as the family
// plays, all pictures, a question mark for what is still to find. A round book button by the Bar's spot button opens
// it (a gold dot on it says something new went in); four tabs:
//   tells       each tell (drowsy rings, a spark, a rain cloud, crumbs) and the garnishes that answer it
//   garnishes   every ingredient, with its nature (frost: it warms a chilly patron; heat: it cools a toasty one; a
//               star: it fits anyone)
//   potions     every drink the cafe can make
//   regulars    each regular's usual drink and, once found, its favourite garnish
// Only reads the state (S.prog.book, S.prog.regs); nothing here sends a command.
import { icon, bottle } from './icons.js';
import { TELL_SVG } from './tells.js';
import { fixIds, inBook } from '../sim/index.js';

const CSS = `
#bBook{position:fixed;right:calc(var(--R) + 240px);bottom:calc(var(--B) + 24px);width:64px;height:64px;color:#ffd36b;border-color:#ffd36b}
#bBook .ic{width:56%;height:56%}
#bBook .dot{position:absolute;right:-2px;top:-2px;width:16px;height:16px;border-radius:50%;background:#ffd36b;border:2px solid #000;animation:bookDot 1.2s ease-in-out infinite}
@keyframes bookDot{50%{transform:scale(1.3)}}
#bookCard{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:7;width:min(92vw,760px);max-height:min(86vh,640px);display:flex;flex-direction:column;gap:12px;
  padding:14px;border-radius:20px;background:rgba(14,10,6,.95);border:2px solid #ffd36b;box-shadow:0 0 30px rgba(255,211,107,.25);pointer-events:auto;color:#e9f3f1}
#bookCard .tabs{display:flex;gap:10px;align-items:center}
#bookCard .tab{width:auto;min-width:96px;height:56px;gap:6px;padding:0 12px;border-radius:28px;font:800 16px/1 system-ui;color:#c9b48a;border-color:#6a5a3a}
#bookCard .tab.on{color:#1a1206;background:#ffd36b;border-color:#ffd36b}
#bookCard .tab .ic,#bookCard .tab svg.t{width:28px;height:28px}
#bookCard .x{margin-left:auto;width:52px;height:52px}
#bookCard .page{overflow:auto;display:flex;flex-direction:column;gap:10px;padding:2px}
#bookCard .row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
#bookCard .grid{display:flex;gap:10px;flex-wrap:wrap}
#bookCard .pair{display:flex;gap:4px;padding:5px;border-radius:21px;background:rgba(255,211,107,.06)}
#bookCard .lead{width:58px;height:58px;display:flex;align-items:center;justify-content:center;border-radius:50%;background:rgba(255,255,255,.06)}
#bookCard .lead svg{width:44px;height:44px}
#bookCard .tile{position:relative;width:74px;height:74px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:rgba(255,255,255,.05);border:2px solid var(--c,#4a4030);color:var(--c,#6a5a3a)}
#bookCard .tile .ic{width:58%;height:58%}
#bookCard .tile.no{--c:#3a3428;color:#6a5a3a;font:800 32px/1 system-ui}
#bookCard .tile .nat{position:absolute;right:3px;bottom:3px;width:22px;height:22px}
#bookCard .tile .sub{position:absolute;left:3px;top:3px;width:26px;height:26px;color:var(--s)}
#bookCard .tile .sub .ic{width:100%;height:100%}
`;
const STAR = '<polygon points="8,1.5 9.9,6 14.6,6.2 10.9,9.2 12.2,13.8 8,11.2 3.8,13.8 5.1,9.2 1.4,6.2 6.1,6" fill="#ffd36b"/>';
const svg16 = b => `<svg class="t" viewBox="0 0 16 16">${b}</svg>`;

export function makeBookUI({ world }) {
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const C = world.content, ING = C.ingredients || [], DR = C.drinks, cast = C.balance.regulars?.cast || [], BAR = C.balance.bar;
  const btn = document.body.appendChild(Object.assign(document.createElement('button'), { id: 'bBook', className: 'btn', innerHTML: icon('book') }));
  btn.hidden = true; btn.setAttribute('aria-label', 'The bar book');
  const card = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'bookCard' })); card.hidden = true;
  card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'The bar book');
  const TABS = [
    { id: 'fix', ic: svg16(TELL_SVG.sleepy), name: 'Tells' },
    { id: 'ing', ic: icon('emberberry'), name: 'Garnishes' },
    { id: 'drink', ic: icon('ember'), name: 'Potions' },
    { id: 'fav', ic: icon('spirit'), name: 'Regulars' },
  ];
  let tab = 'fix', key = '', fresh = false, book = null, regs = null;

  const tile = (found, html, color, extra = '') => found ? `<span class="tile" style="--c:${color}">${html}${extra}</span>` : '<span class="tile no">?</span>';
  const ingTile = (id, found) => { const g = ING.find(o => o.id === id); return g ? tile(found, icon(g.id), g.css) : ''; };
  const natOf = g => svg16(g.nature === 'warm' ? TELL_SVG.chilly : g.nature === 'cool' ? TELL_SVG.toasty : STAR).replace('class="t"', 'class="nat"');
  const counts = page => {
    if (page === 'fix') { const all = fixIds(world); return [all.filter(id => inBook(book, 'fix', id)).length, all.length]; }
    const all = page === 'ing' ? ING.map(g => g.id) : page === 'drink' ? DR.map(d => d.id) : cast.map(c => c.name);
    return [all.filter(id => inBook(book, page, id)).length, all.length];
  };
  function pageHtml() {
    if (tab === 'fix') return (BAR?.moods || []).map(m => `<div class="row"><span class="lead">${svg16(TELL_SVG[m.id] || '')}</span>` +
      fixIds(world).filter(id => id.startsWith(m.id + ':')).map(id => ingTile(id.split(':')[1], inBook(book, 'fix', id))).join('') + '</div>').join('');
    if (tab === 'ing') return '<div class="grid">' + ING.map(g => tile(inBook(book, 'ing', g.id), icon(g.id), g.css, natOf(g))).join('') + '</div>';
    if (tab === 'drink') return '<div class="grid">' + DR.map(d => tile(inBook(book, 'drink', d.id), bottle(d), d.css)).join('') + '</div>';
    return '<div class="grid">' + cast.map(c => {
      const met = (regs?.[c.name] | 0) > 0 || inBook(book, 'fav', c.name), d = DR.find(o => o.id === c.usual);
      return `<span class="pair">${tile(met, bottle(d || DR[0]), d?.css || '#e9f3f1', `<span class="sub" style="--s:#ffd36b">${icon('spirit')}</span>`)}${ingTile(c.topping, inBook(book, 'fav', c.name))}</span>`;
    }).join('') + '</div>';
  }
  function draw() {
    const k = JSON.stringify([tab, book, regs]); if (k === key) return; key = k;
    card.innerHTML = `<div class="tabs">${TABS.map(t => { const [n, of] = counts(t.id); return `<button class="btn tab${t.id === tab ? ' on' : ''}" data-t="${t.id}" aria-label="${t.name}: ${n} of ${of}">${t.ic}<span>${n}/${of}</span></button>`; }).join('')}` +
      `<button class="btn x" data-x="1" aria-label="Close">${icon('close')}</button></div><div class="page">${pageHtml()}</div>`;
  }
  function open(on = card.hidden) { card.hidden = !on; if (on) { fresh = false; btn.querySelector('.dot')?.remove(); key = ''; draw(); } }
  btn.addEventListener('click', () => open());
  card.addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t) { tab = t.dataset.t; draw(); return; }
    if (e.target.closest('[data-x]')) open(false);
  });

  // every frame: the button shows at the Bar's window; the card stays only while you are there
  function frame(S, atWindow) {
    book = S.prog?.book || null; regs = S.prog?.regs || null;
    const show = !!atWindow && S.phase === 'play' && !S.lobby;
    btn.hidden = !show; if (!show && !card.hidden) open(false);
    if (!card.hidden) draw();
  }
  function onEvent(e) { if (e.type === 'bookNew' && !fresh && card.hidden) { fresh = true; btn.insertAdjacentHTML('beforeend', '<span class="dot"></span>'); } }
  return { frame, onEvent, open, get isOpen() { return !card.hidden; }, card, btn };
}
