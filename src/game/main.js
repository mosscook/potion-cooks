// The prototype client: runs the sim locally at a fixed tick, turns touch/keys into commands, and draws.
//
//   input -> commands -> sim tick (src/sim, 30 Hz) -> state + events -> views (interpolated, every frame)
//
// Online (served from /play/, see net.js) the room server runs the same sim: commands go to it instead of the local tick,
// and its state comes back 10 times a second. The views only ever read state and events, so they work either way.
import * as THREE from 'three';
import { PAPER, HAZE, BEND, setPalette } from '../art/paper.js';
import { U, postMat, halo, wire, polyline } from '../art/assets.js';
import { CONTENT } from '../content/index.js';
import { contentFor } from '../content/places.js';
import { makeWorld, newGame, addPlayer, tick, TICK, lerp, clamp, ease, angDiff, right, beetleToWorld, topSpeed, plantAhead, forages, patchAt, saveMoment, saveAfter, nearHatch, kiteAnchor, makeLobby, whereNext, townName, gameOf } from '../sim/index.js';
import { bootTrip, roadParam, lastRoad, keepRoad, travel } from './travel.js';
import { makeWorldView, playerInk, overSpirit, SETTLE } from './world-view.js';
import { makeDeckView } from './deck-view.js';
import { makeNookView } from './nook-view.js';
import { makeMapView } from './map-view.js';
import { makeNavMarker } from './nav-marker.js';
import { waymarkNear } from '../sim/waymarks.js';   // the Overseer's waymarks: a tap on one at the Map takes it away
import { makeUI } from './ui.js';
import { makeChaseCam, makeSpeedFX } from './avatar-play.js';
import { makeWaiterOut } from './waiter-out.js';
import { makeBeastOut } from './beast-out.js';
import { makeOverseerOut } from './overseer-out.js';
import { makeSleepyButton } from './sleepy-drop.js';
import { makeKiteOut } from './kite-out.js';
import { kiteView } from './features/kite.js';
import { makeLightPools } from './light-pools.js';
import { makeCounterUI } from './counter-ui.js';
import { makeBarUI, BAR_CAM } from './bar-ui.js';
import { makeAskAlerts } from './ask-alerts.js';
import { makeCalls } from './calls.js';
import { makeBookUI } from './book-ui.js';
import { makeTownView } from './town-view.js';
import { makeTownUI } from './town-ui.js';
import { BEAST_DEFAULTS } from '../art/beast.js';
import { INK_LOD, configureInkLod, inkLodFrame } from '../art/ink-lod.js';
import { onlinePossible, roomFromUrl, connectRoom, watchFromUrl, watchLink, familyFromUrl, savedFamily, keepFamily, forgetFamily, inviteLink } from './net.js';
import { makeInvite } from './invite.js';
import { makeBackCard } from './back-card.js';
import { makeWatch, makeWatchShare } from './watch.js';
import { savedStyleCode, savedName } from './spirit-store.js';
import { savedPet, keepPet, petWanted } from './pets.js';
import { makePetPortraits } from './pet-portraits.js';
import { loadSave, storeSave } from './save-store.js';
import { makePredictor } from './predict.js';
import { icon } from './icons.js';
import { makeSound } from './sound.js';
import { makeGamepad } from './gamepad.js';
import { makeDev, CORE as DEV_CORE } from './dev.js';
import { makeMenu } from './menu.js';
import { makeMapBag } from './map-bag.js';
import { setSight, getSight, lenses, chartShown } from './symbols.js';
import { makeZoomLog } from './zoom-log.js';
import { makePause } from './pause.js';
import { makeLobbyHud, hazeTo } from './lobby.js';
import { makeLevelsUI } from './levels-ui.js';
import * as CLIENT_FEATURES from './features/index.js';

const FEATURE_POSITIONS = Object.values(CLIENT_FEATURES).filter(f => f.positions);

const $ = id => document.getElementById(id);
let PID = 'p1';   // online, the room gives us our id
// The road this page draws (Moss 2026-12-20: roads between towns, both ways; game/travel.js): the one it was reloaded
// for, ?road= in the address, the room's (online: the road the tab was last on, put right by the first state), or the
// one the family's own save says (alone). One world per page: going down another road loads the page again.
const TRIP = bootTrip(), ONLINE_PAGE = onlinePossible() && !!roomFromUrl();
const WORLD_KEY = TRIP?.key || roadParam() || (ONLINE_PAGE ? lastRoad() : null)
  || whereNext(CONTENT, loadSave({ content: CONTENT }), document.documentElement.hasAttribute('data-lobby') || /[?&]lobby\b/.test(location.search) ? 'open' : 'start').key;
const world = makeWorld(contentFor(WORLD_KEY));
setPalette(world.route.palette);   // the road's own colours (the Mistfen's teal haze), before anything is drawn
const opts = { drinks: CONTENT.drinks, white: CONTENT.white, feral: CONTENT.feral, stations: CONTENT.stations, bots: CONTENT.bots, looks: CONTENT.looks };

// ---------------------------------------------------------------- game state + commands
let S, me, pending = [], seed = (Math.random() * 2 ** 31) | 0;
const send = cmd => { if (WATCH && !(PID && WATCH_SENDS.includes(cmd.type))) return; if (!net) { pending.push({ pid: PID, ...cmd }); return; } pred.input(cmd, net.openSeq); net.cmd(cmd); };
// the practice lobby page (potioncooks.com/, which the Worker marks data-lobby; ?lobby locally): the game opens on a
// practice run in the glade (sim/lobby.js) instead of the spirit maker, and the start pad there starts the run
const LOBBY_PAGE = document.documentElement.hasAttribute('data-lobby') || /[?&]lobby\b/.test(location.search);
// playing alone, runs start from the save in this browser (online, the room has the family's save). phase 'lobby': the
// practice lobby, a run in phase 'play' with S.lobby set
function newRun(phase) {
  const lobby = phase === 'lobby';
  S = newGame(world, { seed: seed++, phase: lobby ? 'play' : phase, progress: loadSave(world) }); pending = []; prev = null;
  if (lobby) makeLobby(S, world);
  if (WATCH) { me = WATCH_ME; return; }
  me = addPlayer(S, world, PID); sendMe();
}
// your spirit's look (the spirit maker's style code) and name, kept on this device; the room hears them on joining and after a change
let myLook = savedStyleCode(), myName = savedName(), maker = null, myPet = savedPet();   // myPet: the pet this device takes along (game/pets.js)
const sendMe = () => { send({ type: 'look', code: myLook }); send({ type: 'name', name: myName }); if (myPet) send({ type: 'pet', pet: myPet }); };

// ---------------------------------------------------------------- online room (null when playing alone)
const ROOM = onlinePossible() ? roomFromUrl() : null;
let backCard = null;   // back after a drop: your spot or the ship (back-card.js)
let netMax = 8;   // places in the room (hello's max)
// watching (?watch, or a watch link): a spectator with no spirit of its own; `me` stands in for one so the HUD reads
const WATCH = ROOM ? watchFromUrl() : null, WATCH_ME = { id: null, mode: 'watch', pack: [], look: null, ax: 0, az: 0 };
// the family cafe by its id (invite.js): an invite in the address (kept on the device, and taken out of the address so a
// shared screenshot or bookmark doesn't carry it), else the one this device remembers; only in place of 'here'
const FAMILY = ROOM === 'here' && !WATCH?.id ? (() => {
  const f = familyFromUrl();
  if (f && !WATCH) { keepFamily(f); const u = new URL(location.href); u.searchParams.delete('join'); history.replaceState(null, '', u); }
  return f || savedFamily();
})() : null;
let watch = null, watchView = null, kiteAsked = -1e9;
// a watcher flying its kite has a player id of its own ('w1'...) and sends only these (worker/room-core.js WATCHER_COMMANDS)
const WATCH_SENDS = ['avatar', 'look', 'name'];
const following = () => WATCH && !PID;   // a watcher with its kite landed: the follow cameras (watch.js)
let net = null, netAt = 0, netHz = 10, netStatus = ROOM ? 'connecting' : null, lastRoomLine = '';
const pred = makePredictor(world);   // our own spirit, moved at once (predict.js)
let roomMe = null;   // the room's own copy of us in the last state (tests compare it with the prediction)
function takeState(next, events, ack) {
  if (next.route && next.route !== WORLD_KEY && next.phase !== 'title') { goRoad(next.route, null, next); return; }   // the family is on another road: load its world
  if (next.route === WORLD_KEY) keepRoad(WORLD_KEY);
  prev = S ? snapshot() : null; S = next; netAt = performance.now(); roomMe = S.players[PID] || null;
  if (following()) { me = WATCH_ME; if (events?.length) onEvents(events); return; }
  pred.reconcile(S, PID, ack?.[PID]); usePredicted();
  me = S.players[PID] || me;
  if (events?.length) onEvents(events);
}
// draw our own player from the prediction: it steps on its own 30 Hz clock (the avatar view reads _tick and _alpha)
function usePredicted() {
  const p = pred.mine; if (!p || !S.players[PID]) return;
  p._tick = pred.tick; p._alpha = pred.alpha; S.players[PID] = me = p;
}
let prev = null;   // last tick's positions, for drawing between ticks

// ---------------------------------------------------------------- renderer + post
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.setClearColor(HAZE, 1);   // black in the old wireframe look, night blue in paper
renderer.info.autoReset = false;   // count draw calls over a whole frame (main view, inset, post passes)
const rtOpts = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true };
const rtMain = new THREE.WebGLRenderTarget(4, 4, rtOpts), rtInset = new THREE.WebGLRenderTarget(4, 4, rtOpts);
rtMain.depthTexture = new THREE.DepthTexture(4, 4);   // the Kite's light pools read where each pixel is (light-pools.js)
const postMain = postMat(rtMain.texture, 1), postInset = postMat(rtInset.texture, 0.5);
const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMain); postQuad.frustumCulled = false; postScene.add(postQuad);

await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]);
const outside = makeWorldView(world, opts), deck = makeDeckView(world, opts), nook = makeNookView(opts);
const mapView = makeMapView(world, opts), nav = makeNavMarker(world, outside.scene, $('navPin'));   // the Map station's chart, and its next marker out in the forest
const outCam = new THREE.PerspectiveCamera(38, 1, 0.3, 400), deckCam = new THREE.PerspectiveCamera(50, 1, 0.3, 200);
const ui = makeUI(world, { send, onStart: startGame, onSpirit: () => openMaker(false), onTown: goTown });
// Mushroom Hollow between runs (sim/town.js): its own scene, a camera that follows your spirit, and its own buttons and cards
const townView = makeTownView(world, opts), townV = new THREE.Vector3();
const townUI = makeTownUI(world, { send, toast: ui.toast, onEvo: ui.openEvo, portrait: makePetPortraits(renderer), project: id => {
  const p = townView.npcHead(id, townV); if (!p) return null; p.project(townView.cam);
  return p.z < 1 ? { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H } : null;
} });
const wout = makeWaiterOut({ world, send, camera: outCam });   // the Waiter outside: its buttons, aim and camera
const bout = makeBeastOut({ send });   // the Beast outside: Tail (hold: rooted, the look stick swings it) and Camo
const oout = makeOverseerOut({ world, send, camera: outCam });   // the Overseer: its glide and its view from above
const sleepyBtn = makeSleepyButton({ send, world });   // the Overseer's sleepy brew drops (sleepy-drop.js, sim/sleepy.js)
const kout = makeKiteOut({ world, send, camera: outCam }), lightPools = makeLightPools();   // the Kite: its drift, its camera, and the dark round its light
const askAlerts = makeAskAlerts({ drinks: CONTENT.drinks });   // empty drinks asked for: bubbles float up at Brew (ask-alerts.js)
const counterUI = makeCounterUI({ world, send, camera: outCam, outside, deck, mapView, drinksEl: $('drinks') });   // the Counter's order bubbles, bottle drags, ticket strip, bell
const barUI = makeBarUI({ world, send, camera: outCam, outside });   // the Bar: brew to order, the pantry jars, the bottle to flick down the bar (sim/bar.js)
const calls = makeCalls({ content: CONTENT });   // calls across the room: picture bubbles for forage pins, the road ahead, the bar book (calls.js)
const bookUI = makeBookUI({ world });   // the bar book at the Bar's window (book-ui.js, sim/book.js)
const sound = makeSound();   // procedural sound effects for sim events (audio/sfx.js, content/sounds.js)
const SOUND_BTNS = ['bSound', 'bTownSound'];   // the run's top bar and the town's (game/town-ui.js)
const showSound = () => { for (const id of SOUND_BTNS) { $(id).classList.toggle('muted', sound.muted); $(id).setAttribute('aria-pressed', String(!sound.muted)); } };
for (const id of SOUND_BTNS) $(id).addEventListener('click', () => { sound.setMuted(!sound.muted); showSound(); });
// watching: the watcher's cameras and bar; for players, the eye button that shares the watch link (watch.js)
if (WATCH) { document.body.classList.add('watching'); watch = makeWatch({ world, looks: CONTENT.looks, outside, deck, outCam, deckCam, onKite: on => { kiteAsked = -1e9; if (!on && PID) net?.kite(false); } }); }
// the top bar's menu: Sound, Invite, the watch link, Growth, Level, (?dev) the dev panel and the Zoom log, out of the way (menu.js)
const menu = makeMenu({ button: $('bMenu'), card: $('menuCard') });
const mapBag = makeMapBag({ button: $('bBag'), card: $('bagCard'), icon });   // the Map station's lenses (game/symbols.js)
const MINI_VIEW = { local: true }, MAP_VIEW = { local: false, lens: id => lenses.has(id) };
const share = ROOM && !WATCH ? makeWatchShare({ row: menu.buttons, before: null, toast: ui.toast, linkOf: watchLink }) : null;
// players: the invite that brings another iPad into this very cafe, in the menu and by the room's flames (invite.js)
const invite = ROOM && !WATCH ? makeInvite({ row: menu.buttons, before: share.el, card: $('roomRow'), toast: ui.toast, linkOf: inviteLink }) : null;
const pause = makePause({ send, button: $('bPause'), veil: $('pauseVeil') });   // the shared pause, anyone pauses for everyone (pause.js)
// the practice lobby's screen: logo, Learn, practice switches, tutorial, countdown, the mirror, daylight (lobby.js)
const lobbyHud = makeLobbyHud({ world, send, toast: ui.toast, row: $('hudRow2'), before: $('hudRow2').firstChild, onWardrobe: () => openMaker(false) });
const levels = makeLevelsUI({ world, send, row: $('hudRow2'), menuRow: menu.progress });   // the team's level and my own stat points (levels-ui.js)
showSound();

// ---------------------------------------------------------------- interpolation between ticks
function snapshot() {
  const B = S.beetle, pos = new Map();
  for (const s of S.spirits) pos.set('s' + s.id, [s.x, s.y, s.z]);
  for (const p of S.projectiles) pos.set('p' + p.id, [p.x, p.y, p.z]);
  for (const f of FEATURE_POSITIONS) f.positions(S, (kind, o) => pos.set(kind + o.id, [o.x, o.y, o.z]));   // e.g. shadow spirits (game/features/)
  return { beetle: { x: B.x, z: B.z, y: B.y, h: B.h, pitch: B.pitch, phase: B.phase }, pos };
}
function interp(alpha) {
  const B = S.beetle, P = prev;
  const beetle = !P ? { ...B } : { x: lerp(P.beetle.x, B.x, alpha), z: lerp(P.beetle.z, B.z, alpha), y: lerp(P.beetle.y, B.y, alpha),
    h: P.beetle.h + angDiff(P.beetle.h, B.h) * alpha, pitch: lerp(P.beetle.pitch, B.pitch, alpha), phase: lerp(P.beetle.phase, B.phase, alpha) };
  return { beetle, alpha, pos: (kind, o) => { const a = P && P.pos.get(kind + o.id); return a ? { x: lerp(a[0], o.x, alpha), y: lerp(a[1], o.y, alpha), z: lerp(a[2], o.z, alpha) } : o; } };
}

// ---------------------------------------------------------------- input
const keys = new Set();
const joy = { x: 0, y: 0, id: null, cx: 0, cy: 0 };
const stickEl = $('stick'), baseEl = $('knobBase'), knobEl = $('knob');
stickEl.addEventListener('pointerdown', e => {
  if (joy.id !== null) return; joy.id = e.pointerId; stickEl.setPointerCapture(e.pointerId);
  const r = stickEl.getBoundingClientRect(); joy.cx = e.clientX; joy.cy = e.clientY;
  baseEl.style.left = (e.clientX - r.left) + 'px'; baseEl.style.top = (e.clientY - r.top) + 'px'; knobEl.style.transform = ''; baseEl.classList.remove('idle');
  e.preventDefault();
});
stickEl.addEventListener('pointermove', e => {
  if (e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.cx, dy = e.clientY - joy.cy; const l = Math.hypot(dx, dy), m = 56;
  if (l > m) { dx *= m / l; dy *= m / l; }
  joy.x = dx / m; joy.y = dy / m; knobEl.style.transform = `translate(${dx}px,${dy}px)`;
});
const endStick = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knobEl.style.transform = ''; baseEl.style.left = baseEl.style.top = ''; baseEl.classList.add('idle'); };
stickEl.addEventListener('pointerup', endStick); stickEl.addEventListener('pointercancel', endStick);
// right-hand look stick (Moss 2026-12-15): a full joystick in every outside view. Left/right turns the view,
// up/down tilts it. At Launch the launcher itself only swivels (left/right); the tilt is the view's alone.
// On touch it floats: a thumb anywhere on the right half of the view (off the buttons) starts it there, and a quick
// tap there still counts as a tap on the view (lock a spirit, lob a drink). Its ring also sits at a home spot to drag.
const swivel = { x: 0, y: 0, id: null, cx: 0, cy: 0, tap: null };
const swEl = $('swivel'), swRing = $('swRing'), swKnob = $('swKnob');
function lookStart(e) {
  swivel.id = e.pointerId; swivel.cx = e.clientX; swivel.cy = e.clientY; swivel.x = swivel.y = 0;
  const r = swEl.getBoundingClientRect(); swRing.style.left = (e.clientX - r.left) + 'px'; swRing.style.top = (e.clientY - r.top) + 'px';
  swRing.classList.remove('idle'); swKnob.style.transform = '';
}
function lookMove(e) {
  if (e.pointerId !== swivel.id) return false;
  let dx = e.clientX - swivel.cx, dy = e.clientY - swivel.cy; const l = Math.hypot(dx, dy), m = 46;
  if (l > m) { dx *= m / l; dy *= m / l; }
  swivel.x = dx / m; swivel.y = dy / m; swKnob.style.transform = `translate(${dx}px,${dy}px)`;
  return true;
}
function lookEnd(e) {
  if (e.pointerId !== swivel.id) return false;
  swivel.id = null; swivel.x = swivel.y = 0; swKnob.style.transform = ''; swRing.style.left = swRing.style.top = ''; swRing.classList.add('idle');
  return true;
}
swEl.addEventListener('pointerdown', e => { if (swivel.id !== null) return; swEl.setPointerCapture(e.pointerId); lookStart(e); swivel.tap = null; e.preventDefault(); e.stopPropagation(); });
swEl.addEventListener('pointermove', lookMove);
swEl.addEventListener('pointerup', lookEnd); swEl.addEventListener('pointercancel', lookEnd);
// Exit: the avatar runs with the move stick (relative to the chase camera), the swivel stick looks, Jump leaps
const jumpBtn = { down: false };
$('bJump').addEventListener('pointerdown', e => { e.preventDefault(); jumpBtn.down = true; $('bJump').classList.add('down'); wout.jumpPressed(); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) $('bJump').addEventListener(ev, () => { jumpBtn.down = false; $('bJump').classList.remove('down'); });
const speedFX = makeSpeedFX(), fxFocus = new THREE.Vector3();   // the Beast's speed blur + trails, on the low-res frame
let chase = null, sentAv = { x: 0, z: 0, jump: false };
function sendAvatar() {
  if (me.mode !== 'exit' || !chase || me.av?.kind === 'waiter' || me.av?.kind === 'overseer') return;   // the Waiter and the Overseer send their own (waiter-out.js, overseer-out.js)
  const a = bout.input({ move: inputVec(), look: swivel, chase, jump: jumpBtn.down || keys.has('Space') });   // running, or rooted swinging the tail, or its pounce (beast-out.js)
  const moved = (k, e = 0.01) => Math.abs((a[k] || 0) - (sentAv[k] || 0)) > e;
  if (moved('x') || moved('z') || moved('tx', 0.02) || moved('tz', 0.02) || a.jump !== sentAv.jump || !!a.tail !== !!sentAv.tail
    || a.pounce !== sentAv.pounce || a.pounceN !== sentAv.pounceN || (a.pounce && (moved('pounceYaw', 0.01) || moved('pounceDist', 0.01)))) { sentAv = a; send({ type: 'avatar', ...a }); }
}
let steerYaw = 0;   // steering view offset from the beetle's heading (client-only; the sim steers the beetle)
// view tilt at Launch and the look offsets at the Counter window (client-only; reset when you enter the station)
const LAUNCH_PITCH = 0.345, LAUNCH_PITCH_RANGE = [-0.35, 1.2], COUNTER_PITCH_RANGE = [-0.6, 0.8];
let launchPitch = LAUNCH_PITCH, counterYaw = 0, counterPitch = 0;
const peek = { x: 0, y: 0 };   // how far you lean at the Bar's window (-1..1 each way, eased)
// up/down tilt from the look stick, or the arrow keys where they are not already moving something
const tiltInput = m => swivel.y + (m === 'launch' || m === 'counter' ? (keys.has('ArrowDown') ? 0.8 : 0) - (keys.has('ArrowUp') ? 0.8 : 0) : 0);
// Steer on desktop (Moss 2026-12-15): the keyboard drives the beetle, the mouse looks around freely (yaw and pitch).
// Moving the cursor over the view turns it; a click locks the pointer for unlimited turning, Esc frees it.
const STEER_PITCH = 0.2,   // raised (Moss 2026-12-16; was 0.065)
      STEER_PITCH_RANGE = [-0.25, 1.1], LOOK_SENS = 0.0035;
let steerPitch = STEER_PITCH, unlockedAt = -1e9;
const lockedHere = () => document.pointerLockElement === canvas;
document.addEventListener('pointerlockchange', () => { if (!lockedHere()) unlockedAt = performance.now(); });
function steerLook(dx, dy) {
  steerYaw -= dx * LOOK_SENS;
  steerPitch = clamp(steerPitch + dy * LOOK_SENS * 0.8, ...STEER_PITCH_RANGE);
}
function inputVec() {
  let x = joy.x, y = joy.y;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1; if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1; if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
  return { x, y };
}
let sentStick = { x: 0, y: 0 };
function sendStick() { const v = inputVec(); if (me.mode === 'launch') v.x = clamp(v.x + swivel.x, -1, 1); if (Math.abs(v.x - sentStick.x) > 0.01 || Math.abs(v.y - sentStick.y) > 0.01) { sentStick = v; send({ type: 'stick', x: v.x, y: v.y }); } }
const holdOff = () => send({ type: 'brewHold', on: false });
const brewPress = () => { if (barUI.press()) return; const b = S.cafe.brew; if (b && gameOf(b) === 'pour') send({ type: 'brewHold', on: true }); else send({ type: 'brewTap' }); };   // (at the Bar's window, grinding: the mortar, game/bar-ui.js)
addEventListener('keydown', e => {
  if (maker) return;   // typing in the spirit maker (its paste box)
  if (e.repeat) return; keys.add(e.code);
  if (e.code === 'KeyM') { sound.setMuted(!sound.muted); showSound(); return; }
  if (e.code === 'KeyB' && me?.mode === 'bar' && S.phase === 'play') { barUI.goSpot(barUI.spot === 'brew' ? 'serve' : 'brew'); return; }   // the Bar: between its window and its cauldron
  if (WATCH) { if (watch?.key(e.code, !!PID)) e.preventDefault(); return; }   // a watcher's keys fly its kite or move its view (watch.js)
  if (e.code === 'KeyP' && S.phase === 'play') { pause.toggle(); return; }
  if (S.phase === 'town') {   // in town: E / Enter / Space talks, opens a shop or boards; Q / Esc shuts the shop card
    if (['KeyE', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); townUI.action(); }
    else if (e.code === 'KeyQ' || e.code === 'Escape') townUI.back();
    return;
  }
  if (S.phase !== 'play') { if (e.code === 'Enter' || e.code === 'Space') { const go = document.querySelector('#overlay:not(.off) .go'); if (go && S.phase !== 'title') go.click(); else startGame(); } return; }
  if (e.code === 'KeyB' && me.mode === 'map') { mapBag.toggle(); return; }   // the Map's bag of lenses (game/map-bag.js)
  // E outside (Beast or Waiter) next to a ripe plant harvests it; anywhere else it enters or leaves as before
  const pickable = me.mode === 'exit' && me.av && forages(world, me.av.kind) && plantAhead(S, world, me.av) >= 0;
  if ((e.code === 'KeyE' || e.code === 'Enter') && pickable) send({ type: 'harvest' });
  else if (e.code === 'KeyE' || e.code === 'Enter') send({ type: 'use' });
  else if (e.code === 'KeyQ' || (e.code === 'Escape' && !lockedHere() && performance.now() - unlockedAt > 250)) send({ type: 'leave' });   // Esc that frees the mouse doesn't also leave
  else if (e.code === 'Space') { e.preventDefault(); if (me.mode === 'launch') { fireNow(); fireRep = FIRE_EVERY; } else if (me.mode !== 'exit') brewPress(); }
  else if (/^Digit[1-5]$/.test(e.code)) { const i = +e.code.slice(5) - 1;   // an empty one at the Counter or Launcher asks the brewer (sim/asks.js)
    send({ type: $('drinks').querySelector(`.drink[data-i="${i}"]`)?.classList.contains('empty') ? 'ask' : 'drink', i }); }
});
addEventListener('keyup', e => { keys.delete(e.code); if (e.code === 'Space') holdOff(); });
addEventListener('blur', () => { keys.clear(); holdOff(); });
addEventListener('pointerup', holdOff); addEventListener('pointercancel', holdOff);
$('bStir').addEventListener('pointerdown', e => { e.preventDefault(); brewPress(); });

// taps on the 3D view: launch at the ground, or tap jars and moss bulbs in the brew nook
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let aim = null;   // local launcher aim (preview only; the sim aims when the drink is thrown)
function toNdc(e) { return ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); }
// the ground under a tap: the terrain mesh, or past its edges (the far sides and the horizon of a swivelled launch
// view) a level plane at the beetle's height, so a tap anywhere below the horizon lobs a drink (the sim caps the range)
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), planeHit = new THREE.Vector3();
function groundAt(e) {
  ray.setFromCamera(toNdc(e), outCam); const hit = ray.intersectObject(outside.terrainFill)[0]; if (hit) return hit.point;
  groundPlane.constant = -S.beetle.y; return ray.ray.intersectPlane(groundPlane, planeHit) ? planeHit.clone() : null;
}
function aimAt(p) { aim = outside.aimAt(p, S.beetle, CONTENT.balance.launch.range, { color: (CONTENT.drinks[me.ammo] || CONTENT.white).color }); }
let lastTap = null;   // the last tap on the 3D view, for test diagnostics
const LOOK_MODES = ['launch', 'steer', 'exit', 'counter', 'kite'];   // (not the Bar: its view stays put, the move stick leans you to peek)
// a tap on the 3D view: pick jars and bulbs in the brew nook, lock a spirit (Waiter), or lob a drink at the ground (Launch)
function worldTap(e) {
  if (me.mode === 'bar' && barUI.spot !== 'brew') { barUI.tapAt(toNdc(e)); return; }   // at the Bar's window (game/bar-ui.js)
  if (me.mode === 'brew' || me.mode === 'bar') {   // at the cauldron: the Bar's brew spot is the brew nook
    const b = S.cafe.brew; if (b && gameOf(b) === 'pour' && b.by === PID) { send({ type: 'brewHold', on: true }); return; }
    const hit = nook.pickAt(toNdc(e), S); if (hit?.jar !== undefined) send({ type: 'drink', i: hit.jar }); else if (hit?.spore !== undefined) send({ type: 'pickSpore', k: hit.spore });
    return;
  }
  if (me.mode === 'steer' && e.pointerType === 'mouse' && !lockedHere()) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
  if (me.mode === 'exit') { wout.tapAt(e.clientX, e.clientY, S, lastI, outside); return; }
  if (me.mode !== 'launch') return; const p = groundAt(e); lastTap.ground = !!p; if (p) { aimAt(p); send({ type: 'fire', x: p.x, z: p.z }); }
}
// the Map station: drag the chart along the route, tap to set the next marker (or tap a marker to take it away)
let mapDrag = null;
function mapTap(e) { toNdc(e); const p = mapView.pick(ndc.x, ndc.y); send({ type: waymarkNear(S, world, p.x, p.z) ? 'unwaymark' : 'mark', x: +p.x.toFixed(2), z: +p.z.toFixed(2) }); }   // a tap on the Overseer's star, warning or trail takes it away (sim/waymarks.js)
$('bRecenter').addEventListener('click', () => mapView.recenter());
canvas.addEventListener('pointerdown', e => {
  lastTap = { x: e.clientX, y: e.clientY, phase: S.phase, mode: me.mode };
  if (S.phase !== 'play') return;
  if (me.mode === 'map') {
    if (mapDrag) return;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests have no live pointer */ }
    mapDrag = { id: e.pointerId, x: e.clientX, x0: e.clientX, y0: e.clientY, moved: false }; return;
  }
  // a thumb on the right half of an outside view: the floating look stick (a quick tap still taps the view)
  if (e.pointerType !== 'mouse' && LOOK_MODES.includes(me.mode) && e.clientX > innerWidth * 0.5 && swivel.id === null) {
    try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests have no live pointer */ }
    lookStart(e); swivel.tap = { x: e.clientX, y: e.clientY, t: performance.now() }; return;
  }
  worldTap(e);
});
canvas.addEventListener('pointermove', e => {
  if (mapDrag && e.pointerId === mapDrag.id) {
    if (!mapDrag.moved && Math.hypot(e.clientX - mapDrag.x0, e.clientY - mapDrag.y0) > 10) mapDrag.moved = true;
    if (mapDrag.moved) mapView.panBy(e.clientX - mapDrag.x, W);
    mapDrag.x = e.clientX; return;
  }
  if (lookMove(e)) return;
  if (S.phase !== 'play' || e.pointerType !== 'mouse') return;
  if (me.mode === 'launch') { const p = groundAt(e); if (p) { aimAt(p); mouseAimT = performance.now(); } }
  else if (me.mode === 'steer') steerLook(e.movementX || 0, e.movementY || 0);
});
const canvasUp = e => {
  if (mapDrag && e.pointerId === mapDrag.id) { const d = mapDrag; mapDrag = null; if (e.type === 'pointerup' && !d.moved && me.mode === 'map' && S.phase === 'play') mapTap(e); return; }
  const tp = swivel.tap;
  if (!lookEnd(e)) return;
  swivel.tap = null;
  if (e.type === 'pointerup' && tp && S.phase === 'play' && performance.now() - tp.t < 300 && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 14) worldTap(e);
};
canvas.addEventListener('pointerup', canvasUp); canvas.addEventListener('pointercancel', canvasUp);

// Launch: the reticle sits where the middle of the view meets the ground, so turning swivels the launcher and tilting
// sets the range; it snaps to a spirit that wants a drink near it. Fire (hold to keep throwing), Space, or tap the view.
let mouseAimT = -1e9, fireRep = 0, fireHeld = null;
const FIRE_EVERY = CONTENT.balance.launch.cooldown + 0.03, SNAP = 3.2, snapP = new THREE.Vector3();
const AIMABLE = ['crave', 'feral', 'wait', 'impatient'];
function launchAim(I) {
  if (performance.now() - mouseAimT < 1500 && aim) return;   // a mouse over the view aims where it points
  const B = S.beetle, R = CONTENT.balance.launch.range;
  let p = groundAt({ clientX: innerWidth / 2, clientY: innerHeight / 2 });
  if (!p || Math.hypot(p.x - B.x, p.z - B.z) > R) p = { x: B.x + Math.sin(me.launchYaw) * R, z: B.z + Math.cos(me.launchYaw) * R };   // tilted up past the horizon: full range
  let best = null, bd = SNAP;
  for (const s of S.spirits) {
    if (s.decor || !AIMABLE.includes(s.state)) continue;
    const q = I.pos('s', s), d = Math.hypot(q.x - p.x, q.z - p.z);
    if (d < bd && Math.hypot(q.x - B.x, q.z - B.z) <= R) { bd = d; best = q; }
  }
  if (best) { snapP.set(best.x, 0, best.z); p = snapP; }
  aim = outside.aimAt({ x: p.x, z: p.z }, B, R, { locked: !!best, color: (CONTENT.drinks[me.ammo] || CONTENT.white).color });
}
function fireNow() { if (me.mode === 'launch' && aim) send({ type: 'fire', x: aim.x, z: aim.z }); }
const fireEl = $('bFire');
fireEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fireHeld = e.pointerId; try { fireEl.setPointerCapture(e.pointerId); } catch {} fireEl.classList.add('down'); fireNow(); fireRep = FIRE_EVERY; });
const fireUp = e => { if (e.pointerId !== fireHeld) return; fireHeld = null; fireEl.classList.remove('down'); };
fireEl.addEventListener('pointerup', fireUp); fireEl.addEventListener('pointercancel', fireUp);
function fireRepeat(dt) {
  if (me.mode !== 'launch' || (fireHeld === null && !keys.has('Space'))) return;
  if ((fireRep -= dt) <= 0) { fireNow(); fireRep = FIRE_EVERY; }
}

// a game controller (gamepad.js): its sticks stand in for the touch sticks while no thumb is on them, its buttons press
// the keys above, and on the spirit maker, title, end and evolution cards the d-pad moves a focus ring
const gamepad = makeGamepad({
  context: () => ({ phase: S.phase, mode: me.mode, av: me.av?.kind, glide: me.av?.form === 'glide', atExit: !$('avPick').hidden, action: padAction(),
    menu: maker ? maker.el || null : !$('evoCard').hidden ? $('evoCard') : levels.menu() || zoomLog.el || dev.menu() || menu.el || mapBag.el || (!$('backCard').hidden ? $('backCard') : !$('overlay').classList.contains('off') ? $('overlay') : townUI.menu()) }),
  special: {
    growth: () => { if (!$('growBox').hidden) $('growBox').click(); },
    avatar: d => { const ks = [...$('avPick').querySelectorAll('[data-k]')].map(b => b.dataset.k), i = ks.indexOf(me.avKind ?? CONTENT.balance.avatar.kind);
      if (ks.length) send({ type: 'avatarKind', kind: ks[(i + d + ks.length) % ks.length] }); },
  },
  onConnect: () => ui.toast('Controller connected', '#7fe0d0'),
});
// outside, E harvests a ripe plant in reach or climbs back in at the hatch: the Waiter's context button does that then
function padAction() {
  if (me.mode !== 'exit' || !me.av) return null;
  const pick = forages(world, me.av.kind) && plantAhead(S, world, me.av) >= 0;
  return pick || nearHatch(S, world, me) ? 'use' : null;
}
let padSticks = false;   // the controller moved the sticks last frame (so they go back to rest when it stops)
function pollGamepad(dt) {
  const p = gamepad.poll(dt); if (!p) return;
  const on = !!(p.move.x || p.move.y || p.look.x || p.look.y);
  if (on || padSticks) {
    if (joy.id === null) { joy.x = p.move.x; joy.y = p.move.y; }
    if (swivel.id === null) { swivel.x = p.look.x; swivel.y = p.look.y; }
  }
  padSticks = on;
}

// ---------------------------------------------------------------- events from the sim
let shake = 0, lastOut = false, launchedN = 0;
function onEvents(evs) {
  let changed = false;
  if (!net) { const why = saveMoment(evs, !!S.lobby); if (why) storeSave(saveAfter(loadSave(world), S, why, world)); }   // solo: the save is ours to keep (practice never changes it, a tester's reset does)
  let setOff = null;
  for (const e of evs) {
    changed = true;
    ui.onEvent(e, me); outside.onEvent(e); nook.onEvent(e, e.pid === PID); barUI.onEvent(e, me); townUI.onEvent(e, me); askAlerts.onEvent(e, me); calls.onEvent(e, me, me?.mode === 'bar' && barUI.spot === 'serve'); bookUI.onEvent(e);
    if ((e.type === 'setOff' || e.type === 'lobbyGo') && !net) setOff = e.type;   // everyone boarded in town (down the road picked at the signpost), or stood on the lobby's start pad: the run (online the room starts it)
    lobbyHud.tutorial.onEvent(e, PID);   // the tutorial's steps tick off (game/tutorial.js)
    if (e.type === 'pet' && e.pid === PID && PID) { myPet = e.pet || null; keepPet(myPet); }   // bought, picked or put away (sim/pets.js): this device remembers it
    if (e.type === 'roomTown') { ui.hideOverlay(); townView.reset(); pred.reset(S.players[PID]); usePredicted(); sentStick = { x: 0, y: 0 }; }
    sound.onEvent(e, PID, S);
    if (e.type === 'sapped' && e.pid === PID && e.h != null) { if (chase) chase.yaw = e.h; wout.chase.yaw = e.h; }   // thrown out of a bramble maze: the view turns with you, toward the path
    if (e.type === 'feralHit') shake = e.braced ? 0.2 : 0.5;
    if (e.type === 'launched' && e.by === PID) launchedN++;
    if (e.type === 'entered' && e.pid === PID && e.station === 'steer') { steerYaw = 0; steerPitch = STEER_PITCH; }
    if (e.type === 'entered' && e.pid === PID && e.station === 'launch') launchPitch = LAUNCH_PITCH;
    if (e.type === 'entered' && e.pid === PID && (e.station === 'counter' || e.station === 'bar')) { counterYaw = 0; counterPitch = 0; peek.x = peek.y = 0; }
    if ((e.type === 'won' || e.type === 'lost') && !WATCH) { lastOut = OUT_MAIN.includes(me.mode); ui.showEnd(S, e.type === 'won', me); }
    // online room events
    // back after a drop: the room moved our spirit (to its old spot, or home to the ship), so prediction starts from there
    if ((e.type === 'entered' && e.again || e.type === 'sentHome') && PID && e.pid === PID) pred.reset(S.players[PID]);
    if (e.type === 'entered' && !e.again && e.pid === PID || ['roomStart', 'won', 'lost'].includes(e.type)) backCard?.hide();
    if (e.type === 'roomStart') { aim = null; ui.hideOverlay(); if (PID) { pred.reset(S.players[PID]); usePredicted(); } sentStick = { x: 0, y: 0 }; sentAv = { x: 0, z: 0, jump: false }; }
    if (e.type === 'joined' && e.pid !== PID) ui.toast(`A spirit joined · ${e.players}`, '#7fe0d0');
    if (e.type === 'left') ui.toast(`A spirit left · ${e.players}`, '#8ea3a6');
    if (e.type === 'watching' && share && e.n > share.count) ui.toast(`Someone is watching · ${e.n}`, '#7fe0d0');
  }
  if (setOff) { go(setOff); return; }
  if (changed) ui.sync(S, me);
}

// ---------------------------------------------------------------- cameras + render
const OUT_MAIN = ['steer', 'counter', 'bar', 'launch', 'exit', 'kite', 'title'];
const view = () => S.phase === 'title' ? 'title' : S.phase === 'play' ? me.mode : S.phase === 'town' ? 'town' : 'end';
// who is looking at the forest, for the badges that show only up close (game/symbols.js): my avatar out there, else the
// cafe; the UFO and the Kite are the scouts, who see them from far off
function sightFrom(I, m) {
  const a = (m === 'exit' || m === 'kite') && me.av ? outside.avatarView(PID) || kiteView(PID) || me.av : null;
  setSight(a ? a.x : I.beetle.x, a ? a.z : I.beetle.z, m === 'kite' || (m === 'exit' && me.av?.kind === 'overseer'));
}
const camPos = new THREE.Vector3(0, 14, -10), camLook = new THREE.Vector3(0, 0, 14);
const dCamPos = new THREE.Vector3(0, 26.5, -13.5), dCamLook = new THREE.Vector3(0, 0, -2.4);
const winRig = new THREE.Group(); winRig.visible = false; outside.scene.add(winRig);
{ // the inside wall around the window, its frame and a sill, all held at a fixed distance in front of the counter camera
  const frame = new THREE.Group(); frame.name = 'frame'; frame.position.z = -1; winRig.add(frame);
  const W2 = 0.46, H2 = 0.27, Y0 = 0.03, path = [[-W2, -H2], [W2, -H2], [W2, H2 * 0.55], [W2 * 0.7, H2], [-W2 * 0.7, H2], [-W2, H2 * 0.55]].map(([x, y]) => [x, y + Y0]);
  const wall = new THREE.Shape(); wall.moveTo(-3, -3); wall.lineTo(3, -3); wall.lineTo(3, 3); wall.lineTo(-3, 3); wall.lineTo(-3, -3);
  const hole = new THREE.Path(); path.forEach(([x, y], i) => i ? hole.lineTo(x, y) : hole.moveTo(x, y)); hole.closePath(); wall.holes.push(hole);
  const wallM = new THREE.Mesh(new THREE.ShapeGeometry(wall), new THREE.MeshBasicMaterial({ color: 0x07060a, depthTest: false })); wallM.renderOrder = 20; frame.add(wallM);
  const ring = (k, c) => { const l = polyline(path.map(([x, y]) => [x * k, (y - Y0) * k + Y0, 0.001]), c, { loop: true }); l.material.depthTest = false; l.renderOrder = 21; frame.add(l); };
  ring(1, 0xffc070); ring(1.04, 0x8a6a48); ring(1.09, 0x4a3a28);
  for (let k = 0; k < 7; k++) { const x = -0.62 + k * 0.2, l = polyline([[x, -0.5, 0.001], [x + 0.04, 0.5, 0.001]], 0x1b1610); l.material.depthTest = false; l.renderOrder = 21; frame.add(l); }
  const sill = wire(new THREE.BoxGeometry(1.0, 0.025, 0.12), 0xffc070, 0x0a0805); sill.position.set(0, -H2 + Y0 - 0.012, 0.05); frame.add(sill);
  sill.traverse(o => { if (o.material) { o.material.depthTest = false; o.renderOrder = 22; } });
  for (const x of [-W2 - 0.03, W2 + 0.03]) { const h = halo(0xffb050, 0.3, 0.55); h.position.set(x, 0.12, 0.01); h.material.depthTest = false; h.renderOrder = 22; frame.add(h); }
}
function updateCameras(dt, B) {
  const m = view();
  if (m === 'exit' && me?.av?.kind === 'overseer' && me.av.form !== 'glide') sleepyBtn.sync(me, S); else sleepyBtn.hide();   // the UFO's sleepy brew, an action-form button like the towers (sleepy-drop.js)
  if (following() && S.phase === 'play') {   // a watcher's cameras glide after whoever it follows (watch.js)
    watchView = watch.frame(dt, S, lastI, W / H);
    winRig.visible = false; outside.beetle.g.visible = true; outside.awning.visible = true; return;
  }
  // a low, wide lens close behind the beetle makes the forest loom (Moss, 2026-12-15)
  let off = [0, 3.6, -7.5], look = [0, 2.6, 8], fov = 62;
  if (m === 'launch') { off = [0, 7.5, -8.5]; look = [0, 0.5, 11]; fov = 58; }
  else if (m === 'counter') { off = null; fov = 58; }
  else if (m === 'bar') { off = null; fov = BAR_CAM.fov; }
  else if (m === 'title') { const a = S.time * 0.15; off = [Math.sin(a) * 9, 2.2, Math.cos(a) * 9]; look = [0, 3.2, 0]; fov = 60; }
  const k = ease(3.5, dt);
  if (m === 'kite') {   // flying a kite on its string: orbit it with the look stick (kite-out.js)
    chase = null;
    const arrows = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (kout.frame(dt, { me, S, move: inputVec(), look: { x: swivel.x + arrows * 0.7, y: swivel.y } })) {
      camPos.copy(outCam.position); camLook.copy(kout.focus());
      outCam.aspect = W / H; outCam.updateProjectionMatrix();
      winRig.visible = false; outside.beetle.g.visible = true; outside.awning.visible = true;
      updateDeckCam(m, k); return;
    }
  } else kout.hide();
  if (m === 'exit' && me.av?.kind === 'overseer') {   // the UFO looks down from above, the glider chases (overseer-out.js)
    chase = null; wout.hide();
    const arrows = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (oout.frame(dt, { me, S, outside, move: inputVec(), look: { x: swivel.x + arrows * 0.7, y: swivel.y }, rise: (jumpBtn.down || keys.has('Space') ? 1 : 0) - (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 1 : 0) })) {
      camPos.copy(outCam.position); camLook.copy(oout.focus());
      outCam.aspect = W / H; outCam.updateProjectionMatrix();
      winRig.visible = false; outside.beetle.g.visible = true; outside.awning.visible = true;
      updateDeckCam(m, k); return;
    }
  } else oout.hide();
  if (m === 'exit' && me.av?.kind === 'waiter') {   // the Waiter runs its own camera: chase, lock-on framing, first-person bow
    chase = null;
    const arrows = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (wout.frame(dt, { me, S, I: lastI, outside, move: inputVec(), look: { x: swivel.x + (me.av.mode === 'bow' ? 0 : arrows * 0.7), y: swivel.y }, jumpHeld: jumpBtn.down || keys.has('Space') })) {
      camPos.copy(outCam.position); camLook.copy(wout.focus());
      outCam.aspect = W / H; outCam.updateProjectionMatrix();
      winRig.visible = false; outside.beetle.g.visible = true; outside.awning.visible = true;
      updateDeckCam(m, k); return;
    }
  } else wout.hide();
  if (m === 'exit' && me.av?.kind === 'beast') {   // third person behind your avatar (the Beast's chase camera from the viewer)
    const v = outside.avatarView(PID);
    if (v) {
      if (!chase) chase = makeChaseCam(outCam, { height: BEAST_DEFAULTS.height * (CONTENT.looks.beast?.scale ?? 1), groundAt: world.hgt, overAt: (x, z) => !!patchAt(world, x, z), followCone: 0.9 });   // looks down on a bramble maze from above   // the viewer's framing, for the half-size Beast (LOOKS.beast)
      const lx = swivel.x + ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 0.7;
      const fresh = !chase.inited, still = bout.tailHeld();   // swinging the tail: the look stick is the tail's, the view holds
      chase.update(dt, v, still ? { x: 0, y: 0 } : { x: lx, y: swivel.y }, { x: 0, y: 0 }, topSpeed(CONTENT.avatars.beast));
      if (fresh) {   // just out of the hatch: swing the camera off to the side so it isn't inside the cafe
        const B = S.beetle, d = (s) => { const y = v.heading + s; return Math.hypot(v.x - Math.sin(y) * 4 - B.x, v.z - Math.cos(y) * 4 - B.z); };
        chase.yaw = v.heading + (d(1.0) > d(-1.0) ? 1.0 : -1.0);
      }
      camPos.copy(outCam.position); camLook.copy(chase.focus);
      outCam.aspect = W / H; outCam.updateProjectionMatrix();
      winRig.visible = false; outside.beetle.g.visible = true; outside.awning.visible = true;
      updateDeckCam(m, k); return;
    }
  } else if (chase) chase = null;
  // the launcher view keeps its own heading (keys swivel it) so it stays steady when the cafe turns
  if (m === 'launch') {   // orbit a point over the launcher: tilting swings the camera up and over, or down to look up
    launchPitch = clamp(launchPitch + tiltInput(m) * 1.3 * dt, ...LAUNCH_PITCH_RANGE);
    const P = [0, 4.46, 0], dy = -Math.sin(launchPitch), dz = Math.cos(launchPitch);
    off = [0, P[1] - dy * 9, P[2] - dz * 9]; look = [0, P[1] + dy * 11.7, P[2] + dz * 11.7];
  }
  if (m === 'counter') {
    counterYaw -= swivel.x * 1.4 * dt + ((keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0)) * 1.1 * dt;
    counterPitch = clamp(counterPitch + tiltInput(m) * 1.1 * dt, ...COUNTER_PITCH_RANGE);
  }
  if (m === 'bar') { const v = inputVec(), kp = ease(5, dt); peek.x = lerp(peek.x, v.x, kp); peek.y = lerp(peek.y, v.y, kp); }   // leaning to peek springs back when let go
  if (m === 'steer') {
    steerYaw -= swivel.x * 1.4 * dt; steerPitch = clamp(steerPitch + swivel.y * 1.2 * dt, ...STEER_PITCH_RANGE);
    // orbit a point over the head: pitch tips the camera up and over, looking down at the path ahead
    const P = [0, 3.0, 1.5], dy = -Math.sin(steerPitch), dz = Math.cos(steerPitch);
    off = [0, P[1] - dy * 9, P[2] - dz * 9]; look = [0, P[1] + dy * 6.5, P[2] + dz * 6.5];
  } else if (lockedHere()) document.exitPointerLock();
  const yaw = m === 'launch' ? me.launchYaw : m === 'steer' ? B.h + steerYaw : B.h, sink = m === 'bar' ? barUI.sink : SETTLE * outside.openK, v3 = o => { const p = beetleToWorld(B, ...o, yaw); return new THREE.Vector3(p.x, p.y - sink, p.z); };   // (settled with the open cafe: world-view.js)
  if (off) { camPos.lerp(v3(off), k); camLook.lerp(v3(look), k); }
  else if (m === 'bar') { // the Bar: from behind the counter, out of the window at the line (game/bar-ui.js). The view stays put; the
    // move stick only leans you (Moss 2026-12-20: "peer around the sides of the counter but not full 360"): left and right
    // along the counter, turned a little that way; up leans in toward the window, down leans back
    const C = BAR_CAM, K = C.peek, lean = peek.y < 0 ? -peek.y * K.lean : -peek.y * K.back, a = -peek.x * K.yaw, [lx, ly, lz] = C.look;
    const at = [C.at[0] - lean, C.at[1] - Math.max(0, lean) * 0.25, C.at[2] - peek.x * K.z], dx = lx * Math.cos(a) + lz * Math.sin(a), dz = -lx * Math.sin(a) + lz * Math.cos(a);
    const el = Math.atan2(ly, Math.hypot(dx, dz)) - peek.y * K.tilt, hl = Math.cos(el) / Math.hypot(dx, dz), kk = ease(8, dt);
    camPos.lerp(v3(at), kk); camLook.lerp(v3([at[0] + dx * hl * 10, at[1] + Math.sin(el) * 10, at[2] + dz * hl * 10]), kk);
  }
  else { // counter: from just inside the window, looking out at the queue
    const w = outside.beetle.win.getWorldPosition(new THREE.Vector3()), r = right(B), kk = ease(6, dt);
    camPos.lerp(new THREE.Vector3(w.x - r.x * 2.6, w.y + 0.3, w.z - r.z * 2.6), kk);
    // look out at the queue, turned (left/right) and tilted (up/down) from there by the look stick
    const cp = new THREE.Vector3(w.x - r.x * 2.6, w.y + 0.3, w.z - r.z * 2.6);
    const tx = w.x + r.x * 10, tz = w.z + r.z * 10, v = new THREE.Vector3(tx - cp.x, world.hgt(tx, tz) + 1.4 - cp.y, tz - cp.z);
    const d = v.length(), a = Math.atan2(v.x, v.z) + counterYaw, el = Math.atan2(v.y, Math.hypot(v.x, v.z)) - counterPitch;
    camLook.lerp(new THREE.Vector3(cp.x + Math.sin(a) * Math.cos(el) * d, cp.y + Math.sin(el) * d, cp.z + Math.cos(a) * Math.cos(el) * d), kk);
  }
  outCam.position.copy(camPos);
  if (shake > 0) outCam.position.add(new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0));
  outCam.lookAt(camLook);
  outCam.fov = lerp(outCam.fov, fov, k); outCam.aspect = W / H; outCam.far = m === 'bar' ? BAR_CAM.far : 400; outCam.updateProjectionMatrix();   // the Bar sees only through its window: nothing far off is drawn
  // counter view: hide the beetle and hold the window frame in front of the camera
  const counter = m === 'counter', inside = counter || m === 'bar';   // (the Bar has no window frame: the whole view is out)
  winRig.visible = counter; outside.beetle.g.visible = !inside; outside.awning.visible = !inside;
  if (counter) { winRig.position.copy(outCam.position); winRig.quaternion.copy(outCam.quaternion);
    const hw = Math.tan(THREE.MathUtils.degToRad(outCam.fov / 2)) * W / H; winRig.getObjectByName('frame').scale.set(hw * 0.84 / 0.46, 1, 1); }
  // the roomier cabin (Moss, 2026-12-15): walking the deck, the camera drifts after your spirit so the room
  // feels big and its details read; working a station frames that station; outside views show the whole cabin
  updateDeckCam(m, k);
}
function updateDeckCam(m, k) {
  let dp = [0, 26.5, -13.5], dl = [0, 0, -2.4];
  if (m === 'deck') { const fx = me.ax * 0.55, fz = clamp(me.az * 0.75 - 0.8, -7.5, 5.5); dl = [fx, 0, fz]; dp = [fx * 0.8, 18.5, fz - 10.5]; }
  if (m === 'brew') { dp = [-4.0, 11.5, -15.5]; dl = [-4.2, 0, -4.2]; }
  else if (m === 'automate') { dp = [3.8, 11.5, -13.5]; dl = [4.0, 0, -2.2]; }
  dCamPos.lerp(new THREE.Vector3(...dp), k); dCamLook.lerp(new THREE.Vector3(...dl), k);
  deckCam.position.copy(dCamPos); deckCam.lookAt(dCamLook);
}
// counter mini view: an angled top-down look over the cafe spot, from behind the beetle toward the queue
const mapCam = new THREE.PerspectiveCamera(46, 1.5, 0.5, 300);
function aimMapCam(B) {
  const r = right(B), cx = B.x + r.x * 4, cz = B.z + r.z * 4;
  mapCam.position.set(cx - r.x * 7, B.y + 13, cz - r.z * 7); mapCam.lookAt(cx, world.hgt(cx, cz), cz);
}
let W = 1, H = 1, inset = { x: 0, y: 0, w: 1, h: 1 };
const PLOOK = PAPER.on ? CONTENT.looks.outside?.paper || {} : {};
const RENDER_H = PLOOK.height || 560;   // the 3D picture is drawn at most this tall, then scaled up
// the status bar's height over the page (env(safe-area-inset-top), as --st): read through a probe, because the custom
// property itself computes to the unresolved env() text, not to pixels
let stProbe = null;
const safeTop = () => {
  if (!stProbe) { stProbe = document.createElement('div'); stProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:var(--st,0px);visibility:hidden;pointer-events:none'; document.body.append(stProbe); }
  return stProbe.offsetHeight || 0;
};
function resize() {
  // size the 3D view from the canvas's own box, not the window: on iPad Safari innerWidth/innerHeight can differ from
  // the page the canvas fills (toolbars, a pinch), and a mismatch stretches or crops the picture
  W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; const pr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr); renderer.setSize(W, H, false);
  const pxScale = Math.min(1, RENDER_H / H);
  rtMain.setSize(Math.max(4, Math.round(W * pxScale)), Math.max(4, Math.round(H * pxScale)));
  const iw = Math.round(clamp(W * 0.24, 180, 300)), ih = Math.round(iw * 0.66);
  const top = 12 + safeTop();   // below the status bar when the game runs from the Home Screen (black-translucent)
  inset = { x: W - iw - 14, y: H - ih - top, w: iw, h: ih, top };
  rtInset.setSize(Math.max(4, Math.round(iw * pxScale)), Math.max(4, Math.round(ih * pxScale)));
  Object.assign($('inset').style, { left: inset.x + 'px', top: top + 'px', width: iw + 'px', height: ih + 'px' });
  postMain.uniforms.res.value.set(rtMain.width, rtMain.height); postInset.uniforms.res.value.set(rtInset.width, rtInset.height);
}
addEventListener('resize', resize); new ResizeObserver(() => resize()).observe(canvas); window.visualViewport?.addEventListener('resize', resize);
// ---------------------------------------------------------------- name tags over the other players' spirits
// HTML over the main view (crisp at any render scale), in each player's flame colour; your own spirit has none
let mainCam = null;
const tagsEl = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'tags' })), tags = new Map(), tagV = new THREE.Vector3();
function nameTags(dt) {
  const m = view(), spots = [];
  if (m !== 'title' && m !== 'end' && m !== 'brew' && mainCam) (mainCam === deckCam ? deck : mainCam === outCam ? outside : mainCam === townView.cam ? townView : null)?.nameSpots(S, spots);
  const seen = new Set();
  for (const { pid, e } of spots) {
    const p = S.players[pid]; if (pid === PID || !p?.name) continue;
    overSpirit(e, tagV).project(mainCam); if (tagV.z > 1 || Math.abs(tagV.x) > 1.1 || Math.abs(tagV.y) > 1.1) continue;
    let t = tags.get(pid); if (!t) { t = { el: tagsEl.appendChild(document.createElement('span')), x: null, y: null, look: undefined, name: null }; tags.set(pid, t); }
    if (t.name !== p.name) t.el.textContent = t.name = p.name;
    if (t.look !== p.look) { t.look = p.look; t.el.style.color = '#' + (playerInk(CONTENT.looks, p.look).color >>> 0).toString(16).padStart(6, '0'); }
    const x = (tagV.x + 1) / 2 * W, y = (1 - tagV.y) / 2 * H, k = t.x == null || Math.hypot(x - t.x, y - t.y) > 80 ? 1 : ease(18, dt);   // smoothed: the flame boils, the tag shouldn't
    t.x = t.x == null ? x : lerp(t.x, x, k); t.y = t.y == null ? y : lerp(t.y, y, k);
    t.el.style.transform = `translate(${t.x.toFixed(1)}px,${t.y.toFixed(1)}px) translate(-50%,-100%)`; t.el.hidden = false; seen.add(pid);
  }
  for (const [pid, t] of tags) if (!seen.has(pid)) { if (!S.players[pid]) { t.el.remove(); tags.delete(pid); } else { t.el.hidden = true; t.x = null; } }
}
// outside, the view fades into black closer in than the mini view does (LOOKS.outside.fog); the Overseer, high up,
// has its own (fog by camera distance would hide the ground it looks down on)
const FOG = PLOOK.fog || CONTENT.looks.outside?.fog || {};
const fog = k => outside.setFog(...(FOG[k] || FOG.inset || [38, 125]));
let mainFog = 'inset';   // the fog the main view was last drawn with (tests read it)
const fogKey = m => m === 'exit' && oout.active ? (oout.gliding() && FOG.glide ? 'glide' : FOG.overseer ? 'overseer' : m) : m;   // the UFO's views (overseer-out.js)
// out as an avatar, the mini view is a local map of the forest round you instead of the cabin (Moss, 2026-12-16):
// the Map station's chart, centred on you and turned the way you look, with a pin on its edge pointing back to the
// cafe while the beetle is off the map ("I want to be able to get only a bit lost")
const MINI = CONTENT.looks.outside?.minimap || { halfH: 18, see: 15 }, miniDir = new THREE.Vector3();
let miniKind = 'cabin';   // what the mini view showed last frame (tests read it)
function aimMinimap(B) {
  const v = outside.avatarView(PID) || kiteView(PID) || me.av; outCam.getWorldDirection(miniDir);
  mapView.aimLocal(v.x, v.z, miniDir.x, miniDir.z, MINI.halfH, inset.w / inset.h, MINI.see);
  const pin = $('cafePin'), p = mapView.toLocal(B.x, B.z), on = Math.abs(p.x) < 0.88 && Math.abs(p.y) < 0.84;
  pin.hidden = on; if (on) return;
  // just inside the map's rim (so it never runs off the screen's edge), in the cafe's direction (pixels in the mini view)
  const hw = inset.w / 2 - 17, hh = inset.h / 2 - 17, px = p.x * inset.w / 2, py = p.y * inset.h / 2, s = 1 / Math.max(Math.abs(px) / hw, Math.abs(py) / hh);
  pin.style.transform = `translate(${(inset.w / 2 + px * s).toFixed(0)}px,${(inset.h / 2 - py * s).toFixed(0)}px) translate(-50%,-50%)`;
  pin.style.setProperty('--a', `${Math.atan2(px, py).toFixed(3)}rad`);
}
// the town: one view, no mini view, tilt-shift on (main.js draws it while the game is in phase 'town')
function renderTown() {
  BEND.view = 0;
  mainCam = townView.cam; $('cafePin').hidden = true; $('inset').style.display = 'none';
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(townView.scene, townView.cam);
  renderer.setRenderTarget(null); renderer.setViewport(0, 0, W, H);
  postMain.uniforms.tDiffuse.value = rtMain.texture; postMain.uniforms.focus.value = 0.47; postMain.uniforms.tilt.value = 1;
  postQuad.material = postMain; renderer.render(postScene, postCam);
}
function render(B) {
  const m = view(); if (m === 'town') { renderTown(); return; }
  const wv = following() && S.phase === 'play' ? watchView : null;
  // the Bar: at its window the view is out (and needs no corner view: the window is it); at its cauldron, the brew nook with
  // the window's view in the corner (game/bar-ui.js)
  const barBrew = m === 'bar' && barUI.spot === 'brew', barWin = m === 'bar' && !barBrew;
  const outMain = wv ? wv.side === 'out' : (OUT_MAIN.includes(m) && !barBrew) || (m === 'end' && lastOut), atCounter = m === 'counter', mini = (m === 'exit' || m === 'kite') && !!me.av;
  const [mS, mC, iS, iC] = wv ? (outMain ? [outside.scene, outCam, deck.scene, deckCam] : [deck.scene, deckCam, outside.scene, outCam]) : m === 'brew' || barBrew ? [nook.scene, nook.cam, outside.scene, outCam] : m === 'map' ? [mapView.scene, mapView.cam, outside.scene, outCam]
    : atCounter ? [outside.scene, outCam, outside.scene, mapCam]
    : mini ? [outside.scene, outCam, mapView.scene, mapView.localCam]
    : outMain ? [outside.scene, outCam, deck.scene, deckCam] : [deck.scene, deckCam, outside.scene, outCam];
  miniKind = mini ? 'map' : iS === deck.scene ? 'cabin' : 'outside';
  if (!mini) $('cafePin').hidden = true;
  if (mC.isPerspectiveCamera) mC.aspect = W / H; mC.updateProjectionMatrix(); mainCam = mC;
  mainFog = mS === outside.scene ? (wv ? wv.fog : fogKey(m)) : 'inset'; fog(mainFog);
  BEND.value = BEND.view = mS === outside.scene && (!oout.active || oout.gliding()) && !wout.fp ? PLOOK.bend?.[m] || 0 : 0;   // the rolling world, only in views where nobody taps the ground
  renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(mS, mC); BEND.value = 0;
  let mainTex = rtMain.texture;
  if (m === 'kite' && kout.pools()) mainTex = lightPools.render(renderer, rtMain, mC, kout.pools());   // only the cafe's light and the kite's own show
  const av = m === 'exit' && chase ? outside.avatarView(PID) : null;
  if (av) {   // speed blur streaks out from the running Beast (returns the frame untouched when it is still)
    fxFocus.set(av.x, (av.y || 0) + chase.height * 0.9, av.z);
    mainTex = speedFX.render(renderer, rtMain, mC, fxFocus, chase.speed.blur * chase.sp01, chase.speed.trails * chase.sp01);
  }
  postMain.uniforms.tDiffuse.value = mainTex;
  iC.aspect = inset.w / inset.h; iC.updateProjectionMatrix();
  if (atCounter) { aimMapCam(B); outside.beetle.g.visible = outside.awning.visible = true; winRig.visible = false; } // the map shows the beetle from outside
  fog('inset');
  if (mini) aimMinimap(B);
  postInset.uniforms.tilt.value = mini ? 0 : 0.5;   // a map reads flat: no tilt-shift blur on it
  if (!barWin) { renderer.setRenderTarget(rtInset); renderer.clear(); renderer.render(iS, iC); }
  if (mini) mapView.endLocal();
  if (atCounter) { outside.beetle.g.visible = outside.awning.visible = false; winRig.visible = m === 'counter'; }
  outCam.aspect = W / H; outCam.updateProjectionMatrix();   // restore aspect for raycasts
  renderer.setRenderTarget(null);
  renderer.setViewport(0, 0, W, H); postMain.uniforms.focus.value = outMain && (!oout.active || oout.gliding()) ? 0.42 : 0.5;   /* from above (Overseer) the sharp band sits mid-view, on its ring */ postMain.uniforms.tilt.value = wout.fp || m === 'map' ? 0 : 1; /* no tilt-shift blur looking down the bow, or on the chart */ postQuad.material = postMain; renderer.render(postScene, postCam);
  if (m !== 'title' && !barWin) {
    renderer.setScissorTest(true); renderer.setScissor(inset.x, inset.y, inset.w, inset.h); renderer.setViewport(inset.x, inset.y, inset.w, inset.h);
    postQuad.material = postInset; renderer.render(postScene, postCam);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  }
  if (barWin && barUI.pantryOn) {   // the pantry shelf across the top of the Bar's window view, sharp, over the frame (game/bar-ui.js)
    const r = barUI.pantry.rect(W, H), y = H - r.y - r.h, auto = renderer.autoClear;
    renderer.setScissorTest(true); renderer.setScissor(r.x, y, r.w, r.h); renderer.setViewport(r.x, y, r.w, r.h);
    renderer.autoClear = false; renderer.clearDepth(); renderer.render(barUI.pantry.scene, barUI.pantry.cam);
    renderer.autoClear = auto; renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  }
  $('inset').style.display = m === 'title' || barWin ? 'none' : '';
}

// ---------------------------------------------------------------- where you hear from (game/sound.js)
// your avatar (or kite) out in the world, else the beetle you ride; facing the way the outside camera looks, or the
// beetle's way when the view is in the cabin; inside: a cabin view (the outside world is muffled)
const _fwd = new THREE.Vector3();
function listenerNow(I, m) {
  if (!S || S.phase !== 'play') return null;
  const B = I.beetle, wv = following() ? watchView : null, av = !wv && me?.av ? me.av : null;
  const outView = wv ? wv.side === 'out' : OUT_MAIN.includes(m) || (m === 'end' && lastOut);
  const p = av ? { x: av.x, y: av.y ?? world.hgt(av.x, av.z), z: av.z } : { x: B.x, y: (B.y || 0) + 1.5, z: B.z };
  let fx = Math.sin(B.h), fz = Math.cos(B.h);
  if (outView) { outCam.getWorldDirection(_fwd); const n = Math.hypot(_fwd.x, _fwd.z); if (n > 0.05) { fx = _fwd.x / n; fz = _fwd.z / n; } }
  return { ...p, fx, fz, inside: !outView && m !== 'title', aboard: !av, kite: av?.kind === 'kite', ground: world.hgt(p.x, p.z) };
}

// ---------------------------------------------------------------- loop
function startGame() {
  if (maker?.close) { const first = makerFirst; maker.close(true); if (first) return; }   // Play from the maker goes in with its look
  if (net) { net.start(); return; }   // the room starts a run for everyone; 'roomStart' arrives with the next state
  go('start');
}
// into town from the end card (sim/town.js): online the room takes everyone in ('roomTown' arrives with the next state)
function goTown() {
  if (net) { net.town(); return; }
  go('town');
}
// playing alone: what comes next by the family's save (sim/travel.js whereNext: 'start', 'town', 'open', 'setOff',
// 'lobbyGo'), on this page if it is this road's world, else the page loads that road's world and starts it there
function go(how) { const n = whereNext(world.content, loadSave(world), how, S); goRoad(n.key, n.phase, S); }
function goRoad(key, phase, at = null) {
  if (key !== WORLD_KEY) {
    const lobby = phase === 'lobby' || (!phase && at?.lobby), town = phase === 'town' || (!phase && at?.phase === 'town');
    const R = contentFor(key).route, dest = townName(CONTENT, R.to);
    travel(key, phase, lobby ? townName(CONTENT, R.from) : town ? dest : `To ${dest}`, lobby || town ? '' : R.name);
    return;
  }
  newRun(phase); aim = null; ui.hideOverlay(); if (phase === 'town') townView.reset(); ui.sync(S, me);
}
// a tester's jump (features/travel.js, __game.goto): { place } parks the cafe in that town and goes there, { road } runs that road
function gotoPlace(m) { if (net) { net.goto(m); return; } if (m.road) goRoad(m.road, 'play', S); else if (m.place) { storeSave({ ...loadSave(world), at: m.place }); go('open'); } }
// advance n ticks now (tests and tools); returns the events
function stepTicks(n = 1) { if (net) return []; const all = []; for (let i = 0; i < n; i++) { prev = snapshot(); const evs = tick(S, world, pending.splice(0)); onEvents(evs); all.push(...evs); } return all; }
// frame stats for the perf budget (test/perf-budget.js); add ?perf to the URL to see them on the device
// adaptive ink detail (art/ink-lod.js): on unless ?nolod
const INK_LOD_ON = !/[?&]nolod\b/.test(location.search); configureInkLod(CONTENT.looks.inkLod);
const perf = { frames: 0, simMs: 0, drawMs: 0, ticks: 0, calls: 0, triangles: 0, lines: 0, points: 0, maxFrameMs: 0, recent: [] };
let perfHud = null;
// (also the dev panel's Frame stats switch)
function setPerf(on) {
  if (!on) { perfHud?.remove(); perfHud = null; return; }
  if (perfHud) return;
  perfHud = Object.assign(document.body.appendChild(document.createElement('pre')), { id: 'perfHud' });
  Object.assign(perfHud.style, { position: 'fixed', left: '50%', top: '4px', transform: 'translateX(-50%)', margin: 0, padding: '4px 8px', font: '12px ui-monospace,monospace',
    color: '#9ff5e6', background: 'rgba(0,0,0,.7)', border: '1px solid #2b3a40', borderRadius: '6px', zIndex: 9, pointerEvents: 'none' });
}
setPerf(/[?&]perf\b/.test(location.search));
let hudT = 0;
// second ?perf line: what the page and the 3D view think the screen is, to chase zoom reports on the iPad
// (page zoom and its offset, window vs page vs canvas size in CSS px, drawing buffer, camera lens, view)
function viewReadout() {
  const vv = window.visualViewport, de = document.documentElement, c = renderer.domElement, cam = mainCam || outCam;
  return `zoom ${(vv?.scale ?? 1).toFixed(2)} at ${Math.round(vv?.offsetLeft ?? 0)},${Math.round(vv?.offsetTop ?? 0)}  win ${innerWidth}x${innerHeight}  page ${de.clientWidth}x${de.clientHeight}`
    + `  canvas ${c.clientWidth}x${c.clientHeight} buf ${c.width}x${c.height} 3D ${W}x${H}  fov ${cam.isPerspectiveCamera ? cam.fov.toFixed(0) : 'flat'}  ${view()}`;
}
// ?perf: the adaptive ink detail (art/ink-lod.js): outline tracing time, busy level, spirits drawn / re-traced / reduced
function inkReadout() { if (!INK_LOD.on) return 'ink: full detail (?nolod)'; const s = INK_LOD.stats; const p = outside.patronStats; return `ink ${s.ms.toFixed(1)} ms  level ${s.level}  ${s.spirits} spirits  ${s.traced} traced  ${s.reduced} reduced  patrons ${p.rebuilt}/${p.drawn} rebuilt`; }
function perfFrame(dt, n, simMs, drawMs) {
  const r = renderer.info.render;
  perf.frames++; perf.ticks += n; perf.simMs += simMs; perf.drawMs += drawMs;
  Object.assign(perf, { calls: r.calls, triangles: r.triangles, lines: r.lines, points: r.points });
  perf.recent.push(dt * 1000); if (perf.recent.length > 120) perf.recent.shift();
  if (perf.frames > 30) perf.maxFrameMs = Math.max(perf.maxFrameMs, simMs + drawMs);
  if (perfHud && (hudT -= dt) <= 0) {
    hudT = 0.5; const avg = perf.recent.reduce((a, b) => a + b, 0) / perf.recent.length;
    perfHud.textContent = `${(1000 / avg).toFixed(0)} fps  frame ${avg.toFixed(1)} ms  js ${(simMs + drawMs).toFixed(1)} ms  draws ${r.calls}  tris ${r.triangles}  lines ${r.lines}  spirits ${S.spirits.length}\n${inkReadout()}  ${viewReadout()}`;
  }
}
// dev mode (?dev, dev.js): the tester's panel, opened from the menu. Its controls: the cafe-wide ones and every client
// feature's own (features/<f>.js dev). Playing alone it can also run the sim faster (speed).
let devSpeed = 1;
const dev = makeDev({ menu, controls: [...DEV_CORE, ...Object.values(CLIENT_FEATURES).flatMap(f => f.dev || [])], ctx: {
  send, world, toast: (t, c) => ui.toast(t, c), get S() { return S; }, get me() { return me; }, get online() { return !!ROOM; },
  page: { get speed() { return devSpeed; }, setSpeed: v => { devSpeed = v; }, get perf() { return !!perfHud; }, setPerf,
    // a tester's jump (features/travel.js): { place } parks the cafe in that town and goes there, { road } runs that road
    goto: m => gotoPlace(m),
    zoomLog: () => zoomLog.open() },
} });
// the Zoom log: what the zoom guard saved when the page ended up zoomed; in the menu once there is one (zoom-log.js)
const zoomLog = makeZoomLog({ menu, toast: (t, c) => ui.toast(t, c), dev: dev.on });
let acc = 0, last = performance.now(), uiT = 0, lastI = null;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  U.time.value = now / 1000;
  if (INK_LOD_ON) inkLodFrame(dt, rtMain.height, (mainCam || outCam).fov);   // closes last frame's ink books, steps the busy level
  if (!WATCH) { const pc = petWanted(S, world, me, myPet, now); if (pc) send(pc); }   // our pet, once the family's save says it is ours (a new run, a late save)
  pollGamepad(dt); bout.sync(me, world); sendStick(); sendAvatar(); dev.sync(S); pause.sync(S); menu.sync(!$('hud').hidden); menu.dot(share?.count ? '#7fe0d0' : ''); levels.sync(S, me); backCard?.sync();
  sound.setMusicFor(S.phase);   // town music in Mushroom Hollow (content/music.js MUSIC_FOR)
  let n = 0; const t0 = performance.now();
  if (WATCH && net && watch.kite && !PID && S.phase === 'play' && netStatus === 'open' && now - kiteAsked > 2000) { kiteAsked = now; net.kite(true); }   // a watcher's kite goes up by default
  if (net) { net.flush(now); if (PID) { pred.advance(S, dt); usePredicted(); } }
  else {
    acc += dt * devSpeed;   // (faster only with the dev panel's speed, playing alone)
    const most = 5 * devSpeed;
    while (acc >= TICK && n < most) { stepTicks(1); acc -= TICK; n++; }
    if (n === most) acc = 0;   // a long stall: drop the backlog rather than fast-forward
  }
  const t1 = performance.now();
  // online, draw between the last two states from the room
  const alpha = net ? clamp((performance.now() - netAt) * netHz / 1000, 0, 1) : acc / TICK, I = interp(alpha), m = view(); lastI = I;
  shake = Math.max(0, shake - dt);
  if (m !== 'launch') aim = null; else { launchAim(I); fireRepeat(dt); }
  // launcher swivel base + nozzle follow the player: the aim point when there is one, else the launch view's heading
  const aimD = aim ? Math.hypot(aim.x - S.beetle.x, aim.z - S.beetle.z) : 0;
  const turretYaw = aim ? angDiff(0, Math.atan2(aim.x - S.beetle.x, aim.z - S.beetle.z) - S.beetle.h)
    : m === 'launch' ? angDiff(S.beetle.h, me.launchYaw) : S.cafe.lobAim > 0 ? S.cafe.turretYaw : null;
  const turretPitch = aim ? lerp(0.25, 1.0, clamp(aimD / CONTENT.balance.launch.range, 0, 1)) : m === 'launch' ? 0.6 : null;
  const ammoColor = m === 'launch' ? (CONTENT.drinks[me.ammo] || CONTENT.white).color : undefined;
  if (m === 'town') townView.sync(S, me, dt, now / 1000, W / H);   // in town the forest and the cabin aren't drawn
  else { sightFrom(I, m); outside.sync(S, I, dt, outCam, { turretYaw, turretPitch, ammoColor, launching: m === 'launch' }); deck.sync(S, dt, deckCam); }
  townUI.frame(S, me, dt, W, H);
  if (m === 'brew' || m === 'bar') { nook.setLook(me.look); nook.sync(S, !S.cafe.brew, alpha, dt); }
  if ((m === 'exit' || m === 'kite') && me.av) mapView.sync(S, I, dt, W / H, me, MINI_VIEW);   // the minimap draws the same chart, marks and fog, quietly
  if (m === 'map') {
    const pan = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0) + joy.x;   // joy: a controller's left stick
    if (pan) mapView.panBy(-pan * 700 * dt, W);
    mapView.sync(S, I, dt, W / H, me, MAP_VIEW);
  }
  $('bRecenter').hidden = !(m === 'map' && mapView.panned);
  updateCameras(dt, I.beetle);
  sound.frame(S, listenerNow(I, m), world);   // positional sound, the cabin's muffle, the forest ambience, footfalls
  nav.sync(S, dt, outCam, m === 'steer' || m === 'map', W, H, m === 'steer');   // the steerer follows the next marker; the planner sees it in the mini view
  uiT -= dt; if (uiT <= 0) { uiT = 0.1; ui.sync(S, me); mapBag.sync(m === 'map' && !WATCH && S.phase === 'play', mapBag.open ? mapView.counts(S) : undefined); }
  if (lobbyHud.frame(S, me, dt, { maker: !!maker })) hazeTo(renderer, [outside.scene, deck.scene, nook.scene, mapView.scene]);   // daylight in the lobby (art/paper.js)
  renderer.info.reset(); if (!maker) { render(I.beetle); nameTags(dt); lobbyHud.drawLogo(renderer, H, dt); }   // the spirit maker draws over everything
  counterUI.frame(S, me, I, maker ? 'maker' : m, W, H, dt);
  barUI.frame(S, me, { ...I, alpha }, maker ? 'maker' : m, W, H, dt);
  askAlerts.frame(S, me, maker ? 'maker' : m, W, H, dt);
  bookUI.frame(S, !maker && m === 'bar' && barUI.spot === 'serve');
  perfFrame(dt, n, t1 - t0, performance.now() - t1);
  requestAnimationFrame(frame);
}
newRun('title');
resize(); ui.sync(S, me);
// The game opens on the spirit maker: make your spirit, name it, then Play goes straight into the cafe (no title card).
// Online, a run already going for the family just takes you in; otherwise Play starts one. The end card's spirit
// button opens it again (Done). If the maker can't load, the old title card is still there.
let makerFirst = false;
async function openMaker(first) {
  if (maker) return;
  maker = true; makerFirst = first;
  let openSpiritMaker;
  try { ({ openSpiritMaker } = await import('./spirit-maker.js')); } catch (err) { console.warn('spirit maker', err); maker = null; $('overlay').classList.remove('off'); return; }
  if (first) ui.hideOverlay();
  lobbyHud.tutorial.onEvent({ type: 'maker', open: true }, PID);
  maker = openSpiritMaker({ code: myLook, name: myName, closeLabel: first ? 'Play ▶' : 'Done ✓', onPoke: code => { sound.sfx.unlock(); sound.say(code, { words: 2 + Math.floor(Math.random() * 3), ask: Math.random() < 0.5 }); }, onClose: (code, name) => {
    maker = null; makerFirst = false; myLook = code; myName = name; sendMe(); lobbyHud.tutorial.onEvent({ type: 'maker', open: false }, PID);
    if (first) { if (S.phase === 'play') { ui.hideOverlay(); ui.sync(S, me); } else startGame(); }
  } });
}
$('bSpirit').addEventListener('click', () => openMaker(false));
ui.hideOverlay();
const START_ROAD = !ROOM && (TRIP || (roadParam() && { key: roadParam(), phase: 'play' }));   // reloaded alone to start something on this road, or ?road=
if (START_ROAD) { newRun(START_ROAD.phase); if (START_ROAD.phase === 'town') townView.reset(); ui.sync(S, me); }
else if (LOBBY_PAGE && !WATCH) { if (!onlinePossible() || !ROOM) go('open'); }   // the lobby, or the town the family's cafe is parked in (online: once the room says hello)
else if (!WATCH) openMaker(true);
if (onlinePossible()) setupRoom();
requestAnimationFrame(frame);

// ---------------------------------------------------------------- online: the family cafe
// Served from /play/, the game joins the cafe for this Wi-Fi: other iPads on it that open the same page land in
// the same cafe. ?solo plays alone, ?room=CODE joins a named room.
function setupRoom() {
  if (!ROOM) return;
  $('roomLine').hidden = false;
  backCard = makeBackCard($('backCard'), spot => net?.back(spot), () => !!maker);
  net = connectRoom(ROOM, {
    watch: WATCH, family: FAMILY,
    onHello: m => { if (m.S?.route && m.S.route !== WORLD_KEY && m.S.phase !== 'title') { takeState(m.S); return; }   // (on another road: takeState loads its world)
      PID = m.pid; netHz = m.hz; if (m.max > 0 && m.max <= 16) netMax = m.max; S = null; if (PID) pred.reset(m.S.players[m.pid]); else me = WATCH_ME; takeState(m.S); sendMe(); document.body.classList.toggle('kiting', !!(WATCH && PID)); if (S.phase === 'play' && !maker) ui.hideOverlay(); ui.sync(S, me); roomLine(); if (m.back) backCard.show(m.back); else backCard.hide();
      if (LOBBY_PAGE && PID && !WATCH && S.phase !== 'play' && S.phase !== 'town') net.lobby(); },   // the lobby page: practise until everyone is on the start pad (the family's run, if one is on, just takes us in)
    onState: m => { takeState(m.S, m.ev, m.ack); share?.setCount(m.w || 0); roomLine(); rememberFamily(); },
    onLink: l => { share?.setLink(l); invite?.setLink(l); roomLink = l; rememberFamily(); },
    onStatus: st => {
      netStatus = st; roomLine();
      if (st === 'full') ui.toast('This cafe is full', '#c08aff');
      if (st === 'badLink') ui.toast('This watch link is no longer open', '#c08aff');
      if (st === 'badFamily') { forgetFamily(); ui.toast('That invite is no longer open', '#c08aff'); }
      if (st === 'reconnecting') ui.toast('Reconnecting…', '#8ea3a6');
    },
  });
  roomLine();
}
// This device keeps the family cafe (net.js keepFamily) once it has played in it with someone else, or came by invite or by
// the cafe it remembers: after that /play/ goes straight there, even if its public address stops matching the family's.
// A cafe it is alone in is not kept, so the next visit can still find the family by address.
let roomLink = null, keptFamily = '';
function rememberFamily() {
  const l = roomLink; if (!l?.join || WATCH || ROOM !== 'here' || netStatus !== 'open' || keptFamily === l.id + l.join) return;
  const others = Object.values(S.players).some(p => !p.watcher && p.id !== PID);
  if (!(others || net?.family?.id === l.id)) return;
  keepFamily({ id: l.id, key: l.join }); keptFamily = l.id + l.join;
}
// the spirits in the family cafe, a flame for each place (lit: here; the room says how many in hello); they pulse while connecting
function roomLine() {
  const el = $('roomLine'); if (!el) return;
  const n = netStatus === 'open' ? Object.values(S.players).filter(p => !p.watcher).length : 0, key = netStatus + n;
  if (key === lastRoomLine) return; lastRoomLine = key;
  el.innerHTML = Array.from({ length: netMax }, (_, i) => icon('spirit', i < n ? 'on' : '')).join('');
  el.dataset.n = n; el.dataset.status = netStatus; el.classList.toggle('wait', netStatus !== 'open');
  el.setAttribute('aria-label', netStatus === 'open' ? `${n} of ${netMax} spirits here` : netStatus);
}

// test and tooling hooks (headless tests drive the game through these)
window.__game = {
  get S() { return S; }, get me() { return me; }, get mainFog() { return FOG[mainFog] || FOG.inset; }, get miniKind() { return miniKind; }, world, CONTENT, renderer, perf, outside, deck, inkLod: INK_LOD, wout, bout, oout, kout, mapView, nav, get renderHeight() { return rtMain.height; }, outside, outCam,
  get steerView() { return { yaw: steerYaw, pitch: steerPitch }; },
  get lookView() { return { steerYaw, steerPitch, launchPitch, counterYaw, counterPitch, stick: { x: swivel.x, y: swivel.y } }; },
  get watch() { return watch; }, get share() { return share; }, get watching() { return !!WATCH; }, lobby: lobbyHud, get lobbyPage() { return LOBBY_PAGE; },
  sound, send, stepTicks, goto: gotoPlace, get worldKey() { return WORLD_KEY; }, gamepad, pause, levels, counterUI, barUI, askAlerts, calls, bookUI, startGame, goTown, townView, townUI, get pid() { return PID; }, get roomCopyOfMe() { return roomMe; }, get maker() { return maker; }, get nameTags() { return [...tags].filter(([, t]) => !t.el.hidden).map(([pid, t]) => ({ pid, name: t.name, x: t.x, y: t.y })); }, get myLook() { return myLook; }, get myName() { return myName; }, get online() { return net ? { room: ROOM, status: netStatus, token: net.token, family: net.family } : null; }, get invite() { return invite; },
  kiteAnchor: () => kiteAnchor(S, world),
  // the declutter rules (game/symbols.js): the Map's bag, its lenses, what a chart shows per lens, who is looking
  symbols: { bag: mapBag, lenses, shown: chartShown, get sight() { return getSight(); } },
  enterStation: id => send({ type: 'enter', station: id }), drinkAction: i => send({ type: 'drink', i }),
  // stand my avatar right by the hatch (solo only: tests that come back in, now that Leave needs you there)
  toHatch() { const a = me.av; if (!a) return; const p = beetleToWorld(S.beetle, ...CONTENT.balance.avatar.out); Object.assign(a, { x: p.x, z: p.z, vx: 0, vz: 0, speed: 0 }); a.y = world.hgt(p.x, p.z); },
  // screen point (CSS px) of the ground at beetle-local (lx, lz) in the launch heading, for tests that tap the world
  get lastTap() { return lastTap; }, get launched() { return launchedN; }, get aim() { return aim && { x: aim.x, z: aim.z }; },
  // what a tap at CSS px (x, y) would hit: the element on top, and whether the ray meets the ground
  probeTap(x, y) { const el = document.elementFromPoint(x, y); return { el: el ? (el.id || el.tagName) : null, ground: !!groundAt({ clientX: x, clientY: y }) }; },
  launchTapPoint(lx = 0, lz = 12) {
    const B = S.beetle, p = beetleToWorld(B, lx, 0, lz, me.launchYaw), v = new THREE.Vector3(p.x, world.hgt(p.x, p.z), p.z).project(outCam);
    return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, onScreen: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1, frame: perf.frames };
  },
  brewTap: () => send({ type: 'brewTap' }), brewHold: on => send({ type: 'brewHold', on }), pickSpore: k => send({ type: 'pickSpore', k }),
};
