// Live 3D models in the Learn guide: the game's own model builders (src/art), drawn the way the game draws them
// (a low-res render, then the post pass with grain and vignette), in boxes on the page you can turn with a finger.
//
//   mountModels(root)   finds every .model[data-model] box under root and wakes it as it nears the screen
//
// Phone-friendly by design: learn.js imports this file (and three.js) only when a page has a model; ONE WebGL
// context draws every box in turn and copies each frame into the box's own little canvas; a box builds its model
// only when it scrolls near, draws only while on screen (about 30 fps), and is freed when the page changes.
// Horizontal drags turn a model; vertical swipes still scroll the page (touch-action: pan-y). Reduced motion: no spin.
import * as THREE from 'three';
import { U, postMat, polyline, circlePts, makeBottle, setBottle, makeRock, BOTTLE_KINDS } from '../art/assets.js';
import { makeCafeBody } from '../art/cafe-beetle.js';
import { makeLarvaCafe } from '../art/larva.js';
import { makeCabin } from '../art/cabin.js';
import { makeGolem } from '../art/golems.js';
import { makeForagor } from '../art/foragor.js';
import { makeInkSpirit, INK_DEFAULTS, inkPreset } from '../art/ink.js';
import { makePatron } from '../art/patrons.js';
import { makePlant } from '../art/plants.js';
import { addCacheBody, makeCacheBit } from '../art/caches.js';
import { makeTrap } from '../art/traps.js';
import { makeBatch } from '../art/batch.js';
import { makeBeast, BEAST_DEFAULTS } from '../art/beast.js';
import { makeCargoPack } from '../art/cargo-pack.js';
import { makeWaiter, WAITER_DEFAULTS } from '../art/waiter.js';
import { makeBird } from '../art/bird.js';
import { makeKite } from '../art/kite.js';
import { makeTower, makeSeeds } from '../art/towers.js';
import { makeSkyTreasure } from '../art/sky.js';
import { makeMine, makeSleepyBottle } from '../art/mines.js';
import { makePrintField, makeStash } from '../art/tracks.js';
import { makeTrinket, makeCamp, makeWish, TRINKET_IDS } from '../art/quests.js';
import { makePet, MOVES as PET_MOVES, PET_K } from '../art/pets.js';
import { makeShadowSpirit, makeBrambleHeart } from '../art/brambles.js';
import { addGlade } from '../art/glade.js';
import { nestModel, podModel } from '../art/nest.js';
import { makeStartPad, makeWardrobe } from '../art/lobby.js';
import { makeLogo } from '../art/logo.js';
import { newAvatar } from '../sim/avatar.js';
import { newWaiter } from '../sim/waiter.js';
import { newBird } from '../sim/bird.js';
import { newKite } from '../sim/kite.js';
import { CONTENT } from '../content/index.js';
import { MODEL_NAMES, BIG_BOSSES } from './model-list.js';

const C = CONTENT, B = C.balance, LOOKS = C.looks;
const ING = Object.fromEntries(C.ingredients.map(g => [g.id, g]));

// ---------------------------------------------------------------- the models
// Each builder gets ctx { cam } and returns { obj, tick(t, dt) }, plus optional view { zoom, phi, theta, lift }, spin: false
// (it keeps facing you: lineups, the logo), and
// fit (the part to frame) or box (a Box3 to frame) when the whole object is the wrong thing to frame.
const group = (...xs) => { const g = new THREE.Group(); xs.forEach(x => g.add(x)); return g; };
const row = (items, gap) => { const n = items.length; items.forEach((m, i) => { m.obj.position.x = (i - (n - 1) / 2) * gap; });
  return { obj: group(...items.map(m => m.obj)), tick: (t, dt) => items.forEach(m => m.tick(t, dt)) }; };
const riderInk = seed => makeInkSpirit({ ...inkPreset('moss'), seed, legs: false });

function beetle(ctx, open) {
  const b = makeCafeBody(LOOKS.cafe.beetle), riders = [];
  const ride = (seat, k, seed) => { const e = riderInk(seed), h = new THREE.Group(); h.scale.setScalar(k); h.add(e.root); seat.add(h); riders.push(e); };
  ride(b.seats.pilot, LOOKS.cafe.pilotScale, 11); ride(b.seats.gunner, LOOKS.cafe.gunnerScale, 12); ride(b.seats.counter, LOOKS.cafe.counterScale, 13);
  b.setPilot(1); b.setGunner(1); b.setCounter(1); b.openHatch(open); b.setEnergy(0.7 * B.glow.max, B.glow.max);
  return { obj: b.g, tick(t, dt) {
    b.updateLegs(t * 2.2, open ? 0 : 1, 0, open ? 1 : 0); b.g.position.y = open ? -0.12 : 0;
    b.aim(Math.sin(t * 0.5) * 0.9, 0.55 + Math.sin(t * 0.9) * 0.15); b.tick(t, dt);
    for (const e of riders) { e.drive(0, 0); e.tick(t, dt, ctx.cam); } } };
}
function larva(ctx) {
  const b = makeLarvaCafe(), e = riderInk(11), h = new THREE.Group(); h.scale.setScalar(LOOKS.cafe.pilotScale); h.add(e.root);
  if (b.seats.pilot) { b.seats.pilot.add(h); b.setPilot(1); }
  b.setEnergy(0.7 * C.stages.larva.glowMax, C.stages.larva.glowMax);
  return { obj: b.g, tick(t, dt) { b.updateLegs(t * 2.2, 1, 0, 0); b.tick(t, dt); e.drive(0, 0); e.tick(t, dt, ctx.cam); } };
}
function cabin(ctx) {
  const d = makeCabin(C.stations, B.rack?.max ?? 18); d.bottles.forEach((b, i) => setBottle(b, i < 8 ? i % 3 : -1));
  const bays = Object.fromEntries(C.bots.map(b => [b.id, b.bay]));
  for (const k in d.bots) if (bays[k]) { d.bots[k].position.set(bays[k][0], 0, bays[k][1]); d.bots[k].rotation.y = Math.PI; }
  const work = [['steer', 'spirit', 'moss'], ['steer', 'bot', 'nav'], ['launch', 'spirit', 'lab'], ['counter', 'bot', 'serv'], ['brew', 'spirit', 'moss'], ['brew', 'bot', 'brew'], ['exit', 'spirit', 'moss']];
  const hues = [0x9ff5e6, 0xff8a3d, 0x5cc8ff, 0xffd27a], crew = [];
  work.forEach(([st, who, id], i) => {
    if (who === 'bot') { d.place(d.bots[id], st, 'bot'); return; }
    const e = makeInkSpirit({ ...inkPreset(id), seed: i + 3, color: hues[crew.length % hues.length] }), h = new THREE.Group(); h.scale.setScalar(2.2); h.add(e.root);
    d.place(h, st, 'spirit'); e.body.heading = h.rotation.y; h.rotation.y = 0; d.root.add(h); crew.push(e);
  });
  return { obj: d.root, view: { zoom: 1, phi: 0.75 }, tick(t, dt) {
    d.tick(t, dt, { glow: 0.6 * 150, max: 150, hatchOpen: Math.sin(t * 0.5) > 0.3, brewing: 0xc49bff, phase: t * 2.2, moving: 1 });
    for (const e of crew) { e.drive(0, 0); e.tick(t, dt, ctx.cam); }
    for (const [, who, id] of work) if (who === 'bot') d.bots[id].userData.act(t, true); } };
}
function spirit(ctx) {
  const e = makeInkSpirit({ ...INK_DEFAULTS, ...LOOKS.patrons.ink, color: 0xff8a3d, seed: 7 }), w = group(e.root); w.scale.setScalar(LOOKS.patrons.scale * 1.6);
  return { obj: w, view: { zoom: 1 }, tick(t, dt) { e.drive(0, 0); e.tick(t, dt, ctx.cam); } };
}
function patron(ctx, kind, seed = 3) {
  const p = makePatron(kind, { seed }), w = group(p.root); w.scale.setScalar(LOOKS.patrons.scale * 1.6); p.setMood('crave');
  let next = 4 + seed % 3;
  return { obj: w, view: { zoom: 1 }, tick(t, dt) { const q = p.pos; p.drive(-q.x * 0.8, -q.z * 0.8); p.tick(t, dt, ctx.cam);
    if (t > next) { next = t + 7; p.act('move'); } } };   // now and then, its signature move
}
function bottle(kind) {
  const b = makeBottle(kind); b.scale.setScalar(3);
  return { obj: b, view: { zoom: 1 }, tick() {} };
}
function golem(id) {
  if (id === 'forage') { const f = makeForagor(1); return { obj: f.g, view: { zoom: 1 }, tick(t, dt) { f.set({ walking: 1, picking: false, carry: '#ff6a4d' }, t, dt ?? 0.016); } }; }
  const g = makeGolem(id);
  return { obj: g, view: { zoom: 1 }, tick(t) { g.userData.act(t, true, id === 'lob' ? (t % 2.2) / 1.2 : 0); } };
}
function plant(id) {
  const g = ING[id], p = makePlant(id, g.color);
  return { obj: p.root, view: { zoom: 1, phi: 1.2 }, tick(t) { p.fruit.set({ grown: true, ripe: true, growth: 1, beam: !!g.moonlit && t > 0 }, t); } };
}
function caches() {
  const CB = B.caches, H = CB.hive.hang, g = new THREE.Group(), BB = makeBatch();
  const list = [{ kind: 'shrub', x: -2.6, y: 0, z: 0.6, rot: 0.4 }, { kind: 'hive', x: 0, y: 0, z: 0.4, bx: 1.2, by: 0, bz: -0.4, rot: 0 }, { kind: 'crack', x: 2.4, y: 0, z: 0.2, nx: 0, nz: 1, rot: 0 }];
  for (const c of list) addCacheBody(BB, c, H); g.add(BB.build());
  const rock = makeRock(2.2, 3); rock.position.set(2.4, 2.2 * 0.2, 0.2 - 2.2); g.add(rock);
  const bits = list.map(c => { const b = makeCacheBit(c, H); b.root.position.set(c.x, c.y, c.z); g.add(b.root); return b; });
  return { obj: g, view: { theta: 0.25, phi: 1.2 }, tick(t, dt) { bits.forEach(b => b.set({ ready: true, growth: 1 }, t, dt)); } };
}
function traps() {
  const TK = B.traps, g = new THREE.Group(), hl = TK.kinds.tripsilk.len / 2;
  const list = [{ kind: 'tangleroot', x: -2.4, y: 0, z: 0, rot: 0.3 }, { kind: 'tripsilk', x: 0, y: 0, z: 0, rot: 0.2, ax: -Math.sin(0.2) * hl, az: -Math.cos(0.2) * hl, bx: Math.sin(0.2) * hl, bz: Math.cos(0.2) * hl }, { kind: 'burrshot', x: 2.4, y: 0, z: 0, rot: 0 }];
  const ms = list.map(t => { const m = makeTrap(t, TK.kinds[t.kind]); m.root.position.set(t.x, 0, t.z); g.add(m.root); return m; });
  const st = { armed: true, rearm: 1, gone: false, w: 0, held: null, lift: null };
  return { obj: g, view: { theta: 0.25, phi: 1.15 }, tick(t, dt) { st.w = Math.max(0, Math.sin(t * 1.3)) * 0.8; ms.forEach((m, i) => m.set({ ...st, w: i === 2 ? st.w : 0 }, t, dt)); } };
}
function beast(ctx) {
  const cfg = C.avatars.beast, art = makeBeast({ ...BEAST_DEFAULTS, ...LOOKS.beast }, cfg, { groundAt: () => 0 }), s = newAvatar('beast', { x: 0, z: 0 });
  s.ground = true;
  const pack = makeCargoPack(BEAST_DEFAULTS.height * (LOOKS.beast?.scale ?? 1), B.forage?.pack ?? 4); art.root.add(pack.root); pack.set(['emberberry', 'dewdrop', 'moonpetal'].map(id => ING[id].color));
  return { obj: group(art.root), view: { zoom: 1 }, tick(t, dt) { art.update(s, dt, t, ctx.cam); pack.follow(art.anim); } };
}
function waiter(ctx) {
  const cfg = C.avatars.waiter, art = makeWaiter({ ...WAITER_DEFAULTS, ...(LOOKS.waiter || {}) }, cfg), s = newWaiter({ x: 0, z: 0 });
  return { obj: group(art.root, art.fairy), view: { zoom: 1 }, tick(t, dt) { art.update(s, dt, t, ctx.cam, [], {}); } };
}
// the Bird, circling with its four seeds round it, then hovering for a while
function overseer(ctx) {
  const cfg = C.avatars.overseer, art = makeBird({}, cfg), s = newBird({ x: 0, y: 0, z: 0 }), seeds = makeSeeds({}), list = Object.keys(B.towers.kinds).map(kind => ({ kind, st: 'ready', lvl: 1 }));
  let a = 0, v = 0;
  return { obj: group(art.root, seeds.root), fit: art.root.children[0], view: { zoom: 0.9 }, tick(t, dt) {
    v += ((t % 12 < 8 ? 6 : 0) - v) * Math.min(1, dt * 1.5); const w = v * 0.11; a += dt * w;
    s.x = Math.cos(a) * 1.2; s.z = Math.sin(a) * 1.2; s.heading = Math.atan2(-Math.sin(a), Math.cos(a)); s.vx = Math.sin(s.heading) * v; s.vz = Math.cos(s.heading) * v; s.speed = v; s.yawRate = -w;
    s.y = 0.9 + Math.sin(t * 0.9) * 0.12; art.update(s, dt, t, ctx.cam, 0); seeds.update(list, art.body, { x: s.vx, y: 0, z: s.vz }, dt, t); } };
}
function kite(ctx) {
  const art = makeKite({}), s = newKite({ x: 0, y: 1.6, z: 0 }), anchor = { x: 0.6, y: -1.2, z: 3.2 };
  s.taut = 0.7;
  return { obj: group(art.root), fit: art.root.children[0], view: { zoom: 1 }, tick(t, dt) { s.y = 1.6 + Math.sin(t * 1.1) * 0.1; s.vx = Math.sin(t * 0.5) * 2; art.update(s, dt, t, ctx.cam, anchor); } };
}
// a tower, spinning down as its seed and opening every few seconds
function tower(kind) {
  const K = B.towers.kinds[kind], at = a => Array.isArray(a) ? a[0] : a, tw = makeTower(kind), O = B.towers.open, y0 = kind === 'scout' ? 1 : 0;
  const st = { id: 1, kind, lvl: 1, x: 0, y: 0, z: 0, h: 0, hp: at(K.hp), tank: at(K.tank), fall: 0, open: 0, broken: false, left: 9 };
  return { obj: tw.root, fit: tw.root.children[0], view: { zoom: 1 }, tick(t, dt) {
    const u = (t + 6) % 9; st.fall = u < 1 ? 1 - u : 0; st.open = Math.max(0, O - Math.max(0, u - 1));
    tw.update(st, dt, t, { radius: at(K.radius) || 0, tank: at(K.tank) || 0, open: O }, st.fall ? st.fall * 1.4 : y0); } };
}
// the three sky treasures the Bird sweeps up, in a row
function sky() {
  return { ...row(['puff', 'pebble', 'bottle'].map(k => { const m = makeSkyTreasure(k); return { obj: m.root, tick: (t, dt) => m.update(t, dt) }; }), 1.8), view: { theta: 0.15, phi: 1.3 } };
}
// a floating thistle mine and the Bird's potion bottle, side by side (art/mines.js)
function mines() {
  const m = makeMine(), b = makeSleepyBottle();
  return { ...row([{ obj: m.root, tick: (t, dt) => m.set(t, dt, { alert: 0.4 }) }, { obj: b, tick: t => { b.rotation.y = t * 0.6; } }], 1.6), view: { theta: 0.15, phi: 1.25 } };
}
// a short winding run of burrower prints to the mound of its stash (art/tracks.js)
function tracks() {
  const g = new THREE.Group(), field = makePrintField(40), stash = makeStash(), pts = [];
  for (let i = 0, side = -1; i < 22; i++, side = -side) {
    const u = i / 21, x = -3.2 + u * 5.6, z = Math.sin(u * 5.2) * 0.9, h = Math.atan2(5.6 / 21, Math.cos(u * 5.2) * 5.2 / 21 * 0.9);
    pts.push([x + Math.cos(h) * 0.11 * side, z - Math.sin(h) * 0.11 * side, h, side, i]);
  }
  g.add(field.mesh); stash.root.position.set(2.9, 0, Math.sin(5.4) * 0.9); g.add(stash.root);
  return { obj: g, box: new THREE.Box3(new THREE.Vector3(-3.4, 0, -1.2), new THREE.Vector3(3.4, 0.4, 1.2)), spin: false, view: { zoom: 0.85, phi: 1.0, theta: 0.2 },
    tick(t, dt) { field.begin(); for (const [x, z, h, side, i] of pts) field.add(x, 0.01, z, h, side, 0.82 + 0.18 * Math.sin(t * 3 - i * 0.42)); field.end(); stash.set({ reveal: 1, dig: 0 }, t, dt); } };
}
// every trinket the travellers lose and swap, in a row (art/quests.js)
function trinkets() {
  const T = C.balance.quests.trinkets;
  const items = TRINKET_IDS.map(id => { const m = makeTrinket(id, T[id].color), w = group(m.root); w.scale.setScalar(3); return { obj: w, tick: (t, dt) => m.set({ reveal: 1 }, t, dt) }; });
  return { ...row(items, 0.85), spin: false, box: new THREE.Box3(new THREE.Vector3(-4, 0, -0.5), new THREE.Vector3(4, 0.8, 0.5)), view: { theta: 0.1, phi: 1.15, zoom: 0.9 } };
}
// a traveller (Tink) at their camp, the copper button they want turning over their head
function traveller(ctx) {
  const Q = C.balance.quests, d = Q.folk.find(f => f.id === 'tink') || Q.folk[0], want = d.quest.wants || d.quest.trinket || 'marble', k = LOOKS.patrons.scale;
  const p = makePatron(d.kind, { seed: 31, color: d.color }), holder = group(p.root), camp = makeCamp(d.color), wish = makeWish(want, Q.trinkets[want].color);
  holder.scale.setScalar(k); camp.root.position.set(0, 0, -0.9); wish.root.position.y = 1.4 * k + 0.45;
  const g = group(holder, camp.root, wish.root); g.scale.setScalar(1.6);
  return { obj: g, view: { zoom: 0.9, phi: 1.2, theta: 0.5 }, spin: false,
    tick(t, dt) { p.place(0, 0, 0, 0, { face: 0.5 }); p.tick(t, dt, ctx.cam); camp.set({ lit: true }, t, dt); wish.set({ show: true }, t, dt); } };
}
// a pet from Tansy's pet burrow (art/pets.js), ambling a while then sitting a while, as it does at your heels
function pet(id, k = 1.6) {
  const p = makePet(id), w = group(p.root), pace = PET_MOVES[p.move].pace, off = id.length * 0.7;
  w.scale.setScalar(LOOKS.patrons.scale * PET_K * k);
  return { obj: w, view: { zoom: 1 }, tick(t, dt) { const go = (t + off) % 7 < 4; p.set({ speed: go ? pace : 0, sit: !go }, t, dt ?? 0.016); } };
}
function shadow(ctx) {
  const s = makeShadowSpirit(5, 1.2); s.set('patrol'); s.rise(1); s.fan.visible = false;
  return { obj: s.g, view: { zoom: 1 }, tick(t, dt) { s.g.rotation.y = Math.sin(t * 0.6) * 0.8; s.e.drive(0, 0); s.e.tick(t, dt, ctx.cam); } };
}
function brambleHeart() {
  const h = makeBrambleHeart();
  return { obj: h.root, view: { zoom: 1 }, tick(t, dt) { h.set(true, t, dt); } };
}
function glade() {   // the Lantern Glade on flat ground (sim/glade.js), seen from above at an angle
  const BB = makeBatch(); addGlade(BB, { x: 0, z: 0, r: 11 }, () => 0);
  return { obj: BB.build({ glassOpacity: 0.7 }), floor: false, spin: false, view: { zoom: 0.62, phi: 0.95, theta: 0.5 }, tick() {} };
}
function nest() {   // a swarm nest with the next wave's pods (sim/waves.js nests)
  const r = C.balance.waves.nests.r, g = group(nestModel(r, 2)), pods = podModel(r, ['spirit', 'spirit', 'hopper', 'inchling', 'spirit', 'pillbug', 'hopper', 'spirit'].map((kind, i) => ({ kind, want: (i * 2 + (i > 4 ? 1 : 0)) % 3 })), C.drinks, C.balance.waves.cost);
  g.add(pods);
  return { obj: g, view: { zoom: 0.9, phi: 1.1 }, tick(t) { pods.scale.setScalar(1 + 0.04 * Math.sin(t * 2.2)); } };
}
function lobby() {   // the practice lobby's start pad (counting down) and wardrobe side by side (art/lobby.js)
  const pad = makeStartPad(1.8), w = makeWardrobe(1.3), g = group(pad.g, w.g); pad.g.position.x = -2.2; w.g.position.x = 2.4; w.g.rotation.y = -0.4;
  return { obj: g, spin: false, view: { zoom: 0.85, phi: 1.1, theta: 0.2 }, tick(t, dt) { const c = t % 6; pad.set(c < 3 ? 0 : (c - 3) / 3, c < 3 ? Math.ceil(c) : 2, 2, t); w.tick(t, true, dt); } };
}
function logo() {
  const l = makeLogo({ layout: 'row' }), w = group(l.root); w.position.y = l.height / 2 + 0.4;
  return { obj: w, floor: false, spin: false, box: new THREE.Box3(new THREE.Vector3(-l.width / 2, 0.4, -0.3), new THREE.Vector3(l.width / 2, l.height + 0.4, 0.3)), view: { zoom: 0.8, phi: 1.45, theta: 0 }, tick(t, dt) { l.tick(t, dt); } };
}

export const MODELS = {
  beetle: ctx => beetle(ctx, false),
  'beetle-open': ctx => beetle(ctx, true),
  larva, cabin, spirit,
  patrons: ctx => ({ ...row(C.patrons.filter(p => !BIG_BOSSES.includes(p.id)).map((p, i) => patron(ctx, p.id, 3 + i)), 2.1), spin: false, view: { theta: 0.15, phi: 1.2, zoom: 0.8 } }),
  bosses: ctx => ({ ...row(BIG_BOSSES.map((id, i) => patron(ctx, id, 3 + i)), 4.2), spin: false, view: { theta: 0.15, phi: 1.15, zoom: 0.85 } }),
  ...Object.fromEntries(C.patrons.map(p => ['patron:' + p.id, ctx => patron(ctx, p.id)])),
  bottles: () => ({ ...row(BOTTLE_KINDS.map(bottle), 2.2), spin: false, view: { theta: 0.15, phi: 1.2 } }),
  ...Object.fromEntries(BOTTLE_KINDS.map(k => ['bottle:' + k, () => bottle(k)])),
  ...Object.fromEntries(C.bots.map(b => ['golem:' + b.id, () => golem(b.id)])),
  ...Object.fromEntries(C.ingredients.filter(g => g.habitat !== 'gift').map(g => ['plant:' + g.id, () => plant(g.id)])),
  caches, traps, beast, waiter, overseer, kite,
  ...Object.fromEntries(Object.keys(B.towers.kinds).map(k => ['tower:' + k, () => tower(k)])),
  pets: () => ({ ...row(B.pets.list.map(d => pet(d.id)), 1.05), spin: false, view: { theta: 0.15, phi: 1.2, zoom: 0.9 } }),
  ...Object.fromEntries(B.pets.list.map(d => ['pet:' + d.id, () => pet(d.id)])),
  sky, mines, tracks, trinkets, traveller, shadow, 'bramble-heart': brambleHeart, glade, nest, lobby, logo,
};

// ---------------------------------------------------------------- the shared stage
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let R = null, post = null, postScene = null, postCam = null, failed = false;
function stage() {
  if (R || failed) return R;
  try {
    const canvas = document.createElement('canvas');
    R = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' });
    R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0x000000, 1); R.setPixelRatio(1); R.setSize(4, 4, false);
    post = postMat(null, 0); post.uniforms.focus.value = 0.5;
    postScene = new THREE.Scene(); postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false; postScene.add(quad);
  } catch (err) { failed = true; R = null; console.warn('Learn: no WebGL for the 3D models', err); }
  return R;
}
function floorGrid(r) {
  const g = new THREE.Group(), step = r > 6 ? 2 : r > 3 ? 1 : 0.5, max = Math.ceil(r * 1.6 / step) * step;
  for (let k = step, i = 1; k <= max + 1e-6; k += step, i++) g.add(polyline(circlePts(k, 48), i % 3 ? 0x141c22 : 0x22303a, { loop: true }));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.add(polyline([[Math.cos(a) * step, 0, Math.sin(a) * step], [Math.cos(a) * max, 0, Math.sin(a) * max]], 0x141c22)); }
  return g;
}

// the box a model fills: its visible lines and meshes (not glows, which spread far, nor anything hidden)
function fitBox(obj) {
  const box = new THREE.Box3(), b = new THREE.Box3();
  obj.updateWorldMatrix(true, true);
  (function walk(o) {
    if (!o.visible || o.isSprite || o.isPoints) return;
    const g = o.geometry;
    if (g?.attributes?.position && (o.isMesh || o.isLine)) { g.computeBoundingBox(); if (!g.boundingBox.isEmpty()) box.union(b.copy(g.boundingBox).applyMatrix4(o.matrixWorld)); }
    for (const c of o.children) walk(c);
  })(obj);
  if (box.isEmpty()) box.set(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 2, 1));
  return box;
}

const boxes = new Set();
let io = null, raf = 0, last = 0;
function observer() {
  return io ||= new IntersectionObserver(entries => {
    for (const en of entries) { const m = en.target._model; if (!m) continue; m.on = en.isIntersecting; if (m.on && !m.built) build(m); }
    loop();
  }, { rootMargin: '160px 0px' });
}

// wake every model box under root; free the boxes that left the page
export function mountModels(root = document) {
  for (const m of [...boxes]) if (!m.el.isConnected) dispose(m);
  for (const el of root.querySelectorAll('.model[data-model]')) {
    if (el._model) continue;
    const id = el.dataset.model;
    if (!MODELS[id]) { el.classList.add('off'); continue; }
    const canvas = el.querySelector('canvas') || el.appendChild(document.createElement('canvas'));
    const m = { el, id, canvas, ctx2d: null, on: false, built: false, theta: 0.6, phi: 1.1, spin: !still, t: 0, drag: null, dirty: true };
    el._model = m; boxes.add(m); observer().observe(el); grab(m);
  }
  if (!still) loop();
}

function build(m) {
  m.built = true;
  if (!stage()) { m.el.classList.add('off'); return; }
  try {
    m.scene = new THREE.Scene(); m.scene.fog = new THREE.Fog(0x000000, 60, 160);
    m.cam = new THREE.PerspectiveCamera(36, 1.5, 0.05, 400);
    m.model = MODELS[m.id]({ cam: m.cam });
    m.model.tick(0, 1 / 60);
    m.scene.add(m.model.obj);
    const box = m.model.box || fitBox(m.model.fit || m.model.obj), size = box.getSize(new THREE.Vector3()), v = m.model.view || {};
    m.size = size; m.zoom = v.zoom || 1; if (m.model.spin === false) m.spin = false; m.phi = v.phi ?? 1.1; m.theta = v.theta ?? 0.6;
    m.target = box.getCenter(new THREE.Vector3()); m.target.y += v.lift || 0;
    if (m.model.floor !== false) { const f = floorGrid(Math.max(0.8, Math.max(size.x, size.z) / 2)); f.position.set(m.target.x, 0, m.target.z); m.scene.add(f); }
    m.rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    m.ctx2d = m.canvas.getContext('2d');
    m.el.classList.add('ready');
    m.dirty = true;
  } catch (err) { console.warn('Learn: model', m.id, err); m.el.classList.add('off'); m.model = null; }
}

// turn with a drag: sideways turns it, up and down (mouse only; touch scrolls the page) tilts it
function grab(m) {
  const el = m.canvas;
  el.addEventListener('pointerdown', e => { if (e.button > 0) return; m.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
  el.addEventListener('pointermove', e => {
    const d = m.drag; if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
    if (!d.moved) { d.moved = true; try { el.setPointerCapture(e.pointerId); } catch {} }
    d.x = e.clientX; d.y = e.clientY;
    m.theta -= dx * 0.012; if (e.pointerType === 'mouse') m.phi = Math.min(1.5, Math.max(0.35, m.phi - dy * 0.008));
    m.spin = false; m.dirty = true; loop();
  });
  const up = e => { if (m.drag?.id === e.pointerId) { m.dragged = m.drag.moved; m.drag = null; } };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  // a tap (no drag) starts or stops the spin
  el.addEventListener('click', () => { if (m.dragged) { m.dragged = false; return; } if (!still) { m.spin = !m.spin; loop(); } });
}

function loop() { if (!raf && [...boxes].some(m => m.on && m.model)) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0;
  const live = [...boxes].filter(m => m.on && m.model);
  if (!live.length) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  if (dt < 1 / 32 && !live.some(m => m.dirty)) { raf = requestAnimationFrame(frame); return; }   // about 30 fps is plenty
  last = now; U.time.value = now / 1000;
  for (const m of live) draw(m, still ? 0 : dt);
  if (!still || live.some(m => m.dirty)) raf = requestAnimationFrame(frame);
}
function draw(m, dt) {
  const el = m.el, cw = el.clientWidth, ch = el.clientHeight;
  if (!cw || !ch) return;
  // the game's look: render small (one pixel per CSS pixel, at most 560 tall), scale up with crisp pixels
  const k = Math.min(1, 560 / ch), w = Math.max(4, Math.round(cw * k)), h = Math.max(4, Math.round(ch * k));
  if (m.rt.width !== w || m.rt.height !== h) { m.rt.setSize(w, h); m.canvas.width = w; m.canvas.height = h; m.cam.aspect = w / h; m.cam.updateProjectionMatrix(); }
  const sz = R.getSize(new THREE.Vector2());
  if (sz.x < w || sz.y < h) R.setSize(Math.max(sz.x, w), Math.max(sz.y, h), false);
  m.t += dt; if (m.spin && !m.drag) m.theta += dt * 0.35;
  try { m.model.tick(m.t, dt || 1 / 60); } catch (err) { console.warn('Learn: model', m.id, err); m.el.classList.add('off'); m.model = null; return; }
  // step back just far enough for the model to fill the box at this tilt and shape (it turns, so its widest side counts)
  const tf = Math.tan(m.cam.fov * Math.PI / 360), wide = Math.max(m.size.x, m.size.z), hv = (m.size.y * Math.sin(m.phi) + wide * Math.cos(m.phi)) / 2;
  const d = (Math.max(hv / tf, wide / 2 / (tf * m.cam.aspect)) * 1.08 + wide * 0.3) * m.zoom, tg = m.target;
  m.cam.position.set(tg.x + Math.sin(m.theta) * Math.sin(m.phi) * d, tg.y + Math.cos(m.phi) * d, tg.z + Math.cos(m.theta) * Math.sin(m.phi) * d); m.cam.lookAt(tg);
  R.setRenderTarget(m.rt); R.setViewport(0, 0, w, h); R.clear(); R.render(m.scene, m.cam);
  post.uniforms.tDiffuse.value = m.rt.texture; post.uniforms.res.value.set(w, h);
  R.setRenderTarget(null); R.setViewport(0, 0, w, h); R.render(postScene, postCam);
  m.ctx2d.drawImage(R.domElement, 0, R.domElement.height - h, w, h, 0, 0, w, h);
  m.dirty = false;
}

function dispose(m) {
  boxes.delete(m); io?.unobserve(m.el); m.el._model = null;
  if (!m.scene) return;
  m.scene.traverse(o => { o.geometry?.dispose?.(); const mt = o.material; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach(x => x.dispose?.()); });
  m.rt?.dispose(); m.scene = m.model = null;
}

export const MODEL_IDS = Object.keys(MODEL_NAMES);
// for tests: how many boxes are live and drawn
export const modelStats = () => ({ boxes: boxes.size, built: [...boxes].filter(m => m.model).length, off: [...boxes].filter(m => m.el.classList.contains('off')).map(m => m.id) });
