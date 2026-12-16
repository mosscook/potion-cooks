// HUD, station controls, toasts and the title/end card. Reads the sim state; buttons send commands.
// Controls are icon buttons (Moss, 2026-12-16): no instructions on screen, words only where an icon can't say it.
//
//   left thumb: move stick, or the drinks (Counter, Brew) / Fire and the loads (Launch)
//   right thumb: look stick, and the main action in the corner (Enter, Jump, the brewing game)
//   top left: Leave, well away from the action buttons; top right: the mini view
import { clamp, queue, nearPad, nearHatch, routeProgress, rackCount, nearestPlant, matchingIngredient, forages, towerUnder, spotProblem, buildCost, towerStat, nextCost, growthReady, evoChoices, runPebbles } from '../sim/index.js';
import { icon, bottle } from './icons.js';

const $ = id => document.getElementById(id);
const GREY = '#8ea3a6';
const hex = c => '#' + c.toString(16).padStart(6, '0');
// the loads on an arc around Fire (Launch), centred on Fire's middle: [angle from up, radius]
const LAUNCH_ARC = [[0, 152], [30, 152], [60, 152], [90, 152]];

export function makeUI(world, { send, onStart, onSpirit = null }) {
  const { drinks: DRINKS, white: WHITE, whiteAmmo: WHITE_I, stations: STATIONS, bots: BOTS, balance: BAL, route: RT } = world.content;
  const PATRON = id => (world.content.patrons || []).find(p => p.id === id);
  const ING = world.content.ingredients || [], FOR = BAL.forage;
  const BREW_COST = BAL.brew.cost;
  const EVO = id => (world.content.evolutions || []).find(e => e.id === id), MOLT = BAL.growth?.molt;
  const BRANCH_CSS = { legs: '#7fe0d0', sac: '#ffcf6b', shell: '#c08aff', kitchen: '#ffc070', crew: '#9ff5e6' };
  let evoOpen = false, lastEvo = '', lastSave = '';
  const drinksEl = $('drinks');
  for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
  // the white brew (launcher only) comes first; coloured drinks keep their indices
  drinksEl.innerHTML = [[WHITE_I, WHITE], ...DRINKS.map((d, i) => [i, d])].map(([i, d]) =>
    `<button class="btn drink" data-i="${i}" aria-label="${d.name}" style="--c:${d.css}">${bottle(d)}<span class="n"></span><span class="ing"></span></button>`).join('');
  drinksEl.addEventListener('click', e => { const b = e.target.closest('.drink'); if (b) send({ type: 'drink', i: +b.dataset.i }); });
  $('act').addEventListener('click', () => send({ type: 'use' }));
  $('bLeave').addEventListener('click', () => send({ type: 'leave' }));
  $('bHarvest').addEventListener('click', () => send({ type: 'harvest' }));
  // the cafe grows: tap the Growth bar for the evolution card; tap an evolution to molt into it at the next stop
  $('growBox').addEventListener('click', () => { evoOpen = !evoOpen; lastEvo = ''; });
  $('bEvoClose').addEventListener('click', () => { evoOpen = false; });
  $('evoList').addEventListener('click', e => { const b = e.target.closest('[data-evo]'); if (b) { send({ type: 'evolve', id: b.dataset.evo }); evoOpen = false; } });
  // the avatar you go out as: picked on the Exit pad (stepping out as it), kept until you are back in (Moss, 2026-12-16)
  $('avPick').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) send({ type: 'enter', station: 'exit', kind: b.dataset.k }); });
  // the Overseer's tower buttons: drop, pour, salvage at the ground straight under it
  $('ovBtns').addEventListener('click', e => { const b = e.target.closest('[data-ov]'); if (b && !b.disabled) send({ type: 'tower', act: b.dataset.ov, ...(b.dataset.kind && { kind: b.dataset.kind }) }); });
  $('bStart').addEventListener('click', onStart);
  $('bKeys').addEventListener('click', () => { $('keysCard').hidden = !$('keysCard').hidden; });
  // Automate: a toggle per bot, showing the station it works
  const stationOf = id => STATIONS.find(s => s.id === id);
  $('bots').innerHTML = BOTS.map((b, i) => `<button class="btn" data-bot="${i}" aria-label="${b.name}" style="--c:${b.css}">${icon(b.station)}</button>`).join('');
  $('bots').addEventListener('click', e => { const b = e.target.closest('[data-bot]'); if (b) send({ type: 'drink', i: +b.dataset.bot }); });
  $('botBrew').innerHTML = `<svg class="ring2" viewBox="0 0 84 84"><circle cx="42" cy="42" r="38" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="4"/><circle id="botBrewArc" cx="42" cy="42" r="38" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="0 999"/></svg>${icon('brew')}`;
  let lastAct = null, lastStir = '', lastAlerts = '', lastRack = '', lastPack = '', lastPantry = '', lastHarvest = '', lastWaves = '';
  const WAVES = BAL.waves, TW = BAL.towers, waveResult = {};   // wave n -> 'done' | 'passed' (this client saw it)
  // after a cleared wave: Glow in and out since the last one, by icon (sim/waves.js tallies it)
  const LEDGER_ICON = { tips: 'served', bounty: 'bounty', savings: 'savings', salvage: 'salvage', walk: 'beetle', bots: 'automate', brew: 'brew', shots: 'white', towers: 'sprinkler', energy: 'waiter', losses: 'feral', other: 'glow' };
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
  const harvestable = (S, me) => me.mode === 'exit' && me.av && forages(world, me.av.kind) ? nearestPlant(S, world, me.av.x, me.av.z, FOR.pickReach, true, me.av.y) : -1;

  function toast(msg, color = '#e9f3f1') {
    const box = $('toasts'); const d = document.createElement('div'); d.textContent = msg; d.style.color = color; box.prepend(d);
    while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => d.remove(), 2200);
  }
  // sim events -> short toasts (what happened, never what to do). Events that carry a pid only show to that player.
  function onEvent(e, me) {
    if (e.pid && me && e.pid !== me.id && !['brewStep', 'brewed'].includes(e.type)) return;
    const d = e.i !== undefined ? (DRINKS[e.i] || WHITE) : null;
    switch (e.type) {
      case 'cafeOpen': toast('Cafe open', '#ffc070'); break;
      case 'sapped': toast(`Sapped −${e.glow}${e.lost ? ` · pack spilled` : ''}`, '#c08aff'); break;
      case 'bramHeart': toast(`Bramble heart +${e.glow}`, '#ffcf6b'); break;
      case 'shadowSpot': toast('Spotted!', '#ff3d7f'); break;
      case 'shadowStun': if (e.by === me?.id) toast('Dazzled', WHITE.css); break;
      case 'cafeClosed': toast('Cafe closed', GREY); break;
      case 'navStop': toast(e.crowd === 'rush' ? 'Navigator opened up for the rush' : 'Navigator opened the cafe', '#7fe0d0'); break;
      case 'group': toast(`A group of ${e.n} ${e.kind && e.kind !== 'spirit' ? (PATRON(e.kind)?.plural || PATRON(e.kind)?.name + 's') : 'spirits'}`, DRINKS[e.want].css); break;
      case 'rush': toast(`Rush hour! ${e.n} spirits`, '#ffd36b'); break;
      case 'rushOver': toast('The rush thins out', GREY); break;
      case 'navMoveOn': toast('Navigator moved on', '#7fe0d0'); break;
      case 'served': {
        const how = { quick: 'Quick!', counter: 'Served', servor: 'Servor served', bullseye: 'Bullseye!', calmedFeral: 'Calmed a feral', white: 'Filled up', snatched: 'Snatched mid-air' }[e.how] || 'Served';
        toast(`${e.by === 'lob' ? 'Launchor: ' + how.toLowerCase() : how} +${e.tip}`, DRINKS[e.want].css); break; }
      case 'boss': toast(`${PATRON(e.kind)?.name || 'Something big'}!`, '#ffd36b'); break;
      case 'stomp': toast('Stomp!', '#ffd36b'); break;
      case 'snatched': toast('Snatched by a Duskwing!', '#e8d8b0'); break;
      case 'refused': if (e.by === me?.id) toast('Not white, thanks', GREY); break;
      case 'deflected': if (e.by === me?.id) toast('Bounced off', GREY); break;
      case 'driftedOff': if (e.startled) toast('Drifted off', GREY); break;
      case 'nobodyWants': toast(`Nobody wants ${d.name}`, d.css); break;
      case 'outOf': case 'noAmmo': toast(`No ${d.name}`, d.css); break;
      case 'cauldronBusy': toast('Brewor is brewing', '#c49bff'); break;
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
      case 'harvested': toast(`+1 ${ING[e.ing].name}`, ING[e.ing].css); break;
      case 'notRipe': toast(`${ING[e.ing].name}: not ripe`, GREY); break;
      case 'packFull': toast('Pack full', GREY); break;
      case 'unloaded': toast(`Pantry +${e.n}`, '#e9f3f1'); break;
      case 'pantryFull': toast('Pantry full', GREY); break;
      case 'waveWarn': toast(`Wave ${e.n} ${SIDE[e.side] || ''}`, '#ffd36b'); break;
      case 'wave': toast(`Wave ${e.n}! ${e.count} spirits`, '#ffd36b'); break;
      case 'waveCleared': waveResult[e.n] = 'done'; toast(`Wave ${e.n} cleared +${e.bounty + e.savings}`, '#ffd36b'); showLedger(e); break;
      case 'wavePassed': waveResult[e.n] = 'passed'; toast(`Wave ${e.n} passed`, GREY); break;
      case 'towerBuilt': if (e.pid === me?.id) toast(e.kit ? `${e.kind === 'snare' ? 'Snare' : 'Sprinkler'} ${'◆'.repeat(e.lvl)}` : `−${TW.kinds[e.kind].cost}`, '#ffe9a8'); break;
      case 'towerPour': if (e.pid === me?.id) toast(e.what === 'up' ? `Level ${e.lvl}!` : e.what === 'repair' ? 'Repaired' : e.what === 'refill' ? 'Refilled' : `${'◆'.repeat(e.xp)}${'◇'.repeat(TW.ups[e.lvl - 1] - e.xp)}`, '#ffffff'); break;
      case 'towerSalvaged': if (e.pid === me?.id) toast(`+${e.back}`, '#ffcf6b'); break;
      case 'towerBroken': toast(`${e.kind === 'snare' ? 'Snare' : 'Sprinkler'} broken`, '#c08aff'); break;
      case 'towerNo': toast({ glow: 'Low Glow', spot: 'Not here', max: 'No more towers', full: 'Full', none: '' }[e.why] || '', e.why === 'glow' ? '#ff7a7a' : GREY); break;
      case 'markReached': toast(e.left ? `Marker reached · ${e.left} more` : 'Marker reached', '#ffd27a'); break;
      case 'markFog': toast('Still in the fog', GREY); break;
      case 'marksFull': toast('Every pin is out', GREY); break;
      case 'growthReady': toast('Ready to molt', '#b6f08c'); break;
      case 'evoPicked': toast(`Next molt: ${EVO(e.id)?.name || ''}`, BRANCH_CSS[EVO(e.id)?.branch] || '#b6f08c'); break;
      case 'moltStart': toast('Molting…', '#fff1cc'); break;
      case 'molted': toast(`${EVO(e.id)?.name || ''}!`, BRANCH_CSS[EVO(e.id)?.branch] || '#b6f08c'); break;
      case 'found': toast(`High place +${BAL.growth.find}`, '#b6f08c'); break;
      case 'brewStart': if (e.ing !== undefined && (e.pid === me?.id || e.by === 'brew')) toast(`${e.by === 'brew' ? 'Brewor: ' : ''}${ING[e.ing].name} +${FOR.brewBonus}`, ING[e.ing].css); break;
    }
  }

  function sync(S, me) {
    const C = S.cafe, B = S.beetle, m = S.phase === 'play' ? me.mode : S.phase === 'title' ? 'title' : 'end', play = m !== 'title' && m !== 'end';
    const av = m === 'exit' ? (me.av?.kind ?? me.avKind ?? BAL.avatar.kind) : '';
    if (document.body.dataset.m !== m) document.body.dataset.m = m;
    if ((document.body.dataset.av || '') !== av) document.body.dataset.av = av;
    // ---- HUD
    $('hud').hidden = m === 'title';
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
      C.open && chip('counter', '#ffc070', '', false, 'Cafe open'),
      S.crowd?.rush && chip('rush', '#ffd36b', '', true, 'Rush hour'),
      waiting && chip('wait', '#ffc070', waiting, false, 'At the window'),
      imp && chip('sip', '#ff7a7a', imp, true, 'Sipping Glow'),
      craving && chip('crave', '#9ff5e6', craving, false, 'Craving'),
      C.ferals && chip('feral', '#c08aff', C.ferals, true, 'Feral'),
      !C.open && !C.bots.nav && !steering && Math.abs(B.speed) < 0.2 && chip('stopped', GREY, '', false, 'Nobody steering'),
    ].filter(Boolean).join('');
    if (alerts !== lastAlerts) { $('alerts').innerHTML = alerts; lastAlerts = alerts; }
    // ---- foraging: my avatar's pack while outside, and the pantry shelves whenever they hold something
    const forager = m === 'exit' && !!av && forages(world, av), pack = me.pack || [];
    $('packBox').hidden = !forager;
    const packKey = forager ? pack.join(',') + '/' + FOR.pack : '';
    if (packKey !== lastPack) { $('pack').innerHTML = Array.from({ length: FOR.pack }, (_, i) => { const g = ING[pack[i]]; return `<span style="${g ? `background:${g.css};border-color:${g.css}` : ''}"></span>`; }).join(''); lastPack = packKey; }
    const pantry = C.pantry || [], pKey = m === 'title' ? '' : pantry.join(',');
    $('pantryBox').hidden = !pKey || !pantry.some(n => n > 0);
    if (pKey !== lastPantry) { $('pantry').innerHTML = pantry.map((n, k) => n ? `<span style="--c:${ING[k].css}" aria-label="${ING[k].name} ${n}">${icon(ING[k].id)}${n}</span>` : '').join(''); lastPantry = pKey; }
    const hk = play ? harvestable(S, me) : -1, hb = $('bHarvest'), hg = hk >= 0 ? ING[world.plants[hk].g] : null;
    hb.hidden = !hg;
    const hKey = hg ? hg.id + (pack.length >= FOR.pack ? '/full' : '') : '';
    if (hKey !== lastHarvest) { hb.innerHTML = hg ? icon(hg.id) : ''; if (hg) { hb.style.setProperty('--c', hg.css); hb.setAttribute('aria-label', `Harvest ${hg.name}`); } hb.classList.toggle('full', pack.length >= FOR.pack); lastHarvest = hKey; }
    // ---- controls
    $('bLeave').hidden = !play || m === 'deck';
    $('bLeave').disabled = m === 'exit' && !nearHatch(S, world, me);   // outside, you climb back in only at the hatch
    $('stick').classList.toggle('off', !(m === 'deck' || m === 'steer' || m === 'exit'));
    $('swivel').classList.toggle('off', !(m === 'launch' || m === 'steer' || m === 'exit' || m === 'counter'));
    // Enter, on the deck: the icon of the station you stand at, in its colour
    const act = $('act'), np = m === 'deck' ? nearPad(world, me) : null;
    const atExit = np?.id === 'exit';   // the Exit pad shows the avatars to step out as instead of Enter
    act.hidden = m !== 'deck' || !np || atExit;
    const actKey = np ? np.id : '';
    if (actKey !== lastAct) {
      act.innerHTML = np ? icon(np.id) : ''; act.style.color = act.style.borderColor = np ? hex(np.color) : '';
      act.setAttribute('aria-label', np ? `Enter ${np.name}` : 'Enter'); act.disabled = !np; act.classList.toggle('ready', !!np); lastAct = actKey;
    }
    // drinks: serve (Counter), brew a batch (Brew) or load the launcher (Launch)
    const myBrew = C.brew && C.brew.by === me.id ? C.brew : null;
    const showDrinks = m === 'counter' || m === 'launch' || (m === 'brew' && !C.brew && !C.botBrew);
    drinksEl.hidden = !showDrinks;
    const shut = BAL.counter.onlyWhenOpen && !C.open;
    let k = 0;
    drinksEl.querySelectorAll('.drink').forEach(b => {
      const i = +b.dataset.i, white = i === WHITE_I, n = white ? Infinity : rackCount(S, i);
      b.hidden = white && m !== 'launch';
      b.querySelector('.n').textContent = m === 'brew' ? BREW_COST : white ? '' : n;
      b.classList.toggle('sel', m === 'launch' && me.ammo === i);
      const ingEl = b.querySelector('.ing'), gk = m === 'brew' && !white ? matchingIngredient(S, world, i) : -1, ik = gk >= 0 ? ING[gk].id : '';
      if (ingEl.dataset.k !== ik) { ingEl.innerHTML = ik ? icon(ik) : ''; ingEl.dataset.k = ik; if (ik) ingEl.style.setProperty('--ic', ING[gk].css); }
      b.disabled = m === 'counter' ? n === 0 || shut : m === 'launch' ? n === 0 : C.glow < BREW_COST;
      if (m === 'launch' && !b.hidden) { const [a, r] = LAUNCH_ARC[k++], rad = a * Math.PI / 180; b.style.left = 58 + Math.sin(rad) * r + 'px'; b.style.top = 280 - 58 - Math.cos(rad) * r + 'px'; }
      else b.style.left = b.style.top = '';
    });
    // Launch: Fire, wearing the loaded bottle
    const fire = $('bFire'); fire.hidden = m !== 'launch';
    if (m === 'launch') { const d = DRINKS[me.ammo] || WHITE, key = 'load' + me.ammo;
      if (fire.dataset.load !== key) { fire.querySelector('.load')?.remove(); fire.insertAdjacentHTML('beforeend', `<span class="load" style="--c:${d.css}">${bottle(d)}</span>`); fire.dataset.load = key; } }
    // Brew: the game's button (stir, or hold to pour; the moss bulbs are tapped in the view), its tries, or Brewor at work
    const stir = $('bStir'), showStir = m === 'brew' && myBrew && myBrew.type !== 2;
    stir.hidden = !showStir;
    if (showStir) { const key = myBrew.type === 1 ? 'pour' : 'stir'; if (key !== lastStir) { stir.innerHTML = icon(key); stir.setAttribute('aria-label', key === 'pour' ? 'Hold to pour' : 'Stir'); stir.style.color = stir.style.borderColor = DRINKS[myBrew.type].css; lastStir = key; } }
    const dots = $('dots'); dots.hidden = !(m === 'brew' && myBrew);
    if (myBrew) { const col = DRINKS[myBrew.type].css;
      dots.innerHTML = [0, 1, 2].map(j => `<span style="border-color:${col};${j < myBrew.presses ? `background:${j < myBrew.hits ? col : '#3a3f44'}` : ''}"></span>`).join(''); }
    const bb = m === 'brew' && C.botBrew;
    $('botBrew').hidden = !bb;
    if (bb) { $('botBrew').style.color = DRINKS[bb.type].css; $('botBrewArc').setAttribute('stroke-dasharray', `${(bb.t / bb.T * 239).toFixed(1)} 999`); }
    // Automate: the bot toggles
    $('bots').hidden = m !== 'automate';
    if (m === 'automate') $('bots').querySelectorAll('[data-bot]').forEach(b => b.classList.toggle('on', !!C.bots[BOTS[+b.dataset.bot].id]));
    // ---- the cafe grows: the Growth bar fills toward the next molt (then shows the molt itself), the card picks it
    const G = S.grow, P = S.prog;
    $('growBox').hidden = !play || !G;
    if (play && G) {
      const ready = growthReady(S, world), mo = G.molt;
      $('growBar').style.width = (mo ? clamp(mo.t / MOLT.time, 0, 1) : clamp(G.pts / nextCost(S, world), 0, 1)) * 100 + '%';
      $('growBox').classList.toggle('ready', ready && !G.next && !mo); $('growBox').classList.toggle('molting', !!mo);
      const nTxt = String(P.evo.length || ''); if ($('evoN').textContent !== nTxt) $('evoN').textContent = nTxt;
      if (evoOpen && (!ready || mo)) evoOpen = false;
      const key = evoOpen ? evoChoices(world, P).join(',') + '/' + (G.next || '') : '';
      if (key !== lastEvo) {
        $('evoList').innerHTML = evoOpen ? evoChoices(world, P).map(id => { const e = EVO(id);
          return `<button class="btn${G.next === id ? ' sel' : ''}" data-evo="${id}" aria-label="${e.name}: ${e.desc}" style="--c:${BRANCH_CSS[e.branch]}">${icon(e.branch)}<span>${e.name}</span><span class="tier">${'<i></i>'.repeat(e.tier)}</span></button>`; }).join('') : '';
        lastEvo = key;
      }
    } else evoOpen = false;
    $('evoCard').hidden = !evoOpen;
    // the title card: the family's pebbles and evolutions so far
    const sKey = m === 'title' && P ? P.pebbles + '/' + P.evo.join(',') : '';
    if (sKey !== lastSave) {
      const sl = $('saveLine');   // only on the title card (the end card replaces it)
      if (sl) sl.hidden = !sKey;
      if (sKey && sl) sl.innerHTML = `<span aria-label="Pebbles">${icon('pebble')}${P.pebbles}</span>${P.evo.length ? `<span class="evo" aria-label="Evolutions">${P.evo.map(id => `<span style="color:${BRANCH_CSS[EVO(id)?.branch]}">${icon(EVO(id)?.branch || 'grow')}</span>`).join('')}</span>` : ''}`;
      lastSave = sKey;
    }
    // Exit: the avatar picker on the pad (the last pick lit), Jump outside (not for the Overseer)
    $('bJump').hidden = m !== 'exit' || av === 'overseer';
    $('avPick').hidden = !atExit;
    if (atExit) { const k = me.avKind ?? BAL.avatar.kind; $('avPick').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.k === k)); }
    // Exit as the Overseer: drop over open ground, pour and salvage over a tower
    const ov = m === 'exit' && av === 'overseer' && me.av?.kind === 'overseer';
    $('ovBtns').hidden = !ov;
    if (ov) {
      const t = towerUnder(S, world, me.av.x, me.av.z), why = t ? null : spotProblem(S, world, me.av.x, me.av.z);
      for (const k of ['sprinkler', 'snare']) {
        const b = $(k === 'sprinkler' ? 'bSprinkler' : 'bSnare'), cost = buildCost(S, world, k);
        b.hidden = !!t; b.disabled = !!why || C.glow < cost + TW.minGlowAfter; b.classList.toggle('kit', cost === 0);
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

  function showEnd(S, won) {
    const C = S.cafe, mins = Math.floor(S.time / 60), secs = String(Math.floor(S.time % 60)).padStart(2, '0');
    const stat = (ic, v, label, color = '') => `<div aria-label="${label}" style="color:${color}">${icon(ic)}<span style="color:var(--ink)">${v}</span></div>`;
    $('card').innerHTML = won
      ? `<h1>${icon('mushroom', 'big')}</h1><div class="stats">${stat('served', C.served, 'Spirits served', '#ffc070')}${stat('glow', Math.ceil(C.glow), 'Glow left', '#ffcf6b')}${stat('clock', `${mins}:${secs}`, 'Trip time', GREY)}</div>`
      : `<h1 style="color:#c08aff">${icon('glow', 'big')}</h1><div class="stats">${stat('beetle', Math.round(clamp(routeProgress(S, world), 0, 1) * 100) + '%', 'Of the way', '#7fe0d0')}${stat('served', C.served, 'Spirits served', '#ffc070')}${stat('clock', `${mins}:${secs}`, 'Trip time', GREY)}</div>`;
    // what lasts: pebbles banked from this run, and the molts it made
    if (S.prog) $('card').insertAdjacentHTML('beforeend', `<div class="stats">${stat('pebble', `+${runPebbles(S, world, won)}<small>${S.prog.pebbles + runPebbles(S, world, won)}</small>`, 'Pebbles', '#d9c9a8')}${S.prog.molts ? stat('grow', '+' + S.prog.molts, 'Molts', '#b6f08c') : ''}</div>`);
    $('card').insertAdjacentHTML('beforeend', `<div class="gorow"><button class="btn go" id="bAgain" aria-label="Play again">${icon('replay')}</button>${onSpirit ? `<button class="btn" id="bSpiritEnd" aria-label="My spirit">${icon('spirit')}</button>` : ''}</div>`);
    $('card').querySelector('h1 .ic').style.cssText = 'width:96px;height:96px;margin:auto;filter:drop-shadow(0 0 14px currentColor)';
    $('bAgain').addEventListener('click', onStart); $('bSpiritEnd')?.addEventListener('click', onSpirit);
    $('overlay').classList.remove('off');
  }
  const hideOverlay = () => $('overlay').classList.add('off');
  return { sync, onEvent, toast, showEnd, hideOverlay };
}
