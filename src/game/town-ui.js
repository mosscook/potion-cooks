// The town's controls and cards (sim/town.js): the board button top left (where Leave sits everywhere else), the
// pebbles in your own purse (sim/purses.js), the evolution tree button, the sound button (the run's HUD is put away here and town has music), the action button in the right corner (talk to whoever is near, open their shop, or climb into
// the cafe at its hatch), talk bubbles over the townsfolk, and the shop card. Icon buttons, words only where they
// can't be helped: what the townsfolk say, and what a shop item is.
import { talkable, shopNear, nearBoard, nearSign, nextPrice, owned, npcDef, everyoneAboard, roadsFrom, townName, myPebbles } from '../sim/index.js';
import { icon } from './icons.js';

const CSS = `
#townUI{display:none}
body[data-m=town] #townUI{display:block}
body.watching #townUI{display:none}
#bBoard{position:fixed;left:var(--L);top:var(--T);width:56px;height:56px;color:var(--teal);border-color:var(--teal);z-index:4}
#bBoard .ic{width:52%;height:52%}
#bBoard.on{background:color-mix(in srgb,var(--teal) 26%,rgba(6,10,12,.6));box-shadow:0 0 16px rgba(127,224,208,.5)}
#townTop{position:fixed;top:var(--T);left:calc(var(--L) + 70px);display:flex;gap:10px;pointer-events:none}
#bTownEvo{width:56px;height:56px;color:#b6f08c;border-color:#b6f08c;pointer-events:auto;flex:none}
#bTownEvo .ic{width:46%;height:46%}
#pebbleBox{color:#d9c9a8}
#pebbleBox b{font:600 22px "Pixelify Sans",system-ui;color:var(--ink);min-width:28px}
#aboard{color:var(--teal);gap:4px}
#aboard .ic{width:22px;height:22px;opacity:.3}
#aboard .ic.on{opacity:1;filter:drop-shadow(0 0 5px currentColor)}
#bTownAct{position:fixed;right:var(--R);bottom:var(--B);width:104px;height:104px;color:var(--c,var(--ink));border-color:var(--c,rgba(233,243,241,.4));animation:p 1.1s infinite}
#bTownAct .ic{width:48%;height:48%}
#talkBubble{position:fixed;left:0;top:0;max-width:min(340px,70vw);padding:8px 14px 10px;border-radius:14px;background:rgba(6,10,12,.9);border:2px solid var(--c,var(--line));
  font:500 17px/1.35 system-ui,-apple-system,sans-serif;color:var(--ink);pointer-events:none;z-index:3;transform-origin:50% 100%}
#talkBubble b{display:block;font:600 14px "Pixelify Sans",system-ui;color:var(--c,var(--dim));margin-bottom:2px}
#talkBubble::after{content:"";position:absolute;left:50%;bottom:-11px;margin-left:-9px;border:9px solid transparent;border-top:10px solid var(--c,var(--line));border-bottom:0}
#shopCard,#roadsCard{position:fixed;left:50%;bottom:calc(var(--B) + 8px);transform:translateX(-50%);width:min(560px,calc(100vw - 280px));min-width:300px;padding:14px 16px 16px;border-radius:18px;
  background:rgba(6,10,12,.92);border:2px solid var(--c,var(--line));z-index:5;box-shadow:0 0 0 4px rgba(0,0,0,.6)}
#shopCard h2,#roadsCard h2{display:flex;align-items:center;gap:10px;margin:0 52px 10px 0;font:600 20px "Pixelify Sans",system-ui;color:var(--c,var(--ink))}
#shopCard h2 .ic,#roadsCard h2 .ic{width:30px;height:30px;flex:none}
#shopCard .row,#roadsCard .row{display:flex;align-items:center;gap:12px;padding:8px 0;border-top:1px solid var(--line)}
#shopCard .row>.ic,#roadsCard .row>.ic{width:40px;height:40px;flex:none;color:var(--c,var(--ink))}
#shopCard .what,#roadsCard .what{flex:1;min-width:0}
#shopCard .what b,#roadsCard .what b{display:block;font:600 17px "Pixelify Sans",system-ui}
#shopCard .what small,#roadsCard .what small{display:block;color:var(--dim);font-size:14px}
#shopCard .pips,#roadsCard .pips{display:flex;gap:4px;margin-top:4px}
#shopCard .pips i,#roadsCard .pips i{width:12px;height:12px;border-radius:50%;border:2px solid var(--line)}
#shopCard .pips i.on,#roadsCard .pips i.on{background:var(--c);border-color:var(--c)}
#shopCard .buy,#roadsCard .buy{width:auto;min-width:92px;height:52px;border-radius:26px;padding:0 14px;gap:6px;color:#d9c9a8;border-color:#d9c9a8;font:600 18px "Pixelify Sans",system-ui}
#shopCard .buy .ic,#roadsCard .buy .ic{width:24px;height:24px;flex:none}
#shopCard .buy.done,#roadsCard .buy.done{color:var(--teal);border-color:var(--teal)}
#bShopClose,#bRoadsClose{position:absolute;right:10px;top:10px;width:44px;height:44px;color:var(--dim);border-color:var(--line)}
#bShopClose .ic,#bRoadsClose .ic{width:46%;height:46%}
@media (max-height:560px){#shopCard .row,#roadsCard .row{padding:5px 0}#shopCard .what small,#roadsCard .what small{display:none}}
#shopCard .items{max-height:calc(100dvh - var(--T) - var(--B) - 150px);overflow-y:auto;overscroll-behavior:contain}
#shopCard .row>.pic{width:56px;height:56px;flex:none;margin:-8px -4px;image-rendering:pixelated}
#shopCard .buy.take.on{color:var(--teal);border-color:var(--teal);background:color-mix(in srgb,var(--teal) 22%,transparent)}
#roadPill{color:#ffcf6b;border-color:#ffcf6b;pointer-events:auto;cursor:pointer;gap:6px;font:600 17px "Pixelify Sans",system-ui;white-space:nowrap}
#roadPill .ic{width:22px;height:22px}
#roadPill>span{width:auto;height:auto}   /* the town's name: not the 24 px icon box every .pill>span gets (index.html), which let it spill under the evolution button */
#roadsCard{--c:#ffcf6b}
#roadsCard .go.on{color:var(--teal);border-color:var(--teal)}
`;

export function makeTownUI(world, { send, toast, project, onEvo = null, portrait = null }) {
  const TN = world.content.balance.town;
  const style = document.head.appendChild(document.createElement('style')); style.textContent = CSS;
  const root = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'townUI' }));
  root.innerHTML = `<button class="btn" id="bBoard" aria-label="Board the cafe" aria-pressed="false">${icon('beetle')}</button>
    <div id="townTop"><div class="pill" id="pebbleBox" aria-label="Your pebbles">${icon('pebble')}<b id="pebbleN">0</b></div><div class="pill" id="aboard" aria-label="Aboard"></div><button class="pill" id="roadPill" aria-label="Road"></button><button class="btn" id="bTownEvo" aria-label="Evolutions">${icon('grow')}</button><button class="btn" id="bTownSound" aria-label="Sound" aria-pressed="true"><span class="on">${icon('sound')}</span><span class="off">${icon('mute')}</span></button></div>
    <button class="btn" id="bTownAct" hidden aria-label="Talk"></button>
    <div id="talkBubble" hidden><b></b><span></span></div>
    <div id="shopCard" hidden role="dialog" aria-label="Shop"><h2></h2><div class="items"></div><button class="btn" id="bShopClose" data-close aria-label="Close">${icon('close')}</button></div>
    <div id="roadsCard" class="shopLike" hidden role="dialog" aria-label="Roads"><h2>${icon('map')}<span></span></h2><div class="items"></div><button class="btn" id="bRoadsClose" data-close aria-label="Close">${icon('close')}</button></div>`;
  const $ = id => document.getElementById(id);
  let shop = null, bubble = null, lastS = null, lastMe = null, act = null, lastAct = '', lastShop = '', lastAboard = '';

  $('bBoard').addEventListener('click', () => { if (lastMe?.tw) send({ type: 'board', on: !lastMe.tw.board }); });
  $('bTownEvo').addEventListener('click', () => onEvo?.());   // the evolution tree, to look over between runs (game/ui.js)
  $('bTownAct').addEventListener('click', () => action());
  $('bShopClose').addEventListener('click', () => closeShop());
  // the roads out of town (sim/travel.js): the signpost by the gate, or the pill up top, opens the card; anyone may pick
  // (the whole family goes down the one picked once everyone is aboard)
  const HERE = world.route.to, ROADS = roadsFrom(world.content, HERE);
  let roadsOpen = false, lastRoads = '';
  const openRoads = () => { closeShop(); roadsOpen = true; lastRoads = ''; };
  const closeRoads = () => { roadsOpen = false; $('roadsCard').hidden = true; };
  $('roadPill').addEventListener('click', () => (roadsOpen ? closeRoads() : openRoads()));
  $('bRoadsClose').addEventListener('click', () => closeRoads());
  $('roadsCard').addEventListener('click', e => { const b = e.target.closest('[data-road]'); if (b && !b.disabled) send({ type: 'road', to: b.dataset.road }); });
  function renderRoads(S) {
    const dest = S.travel?.dest, key = dest + '|' + roadsOpen; if (key === lastRoads) return; lastRoads = key;
    const card = $('roadsCard'); card.hidden = !roadsOpen;
    card.querySelector('h2 span').textContent = world.content.balance.town?.name || '';
    card.querySelector('.items').innerHTML = ROADS.map(r => `<div class="row">${icon(r.back ? 'prev' : 'next')}<div class="what"><b>${townName(world.content, r.to)}</b><small>${r.back ? 'Back along' : 'On along'} ${r.name}</small></div>`
      + `<button class="btn buy go ${r.key === dest ? 'on' : ''}" data-road="${r.key}" aria-pressed="${r.key === dest}" aria-label="${r.key === dest ? 'The road we take' : 'Take this road'}">${icon(r.key === dest ? 'served' : 'map')}</button></div>`).join('');
  }
  $('shopCard').addEventListener('click', e => {
    const b = e.target.closest('[data-item]'); if (b && !b.disabled) send({ type: 'buy', item: b.dataset.item });
    const t = e.target.closest('[data-pet]'); if (t && !t.disabled) send({ type: 'pet', pet: t.dataset.pet || null });   // take a pet the family owns along, or put yours away (sim/pets.js)
  });

  // what the action button would do now: talk to the nearest townsfolk (a keeper opens its shop), or board at the hatch
  function whatNow(S, me) {
    if (!S?.town || !me?.tw || me.tw.board) return null;
    const near = talkable(S, world, me)[0];
    if (near) { const shopId = TN.shops.find(s => s.keeper === near.id)?.id; return { kind: 'talk', npc: near.id, shop: shopId || null }; }
    if (nearBoard(world, me)) return { kind: 'board' };
    if (nearSign(world, me) && ROADS.length) return { kind: 'roads' };
    return null;
  }
  function action() {
    const a = act; if (!a) return false;
    if (a.kind === 'board') send({ type: 'board', on: true });
    else if (a.kind === 'roads') { if (roadsOpen) closeRoads(); else openRoads(); }
    else send({ type: 'talk', npc: a.npc });
    return true;
  }
  function openShop(id) { closeRoads(); shop = id; lastShop = ''; }
  function closeShop() { shop = null; $('shopCard').hidden = true; }
  const shopDef = id => TN.shops.find(s => s.id === id);
  const css = c => '#' + c.toString(16).padStart(6, '0');

  function renderShop(S) {
    const s = shopDef(shop), card = $('shopCard'); if (!s) return;
    const purse = myPebbles(S.prog, lastMe);   // you pay from your own purse (sim/purses.js)
    const key = shop + JSON.stringify(S.prog?.town || {}) + purse + '|' + (lastMe?.pet || '');
    if (key === lastShop) return; lastShop = key;
    card.style.setProperty('--c', css(s.cap)); card.hidden = false;
    card.querySelector('h2').innerHTML = `${icon(s.icon)}<span>${s.name}</span>`;
    card.querySelector('.items').innerHTML = s.items.map(it => {
      const n = owned(S.prog, it.id), price = nextPrice(world, S.prog, it.id), can = price != null && purse >= price;
      const pips = it.levels.map((_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('');
      const need = it.needs && !owned(S.prog, it.needs) ? s.items.find(o => o.id === it.needs) : null;   // e.g. the Buddy wings wait for the Buddy basket
      // a pet the family owns (content/pets.js): take it along, or (yours) put it away
      const mine = it.pet && n > 0 && lastMe?.pet === it.id;
      const btn = need ? `<button class="btn buy" disabled aria-label="Needs ${need.name} first">${icon('lock')}</button>`
        : it.pet && n > 0 ? `<button class="btn buy take ${mine ? 'on' : ''}" data-pet="${mine ? '' : it.id}" aria-pressed="${mine}" aria-label="${mine ? `${it.name} is with you: put away` : `Take ${it.name} along`}">${icon(mine ? 'served' : 'follow')}</button>`
        : price == null ? `<button class="btn buy done" disabled aria-label="Sold out">${icon('served')}</button>`
        : `<button class="btn buy" data-item="${it.id}" ${can ? '' : 'disabled'} aria-label="Buy ${it.name} for ${price} pebbles">${icon('pebble')}${price}</button>`;
      const pic = it.pet ? portrait?.(it.id) : null, ico = pic ? `<img class="pic" src="${pic}" alt="">` : icon(it.icon);
      return `<div class="row" data-row="${it.id}">${ico}<div class="what"><b>${it.name}</b><small>${it.what}</small>${it.pet ? '' : `<div class="pips" aria-label="${n} of ${it.levels.length}">${pips}</div>`}</div>${btn}</div>`;
    }).join('');
  }

  function onEvent(e, me) {
    if (e.pid && me && e.pid !== me.id) { if (e.type === 'boarded' && e.on && !e.all) toast(`${lastS?.players[e.pid]?.name || 'A spirit'} is aboard`, '#7fe0d0'); return; }
    const def = e.npc ? npcDef(world, e.npc) : null;
    switch (e.type) {
      case 'talk': bubble = { npc: e.npc, text: def.lines[e.line] || '', name: def.name, t: 0, life: 2.2 + (def.lines[e.line] || '').length * 0.045 }; if (e.shop) openShop(e.shop); break;
      case 'bought': { const it = shopDef(e.shop)?.items.find(i => i.id === e.item); toast(it?.pet ? `${it.name} joins the family` : `${it?.name || e.item} ${e.level}/${it?.levels.length ?? '?'}`, css(shopDef(e.shop)?.cap ?? 0xd9c9a8)); break; }
      case 'cantAfford': toast('Not enough pebbles', '#d9c9a8'); break;
      case 'pebblesShared': if (!me || e.pids?.includes(me.id)) toast(`+${e.each} pebbles each`, '#d9c9a8'); break;   // the pot shared out as the visit began (sim/purses.js)
      case 'needsFirst': toast(`${TN.shops.flatMap(o => o.items).find(i => i.id === e.needs)?.name || e.needs} first`, '#d9c9a8'); break;
      case 'boarded': if (e.on) { closeShop(); closeRoads(); } break;
      case 'setOff': toast('Off we go!', '#7fe0d0'); closeShop(); closeRoads(); break;
    }
  }

  // every frame in town: buttons, the bubble over whoever is talking, the shop card while you stand at its stall
  function frame(S, me, dt, W, H) {
    lastS = S; lastMe = me;
    if (!S?.town || S.phase !== 'town') { if (shop) closeShop(); if (roadsOpen) closeRoads(); $('talkBubble').hidden = true; bubble = null; return; }
    $('pebbleN').textContent = myPebbles(S.prog, me);
    const on = !!me?.tw?.board; $('bBoard').classList.toggle('on', on); $('bBoard').setAttribute('aria-pressed', String(on));
    const ps = Object.values(S.players), aKey = ps.map(p => p.tw?.board ? 1 : 0).join('');
    if (aKey !== lastAboard) { lastAboard = aKey; $('aboard').innerHTML = ps.map(p => icon('spirit', p.tw?.board ? 'on' : '')).join(''); $('aboard').hidden = ps.length < 2 && !on; }
    act = whatNow(S, me);
    const b = $('bTownAct'), k = act ? act.kind + (act.shop || act.npc || '') : '';
    if (k !== lastAct) {
      lastAct = k; b.hidden = !act;
      if (act?.kind === 'board') { b.innerHTML = icon('beetle'); b.style.setProperty('--c', '#7fe0d0'); b.setAttribute('aria-label', 'Board the cafe'); }
      else if (act?.kind === 'roads') { b.innerHTML = icon('map'); b.style.setProperty('--c', '#ffcf6b'); b.setAttribute('aria-label', 'Roads'); }
      else if (act) { const s = act.shop && shopDef(act.shop); b.innerHTML = icon(s ? s.icon : 'talk'); b.style.setProperty('--c', s ? css(s.cap) : '#e9f3f1'); b.setAttribute('aria-label', s ? s.name : `Talk to ${npcDef(world, act.npc).name}`); }
    }
    // the road the cafe will take (the pill up top), and the roads card while it is open
    const dest = ROADS.find(r => r.key === S.travel?.dest), pk = dest ? dest.key : '';
    if ($('roadPill').dataset.k !== pk) { $('roadPill').dataset.k = pk; $('roadPill').hidden = !dest; if (dest) $('roadPill').innerHTML = `${icon(dest.back ? 'prev' : 'next')}<span>${townName(world.content, dest.to)}</span>`; }
    if (roadsOpen && (me?.tw?.board || !ROADS.length)) closeRoads();
    renderRoads(S);
    // the shop stays open while you stand at its stall
    if (shop && shopNear(S, world, me) !== shop) closeShop();
    if (shop) renderShop(S);
    // the talk bubble, over the speaker's head, until it has been read or you walk off
    const tb = $('talkBubble');
    if (bubble) {
      bubble.t += dt;
      const p = project(bubble.npc), far = !talkable(S, world, me).some(o => o.id === bubble.npc);
      if (!p || bubble.t > bubble.life + (shop ? 6 : 0) || (far && bubble.t > 0.6)) { bubble = null; tb.hidden = true; }
      else {
        if (tb.dataset.npc !== bubble.npc + bubble.text) { tb.dataset.npc = bubble.npc + bubble.text; tb.querySelector('b').textContent = bubble.name; tb.querySelector('span').textContent = bubble.text;
          const sh = TN.shops.find(s => s.keeper === bubble.npc); tb.style.setProperty('--c', sh ? css(sh.cap) : '#8ea3a6'); }
        tb.hidden = false;
        const w = tb.offsetWidth, h = tb.offsetHeight, x = Math.max(8, Math.min(W - w - 8, p.x - w / 2));
        let y = Math.max(8, p.y - h - 14);
        const sc = $('shopCard'); if (shop && !sc.hidden) y = Math.max(8, Math.min(y, sc.getBoundingClientRect().top - h - 8));   // a long shop card (the pets) reaches up past the keeper's head: keep the words above it
        tb.style.transform = `translate(${x.toFixed(0)}px,${y.toFixed(0)}px)`;
      }
    } else tb.hidden = true;
  }
  return {
    onEvent, frame, action, closeShop,
    get shop() { return shop; }, get act() { return act; }, get roadsOpen() { return roadsOpen; }, openRoads, closeRoads, get bubble() { return bubble && { npc: bubble.npc, text: bubble.text }; },
    // Escape / Q / a controller's B: shut the shop card first, else nothing (the board button sits top left)
    back() { if (shop) { closeShop(); return true; } if (roadsOpen) { closeRoads(); return true; } return false; },
    menu() { return shop && !$('shopCard').hidden ? $('shopCard') : roadsOpen && !$('roadsCard').hidden ? $('roadsCard') : null; },
    everyoneAboard: S => everyoneAboard(S),
  };
}
