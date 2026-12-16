// HUD, station panels, toasts and the title/end card. Reads the sim state; buttons send commands.
import { clamp, queue, nearPad, routeProgress, rackCount } from '../sim/index.js';
import { BREW_GAMES } from './nook-view.js';

const $ = id => document.getElementById(id);
const GREY = '#8ea3a6';

export function makeUI(world, { send, onStart }) {
  const { drinks: DRINKS, white: WHITE, whiteAmmo: WHITE_I, stations: STATIONS, bots: BOTS, balance: BAL, route: RT } = world.content;
  const PATRON = id => (world.content.patrons || []).find(p => p.id === id);
  const RACK_MAX = BAL.rack.max, BREW_COST = BAL.brew.cost;
  const drinksEl = $('drinks'), panel = $('panel');
  // the white brew button (launcher only) comes first; coloured drinks keep their indices
  drinksEl.innerHTML = [[WHITE_I, WHITE], ...DRINKS.map((d, i) => [i, d])].map(([i, d]) => `<button class="drink" data-i="${i}" style="color:${d.css};border-color:${d.css}">${d.name}<small></small></button>`).join('');
  drinksEl.addEventListener('click', e => { const b = e.target.closest('.drink'); if (b) send({ type: 'drink', i: +b.dataset.i }); });
  $('bUse').addEventListener('click', () => send({ type: 'use' }));
  // the avatar you go out as (Exit): picked here, kept in the sim so everyone in the cafe sees it
  $('avPick').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) send({ type: 'avatarKind', kind: b.dataset.k }); });
  $('bStart').addEventListener('click', onStart);
  panel.addEventListener('click', e => { const b = e.target.closest('[data-bot]'); if (b) send({ type: 'drink', i: +b.dataset.bot }); });
  $('route').querySelector('.lbl span').textContent = `To ${RT.town.name}`;
  let lastPanel = '';

  function toast(msg, color = '#e9f3f1') {
    const box = $('toasts'); const d = document.createElement('div'); d.textContent = msg; d.style.color = color; box.prepend(d);
    while (box.children.length > 4) box.lastChild.remove(); setTimeout(() => d.remove(), 2400);
  }
  // sim events -> toasts. Events that carry a pid are only shown to that player.
  function onEvent(e, me) {
    if (e.pid && me && e.pid !== me.id && !['brewStep', 'brewed'].includes(e.type)) return;
    const d = e.i !== undefined ? (DRINKS[e.i] || WHITE) : null;
    switch (e.type) {
      case 'cafeOpen': toast('Cafe open: patrons queue calmly, shell braced', '#ffc070'); break;
      case 'cafeClosed': toast('Cafe closed', GREY); break;
      case 'navStop': toast(e.crowd === 'rush' ? 'Navigator stopped to open the cafe for the rush' : e.crowd === 'group' ? 'Navigator stopped to open the cafe for the group'
        : e.big ? 'Big line! Navigator stopped to open the cafe' : 'Navigator stopped to open the cafe', '#7fe0d0'); break;
      case 'group': toast(`A group of ${e.n} ${e.kind && e.kind !== 'spirit' ? (PATRON(e.kind)?.plural || PATRON(e.kind)?.name + 's') : 'spirits'} is coming, mostly for ${DRINKS[e.want].name}`, DRINKS[e.want].css); break;
      case 'rush': toast(`Rush hour! A swarm of ${e.n} spirits is coming`, '#ffd36b'); break;
      case 'rushOver': toast('The rush is thinning out', GREY); break;
      case 'navMoveOn': toast('Navigator closed the cafe and moved on', '#7fe0d0'); break;
      case 'served': {
        const how = { quick: 'Quick service!', counter: 'Served', servor: 'Servor served', bullseye: 'Bullseye', calmedFeral: 'Calmed a feral', white: 'Filled up on white', snatched: 'Snatched mid-air' }[e.how] || 'Served';
        const more = e.left > 0 ? ` · ${e.left} more to go` : '';
        toast(`${e.by === 'lob' ? 'Launchor: ' + how.toLowerCase() : how} +${e.tip} Glow${more}`, DRINKS[e.want].css); break; }
      case 'boss': toast(`${PATRON(e.kind)?.name || 'Something big'} lumbers out of the dark. Open up and serve it!`, '#ffd36b'); break;
      case 'stomp': toast(e.frenzy ? 'Stomp! The beetle stumbles and the line riles up' : 'Stomp! The beetle stumbles', '#ffd36b'); break;
      case 'snatched': toast('A Duskwing snatched the drink!', '#e8d8b0'); break;
      case 'refused': if (e.by === me?.id) toast('A Strider turns its nose up at white', GREY); break;
      case 'deflected': if (e.by === me?.id) toast('It bounced off the curled shell', GREY); break;
      case 'driftedOff': if (e.startled) toast('Startled by Ember, a Drifter drifted off', GREY); break;
      case 'nobodyWants': toast(`Nobody at the window wants ${d.name}`, d.css); break;
      case 'outOf': toast(`No ${d.name} in the rack. Brew some!`, d.css); break;
      case 'noAmmo': toast(`No ${d.name} loaded. Brew some!`, d.css); break;
      case 'cauldronBusy': toast('Brewor is using the cauldron', '#c49bff'); break;
      case 'rackFull': toast('The rack is full'); break;
      case 'lowGlow': toast(me?.mode === 'launch' ? 'Not enough Glow for a white shot' : 'Not enough Glow to brew', '#ff7a7a'); break;
      case 'whiteHit': if (e.by === me?.id) toast(`White hit ${e.hits}/${e.of}`, WHITE.css); break;
      case 'cafeNotOpen': toast('Wait for the cafe to open', '#ffc070'); break;
      case 'stationBusy': toast(`Someone is already at ${STATIONS.find(s => s.id === e.station)?.name}`, GREY); break;
      case 'brewStep': if (e.pid === me?.id) toast({ perfectStir: 'Perfect stir', sloppyStir: 'Sloppy stir', onTheLine: 'Right on the line', notEnough: 'Not enough dew',
        overfilled: 'Overfilled', pickedRipe: 'Picked it ripe', tooEarly: 'Too early, bruised it', wilted: 'Too late, it wilted' }[e.kind], e.good ? DRINKS[e.game].css : GREY); break;
      case 'brewed': toast(`${e.by === 'brew' ? 'Brewor brewed' : 'Brewed'} ${e.kept} ${d.name}`, d.css); break;
      case 'impatient': toast('Impatient! Sipping your Glow', DRINKS[e.want].css); break;
      case 'leftFull': toast('Left full, but cost you Glow', GREY); break;
      case 'feral': toast('A spirit turned feral!', '#c08aff'); break;
      case 'feralHit': toast(e.braced ? `Shell held! -${e.dmg} Glow` : `Feral hit! -${e.dmg} Glow`, '#c08aff'); break;
      case 'wrongDrink': toast('Wrong drink!', GREY); break;
      case 'notTheirs': toast('Not their drink', GREY); break;
      case 'miss': toast(e.by === 'lob' ? 'Launchor missed' : 'Splash! Missed', GREY); break;
    }
  }

  function sync(S, me) {
    const C = S.cafe, B = S.beetle, m = S.phase === 'play' ? me.mode : S.phase === 'title' ? 'title' : 'end';
    const st = STATIONS.find(s => s.id === m);
    $('glowNum').textContent = Math.ceil(C.glow); $('glowBar').style.width = (C.glow / C.max * 100) + '%';
    $('glowBox').classList.toggle('low', C.glow < BAL.glow.low);
    $('rack').innerHTML = Array.from({ length: RACK_MAX }, (_, i) => { const d = DRINKS[C.rack[i]]; return `<span style="${d ? `background:${d.css};border-color:${d.css};box-shadow:0 0 8px ${d.css}` : ''}"></span>`; }).join('');
    const pct = routeProgress(S, world); $('routeBar').style.width = pct * 100 + '%'; $('routePct').textContent = Math.round(pct * 100) + '%';
    const q = queue(S), waiting = q.filter(s => s.state === 'wait').length, imp = q.length - waiting;
    const craving = S.spirits.filter(s => s.state === 'crave').length;
    const steering = Object.values(S.players).some(p => p.mode === 'steer');
    $('alerts').innerHTML = [
      S.crowd?.rush && `<span style="color:#ffd36b">Rush hour</span>`,
      waiting && `<span style="color:#ffc070">${waiting} at the window</span>`,
      imp && `<span style="color:#ff7a7a">${imp} sipping Glow</span>`,
      craving && `<span style="color:#9ff5e6">${craving} craving</span>`,
      C.ferals && `<span style="color:#c08aff">${C.ferals} feral</span>`,
      C.open && `<span style="color:#ffc070">${C.navOpen ? 'Navigator opened the cafe' : 'Cafe open'}: patient patrons, braced shell</span>`,
      !C.open && !C.bots.nav && !steering && m !== 'title' && Math.abs(B.speed) < 0.2 && `<span style="color:#8ea3a6">Beetle stopped: nobody steering</span>`,
    ].filter(Boolean).join('');
    // station text
    const np = m === 'deck' ? nearPad(world, me) : null;
    $('stName').textContent = st ? st.name : m === 'deck' ? 'Deck' : '';
    $('stName').style.color = st ? '#' + st.color.toString(16) : '';
    $('stHint').textContent = st ? st.hint : m === 'deck' ? (np ? `Tap Enter to work the ${np.name} station` : 'Walk to a glowing pad') : '';
    // controls
    $('stick').classList.toggle('off', !(m === 'deck' || m === 'steer' || m === 'exit'));
    const use = $('bUse');
    use.hidden = m === 'title' || m === 'end';
    if (m === 'deck') { use.textContent = np ? `Enter ${np.name}` : 'Enter'; use.disabled = !np; use.classList.toggle('ready', !!np); }
    else { use.textContent = 'Leave'; use.disabled = false; use.classList.remove('ready'); }
    const myBrew = C.brew && C.brew.by === me.id ? C.brew : null;
    const showDrinks = ['counter', 'launch'].includes(m) || (m === 'brew' && !C.brew && !C.botBrew);
    $('drinksWrap').hidden = !showDrinks;
    $('drinksLbl').textContent = m === 'counter' ? 'Serve' : m === 'launch' ? 'Load the launcher' : `Brew a batch (${BREW_COST} Glow)`;
    drinksEl.querySelectorAll('.drink').forEach(b => {
      const i = +b.dataset.i, white = i === WHITE_I, n = white ? Infinity : rackCount(S, i);
      b.hidden = white && m !== 'launch';
      b.querySelector('small').textContent = m === 'brew' ? '' : white ? `${BAL.launch.white.glow} Glow` : `×${n}`;
      b.classList.toggle('sel', m === 'launch' && me.ammo === i);
      b.disabled = m === 'counter' ? n === 0 || (BAL.counter.onlyWhenOpen && !C.open) : m === 'launch' ? n === 0 : false;
    });
    $('swivel').classList.toggle('off', !(m === 'launch' || m === 'steer' || m === 'exit' || m === 'counter'));
    $('swivel').querySelector('.tip').textContent = m === 'launch' ? 'Aim and look' : 'Look around';
    $('bJump').hidden = m !== 'exit';
    $('avPick').hidden = m !== 'exit';
    if (m === 'exit') { const k = me.av?.kind ?? me.avKind ?? BAL.avatar.kind; $('avPick').querySelectorAll('button').forEach(b => b.classList.toggle('sel', b.dataset.k === k)); }
    $('bStir').hidden = !(m === 'brew' && myBrew && myBrew.type !== 2);
    if (myBrew) $('bStir').textContent = myBrew.type === 1 ? 'Hold to pour' : BREW_GAMES[myBrew.type].verb;
    // panel
    let html = '';
    if (m === 'brew') {
      if (myBrew) { const b = myBrew, d = DRINKS[b.type];
        html = `<h2 style="color:${d.css}">Brewing ${d.name}: ${BREW_GAMES[b.type].verb}</h2><p>${BREW_GAMES[b.type].how} Good ones make more drinks.</p>
          <div class="dots">${[0, 1, 2].map(k => `<span style="${k < b.presses ? `background:${k < b.hits ? '#c49bff' : '#3a3f44'}` : ''}"></span>`).join('')}</div>`;
      } else if (C.botBrew) { const bb = C.botBrew, d = DRINKS[bb.type];
        html = `<h2 style="color:${d.css}">Brewor is brewing ${d.name}</h2><p>The cauldron is busy. Switch Brewor off at Automate to brew yourself.</p>
          <div class="needle"><div class="zone" style="left:0;width:${Math.round(bb.t / bb.T * 20) * 5}%;border:0"></div></div>`;
      } else html = `<h2>Brewing station</h2><p>${C.rack.length}/${RACK_MAX} drinks in the rack. Tap a bottle on the shelf or a drink below to brew a batch for ${BREW_COST} Glow. Ember stirs, Dew pours, Moss is picked.</p>`;
    } else if (m === 'automate') {
      const cost = Math.max(...BOTS.map(b => b.glowPerSec));
      html = `<h2>Bots</h2><p>Bots cost ${cost} Glow a second each while switched on.</p>` + BOTS.map((b, i) =>
        `<div class="row"><div><b style="color:${b.css}">${b.name}</b><small>${b.desc}</small></div><button data-bot="${i}" class="${C.bots[b.id] ? 'on' : ''}">${C.bots[b.id] ? 'On' : 'Off'}</button></div>`).join('');
    } else if (m === 'counter') {
      const shut = BAL.counter.onlyWhenOpen && !C.open;
      html = `<h2 style="color:#ffc070">At the window</h2>${shut ? '<p>Opening the cafe… you can serve once it is open.</p>' : ''}<div class="queue">${q.map(s => `<span class="${s.state === 'impatient' || s.patience < 7 ? 'hot' : ''}" style="color:${DRINKS[s.want].css}"></span>`).join('') || '<p>Nobody waiting yet.</p>'}</div>`;
    }
    if (html !== lastPanel) { panel.innerHTML = html; lastPanel = html; }
    panel.hidden = !html; panel.classList.toggle('side', m === 'brew');
  }

  function showEnd(S, won) {
    const C = S.cafe, mins = Math.floor(S.time / 60), secs = String(Math.floor(S.time % 60)).padStart(2, '0'), town = RT.town.name;
    $('card').innerHTML = won
      ? `<h1>You reached ${town}</h1><p class="sub">The beetle settles in under the lanterns.</p>
         <div class="stats"><div>${C.served}<small>spirits served</small></div><div>${Math.ceil(C.glow)}<small>Glow left</small></div><div>${mins}:${secs}<small>trip time</small></div></div>
         <button class="go" id="bAgain">Walk it again</button><p class="note">Prototype 0.1. Towns, the beast and co-op come next.</p>`
      : `<h1 style="color:#c08aff">The beetle went dark</h1><p class="sub">Out of Glow ${Math.round(clamp(routeProgress(S, world), 0, 1) * 100)}% of the way to ${town}.</p>
         <div class="stats"><div>${C.served}<small>spirits served</small></div><div>${mins}:${secs}<small>trip time</small></div></div>
         <button class="go" id="bAgain">Try again</button><p class="note">Tip: keep a few of each drink in the rack, and switch Servor on before you steer.</p>`;
    $('bAgain').addEventListener('click', onStart);
    $('overlay').classList.remove('off');
  }
  const hideOverlay = () => $('overlay').classList.add('off');
  return { sync, onEvent, toast, showEnd, hideOverlay };
}
