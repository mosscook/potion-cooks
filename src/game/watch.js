// Watching: a spectator's view of the family cafe (Moss 2026-12-16: "a cheap spectator mode ... for grandparents to
// follow along, maybe cycle players and safe types of follow modes. Inside/outside view toggle").
//
// A watcher has no spirit. The room sends it the same state as the players and ignores what it sends
// (worker/room-core.js watch); main.js draws the usual views, and this module moves their cameras and runs the
// watcher's bar of buttons:
//
//   who    the cafe itself or one of the players: ‹ › (or ← →); Tour moves on by itself every TOUR_S seconds
//   how    Follow (behind and above them, turning slowly after them), Above (high up, looking down), Orbit (a slow
//          circle round them). All of them glide: no first person, no shake, no speed blur, nothing that jerks.
//   kite   By default a watcher flies a kite of its own over the cafe (Moss 2026-12-16: "the spectate mode can play as a
//          kite", "make that the default"): the Kite station's float on a string, which nothing can touch and which
//          touches nothing. The kite button lands it to follow the family with the cameras below, and sends it up again.
//   where  Inside (the cabin) or Outside (the forest). It goes where the player is (out as an avatar or at a window
//          station: outside; in the cabin: inside) until you toggle it, and again once they move somewhere else.
//
// Open it with ?watch on the game's address (the room this device would join), or a watch link a player shares
// (makeWatchShare: the eye button on the players' HUD) from another network.
import * as THREE from 'three';
import { clamp, ease, lerp, angDiff } from '../sim/index.js';
import { playerInk } from './world-view.js';
import { kiteView } from './features/kite.js';
import { icon } from './icons.js';

export const WATCH_MODES = ['follow', 'above', 'orbit'];
export const TOUR_S = 25;                      // seconds on each spirit while touring
const OUT_PLACES = ['exit', 'steer', 'launch', 'counter', 'kite'];   // where a player looks at the forest
export const placeOf = p => !p || OUT_PLACES.includes(p.mode) ? 'out' : 'in';
// outside framings: [distance, height] round an avatar (they're small: the Beast is 0.3 at the shoulder) and round the beetle
const RIG = { follow: { av: [3.2, 1.6], cafe: [12, 6.5] }, above: { av: [2, 7], cafe: [6, 28] }, orbit: { av: [3.8, 1.8], cafe: [16, 8] } };
const ORBIT_SPEED = 0.12;                      // radians a second: a full circle in under a minute
const TURN = { follow: 0.9, above: 0.3, orbit: 0 };   // how quickly the view swings round after their heading
const GLIDE = 2.2;                             // how quickly the camera glides to its spot round them
const GLIDE_S = 1.6;                           // seconds to glide across to someone else
const byNum = (a, b) => (parseInt(a.slice(1)) || 0) - (parseInt(b.slice(1)) || 0);

export function makeWatch({ world, looks, outside, deck, outCam, deckCam, onKite = () => {} }) {
  let kite = true;   // fly a kite (the default) or follow with the cameras
  let who = null, mode = 'follow', side = 'out', manual = false, place = 'out', tour = false, tourT = TOUR_S;
  let yaw = 0, orbitOut = 0, orbitIn = 0, inited = false, S0 = null, shown = '';
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), want = new THREE.Vector3(), wantLook = new THREE.Vector3();
  const dPos = new THREE.Vector3(0, 26.5, -13.5), dLook = new THREE.Vector3(0, 0, -2.4);

  // ---- the bar: who (‹ name ›), then how, where and Tour
  const bar = document.body.appendChild(document.createElement('div'));
  bar.id = 'watchBar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Watching');
  bar.innerHTML = `<button class="btn" id="wPrev" aria-label="Previous">${icon('prev')}</button>`
    + `<button class="pill" id="wWho" aria-label="Next"><span></span><b></b></button>`
    + `<button class="btn" id="wNext" aria-label="Next">${icon('next')}</button>`
    + `<button class="btn" id="wMode" aria-label="Camera"></button>`
    + `<button class="btn" id="wSide" aria-label="Inside or outside"></button>`
    + `<button class="btn" id="wTour" aria-label="Tour" aria-pressed="false">${icon('tour')}</button>`
    + `<button class="btn" id="wKite" aria-label="Fly a kite" aria-pressed="true">${icon('kite')}</button>`;
  const $ = id => bar.querySelector('#' + id);
  $('wPrev').addEventListener('click', () => cycle(-1));
  $('wNext').addEventListener('click', () => cycle(1));
  $('wWho').addEventListener('click', () => cycle(1));
  $('wMode').addEventListener('click', () => setMode(WATCH_MODES[(WATCH_MODES.indexOf(mode) + 1) % WATCH_MODES.length]));
  $('wSide').addEventListener('click', toggleSide);
  $('wTour').addEventListener('click', () => { tour = !tour; tourT = TOUR_S; shown = ''; });
  $('wKite').addEventListener('click', () => setKite(!kite));
  function setKite(on) { kite = !!on; $('wKite').classList.toggle('on', kite); $('wKite').setAttribute('aria-pressed', String(kite)); onKite(kite); }
  $('wKite').classList.add('on');

  const list = S => [null, ...Object.values(S?.players || {}).filter(p => !p.watcher).map(p => p.id).sort(byNum)];   // the family, not other watchers' kites
  function cycle(d) {
    const L = list(S0), i = Math.max(0, L.indexOf(who));
    who = L[(i + d + L.length) % L.length]; manual = false; glideT = GLIDE_S; tourT = TOUR_S; shown = '';
  }
  function setMode(m) {
    if (m === 'orbit') { orbitOut = Math.atan2(offS.x, offS.z); orbitIn = Math.atan2(dPos.x, dPos.z + 2.4); }
    mode = m; shown = '';
  }
  function toggleSide() { side = side === 'out' ? 'in' : 'out'; manual = true; shown = ''; }

  // ---- the cameras
  const focus = {};
  function focusOut(S, I) {
    const p = who && S.players[who];
    if (p?.mode === 'kite' && p.av) {   // up on a kite string: its kite (a bigger thing to frame than an avatar)
      const v = kiteView(who) || p.av;
      return Object.assign(focus, { x: v.x, y: v.y - 1.2, z: v.z, h: v.heading ?? 0, av: true, kite: true });
    }
    if (p?.mode === 'exit' && p.av) {
      const v = outside.avatarView(who) || p.av;
      return Object.assign(focus, { x: v.x, y: Number.isFinite(v.y) ? v.y : world.hgt(v.x, v.z), z: v.z, h: v.heading ?? 0, av: true, kite: false });
    }
    const B = I.beetle; return Object.assign(focus, { x: B.x, y: B.y, z: B.z, h: B.h, av: false, kite: false });
  }
  // the camera rides with what it follows (so a galloping Beast doesn't outrun it) and glides only in how it is placed
  // round them; switching who to follow glides the followed point across too (fast once it has caught up)
  const fS = new THREE.Vector3(), off = new THREE.Vector3(), offS = new THREE.Vector3(), lookOff = new THREE.Vector3(), lookS = new THREE.Vector3();
  let glideT = 0;   // seconds left of a glide across to someone new (it speeds up, so even a galloping Beast is caught)
  function aimOut(S, I, dt, aspect) {
    const f = focusOut(S, I), [d, h] = RIG[mode][f.av ? 'av' : 'cafe'].map(v => f.kite ? v * 1.8 : v);
    if (!inited) yaw = f.h; else yaw += angDiff(yaw, f.h) * ease(TURN[mode], dt);
    let x, z;
    if (mode === 'orbit') { orbitOut += ORBIT_SPEED * dt; x = Math.sin(orbitOut) * d; z = Math.cos(orbitOut) * d; }
    else { x = -Math.sin(yaw) * d; z = -Math.cos(yaw) * d; }
    off.set(x, Math.max(h, world.hgt(f.x + x, f.z + z) + (f.av ? 0.6 : 1.5) - f.y), z);
    lookOff.set(mode === 'follow' ? Math.sin(yaw) * 2 : 0, f.av ? 0.35 : 2.2, mode === 'follow' ? Math.cos(yaw) * 2 : 0);
    want.set(f.x, f.y, f.z);
    if (!inited) { fS.copy(want); offS.copy(off); lookS.copy(lookOff); }
    else {
      glideT = Math.max(0, glideT - dt);
      const k = ease(GLIDE, dt);
      fS.lerp(want, ease(lerp(14, GLIDE, glideT / GLIDE_S), dt)); offS.lerp(off, k); lookS.lerp(lookOff, k);
    }
    camPos.copy(fS).add(offS); camLook.copy(fS).add(lookS);
    camPos.y = Math.max(camPos.y, world.hgt(camPos.x, camPos.z) + 0.5);   // never through the ground, even mid-glide
    outCam.position.copy(camPos); outCam.lookAt(camLook);
    outCam.fov = inited ? lerp(outCam.fov, 55, ease(GLIDE, dt)) : 55; outCam.aspect = aspect; outCam.updateProjectionMatrix();
  }
  // in the cabin (deck coordinates): the whole room, or drifting after the spirit you follow
  function aimIn(dt) {
    const s = who ? deck.spotOf(who) : null;
    let dp = [0, 26.5, -13.5], dl = [0, 0, -2.4];
    if (mode === 'follow' && s) { const fx = s.x * 0.55, fz = clamp(s.z * 0.75 - 0.8, -7.5, 5.5); dl = [fx, 0, fz]; dp = [fx * 0.8, 18.5, fz - 10.5]; }
    else if (mode === 'above' && s) { dl = [s.x * 0.5, 0, s.z * 0.5 - 1.2]; dp = [s.x * 0.5, 24, s.z * 0.5 - 5]; }
    else if (mode === 'orbit') {
      orbitIn += ORBIT_SPEED * dt;
      const cx = s ? s.x * 0.4 : 0, cz = s ? s.z * 0.4 - 1.4 : -2.4;
      dl = [cx, 0, cz]; dp = [cx + Math.sin(orbitIn) * 17, 20, cz + Math.cos(orbitIn) * 17];
    }
    const k = inited ? ease(GLIDE, dt) : 1;
    dPos.lerp(want.set(...dp), k); dLook.lerp(wantLook.set(...dl), k);
    deckCam.position.copy(dPos); deckCam.lookAt(dLook);
  }

  // ---- each frame: who's still here, where they are, both cameras (the other side shows in the mini view)
  function frame(dt, S, I, aspect) {
    S0 = S;
    if (who && !S.players[who]) { who = null; manual = false; glideT = GLIDE_S; shown = ''; }   // they left: back to the cafe
    if (tour && S.phase === 'play' && (tourT -= dt) <= 0) cycle(1);
    const at = who ? placeOf(S.players[who]) : 'out';
    if (at !== place) { place = at; manual = false; glideT = GLIDE_S; }   // they moved: go with them
    if (!manual) side = place;
    aimOut(S, I, dt, aspect); aimIn(dt); inited = true;
    sync(S);
    return { side, fog: side === 'out' && mode === 'above' ? 'overseer' : 'inset' };
  }
  // the bar shows who you follow (their name in their flame's colour; the cafe as the beetle) and the camera picked
  function sync(S) {
    const p = who && S.players[who], key = [who, p?.name, p?.look, mode, side, tour, Object.keys(S.players).length].join('|');
    if (key === shown) return; shown = key;
    const w = $('wWho');
    w.querySelector('span').innerHTML = icon(p ? 'spirit' : 'beetle');
    w.querySelector('b').textContent = p ? p.name || '' : '';
    w.style.color = p ? '#' + (playerInk(looks, p.look).color >>> 0).toString(16).padStart(6, '0') : '#7fe0d0';
    w.setAttribute('aria-label', p ? p.name || 'Spirit' : 'Cafe');
    const none = list(S).length < 2;
    $('wPrev').disabled = $('wNext').disabled = none;
    $('wMode').innerHTML = icon(mode); $('wMode').dataset.mode = mode; $('wMode').setAttribute('aria-label', { follow: 'Follow', above: 'Above', orbit: 'Orbit' }[mode]);
    $('wSide').innerHTML = icon(side === 'out' ? 'outside' : 'inside'); $('wSide').dataset.side = side; $('wSide').setAttribute('aria-label', side === 'out' ? 'Outside' : 'Inside');
    $('wTour').classList.toggle('on', tour); $('wTour').setAttribute('aria-pressed', String(tour));
  }
  // keys: K kite on / off; following: ← → who, ↑ ↓ or V inside/outside, C camera, T tour
  function key(code, flying = false) {
    if (code === 'KeyK') { setKite(!kite); return true; }
    if (flying) return false;
    if (code === 'ArrowLeft') cycle(-1); else if (code === 'ArrowRight') cycle(1);
    else if (code === 'ArrowUp' || code === 'ArrowDown' || code === 'KeyV') toggleSide();
    else if (code === 'KeyC') setMode(WATCH_MODES[(WATCH_MODES.indexOf(mode) + 1) % WATCH_MODES.length]);
    else if (code === 'KeyT') $('wTour').click();
    else return false;
    return true;
  }
  return {
    frame, key, cycle, setMode, toggleSide, bar,
    get who() { return who; }, set who(pid) { who = pid; manual = false; glideT = GLIDE_S; shown = ''; },
    get mode() { return mode; }, get side() { return side; }, get tour() { return tour; }, get kite() { return kite; }, setKite,
  };
}

// The players' side: an eye button by the sound button (online only) that shares the room's watch link, with the
// number of watchers on it, so the family sees when someone is following along.
export function makeWatchShare({ row, before, toast, linkOf }) {
  const b = document.createElement('button');
  b.className = 'btn'; b.id = 'bWatch'; b.hidden = true; b.setAttribute('aria-label', 'Share a watch link');
  b.innerHTML = `${icon('watch')}<span class="n"></span>`;
  row.insertBefore(b, before);
  let link = null, n = 0;
  b.addEventListener('click', async () => {
    if (!link) return;
    const url = linkOf(link);
    try { if (navigator.share) { await navigator.share({ title: 'Potion Cooks', url }); return; } } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); toast('Watch link copied', '#7fe0d0'); } catch { window.prompt('Watch link', url); }
  });
  return {
    setLink(l) { link = l; b.hidden = !l; },
    setCount(c) { if (c === n) return; n = c; b.querySelector('.n').textContent = c ? String(c) : ''; b.classList.toggle('watched', c > 0); },
    get el() { return b; }, get link() { return link; }, get count() { return n; },
  };
}
