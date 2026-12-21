// HUD, station controls, toasts and the title/end card. Reads the sim state; buttons send commands.
// Controls are icon buttons (Moss, 2026-12-16): no instructions on screen, words only where an icon can't say it.
//
//   left thumb: move stick, or the drinks (Counter, Brew) / Fire and the loads (Launch)
//   right thumb: look stick, and the main action in the corner (Enter, Jump, the brewing game)
//   top left: Leave, well away from the action buttons; top right: the mini view
import { clamp, queue, nearPad, nearHatch, routeProgress, rackCount, plantAhead, matchingIngredient, forages, towerUnder, spotProblem, buildCost, towerStat, TOWER_KINDS, nextCost, moltCost, growthReady, canEvolve, runPebbles, runShare, whoOf, myPebbles, stationLocked, hasBot, packSize, gameOf } from '../sim/index.js';
import { drawing } from '../sim/waymarks.js';   // the Overseer's trail button is lit while it lays one
import { icon, bottle } from './icons.js';
import { BRANCH_CSS } from '../content/evolutions.js';
import * as CLIENT_FEATURES from './features/index.js';
import { FROM as ASK_FROM } from './features/asks.js';

const $ = id => document.getElementById(id);
const GREY = '#8ea3a6';
const hex = c => '#' + c.toString(16).padStart(6, '0');
// the loads on an arc around Fire (Launch), centred on Fire's middle: [angle from up, radius]
const LAUNCH_ARC = [[0, 152], [30, 152], [60, 152], [90, 152]];

export function makeUI(world, { send, onStart, onSpirit = null, onTown = null }) {
  const { drinks: DRINKS, white: WHITE, whiteAmmo: WHITE_I, stations: STATIONS, bots: BOTS, balance: BAL, route: RT } = world.content;
  const PATRON = id => (world.content.patrons || []).find(p => p.id === id);
  const ING = world.content.ingredients || [], FOR = BAL.forage;
  const BREW_COST = BAL.brew.cost;
  const EVO = id => (world.content.evolutions || []).find(e => e.id === id), MOLT = BAL.growth?.molt;
  let evoOpen = false, evoInfo = null, lastEvo = '', lastSave = '';
  const drinksEl = $('drinks');
  for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  // the white brew (launcher only) comes first; coloured drinks keep their indices
  drinksEl.innerHTML = [[WHITE_I, WHITE], ...DRINKS.map((d, i) => [i, d])].map(([i, d]) =>
    `<button class="btn drink" data-i="${i}" aria-label="${d.name}" style="--c:${d.css}">${bottle(d)}<span class="n"></span><span class="ing"></span><span class="ask"></span></button>`).join('');
  // a drink the rack has run out of, tapped at the Counter or the Launcher, asks the Brew station for it (sim/asks.js)
  drinksEl.addEventListener('click', e => { const b = e.target.closest('.drink'); if (b) send({ type: b.classList.contains('empty') ? 'ask' : 'drink', i: +b.dataset.i }); });
  $('act').addEventListener('click', () => send({ type: 'use' }));
  let restOn = false;
  $('bRest').addEventListener('click', () => send({ type: 'rest', on: !restOn }));
  $('bLeave').addEventListener('click', () => send({ type: 'leave' }));
  // on pointerdown, not click: Safari drops the click of a tap made while the other thumb holds the move stick (so a
  // running Beast could never harvest, Moss 2026-12-17); click stays for keyboards and the gamepad's synthetic presses
  $('bHarvest').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); send({ type: 'harvest' }); });
  $('bHarvest').addEventListener('click', e => { if (e.detail === 0) send({ type: 'harvest' }); });
  // the cafe grows: tap the Growth bar (or the title card's / town's grow button) for the evolution card. It shows the
  // whole tree any time, so the family can look ahead and plan (Moss, 2026-12-16); when the bar is full, tapping an
  // evolution it can take molts into it at the next stop. Any other node just shows what it does and what it needs.
  const openEvo = () => { evoOpen = !evoOpen; evoInfo = null; lastEvo = ''; };
  $('growBox').addEventListener('click', openEvo); $('mGrow').addEventListener('click', openEvo);
  $('bEvoTree').addEventListener('click', openEvo);
  $('bEvoClose').addEventListener('click', () => { evoOpen = false; });
  let evoPick = () => false;   // set each frame: may this node be picked right now?
  $('evoList').addEventListener('click', e => { const b = e.target.closest('[data-evo]'); if (!b) return;
    if (evoPick(b.dataset.evo)) { send({ type: 'evolve', id: b.dataset.evo }); evoOpen = false; } else { evoInfo = b.dataset.evo; lastEvo = ''; } });
  $('evoList').addEventListener('pointerover', e => { const b = e.target.closest('[data-evo]'); if (b && e.pointerType === 'mouse' && evoInfo !== b.dataset.evo) { evoInfo = b.dataset.evo; lastEvo = ''; } });
  // the avatar you go out as: picked on the Exit pad (stepping out as it), kept until you are back in (Moss, 2026-12-16)
  $('avPick').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) send({ type: 'enter', station: 'exit', kind: b.dataset.k }); });
  // the UFO's buttons: morph into the glider and back; as the UFO, drop, pour, salvage at the ground straight under it
  $('ovBtns').addEventListener('click', e => { const b = e.target.closest('[data-ov]'); if (!b || b.disabled) return;
    if (b.dataset.ov === 'morph') send({ type: 'ufoForm' });   // glider <-> UFO (sim/overseer.js)
    else send({ type: 'tower', act: b.dataset.ov, ...(b.dataset.kind && { kind: b.dataset.kind }) }); });
  // and its waymarks: a pin for the steerer, a star, a warning, a trail (on and off) on the ground under it (sim/waymarks.js)
  $('wayBtns').addEventListener('click', e => { const b = e.target.closest('[data-way]'); if (b) send({ type: 'waymark', kind: b.dataset.way }); });
  $('bStart').addEventListener('click', onStart);
  $('bKeys').addEventListener('click', () => { $('keysCard').hidden = !$('keysCard').hidden; });
  // Automate: a toggle per bot, showing the station it works
  const stationOf = id => STATIONS.find(s => s.id === id);
  $('bots').innerHTML = BOTS.map((b, i) => `<button class="btn" data-bot="${i}" aria-label="${b.name}" style="--c:${b.css}">${icon(b.icon || b.station)}</button>`).join('');
  $('bots').addEventListener('click', e => { const b = e.target.closest('[data-bot]'); if (b && !b.disabled) send({ type: 'drink', i: +b.dataset.bot }); });
  $('botBrew').innerHTML = `<svg class="ring2" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="4"/><circle id="botBrewArc" cx="42" cy="42" r="38" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="0 999"/></svg>${icon('brew')}`;
  let lastAct = null, lastStir = '', lastAlerts = '', lastRack = '', lastPack = '', lastPantry = '', lastHarvest = '', lastWaves = '';
  const WAVES = BAL.waves, TW = BAL.towers, waveResult = {};   // wave n -> 'done' | 'passed' (this client saw it)
  // after a cleared wave: Glow in and out since the last one, by icon (sim/waves.js tallies it)
  const LEDGER_ICON = { tips: 'served', bounty: 'bounty', savings: 'savings', salvage: 'salvage', walk: 'beetle', bots: 'automate', brew: 'brew', shots: 'white', towers: 'sprinkler', glowcap: 'glowcap', treasure: 'treasure', energy: 'waiter', traps: 'trap', mines: 'mine', rest: 'rest', guests: 'spirit', losses: 'feral', other: 'glow' };
  let ledgerT = null;
  function showLedger(e) {
    const L = { ...e.ledger }, ins = Object.entries(L).filter(([, v]) => v > 0), outs = Object.entries(L).filter(([, v]) => v < 0), net = Object.values(L).reduce((a, v) => a + v, 0) + e.bounty + e.savings;
    ins.push(['bounty', e.bounty]); if (e.savings) ins.push(['savings', e.savings]);
    const row = (list, cls) => list.length ? `<div class="row ${cls}">${list.map(([k, v]) => `<span aria-label="${k} ${v}">${icon(LEDGER_ICON[k] || 'glow')}${v > 0 ? '+' : ''}${v}</span>`).join('')}</div>` : '';
    const el = $('ledger'); el.innerHTML = row(ins, 'in') + row(outs, 'out') + `<div class="net">${icon('glow')}${net >= 0 ? '+' : ''}${Math.round(net)}</div>`;
    el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(ledgerT); ledgerT = setTimeout(() => { el.hidden = true; }, 6000);
  }
  const SIDE = { ahead: 'ahead', behind: 'behind', left: 'on the left', right: 'on the right' };
  // the ripe plant my Beast could pick right now (ingredient index), or -1
  const harvestable = (S, me) => me.mode === 'exit' && me.av && forages(world, me.av.kind) ? plantAhead(S, world, me.av) : -1;

  function toast(msg, color = '#e9f3f1') {
    const box = $('toasts'); const d = document.createElement('div'); d.textContent = msg; d.style.color = color; box.prepend(d);
    while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => d.remove(), 2200);
  }
  // each feature's own toasts (game/features/), by event type, and what they may use
  const TOASTS = Object.fromEntries(Object.values(CLIENT_FEATURES).flatMap(f => Object.entries(f.toasts || {})));
  const TOAST_UI = { toast, GREY, WHITE, DRINKS, ING, BAL };
  // sim events -> short toasts (what happened, never what to do). Events that carry a pid only show to that player.
  function onEvent(e, me) {
    if (e.pid && me && e.pid !== me.id && !['brewStep', 'brewed'].includes(e.type)) return;
    if (Object.hasOwn(TOASTS, e.type)) { TOASTS[e.type](e, me, TOAST_UI); return; }
    const d = e.i !== undefined ? (DRINKS[e.i] || WHITE) : null;
    switch (e.type) {
      case 'cafeOpen': toast('Cafe open', '#ffc070'); break;
      case 'cafeClosed': toast('Cafe closed', GREY); break;
      case 'navStop': toast(e.crowd === 'rush' ? 'Navigator opened up for the rush' : 'Navigator opened the cafe', '#7fe0d0'); break;
      case 'group': toast(`A group of ${e.n} ${e.kind && e.kind !== 'spirit' ? (PATRON(e.kind)?.plural || PATRON(e.kind)?.name + 's') : 'spirits'}`, DRINKS[e.want].css); break;
      case 'rush': toast(`Rush hour! ${e.n} spirits`, '#ffd36b'); break;
      case 'rushOver': toast('The rush thins out', GREY); break;
      case 'navMoveOn': toast('Navigator moved on', '#7fe0d0'); break;
      case 'served': {
        const how = { quick: 'Quick!', counter: 'Served', servor: 'Servor served', bullseye: 'Bullseye!', calmedFeral: 'Calmed a feral', white: 'Filled up', snatched: 'Snatched mid-air' }[e.how] || 'Served';
        if (e.how === 'bar') { toast(e.plain ? `Served plain +${e.tip}` : `${'★'.repeat(e.stars)}${'☆'.repeat(3 - e.stars)} +${e.tip}`, DRINKS[e.want].css); break; }   // brewed to order at the Bar (sim/bar.js)
        toast(`${e.by === 'lob' ? 'Launchor: ' + how.toLowerCase() : how} +${e.tip}`, DRINKS[e.want].css); break; }
      case 'boss': toast(`${PATRON(e.kind)?.name || e.name || 'Something big'}!`, '#ffd36b'); break;
      case 'stomp': toast('Stomp!', '#ffd36b'); break;
      case 'snatched': toast('Snatched by a Duskwing!', '#e8d8b0'); break;
      case 'refused': if (e.by === me?.id) toast('Not white, thanks', GREY); break;
      case 'deflected': if (e.by === me?.id) toast('Bounced off', GREY); break;
      case 'driftedOff': if (e.startled) toast('Drifted off', GREY); break;
      case 'nobodyWants': toast(`Nobody wants ${d.name}`, d.css); break;
      case 'outOf': case 'noAmmo': toast(`No ${d.name}`, d.css); break;
      case 'rackFull': toast('Rack full'); break;
      case 'lowGlow': toast('Low Glow', '#ff7a7a'); break;
      case 'whiteHit': if (e.by === me?.id) toast(`${e.hits}/${e.of}`, WHITE.css); break;
      case 'cafeNotOpen': toast('Opening…', '#ffc070'); break;
      case 'tooFar': if (e.pid === me?.id) { toast('Too far from the hatch', GREY); const b = $('bLeave'); b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope'); } break;
      case 'stationBusy': toast(`${STATIONS.find(s => s.id === e.station)?.name} is taken`, GREY); break;
      case 'brewStep': if (e.pid === me?.id) toast({ perfectStir: 'Perfect', sloppyStir: 'Sloppy', onTheLine: 'Perfect', notEnough: 'Not enough',
        overfilled: 'Overfilled', pickedRipe: 'Ripe', tooEarly: 'Too early', wilted: 'Wilted' }[e.kind], e.good ? DRINKS[e.game].css : GREY); break;
      case 'brewed': toast(`${e.by === 'brew' ? 'Brewor: ' : ''}+${e.kept} ${d.name}`, d.css); break;
      case 'impatient': toast('Sipping your Glow', DRINKS[e.want].css); break;
      case 'leftFull': toast('Left full, cost Glow', GREY); break;
      case 'feral': toast('Feral!', '#c08aff'); break;
      case 'feralHit': toast(`${e.braced ? 'Shell held' : 'Feral hit'} −${e.dmg}`, '#c08aff'); break;
      case 'wrongDrink': toast('Wrong drink', GREY); break;
      case 'notTheirs': toast('Not theirs', GREY); break;
      case 'miss': toast(e.by === 'lob' ? 'Launchor missed' : 'Missed', GREY); break;
      case 'waveWarn': toast(`Wave ${e.n} ${SIDE[e.side] || ''}`, '#ffd36b'); break;
      case 'wave': toast(`Wave ${e.n}! ${e.count} spirits`, '#ffd36b'); break;
      case 'waveCleared': waveResult[e.n] = 'done'; toast(`Wave ${e.n} cleared +${e.bounty + e.savings}`, '#ffd36b'); showLedger(e); break;
      case 'wavePassed': waveResult[e.n] = 'passed'; toast(`Wave ${e.n} passed`, GREY); break;
      case 'brewStart': if (e.ing !== undefined && (e.pid === me?.id || e.by === 'brew')) toast(`${e.by === 'brew' ? 'Brewor: ' : ''}${ING[e.ing].name} +${FOR.brewBonus}`, ING[e.ing].css); break;
    }
  }

  // ---- the evolution card: every branch (a row) and tier (a column) of the tree, each node in one of these states:
  //   own (taken, kept for good) · sel (the next molt) · pick (the bar is full: tap to take it) · open (it could be next)
  //   needs (the node before it in its branch first) · stage (a later life stage first) · soon (not in the game yet)
  const EVOS = world.content.evolutions || [], STAGES = world.content.stages || {};
  const BRANCHES = world.content.branches || [...new Set(EVOS.map(e => e.branch))];
  const TIERS = Math.max(1, ...EVOS.map(e => e.tier));
  const stageFor = tier => Object.values(STAGES).filter(st => st.tier >= tier).sort((a, b) => a.tier - b.tier)[0];
  function evoState(e, P, G, ready) {
    if (P.evo.includes(e.id)) return 'own';
    if (e.soon) return 'soon';
    if (!STAGES[P.stage] || e.tier > STAGES[P.stage].tier) return 'stage';
    if (!canEvolve(world, P, e.id)) return 'needs';
    if (G?.next === e.id) return 'sel';
    return ready ? 'pick' : 'open';
  }
  function evoNeed(e, state, P, G) {
    if (state === 'own') return 'Yours';
    if (state === 'soon') return 'Coming later';
    if (state === 'stage') return `Needs the ${stageFor(e.tier)?.name || 'next stage'}`;
    if (state === 'needs') { const before = EVOS.filter(o => o.branch === e.branch && o.tier === e.tier - 1).map(o => o.name);
      return `After ${before.length > 1 ? before.slice(0, -1).join(', ') + ' or ' + before[before.length - 1] : before[0]}`; }
    if (state === 'sel') return 'Next molt';
    if (state === 'pick') return 'Ready';
    if (G && !G.molt) return `${Math.max(0, Math.ceil(moltCost(world, P.evo.length) - G.pts))} more Growth`;
    return 'Can be next';
  }
  let lastHead = '', lastInfo = '';
  function drawEvo(P, G, ready, mo) {
    const key = [P.stage, P.evo.join(','), G?.next || '', ready, !!mo, evoInfo || ''].join('/');
    if (key !== lastEvo) {
      const list = $('evoList'); list.style.setProperty('--tiers', TIERS);
      list.innerHTML = BRANCHES.map(br => `<span class="br" style="--c:${BRANCH_CSS[br]}" aria-label="${br}">${icon(br)}</span>` +
        Array.from({ length: TIERS }, (_, t) => `<div class="cell">${EVOS.filter(e => e.branch === br && e.tier === t + 1).map(e => {
          const st = evoState(e, P, G, ready);
          return `<button class="btn node ${st}${evoInfo === e.id ? ' info' : ''}" data-evo="${e.id}" data-state="${st}" aria-label="${e.name}: ${e.desc} (${evoNeed(e, st, P, G)})" style="--c:${BRANCH_CSS[e.branch]}">` +
            `${st === 'stage' ? `<span class="badge">${icon('lock')}</span>` : st === 'soon' ? `<span class="badge">${icon('clock')}</span>` : ''}${icon(e.icon || e.branch)}<span>${e.name}</span><span class="tier">${'<i></i>'.repeat(e.tier)}</span></button>`;
        }).join('')}</div>`).join('')).join('');
      lastEvo = key;
    }
    // the head: the life stage, the evolutions so far, and in a run the Growth toward the next molt
    const cost = moltCost(world, P.evo.length);
    const head = `${icon('grow')}<span class="st">${STAGES[P.stage]?.name || ''}</span><small>${P.evo.length}/${EVOS.filter(e => !e.soon).length}</small>` +
      (G ? `<div class="bar" aria-label="Growth"><i style="width:${(mo ? clamp(mo.t / MOLT.time, 0, 1) : clamp(G.pts / cost, 0, 1)) * 100}%"></i></div><small>${mo ? 'Molting' : `${Math.floor(Math.min(G.pts, cost))} / ${cost}`}</small>` : '');
    if (head !== lastHead) { $('evoHead').innerHTML = head; lastHead = head; }
    // the strip under the tree: what the tapped (or hovered) node does, and what it needs; else the next molt's
    const e = EVO(evoInfo || G?.next || '');
    const info = e ? `${icon(e.icon || e.branch)}<div><b>${e.name}</b><small>${e.desc}</small><em>${evoNeed(e, evoState(e, P, G, ready), P, G)}</em></div>` : '';
    if (info !== lastInfo) { $('evoInfo').innerHTML = info; $('evoInfo').style.setProperty('--c', e ? BRANCH_CSS[e.branch] : ''); lastInfo = info; }
  }
  function sync(S, me) {
    const C = S.cafe, B = S.beetle, m = S.phase === 'play' ? me.mode : S.phase === 'title' ? 'title' : S.phase === 'town' ? 'town' : 'end', play = m !== 'title' && m !== 'end' && m !== 'town';
    const av = m === 'exit' ? (me.av?.kind ?? me.avKind ?? BAL.avatar.kind) : '';
    if (document.body.dataset.m !== m) document.body.dataset.m = m;
    if ((document.body.dataset.av || '') !== av) document.body.dataset.av = av;
    // ---- HUD
    $('hud').hidden = m === 'title' || m === 'town';   // the town has its own (game/town-ui.js)
    $('glowNum').textContent = Math.ceil(C.glow); $('glowBar').style.width = (C.glow / C.max * 100) + '%';
    $('glowBox').classList.toggle('low', C.glow < BAL.glow.low);
    const rack = Array.from({ length: C.stats?.rack ?? BAL.rack.max }, (_, i) => { const d = DRINKS[C.rack[i]]; return `<span style="${d ? `background:${d.css};border-color:${d.css}` : ''}"></span>`; }).join('');
    if (rack !== lastRack) { $('rack').innerHTML = rack; lastRack = rack; }
    const pct = clamp(routeProgress(S, world), 0, 1); $('routeBar').style.width = pct * 100 + '%'; $('routeMark').style.left = pct * 100 + '%';
    $('route').setAttribute('aria-label', `${Math.round(pct * 100)}% of the way to ${RT.town.name}`);
    const q = queue(S), waiting = q.filter(s => s.state === 'wait').length, imp = q.length - waiting;
    const craving = S.spirits.filter(s => s.state === 'crave').length;
    const steering = Object.values(S.players).some(p => p.mode === 'steer');
    const chip = (ic, color, n = '', blink = false, label = '') => `<span style="color:${color}"${blink ? ' class="blink"' : ''} aria-label="${label}">${icon(ic)}${n}</span>`;
    const alerts = m === 'title' ? '' : [
      S.crowd?.rush && chip('rush', '#ffd36b', '', true, 'Rush hour'),
      waiting && chip('wait', '#ffc070', waiting, false, 'At the window'),
      imp && chip('sip', '#ff7a7a', imp, true, 'Sipping Glow'),
      craving && chip('crave', '#9ff5e6', craving, false, 'Craving'),
      ...(S.asks || []).map(a => `<span class="ask" style="color:${DRINKS[a.i].css}" aria-label="${ASK_FROM[a.from] || 'Someone'} needs ${DRINKS[a.i].name}">${icon(a.from)}${bottle(DRINKS[a.i])}</span>`),
      C.ferals && chip('feral', '#c08aff', C.ferals, true, 'Feral'),
      !C.open && !C.bots.nav && !steering && Math.abs(B.speed) < 0.2 && chip('stopped', GREY, '', false, 'Nobody steering'),
    ].filter(Boolean).join('');
    if (alerts !== lastAlerts) { $('alerts').innerHTML = alerts; lastAlerts = alerts; }
    // ---- foraging: my avatar's pack while outside, and the pantry shelves whenever they hold something
    const forager = m === 'exit' && !!av && forages(world, av), pack = me.pack || [];
    $('packBox').hidden = !forager;
    const packN = packSize(S, world, me.id), packKey = forager ? pack.join(',') + '/' + packN : '';
    if (packKey !== lastPack) { $('pack').innerHTML = Array.from({ length: packN }, (_, i) => { const g = ING[pack[i]]; return `<span style="${g ? `background:${g.css};border-color:${g.css}` : ''}"></span>`; }).join(''); lastPack = packKey; }
    const pantry = C.pantry || [], pKey = m === 'title' ? '' : pantry.join(',');
    $('pantryBox').hidden = !pKey || !pantry.some(n => n > 0) || (!!S.bar && m !== 'exit');   // with the Bar, the pantry is the jars on the bar out in the world (game/bar-ui.js); a forager out there still sees the pill
    if (pKey !== lastPantry) { $('pantry').innerHTML = pantry.map((n, k) => n ? `<span style="--c:${ING[k].css}" aria-label="${ING[k].name} ${n}">${icon(ING[k].id)}${n}</span>` : '').join(''); lastPantry = pKey; }
    const hk = play ? harvestable(S, me) : -1, hb = $('bHarvest'), hg = hk >= 0 ? ING[world.plants[hk].g] : null;
    hb.hidden = !hg;
    const hKey = hg ? hg.id + (pack.length >= packN ? '/full' : '') : '';
    if (hKey !== lastHarvest) { hb.innerHTML = hg ? icon(hg.id) : ''; if (hg) { hb.style.setProperty('--c', hg.css); hb.setAttribute('aria-label', `Harvest ${hg.name}`); } hb.classList.toggle('full', pack.length >= packN); lastHarvest = hKey; }
    // ---- controls
    $('bLeave').hidden = !play || m === 'deck';
    const homeIn = m === 'exit' && nearHatch(S, world, me);   // outside, you climb back in only at the hatch (its halo: features/hatch.js)
    $('bLeave').disabled = m === 'exit' && !homeIn;
    $('bLeave').classList.toggle('home', homeIn);   // ...and there Leave lights up, big and glowing, as the way in
    const barWin = m === 'bar' && me.barSpot !== 'brew', barPot = m === 'bar' && !barWin;   // the Bar's two spots: its window, its cauldron (game/bar-ui.js)
    $('stick').classList.toggle('off', !(m === 'deck' || m === 'steer' || m === 'exit' || m === 'kite' || m === 'town' || barWin));   // at the Bar's window it leans you to peek
    $('swivel').classList.toggle('off', !(m === 'launch' || m === 'steer' || m === 'exit' || m === 'counter' || m === 'kite'));
    // Enter, on the deck: the icon of the station you stand at, in its colour
    const act = $('act'), np = m === 'deck' ? nearPad(world, me) : null;
    const atExit = np?.id === 'exit';   // the Exit pad shows the avatars to step out as instead of Enter
    act.hidden = m !== 'deck' || !np || atExit;
    const locked = !!np && stationLocked(S, np.id);   // a station the larva doesn't have yet: a lock, greyed
    const actKey = np ? np.id + (locked ? '/locked' : '') : '';
    if (actKey !== lastAct) {
      act.innerHTML = np ? icon(locked ? 'lock' : np.id) : ''; act.style.color = act.style.borderColor = np ? (locked ? GREY : hex(np.color)) : '';
      act.setAttribute('aria-label', np ? `${locked ? 'Locked' : 'Enter'} ${np.name}` : 'Enter'); act.disabled = !np || locked; act.classList.toggle('ready', !!np && !locked); lastAct = actKey;
    }
    // Rest, at Steer: bed the cafe down to rest and hide (sim/rest.js); pressed while it rests
    const rb = $('bRest'), resting = !!S.rest?.on; rb.hidden = !play || m !== 'steer' || !S.rest;
    if (rb.getAttribute('aria-pressed') !== String(resting)) rb.setAttribute('aria-pressed', String(resting));
    restOn = resting;
    // drinks: serve (Counter), brew a batch (Brew) or load the launcher (Launch)
    const myBrew = C.brew && C.brew.by === me.id ? C.brew : null;
    const brewish = m === 'brew' || barPot;   // the cauldron's games: at Brew, and at the Bar's cauldron (sim/bar.js)
    // at the Bar's cauldron the drinks brew a batch for the rack while no order is on, or while my order hasn't started (it
    // steps back: sim/bar.js barYield); the Brewor's batch in its own pot doesn't stop you
    const bo = S.bar?.order, yieldable = !!bo && bo.by === me.id && bo.q < 0 && !!myBrew && myBrew.presses === 0;
    // in a swarm wave, at either spot of the Bar, a drink pours a batch for the rack at once (sim/bar.js barPour): the
    // buttons show what the rack holds of each, to top up what runs low
    const pour = m === 'bar' && C.open && !!S.waves?.active && !!S.bar && ((!C.brew && !bo) || yieldable);
    const showDrinks = m === 'counter' || m === 'launch' || (m === 'brew' && !C.brew) || (barPot && ((!C.brew && !bo) || yieldable)) || pour;
    drinksEl.hidden = !showDrinks; drinksEl.classList.toggle('pour', pour);
    const shut = BAL.counter.onlyWhenOpen && !C.open;
    let k = 0;
    drinksEl.querySelectorAll('.drink').forEach(b => {
      const i = +b.dataset.i, white = i === WHITE_I, n = white ? Infinity : rackCount(S, i), ask = !white && S.asks?.find(a => a.i === i);
      b.hidden = white && m !== 'launch';
      b.querySelector('.n').textContent = pour ? n : brewish ? BREW_COST : white ? '' : n;
      b.classList.toggle('sel', (m === 'launch' && me.ammo === i) || (yieldable && bo.i === i));   // (at the cauldron: the order's own drink, already on)
      const ingEl = b.querySelector('.ing'), gk = brewish && !pour && !white ? matchingIngredient(S, world, i) : -1, ik = gk >= 0 ? ING[gk].id : '';
      if (ingEl.dataset.k !== ik) { ingEl.innerHTML = ik ? icon(ik) : ''; ingEl.dataset.k = ik; if (ik) ingEl.style.setProperty('--ic', ING[gk].css); }
      // run out at the Counter or Launcher: still tappable, to ask the brewer for it (dim, with a bell once asked);
      // at Brew, an asked drink pulses and shows which station wants it
      const empty = (m === 'counter' || m === 'launch') && n === 0;
      b.classList.toggle('empty', empty); b.classList.toggle('asked', !!ask && empty); b.classList.toggle('wanted', !!ask && brewish);
      const askEl = b.querySelector('.ask'), aKey = ask ? (brewish ? ask.from : empty ? 'bell' : '') : '';
      if (askEl.dataset.k !== aKey) { askEl.innerHTML = aKey ? icon(aKey) : ''; askEl.dataset.k = aKey; }
      b.disabled = m === 'counter' ? !empty && shut : m === 'launch' ? false : C.glow < BREW_COST;
      if (m === 'launch' && !b.hidden) { const [a, r] = LAUNCH_ARC[k++], rad = a * Math.PI / 180; b.style.left = 58 + Math.sin(rad) * r + 'px'; b.style.top = 280 - 58 - Math.cos(rad) * r + 'px'; }
      else b.style.left = b.style.top = '';
    });
    // Launch: Fire, wearing the loaded bottle
    const fire = $('bFire'); fire.hidden = m !== 'launch';
    if (m === 'launch') { const sp = me.ammo === BAL.bar?.specialAmmo ? S.bar?.specials?.[0] : null, d = sp ? DRINKS[sp.i] : DRINKS[me.ammo] || WHITE, key = 'load' + me.ammo + (sp ? '/' + sp.i : '');   // (a boss's special from the Bar: sim/bar.js)
      if (fire.dataset.load !== key) { fire.querySelector('.load')?.remove(); fire.insertAdjacentHTML('beforeend', `<span class="load" style="--c:${d.css}">${bottle(d)}</span>`); fire.dataset.load = key; } }
    // Brew: the game's button (stir, or hold to pour; the moss bulbs are tapped in the view), its tries, or Brewor at work
    const stir = $('bStir'), showStir = brewish && myBrew && myBrew.type !== 2;
    stir.hidden = !showStir;
    if (showStir) { const key = gameOf(myBrew) === 'pour' ? 'pour' : 'stir'; if (key !== lastStir) { stir.innerHTML = icon(key); stir.setAttribute('aria-label', key === 'pour' ? 'Hold to pour' : 'Stir'); stir.style.color = stir.style.borderColor = DRINKS[myBrew.type].css; lastStir = key; } }
    const dots = $('dots'); dots.hidden = !(brewish && myBrew);
    if (myBrew) { const col = DRINKS[myBrew.type].css;
      dots.innerHTML = [0, 1, 2].map(j => `<span style="border-color:${col};${j < myBrew.presses ? `background:${j < myBrew.hits ? col : '#3a3f44'}` : ''}"></span>`).join(''); }
    const bb = m === 'brew' && C.botBrew;
    $('botBrew').hidden = !bb;
    if (bb) { $('botBrew').style.color = DRINKS[bb.type].css; $('botBrewArc').setAttribute('stroke-dasharray', `${(bb.t / bb.T * 239).toFixed(1)} 999`); }
    // Automate: the bot toggles
    $('bots').hidden = m !== 'automate';
    // a bot the cafe doesn't have yet (its evolution: bots are upgrades) shows locked, dim, and can't be pressed
    if (m === 'automate') $('bots').querySelectorAll('[data-bot]').forEach(b => {
      const bot = BOTS[+b.dataset.bot], has = hasBot(S, bot); b.classList.toggle('on', !!C.bots[bot.id]);
      if (b.disabled === has) { b.disabled = !has; b.classList.toggle('locked', !has); b.setAttribute('aria-label', has ? bot.name : `${bot.name} (locked)`); }
    });
    // ---- the cafe grows: the Growth bar fills toward the next molt (then shows the molt itself), the card picks it
    const G = S.grow, P = S.prog;
    // The bar lives in the menu (game/menu.js) and comes out into the HUD only while there is something to see there:
    // an evolution to pick, or the molt under way (Moss 2026-12-19: tuck what isn't needed every moment)
    const ready = !!(play && G && growthReady(S, world) && !G.molt), mo = play && G?.molt;
    $('growBox').hidden = !play || !G || !((ready && !G.next) || mo);
    $('mGrow').hidden = !play || !G;
    if (play && G) {
      const w = (mo ? clamp(mo.t / MOLT.time, 0, 1) : clamp(G.pts / nextCost(S, world), 0, 1)) * 100 + '%';
      $('growBar').style.width = $('mGrowBar').style.width = w;
      for (const id of ['growBox', 'mGrow']) { $(id).classList.toggle('ready', ready && !G.next); $(id).classList.toggle('molting', !!mo); }
      const nTxt = String(P.evo.length || ''); if ($('evoN').textContent !== nTxt) $('evoN').textContent = $('mEvoN').textContent = nTxt;
    }
    const evoBtn = $('bEvoTree') || $('bEvoEnd'); if (evoBtn) evoBtn.hidden = !P;   // the title card's or end card's grow button
    if (!P) evoOpen = false;
    evoPick = id => ready && canEvolve(world, P, id);
    if (evoOpen) drawEvo(P, play ? G : null, ready, mo);
    else lastEvo = '';
    $('evoCard').hidden = !evoOpen;
    // the title card: your pebbles (sim/purses.js) and the family's evolutions so far
    const sKey = m === 'title' && P ? myPebbles(P, me) + '/' + P.evo.join(',') : '';
    if (sKey !== lastSave) {
      const sl = $('saveLine');   // only on the title card (the end card replaces it)
      if (sl) sl.hidden = !sKey;
      if (sKey && sl) sl.innerHTML = `<span aria-label="Your pebbles">${icon('pebble')}${myPebbles(P, me)}</span>${P.evo.length ? `<span class="evo" aria-label="Evolutions">${P.evo.map(id => `<span style="color:${BRANCH_CSS[EVO(id)?.branch]}">${icon(EVO(id)?.icon || EVO(id)?.branch || 'grow')}</span>`).join('')}</span>` : ''}`;
      lastSave = sKey;
    }
    // Exit: the avatar picker on the pad (the last pick lit), Jump outside (for the UFO only as the glider: it climbs)
    const gliding = av === 'overseer' && me.av?.kind === 'overseer' && me.av.form === 'glide';
    $('bJump').hidden = m !== 'exit' || (av === 'overseer' && !gliding);
    $('avPick').hidden = !atExit;
    if (atExit) { const k = me.avKind ?? BAL.avatar.kind; $('avPick').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.k === k)); }
    // Exit as the UFO: the morph button; as the UFO (not the glider) drop over open ground, pour and salvage over a tower
    const ov = m === 'exit' && av === 'overseer' && me.av?.kind === 'overseer';
    $('ovBtns').hidden = !ov;
    $('wayBtns').hidden = !ov || !gliding;   // waymarks are for travelling: the glider's (the UFO's buttons build)
    if (ov) $('bTrail').classList.toggle('on', !!drawing(S, me.id));   // lit while it lays a trail
    if (ov) {
      const mb = $('bMorph'), to = gliding ? 'overseer' : 'glider';
      if (mb.dataset.to !== to) { mb.dataset.to = to; mb.innerHTML = icon(to); mb.setAttribute('aria-label', gliding ? 'UFO' : 'Glide'); }
      $('ovBtns').classList.toggle('gliding', gliding);
    }
    if (ov) {
      const t = gliding ? null : towerUnder(S, world, me.av.x, me.av.z), why = t ? null : spotProblem(S, world, me.av.x, me.av.z);
      for (const k of TOWER_KINDS) {
        const b = $('b' + k[0].toUpperCase() + k.slice(1)), cost = buildCost(S, world, k); if (!b) continue;
        b.hidden = !!t || gliding; b.disabled = !!why || C.glow < cost + TW.minGlowAfter; b.classList.toggle('kit', cost === 0);
        const n = b.querySelector('.n'), txt = cost === 0 ? '◆'.repeat(S.kit.filter(i => i.kind === k).reduce((a, i) => Math.max(a, i.lvl), 0)) : String(cost); if (n.textContent !== txt) n.textContent = txt;
      }
      const pour = $('bPour'), sal = $('bSalvage');
      pour.hidden = sal.hidden = !t;
      if (t) {
        const full = !t.broken && t.hp >= towerStat(world, t, 'hp') && (t.kind !== 'sprinkler' || t.tank >= towerStat(world, t, 'tank')) && t.lvl >= 3;
        pour.disabled = full || C.glow < TW.pour.glow + TW.minGlowAfter;
        const pn = pour.querySelector('.n'), pt = String(TW.pour.glow); if (pn.textContent !== pt) pn.textContent = pt;
        const sn = sal.querySelector('.n'), st = '+' + Math.floor(t.spent * TW.salvage); if (sn.textContent !== st) sn.textContent = st;
      }
    }
    // swarm waves: a dot per wave of the map
    const X = S.waves, wOn = WAVES?.on && X && play;
    if (X && X.n === 0) for (const k in waveResult) delete waveResult[k];   // a new run
    $('waveBox').hidden = !wOn;
    if (wOn) {
      const wKey = X.n + '/' + (X.warn ? 'w' : '') + (X.active ? 'a' : '') + Object.keys(waveResult).join(',');
      if (wKey !== lastWaves) {
        $('waveDots').innerHTML = Array.from({ length: WAVES.count }, (_, i) => { const n = i + 1, r = waveResult[n];
          return `<span class="${r === 'done' ? 'done' : r === 'passed' ? 'passed' : (X.active?.n === n || X.warn?.n === n) ? 'now' : n <= X.n ? 'done' : ''}"></span>`; }).join('');
        $('waveBox').classList.toggle('warn', !!X.warn); lastWaves = wKey;
      }
    }
    $('bKeys').hidden = m !== 'title';
    if (m !== 'title') $('keysCard').hidden = true;
  }

  function showEnd(S, won, me = null) {
    const C = S.cafe, mins = Math.floor(S.time / 60), secs = String(Math.floor(S.time % 60)).padStart(2, '0');
    const stat = (ic, v, label, color = '') => `<div aria-label="${label}" style="color:${color}">${icon(ic)}<span style="color:var(--ink)">${v}</span></div>`;
    $('card').innerHTML = won
      ? `<h1>${icon('mushroom', 'big')}</h1><div class="stats">${stat('served', C.served, 'Spirits served', '#ffc070')}${stat('glow', Math.ceil(C.glow), 'Glow left', '#ffcf6b')}${stat('clock', `${mins}:${secs}`, 'Trip time', GREY)}</div>`
      : `<h1 style="color:#c08aff">${icon('glow', 'big')}</h1><div class="stats">${stat('beetle', Math.round(clamp(routeProgress(S, world), 0, 1) * 100) + '%', 'Of the way', '#7fe0d0')}${stat('served', C.served, 'Spirits served', '#ffc070')}${stat('clock', `${mins}:${secs}`, 'Trip time', GREY)}</div>`;
    // what lasts: the run's pebbles shared out evenly between its spirits (sim/purses.js; the save does the same:
    // sim/progress.js runShare): with others, your share and the whole lot split n ways; alone, the run's and your new
    // purse; and the molts it made
    if (S.prog) {
      const sh = runShare(S.prog, S, world, won), mine = me && Object.hasOwn(sh.purses, whoOf(me)) ? sh.purses[whoOf(me)] : null;
      const peb = sh.n > 1 ? stat('pebble', `+${sh.each}<small>${sh.each * sh.n + sh.left} ÷ ${sh.n}</small>`, `Pebbles: ${sh.each} each for ${sh.n} spirits`, '#d9c9a8')
        : stat('pebble', `+${runPebbles(S, world, won)}<small>${mine ?? sh.each}</small>`, 'Pebbles', '#d9c9a8');
      $('card').insertAdjacentHTML('beforeend', `<div class="stats">${peb}${S.prog.molts ? stat('grow', '+' + S.prog.molts, 'Molts', '#b6f08c') : ''}</div>`);
    }
    // into town (sim/town.js): the main button after a win, beside Play again after a loss
    const town = onTown ? `<button class="btn${won ? ' go' : ''}" id="bTown" aria-label="Into town">${icon('mushroom')}</button>` : '';
    $('card').insertAdjacentHTML('beforeend', `<div class="gorow">${won ? town : ''}<button class="btn${won && onTown ? '' : ' go'}" id="bAgain" aria-label="Play again">${icon('replay')}</button>${won ? '' : town}${onSpirit ? `<button class="btn" id="bSpiritEnd" aria-label="My spirit">${icon('spirit')}</button>` : ''}<button class="btn" id="bEvoEnd" aria-label="Evolutions" hidden>${icon('grow')}</button></div>`);
    $('card').querySelector('h1 .ic').style.cssText = 'width:96px;height:96px;margin:auto;filter:drop-shadow(0 0 14px currentColor)';
    $('bAgain').addEventListener('click', onStart); $('bSpiritEnd')?.addEventListener('click', onSpirit); $('bTown')?.addEventListener('click', onTown); $('bEvoEnd').addEventListener('click', openEvo);
    $('overlay').classList.remove('off');
  }
  const hideOverlay = () => $('overlay').classList.add('off');
  return { sync, onEvent, toast, showEnd, hideOverlay, openEvo };
}
