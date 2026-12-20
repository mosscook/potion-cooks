// Spirit cafe: boiling-ink flame spirits and patron hordes.
// The cheapest look from the Flame lab, taken further. Each spirit is the flame-lab capsule shape (flames.js genPrims),
// projected onto the camera's view plane every animation step, so the 2D outline is the true silhouette from any
// angle (a capsule seen from anywhere is still a capsule). On top of that outline:
//   rising licks  - a roil warp that travels up the outline, licks that climb the flanks and fade, blobs that
//                   pinch off the tips and rise (they are extra capsules, so they neck off the body like cel fire)
//   depth cues    - overlap lines where front licks cross the body, belly contour rings, a shadow-side stroke
//   physics       - the flame streams behind when running, stretches in the air, squashes and wobbles on landing,
//                   flares, startles and bows, on springs
//   ink extras    - onion-skin trails, heat gradient, pixel snapping, pen breaks, extra sketch strokes
// Two ways to build the flame and trace its outline:
//   classic  genPrims (flames.js): a belly, a tongue and side licks in one gooey field, traced by marching squares on
//            a coarse grid. Patrons and every other ink spirit.
//   base looks (opts.form, flame-forms.js): a few clear parts (balls and sharp-tipped petals) outlined exactly and
//            joined with hard corners by ink-edge.js, so tips and notches hold still and only what is meant to move
//            does. Player spirits. opts.trace = 'edge' traces a classic shape the same crisp way.
// InkBody holds one spirit's state and makes its line list; makeInkSpirit draws one, makeInkHorde draws hundreds
// in one draw call. Coordinates: +y up, +z is the spirit's front.
import * as THREE from 'three';
import { halo, DRINKS } from './assets.js';
import { PAPER } from './paper.js';
import { newFrame, genPrims, seeded, marchSquares, chainLoops } from './flames.js';
import { HAIR_DEFAULTS, addHair } from './hair.js';
import { accessoryStrand } from './accessories.js';
import { INK_LOD, inkLodFor } from './ink-lod.js';
import { genForm } from './flame-forms.js';
import { traceEdges } from './ink-edge.js';
import { makeClaySpirit, EYE_DARK, wireColor } from './clay-spirit.js';
export { EYE_DARK };

// Moss's first pick from the Flame lab (boiling ink), kept as a preset
const LAB_PICK = { height: 1, width: 0.85, taper: 2.2, lean: 0, hook: 1, licks: 6, lickSize: 0.4, lickLow: 1, lickOut: 1, around: 1, asym: 1, goo: 0.02, core: 0.55,
  flicker: 2.5, sway: 2, speed: 0.5, seed: 1, color: 0xff8a3d, heat: 0.65, fps: 8, glow: 0.35, eye: true, legs: true, legLen: 0.27, stance: 0.05, foot: 0.03, knee: 0.2,
  res: 20, chunk: 3, jitter: 0, boil: 24, passes: 1, dark: 0, view: 1, roil: 0, roilFreq: 2.5, roilSpeed: 1.5, climb: 0, climbSpeed: 0.6, blobs: 0, blobSize: 0.5, blobRise: 1,
  overlap: 0, rings: 0, shade: 0, onion: 0, gradient: 0, pixel: 0, breaks: 0, drag: 1, spring: 1, stretch: 1, squash: 1, jump: 1 };
// Moss's defaults for ink spirits and horde patrons (2026-12-15, 10:04 AM)
export const INK_DEFAULTS = { height: 0.3, width: 1.25, taper: 2.2, lean: 0, hook: 1, licks: 6, lickSize: 0.55, lickLow: 1, lickOut: 1, around: 1, asym: 1, goo: 0.1, core: 0.5,
  flicker: 2.5, sway: 2, speed: 0.5, seed: 1, color: 0xff5a4a, heat: 0.7, fps: 8, glow: 0, eye: true, legs: true, legLen: 0.6, stance: 0.04, foot: 0.05, knee: 0.2,
  res: 20, chunk: 4, jitter: 0, boil: 24, passes: 3, dark: 1, view: 1, roil: 0, roilFreq: 0.5, roilSpeed: 0, climb: 0, climbSpeed: 0.1, blobs: 2, blobSize: 1.5, blobRise: 3,
  overlap: 0, rings: 0, shade: 0, onion: 0, gradient: 1, pixel: 0, breaks: 0, drag: 1.1, spring: 0.55, stretch: 2, squash: 2, jump: 2,
  move: 'legs', acc: 'none', accSize: 1, accTilt: 0, wire: -1, color2: -1, legColor: -1, ...HAIR_DEFAULTS };   // move: how it gets about (InkBody.legs); hair cuts (hair.js): hair 'none' unless a look picks one
// pinch-off blobs mostly travel with the spirit: they slip back this share of its speed (1 = left behind in the world)
const TRAIL = 0.4;
// [min, max, step, label, group]; shape sliders come from FLAME_SHAPE_RANGES in flames.js
export const INK_RANGES = {
  res: [6, 40, 1, 'Detail', 'Ink line'], chunk: [1, 5, 1, 'Chunky', 'Ink line'], fps: [4, 60, 1, 'Frame rate', 'Ink line'], boil: [1, 24, 1, 'Boil rate', 'Ink line'],
  jitter: [0, 0.05, 0.002, 'Wobble', 'Ink line'], passes: [1, 3, 1, 'Strokes', 'Ink line'], breaks: [0, 0.6, 0.05, 'Pen breaks', 'Ink line'],
  pixel: [0, 0.06, 0.005, 'Pixel snap', 'Ink line'], gradient: [0, 1, 0.05, 'Heat gradient', 'Ink line'], onion: [0, 4, 1, 'Onion skins', 'Ink line'],
  roil: [0, 1.5, 0.05, 'Roil', 'Rising licks'], roilFreq: [0.5, 6, 0.1, 'Roil ripples', 'Rising licks'], roilSpeed: [0, 4, 0.1, 'Roil speed', 'Rising licks'],
  climb: [0, 1, 0.05, 'Lick climb', 'Rising licks'], climbSpeed: [0.1, 2, 0.05, 'Climb speed', 'Rising licks'],
  blobs: [0, 2, 0.05, 'Pinch-offs', 'Rising licks'], blobSize: [0.1, 1.5, 0.05, 'Blob size', 'Rising licks'], blobRise: [0.2, 3, 0.05, 'Blob rise', 'Rising licks'],
  overlap: [0, 1, 1, 'Overlap lines', 'Depth'], rings: [0, 4, 1, 'Belly rings', 'Depth'], shade: [0, 1, 0.05, 'Shadow stroke', 'Depth'],
  drag: [0, 2, 0.05, 'Drag', 'Physics'], spring: [0.2, 3, 0.05, 'Springiness', 'Physics'], stretch: [0, 2, 0.05, 'Air stretch', 'Physics'],
  squash: [0, 2, 0.05, 'Land squash', 'Physics'], jump: [0.3, 2, 0.05, 'Jump height', 'Physics'],
  legLen: [0.12, 0.6, 0.01, 'Leg length', 'Legs'], stance: [0.03, 0.26, 0.01, 'Stance', 'Legs'], knee: [-0.6, 0.6, 0.05, 'Knee bend', 'Legs'],
  heat: [0, 1, 0.05, 'Core heat', 'Colour'], glow: [0, 1, 0.05, 'Glow', 'Colour'],
};
export const INK_PRESETS = {
  moss:    { name: "Moss's defaults", desc: 'Your saved defaults: squat and wide on long legs, dark-filled, spitting big blobs.' },
  lab:     { name: 'First lab pick', desc: 'Your first Flame lab pick, seen true from every angle.', ...LAB_PICK },
  roiling: { name: 'Roiling', desc: 'Licks climb the flanks and pinch off into rising blobs while a roil rolls up the outline.', roil: 0.7, climb: 0.7, blobs: 0.8, onion: 2 },
  solid:   { name: 'Solid', desc: 'Overlap lines where front licks cross the body, belly rings and a shadow stroke give it volume.', overlap: 1, rings: 2, shade: 0.7, roil: 0.2, core: 0, chunk: 1, res: 26, licks: 4, lickSize: 0.45 },
  pixel:   { name: 'Pixel', desc: 'Outline snapped to a pixel grid, hot at the base and cooling to the tips.', pixel: 0.03, gradient: 1, chunk: 1, res: 24, roil: 0.4 },
  sketch:  { name: 'Sketch', desc: 'Two wobbly strokes with pen lifts, redrawn ten times a second.', passes: 2, jitter: 0.016, breaks: 0.25, boil: 10, roil: 0.3 },
  calm:    { name: 'Calm patron', desc: 'A low, slow flicker with a gentle roil: a content customer.', flicker: 0.7, sway: 0.6, speed: 0.35, licks: 3, lickSize: 0.45, fps: 6, roil: 0.25, hook: 0.6, color: 0x5cc8ff, core: 0 },
  frenzy:  { name: 'Frenzied', desc: 'Thrashing licks, fast boil, wobble and sparks: a feral patron.', flicker: 2.5, sway: 2, speed: 1.4, fps: 14, roil: 0.9, climb: 0.8, blobs: 1.6, jitter: 0.012, color: 0xb070ff, core: 0 },
};
export const INK_PRESET_IDS = Object.keys(INK_PRESETS);
export const inkPreset = id => { const { name, desc, ...p } = INK_PRESETS[id] || {}; return { ...INK_DEFAULTS, ...p }; };

const MAXQ = 112, MAXF = 80, WARM = new THREE.Color(0xfff2c0), LIGHT = [-0.6, 0.8];
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// grow-only float list
class FList { constructor(n = 512) { this.a = new Float32Array(n); this.n = 0; } push(...v) { if (this.n + v.length > this.a.length) { const b = new Float32Array(this.a.length * 2 + v.length); b.set(this.a); this.a = b; } for (const x of v) this.a[this.n++] = x; } }

// ---------------------------------------------------------------- one spirit's state, physics and line list
export class InkBody {
  constructor(o) {
    this.o = o; this.o2 = { ...o }; this.F = newFrame(MAXF); this.mounted = !!o.mounted;
    this.Q = new Float32Array(MAXQ * 6); this.Q2 = new Float32Array(MAXQ * 6); this.QG = new Uint8Array(MAXQ); this.QK = new Float32Array(MAXQ); this.QZ = new Float32Array(MAXQ); this.nq = 0; this.groups = [];
    this.pos = new THREE.Vector3(); this.heading = 0; this.vel = new THREE.Vector2(); this.want = new THREE.Vector2();
    this.y = 0; this.vy = 0; this.ground = true; this.d = [0, 0]; this.dv = [0, 0]; this.s = 1; this.sv = 0;
    this.flare = 0; this.startle = 0; this.bow = 0; this.sway = 0; this.sigh = 0; this.walk = 0; this.phase = 0; this.clock = 0; this.lx = 0; this.lz = 0;
    this.blobs = []; this.spawnAcc = 0; this.rnd = seeded(o.seed * 3 + 1);
    this.lodPh = ((o.seed || 1) * 0.6180339887) % 1;   // its own moment to re-trace within a frame-rate tick (ink-lod.js)
    this.lastQ = -1; this.lastBoil = -1; this.loops = []; this.tris = []; this.bounds = [0, 0, 1, 1];
    this.basis = { r: new THREE.Vector3(1, 0, 0), u: new THREE.Vector3(0, 1, 0), f: new THREE.Vector3(0, 0, 1) };
    this.pr = [1, 0, 0]; this.pu = [0, 1, 0]; this.pf = [0, 0, 1]; this.eye = [0, 0.3];
    this.pal = { outer: new THREE.Color(), mid: new THREE.Color(), core: new THREE.Color(), hot: new THREE.Color(), deep: new THREE.Color() };
    this.hpal = { outer: new THREE.Color(), hot: new THREE.Color(), deep: new THREE.Color() };
    this.es = new FList(); this.ec = new FList(); this.setColor(o.color);
  }
  setColor(hex) { const p = this.pal; p.outer.set(hex); p.core.copy(p.outer).lerp(WARM, this.o.heat); p.mid.copy(p.outer).lerp(p.core, 0.5);
    p.hot.copy(p.core).lerp(WARM, 0.4); p.deep.copy(p.outer).multiplyScalar(0.55).add(new THREE.Color(0.12, 0, 0.04));
    // a second colour (color2) the flame runs up into, top to bottom; -1: none, the heat gradient as before
    if (this.o.color2 != null && this.o.color2 >= 0) (p.top || (p.top = new THREE.Color())).set(this.o.color2);
    // hair tint (hairColor -1 = the flame's colour): its own outer / hot / deep for the outline where it runs round hair
    const hp = this.hpal, hc = this.o.hairColor; if (hc != null && hc >= 0) { hp.outer.set(hc); hp.hot.copy(hp.outer).lerp(WARM, this.o.heat * 0.5); hp.deep.copy(hp.outer).multiplyScalar(0.6); }
    this.lastBoil = -1; }
  jump(power = 1) { if (!this.ground) return false; this.vy = Math.sqrt(2 * 9 * 0.32 * this.o.jump * power); this.ground = false; this.sv += 2.5 * this.o.stretch; return true; }
  act(name) {
    if (name === 'flare') { this.flare = 1; this.sv += 2; }
    else if (name === 'startle') { this.startle = 1; this.sv -= 3 * this.o.squash; if (this.ground) { this.vy = 1.6; this.ground = false; } }
    else if (name === 'bow') this.bow = 1;
    else if (name === 'sway') this.sway = 1;   // a happy rock from side to side (a 2-star serve at the Bar)
    else if (name === 'sigh') { this.sigh = 1; this.sv -= 1.5 * this.o.squash; }   // it sinks and dims a moment (0 stars)
  }
  // physics: steering, jump arc, flame springs, pinch-off blobs (dt in seconds)
  step(dt, t) {
    const o = this.o, v = this.vel, k6 = Math.min(1, dt * 6);
    v.x += (this.want.x - v.x) * k6; v.y += (this.want.y - v.y) * k6;
    const sp = v.length();
    // mounted (riding as an avatar's head): the avatar moves it; want is only the velocity the flame feels
    if (!this.mounted) { this.pos.x += v.x * dt; this.pos.z += v.y * dt;
      if (sp > 0.05) { let a = Math.atan2(v.x, v.y) - this.heading; a = Math.atan2(Math.sin(a), Math.cos(a)); this.heading += a * Math.min(1, dt * 8); } }
    this.t = t; this.dist = (this.dist || 0) + sp * dt;
    this.walk += (Math.min(1, sp / 0.6) - this.walk) * k6; this.phase += dt * (2 + 9 * this.walk) * (sp > 1.2 ? 1.3 : 1);
    let impact = 0;
    if (!this.ground) { this.vy -= 9 * dt; this.y += this.vy * dt; if (this.y <= 0) { impact = -this.vy; this.y = 0; this.vy = 0; this.ground = true; } }
    const ch = Math.cos(this.heading), sh = Math.sin(this.heading);
    this.lx = v.x * ch - v.y * sh; this.lz = v.x * sh + v.y * ch;
    // the flame streams back as it moves (Moss 2026-12-16: calmer, so capped and better damped than before)
    const K = 70 * o.spring, C = 2 * Math.sqrt(K) * 0.3, CD = 2 * Math.sqrt(K) * 0.5, DMAX = 0.32 * Math.min(1, o.drag);
    const tgt = [-this.lx * 0.3 * o.drag, -this.lz * 0.3 * o.drag], tl = Math.hypot(tgt[0], tgt[1]);
    if (tl > DMAX) { tgt[0] *= DMAX / tl; tgt[1] *= DMAX / tl; }
    tgt[1] += this.bow * 0.35; tgt[0] += Math.sin(t * 6) * 0.3 * this.sway;
    for (let i = 0; i < 2; i++) { this.dv[i] += (K * (tgt[i] - this.d[i]) - CD * this.dv[i]) * dt; this.d[i] += this.dv[i] * dt; }
    if (impact) this.sv -= impact * 2.2 * o.squash;
    const st = 1 + (this.ground ? 0 : Math.max(-0.25, Math.min(0.6, -this.vy * 0.15)) * o.stretch) + this.flare * 0.35 - this.bow * 0.1 - this.sigh * 0.22;
    this.sv += (K * (st - this.s) - C * this.sv) * dt; this.s += this.sv * dt; this.s = Math.max(0.45, Math.min(1.9, this.s));
    this.flare = Math.max(0, this.flare - dt * 1.2); this.startle = Math.max(0, this.startle - dt * 2); this.bow = Math.max(0, this.bow - dt * 1.4);
    this.sway = Math.max(0, this.sway - dt * 0.6); this.sigh = Math.max(0, this.sigh - dt * 0.7);
    this.clock += dt * o.speed * (1 + this.flare * 1.5 + this.startle * 2 + this.walk * 0.4) * (1 - this.sigh * 0.5);
    // blobs live in spirit space and are left behind as the spirit moves
    const rate = o.blobs * (2.5 + 9 * this.flare + 6 * this.startle + 2 * this.walk) * (1 - this.sigh * 0.7) + (impact > 1 ? o.blobs * impact * 2 : 0);
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) { this.spawnAcc -= 1; this.spawnBlob(); }
    const L = this.F.L;
    for (let i = this.blobs.length - 1; i >= 0; i--) { const b = this.blobs[i]; b.life -= dt; if (b.life <= 0) { this.blobs.splice(i, 1); continue; }
      b.y += dt * o.blobRise * 0.55 * (0.6 + b.k) * L * (1 + this.flare); b.x += -this.lx * dt * TRAIL + Math.sin(t * 5 + b.k * 9) * dt * 0.06; b.z += -this.lz * dt * TRAIL; }
  }
  spawnBlob() {
    if (this.blobs.length >= 20 || !this.groups.length) return;
    const r = this.rnd, F = this.F, P = F.P, tips = this.groups.filter(g => g.id >= 1);
    // base looks: sparks leave the tips and bun tops as small sharp drops
    if (F.form && F.emit?.length) { const e = F.emit[Math.floor(r() * F.emit.length)], life = 0.45 + r() * 0.45;
      this.blobs.push({ x: e[0] + (r() - 0.5) * 0.03, y: e[1] - 0.02, z: e[2] + (r() - 0.5) * 0.03, r0: this.o.blobSize * F.rB * 0.16 * (0.7 + r() * 0.6) * (1 + this.flare * 0.6), life, max: life, k: r() }); return; }
    const g = tips[Math.floor(r() * tips.length)] || this.groups[0], o8 = g.end * 8, rB = F.rB;
    const x = P[o8 + 4] + (r() - 0.5) * 0.04, y = P[o8 + 5] + (g.id === 1 ? 0 : 0.02), z = P[o8 + 6] + (r() - 0.5) * 0.04;
    const life = 0.35 + r() * 0.45; this.blobs.push({ x, y, z, r0: this.o.blobSize * rB * 0.22 * (0.7 + r() * 0.6) * (1 + this.flare * 0.6), life, max: life, k: r() });
  }
  // recompute the outline when the animation steps; camLocal = camera position in this spirit's shape space
  shape(t, camLocal) {
    // fps / res: this frame's Frame rate and Detail, lowered by ink-lod.js when it is on (else the spirit's own)
    const o = this.o, fps = this.fpsE ?? o.fps, q = fps >= 60 ? t : Math.floor(t * fps + (this.fpsE !== undefined ? this.lodPh : 0)) / fps;
    if (q === this.lastQ) return false; this.lastQ = q;
    const t0 = INK_LOD.on ? performance.now() : 0;
    const o2 = Object.assign(this.o2, o); o2.flicker = o.flicker * (1 + this.flare * 0.8 + this.startle * 1.5); o2.height = o.height * (1 + this.flare * 0.4);
    const res = Math.max(4, Math.round(this.resE ?? o.res)), edge = !!o.form || o.trace === 'edge';
    o2.spineSeg = res >= 15 ? 5 : res >= 10 ? 4 : 3;   // fewer spine segments when small on screen (ink-lod.js)
    const T = Math.floor(this.clock * fps) / fps, F = o.form ? genForm(o2, T, this.F) : genPrims(o2, T, this.F), P = F.P, rB = F.rB, L = F.L;
    if (!o.form) { F.form = false; F.emit = null; F.coreTo = F.n; }
    addHair(o2, T, F, { sx: this.d[0], sz: this.d[1], vy: this.ground ? 0 : this.vy });
    this.T = T;
    // view basis: true silhouette from the camera direction, or the old flat card
    const b = this.basis, c = camLocal || new THREE.Vector3(0, rB, 5);
    b.f.set(c.x, (o.view ? c.y - rB : 0), c.z).normalize(); b.r.set(b.f.z, 0, -b.f.x); if (b.r.lengthSq() < 1e-6) b.r.set(1, 0, 0); b.r.normalize(); b.u.crossVectors(b.f, b.r);
    if (o.view) { this.pr = b.r.toArray(); this.pu = b.u.toArray(); this.pf = b.f.toArray(); } else { this.pr = [1, 0, 0]; this.pu = [0, 1, 0]; this.pf = [0, 0, 1]; }
    // deform: drag streams the upper flame, stretch / squash scale from the ground, sx keeps volume
    const sy = this.s, sx = 1 / Math.sqrt(Math.max(0.3, sy)), d0 = this.d[0], d1 = this.d[1], rs = Math.sqrt(sx);
    const pr = this.pr, pu = this.pu, pf = this.pf, Q = this.Q; let nq = 0;
    const def = (x, y, z, out) => { const h = Math.max(0, Math.min(1.3, (y - rB * 0.6) / L)), bb = h * h * L * 0.9; x = (x + d0 * bb) * sx; z = (z + d1 * bb) * sx; y = y * sy;
      out[0] = x * pr[0] + y * pr[1] + z * pr[2]; out[1] = x * pu[0] + y * pu[1] + z * pu[2]; out[2] = x * pf[0] + y * pf[1] + z * pf[2]; return out; };
    const A = [0, 0, 0], B = [0, 0, 0];
    // groups: 0 belly, 1 main tongue, 2.. licks. Licks climb: born low, rise up the flank, swell and fade
    this.groups.length = 0; let gid = -1, lick = -1; const nl = Math.max(1, Math.round(o.licks));
    for (let i = 0; i < F.n; i++) {
      if (F.G[i]) { gid++; if (gid >= 2) lick++; this.groups.push({ id: gid, first: i, end: i, qs: nq, qe: nq }); }
      const o8 = i * 8; let ax = P[o8], ay = P[o8 + 1], az = P[o8 + 2], ar = P[o8 + 3], bx = P[o8 + 4], by = P[o8 + 5], bz = P[o8 + 6], br = P[o8 + 7];
      if (gid >= 2 && o.climb > 0 && i < F.hairFrom && !F.form) {
        const g = this.groups[gid], base = P[g.first * 8 + 1], ph = ((this.clock * o.climbSpeed * 0.5 + lick / nl + 0.37 * (o.seed % 7)) % 1 + 1) % 1;
        const sc = Math.max(0.05, 1 + (Math.sin(Math.PI * ph) * 1.15 - 1) * o.climb), dy = (ph - 0.4) * o.climb * L * 0.7;
        const bx0 = P[g.first * 8], bz0 = P[g.first * 8 + 2];
        ax = bx0 + (ax - bx0) * sc; az = bz0 + (az - bz0) * sc; ay = base + (ay - base) * sc + dy; bx = bx0 + (bx - bx0) * sc; bz = bz0 + (bz - bz0) * sc; by = base + (by - base) * sc + dy; ar *= sc; br *= sc;
      }
      def(ax, ay, az, A); def(bx, by, bz, B); const g = this.groups[gid]; g.end = i; g.qe = nq + 1;
      Q.set([A[0], A[1], ar * rs, B[0], B[1], br * rs], nq * 6); this.QG[nq] = F.G[i]; this.QK[nq] = F.k; this.QZ[nq] = (A[2] + B[2]) / 2; nq++;
    }
    for (const bl of this.blobs) { if (nq >= MAXQ) break; const r = bl.r0 * Math.pow(Math.max(0, bl.life / bl.max), 0.6); def(bl.x, bl.y, bl.z, A);
      Q.set(edge ? [A[0], A[1], r, A[0] + Math.sin(bl.k * 40 + bl.life * 9) * r * 0.5, A[1] + r * 2.6, 0.004] : [A[0], A[1], r, A[0], A[1], r], nq * 6); this.QG[nq] = 1; this.QK[nq] = Math.max(F.k, 0.07); this.QZ[nq] = A[2]; nq++; }
    this.nq = nq;
    // eye: the belly centre, nudged toward the camera
    def(0, rB * 0.95, 0, A); this.eye[0] = A[0]; this.eye[1] = A[1];
    // bounds of the projected capsules
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < nq; i++) { const j = i * 6; for (const e of [0, 3]) { const r = Q[j + e + 2]; x0 = Math.min(x0, Q[j + e] - r); x1 = Math.max(x1, Q[j + e] + r); y0 = Math.min(y0, Q[j + e + 1] - r); y1 = Math.max(y1, Q[j + e + 1] + r); } }
    const pad = 0.04 + o.roil * 0.08 * L; x0 -= pad; x1 += pad; y0 -= pad; y1 += pad; this.bounds = [x0, y0, x1, y1]; this.yb = y0; this.ht = y1 - y0;
    // outlines
    if (edge) this.edges(nq, res, def);
    else this.loops = this.contour((x, y) => this.field(x, y), x0, x1, y0, y1, res).map(pts => ({ kind: 0, pts, closed: true }));
    if (o.core > 0.05 && !edge) { const c = o.core, pv = [0, 0, 0]; def(0, F.piv, 0, pv);
      const cl = this.contour((x, y) => c * this.field(pv[0] + (x - pv[0]) / c, pv[1] + (y - pv[1]) / c, F.hairFrom), pv[0] + (x0 - pv[0]) * c, pv[0] + (x1 - pv[0]) * c, pv[1] + (y0 - pv[1]) * c, pv[1] + (y1 - pv[1]) * c, Math.max(4, Math.round(res * 0.8)));
      for (const pts of cl) this.loops.push({ kind: 1, pts, closed: true }); }
    // overlap lines: the outline of each lick in front of the body, only where it lies inside the silhouette
    if (o.overlap > 0.5) for (const g of this.groups) {
      if (g.id < 2) continue; let z = 0; for (let i = g.qs; i < g.qe; i++) z += this.QZ[i]; z /= Math.max(1, g.qe - g.qs); if (z < rB * 0.15) continue;
      let gx0 = 1e9, gx1 = -1e9, gy0 = 1e9, gy1 = -1e9; for (let i = g.qs; i < g.qe; i++) { const j = i * 6; for (const e of [0, 3]) { const r = Q[j + e + 2]; gx0 = Math.min(gx0, Q[j + e] - r); gx1 = Math.max(gx1, Q[j + e] + r); gy0 = Math.min(gy0, Q[j + e + 1] - r); gy1 = Math.max(gy1, Q[j + e + 1] + r); } }
      const gp = 0.03; gx0 -= gp; gx1 += gp; gy0 -= gp; gy1 += gp; const cs = (gy1 - gy0) / 9, nx = Math.max(2, Math.ceil((gx1 - gx0) / cs)), W = nx + 1, f = new Float32Array(W * 10);
      for (let jj = 0; jj <= 9; jj++) for (let ii = 0; ii <= nx; ii++) f[jj * W + ii] = this.groupField(g, gx0 + ii * cs, gy0 + jj * cs);
      const ms = marchSquares(f, nx, 9, gx0, gy0, cs);
      for (let s = 0; s < ms.segs.length; s += 2) { const pa = ms.pt(ms.segs[s]), pb = ms.pt(ms.segs[s + 1]); if (this.field((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2) < -0.012) this.loops.push({ kind: 2, pts: [pa, pb], closed: false }); }
    }
    // belly rings: latitude circles of the belly, front half only, inside the silhouette
    const nr = Math.round(o.rings);
    for (let i = 1; i <= nr; i++) {
      const lat = (-0.55 + 1.3 * i / (nr + 1)) * 0.9, yy = rB + rB * lat, rr = rB * Math.sqrt(Math.max(0, 1 - lat * lat)) * 0.97, pts = [], N = 20;
      for (let k = 0; k <= N; k++) { const a = k / N * Math.PI * 2; def(Math.cos(a) * rr, yy, Math.sin(a) * rr, A); pts.push([A[0], A[1], A[2]]); }
      for (let k = 0; k < N; k++) { const pa = pts[k], pb = pts[k + 1]; if (pa[2] > 0.01 && pb[2] > 0.01 && this.field((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2) < -0.015) this.loops.push({ kind: 3, pts: [pa, pb], closed: false }); }
    }
    // hair tint: tag each outline point that lies nearest a hair part
    if (!edge && o.hairColor != null && o.hairColor >= 0 && F.hairTo > F.hairFrom) for (const lp of this.loops) { if (lp.kind !== 0) continue; lp.hair = new Uint8Array(lp.pts.length);
      lp.pts.forEach((q, n) => { let [x, y] = q; if (o.roil) [x, y] = this.warp(x, y); let best = 1e9, bi = 0; for (let i = 0; i < F.n; i++) { const di = this.cap(i, x, y); if (di < best) { best = di; bi = i; } } lp.hair[n] = bi >= F.hairFrom ? 1 : 0; }); }
    if (!edge) this.tris.length = 0;
    if ((o.dark > 0.5 || PAPER.on) && !edge) for (const lp of this.loops) if (lp.kind === 0) for (const tri of THREE.ShapeUtils.triangulateShape(lp.pts.map(q => new THREE.Vector2(q[0], q[1])), [])) for (const q of tri) this.tris.push(lp.pts[q][0], lp.pts[q][1]);
    this.lastBoil = -1;
    if (INK_LOD.on) { INK_LOD.frameMs += performance.now() - t0; INK_LOD.frameTraced++; }
    return true;
  }
  // Paper look: this step's parts as solid tapered capsules in spirit space, no projection and no outline. S holds
  // ax, ay, az, ar, bx, by, bz, br per part; SK its kind (0 flame, 1 hair, 2 a spark) and SG whether it starts a
  // new chain. Same clock, physics, climbing licks, hair and sparks as shape(); clay-spirit.js turns them into facets.
  solid(t) {
    const o = this.o, fps = this.fpsE ?? o.fps, q = fps >= 60 ? t : Math.floor(t * fps + (this.fpsE !== undefined ? this.lodPh : 0)) / fps;
    if (q === this.lastQ) return false; this.lastQ = q;
    const t0 = INK_LOD.on ? performance.now() : 0;
    const o2 = Object.assign(this.o2, o); o2.flicker = o.flicker * (1 + this.flare * 0.8 + this.startle * 1.5); o2.height = o.height * (1 + this.flare * 0.4);
    const res = Math.max(4, Math.round(this.resE ?? o.res)); this.res3 = res;
    o2.spineSeg = res >= 15 ? 5 : res >= 10 ? 4 : 3;
    const T = Math.floor(this.clock * fps) / fps, F = o.form ? genForm(o2, T, this.F) : genPrims(o2, T, this.F), P = F.P, rB = F.rB, L = F.L;
    if (!o.form) { F.form = false; F.emit = null; F.coreTo = F.n; }
    addHair(o2, T, F, { sx: this.d[0], sz: this.d[1], vy: this.ground ? 0 : this.vy });
    this.T = T;
    const sy = this.s, sx = 1 / Math.sqrt(Math.max(0.3, sy)), d0 = this.d[0], d1 = this.d[1], rs = Math.sqrt(sx);
    const S = this.S3 || (this.S3 = new Float32Array(MAXQ * 8)), SK = this.SK || (this.SK = new Uint8Array(MAXQ)), SG = this.SG || (this.SG = new Uint8Array(MAXQ)); let n = 0;
    const put = (x, y, z, r, at) => { const h = Math.max(0, Math.min(1.3, (y - rB * 0.6) / L)), bb = h * h * L * 0.9; S[at] = (x + d0 * bb) * sx; S[at + 1] = y * sy; S[at + 2] = (z + d1 * bb) * sx; S[at + 3] = r * rs; };
    this.groups.length = 0; let gid = -1, lick = -1; const nl = Math.max(1, Math.round(o.licks));
    for (let i = 0; i < F.n && n < MAXQ; i++) {
      if (F.G[i]) { gid++; if (gid >= 2) lick++; this.groups.push({ id: gid, first: i, end: i, qs: n, qe: n }); }
      const o8 = i * 8; let ax = P[o8], ay = P[o8 + 1], az = P[o8 + 2], ar = P[o8 + 3], bx = P[o8 + 4], by = P[o8 + 5], bz = P[o8 + 6], br = P[o8 + 7];
      if (gid >= 2 && o.climb > 0 && i < F.hairFrom && !F.form) {
        const g = this.groups[gid], base = P[g.first * 8 + 1], ph = ((this.clock * o.climbSpeed * 0.5 + lick / nl + 0.37 * (o.seed % 7)) % 1 + 1) % 1;
        const sc = Math.max(0.05, 1 + (Math.sin(Math.PI * ph) * 1.15 - 1) * o.climb), dy = (ph - 0.4) * o.climb * L * 0.7, bx0 = P[g.first * 8], bz0 = P[g.first * 8 + 2];
        ax = bx0 + (ax - bx0) * sc; az = bz0 + (az - bz0) * sc; ay = base + (ay - base) * sc + dy; bx = bx0 + (bx - bx0) * sc; bz = bz0 + (bz - bz0) * sc; by = base + (by - base) * sc + dy; ar *= sc; br *= sc;
      }
      const g = this.groups[gid]; g.end = i; g.qe = n + 1;
      put(ax, ay, az, ar, n * 8); put(bx, by, bz, br, n * 8 + 4); SK[n] = i >= F.hairFrom && i < F.hairTo ? 1 : 0; SG[n] = F.G[i] ? 1 : 0; n++;
    }
    for (const bl of this.blobs) { if (n >= MAXQ) break; const r = bl.r0 * 0.6 * Math.pow(Math.max(0, bl.life / bl.max), 0.6);   // sparks read bigger solid than outlined
      put(bl.x, bl.y, bl.z, r, n * 8); put(bl.x + Math.sin(bl.k * 40 + bl.life * 9) * r * 0.5, bl.y + r * 2.4, bl.z, 0.004, n * 8 + 4); SK[n] = 2; SG[n] = 1; n++; }
    this.ns = n;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 0; i < n; i++) for (const e of [0, 4]) { const j = i * 8 + e, r = S[j + 3]; x0 = Math.min(x0, S[j] - r); x1 = Math.max(x1, S[j] + r); y0 = Math.min(y0, S[j + 1] - r); y1 = Math.max(y1, S[j + 1] + r); }
    this.bounds = [x0, y0, x1, y1]; this.yb = y0; this.ht = y1 - y0;
    // the mind eye sits on the front of the belly
    const E = this.eye3 || (this.eye3 = new Float32Array(4)); put(0, rB * 0.98, 0, rB, 0 + 0 * n); E[0] = S[0]; E[1] = S[1]; E[2] = S[2]; E[3] = S[3];
    put(P[0], P[1], P[2], P[3], 0);   // (the line above borrowed slot 0: put the belly back)
    this.eye[0] = E[0]; this.eye[1] = E[1];
    if (INK_LOD.on) { INK_LOD.frameMs += performance.now() - t0; INK_LOD.frameTraced++; }
    return true;
  }
  // the wire accessory (accessories.js), bent with the flame like its parts (lean, stream, squash): one strand of points
  // in body space (the space solid() fills, the flame's base at 0), or null when it wears none
  wirePts() {
    const o = this.o, F = this.F; if (!o.acc || o.acc === 'none' || !F.n) return null;
    const pts = accessoryStrand(o, F, this.T || 0, { sx: this.d[0], sz: this.d[1], vy: this.ground ? 0 : this.vy, walk: this.walk }); if (!pts) return null;
    const rB = F.rB, L = F.L, sy = this.s, sx = 1 / Math.sqrt(Math.max(0.3, sy)), d0 = this.d[0], d1 = this.d[1];
    return pts.map(([x, y, z]) => { const h = Math.max(0, Math.min(1.3, (y - rB * 0.6) / L)), bb = h * h * L * 0.9; return [(x + d0 * bb) * sx, y * sy, (z + d1 * bb) * sx]; });
  }
  // the outline straight from the parts (ink-edge.js): each part's exact outline, cut where it meets another, plus
  // the inner flame (the body parts again, shrunk about the pivot) and the dark fill
  edges(nq, res, def) {
    const o = this.o, F = this.F, Q = this.Q, seg = Math.max(8, Math.min(40, Math.round(res * 1.25) - (Math.round(o.chunk) - 1) * 3));
    // crackle: small teeth along the upper outline that slide upward, redrawn at the frame rate. Outward only, and
    // none low down, so the base silhouette is always there underneath
    const ck = (o.crackle ?? 0) * 0.03 * (1 + this.flare + this.startle), yb = this.yb, ht = Math.max(0.05, this.ht), T = this.T;
    const fringe = ck > 0 ? (x, y) => { const h = smooth(0.15, 0.8, (y - yb) / ht); if (h <= 0) return 0;
      const v = 0.6 * Math.sin(y * 41 + x * 13 - T * 23) + 0.4 * Math.sin(y * 67 - x * 29 - T * 37 + 1.3); return v > 0 ? ck * h * v * v * 2.2 : 0; } : null;
    const tr = traceEdges(Q, this.QG, 0, nq, { seg, fill: o.dark > 0.5 || PAPER.on, fringe, maxEdge: 0.075, fringeTo: F.hairTo > F.hairFrom ? F.hairFrom : nq }), tint = o.hairColor != null && o.hairColor >= 0;
    // roil: the same travelling warp the classic trace has, laid over the finished outline
    const un = o.roil ? q => { const w = this.warp(q[0], q[1]); return [2 * q[0] - w[0], 2 * q[1] - w[1]]; } : null;
    this.loops = tr.runs.map(r => ({ kind: 0, pts: un ? r.pts.map(un) : r.pts, closed: false, hair: tint && r.cap >= F.hairFrom && r.cap < F.hairTo ? new Uint8Array(r.pts.length).fill(1) : undefined }));
    this.tris = tr.tris || [];
    if (o.core > 0.05) { const c = Math.min(0.9, F.c || o.core), pv = [0, 0, 0], Q2 = this.Q2, nc = Math.min(nq, F.coreTo ?? F.hairFrom); def(0, F.piv, 0, pv);
      for (let i = 0; i < nc * 6; i += 3) { Q2[i] = pv[0] + (Q[i] - pv[0]) * c; Q2[i + 1] = pv[1] + (Q[i + 1] - pv[1]) * c; Q2[i + 2] = Q[i + 2] * c; }
      for (const r of traceEdges(Q2, this.QG, 0, nc, { seg: Math.max(8, Math.round(seg * 0.8)) }).runs) this.loops.push({ kind: 1, pts: un ? r.pts.map(un) : r.pts, closed: false }); }
  }
  contour(fn, x0, x1, y0, y1, res) {
    const cs = (y1 - y0) / res, nx = Math.max(2, Math.ceil((x1 - x0) / cs)), W = nx + 1, f = new Float32Array(W * (res + 1));
    for (let j = 0; j <= res; j++) for (let i = 0; i <= nx; i++) f[j * W + i] = fn(x0 + i * cs, y0 + j * cs);
    return chainLoops(marchSquares(f, nx, res, x0, y0, cs));
  }
  warp(x, y) {
    const o = this.o; if (!o.roil) return [x, y];
    const h = Math.min(1, Math.max(0, (y - this.yb) / this.ht)), a = o.roil * 0.07 * h * (this.F.L / 0.85), ph = y * o.roilFreq * 6.283 - this.T * o.roilSpeed * 4;
    return [x + a * (Math.sin(ph + x * 3) * 0.65 + Math.sin(ph * 1.9 + 1.7 - x * 5) * 0.35), y + a * 0.4 * Math.sin(ph * 1.3 + x * 4)];
  }
  cap(i, x, y) { const Q = this.Q, j = i * 6, ax = Q[j], ay = Q[j + 1], bax = Q[j + 3] - ax, bay = Q[j + 4] - ay, px = x - ax, py = y - ay, l2 = bax * bax + bay * bay;
    let h = l2 > 1e-9 ? (px * bax + py * bay) / l2 : 0; h = h < 0 ? 0 : h > 1 ? 1 : h; const dx = px - bax * h, dy = py - bay * h; return Math.sqrt(dx * dx + dy * dy) - (Q[j + 2] + (Q[j + 5] - Q[j + 2]) * h); }
  field(x, y, nmax = this.nq) {
    if (this.o.roil) [x, y] = this.warp(x, y);
    let d = 1e9, g = 1e9, k = this.QK[0] || 0.05;
    for (let i = 0, n = Math.min(nmax, this.nq); i < n; i++) { const di = this.cap(i, x, y); if (this.QG[i] && i > 0) { d = smin(d, g, k); g = di; k = this.QK[i]; } else g = i ? smin(g, di, 0.03) : di; }
    return smin(d, g, k);
  }
  groupField(gr, x, y) { if (this.o.roil) [x, y] = this.warp(x, y); let g = 1e9; for (let i = gr.qs; i < gr.qe; i++) g = i > gr.qs ? smin(g, this.cap(i, x, y), 0.03) : this.cap(i, x, y); return g; }
  // turn loops into coloured segments for this boil frame: chunk, jitter, pixel snap, pen breaks, extra strokes, shadow stroke
  emit(t) {
    const o = this.o, boil = Math.floor(t * o.boil); if (boil === this.lastBoil) return false; this.lastBoil = boil;
    const es = this.es, ec = this.ec, p = this.pal, [, y0, , y1] = this.bounds, step = Math.max(1, Math.round(o.chunk)), px = o.pixel; es.n = ec.n = 0;
    const tmp = new THREE.Color(), hp = this.hpal, colAt = (kind, y, hair) => {
      if (hair) { if (!o.gradient) return hp.outer; const ty = (y - y0) / Math.max(0.01, y1 - y0); return tmp.copy(hp.hot).lerp(hp.outer, smooth(0, 0.5, ty)).lerp(hp.deep, smooth(0.75, 1, ty) * 0.6).lerp(hp.outer, 1 - o.gradient); }
      if (kind === 1) return p.core; if (kind === 2) return tmp.copy(p.outer).multiplyScalar(0.85); if (kind === 3) return tmp.copy(p.outer).multiplyScalar(0.6); if (kind === 4) return tmp.copy(p.outer).multiplyScalar(0.75);
      if (o.color2 != null && o.color2 >= 0 && p.top) return tmp.copy(p.outer).lerp(p.top, smooth(0.1, 0.9, (y - y0) / Math.max(0.01, y1 - y0)));
      if (!o.gradient) return p.outer; const ty = (y - y0) / Math.max(0.01, y1 - y0); tmp.copy(p.hot).lerp(p.outer, smooth(0.1, 0.6, ty)).lerp(p.deep, smooth(0.7, 1, ty)); return tmp.lerp(p.outer, 1 - o.gradient); };
    const snap = v => px > 0 ? Math.round(v / px) * px : v;
    for (let pass = 0; pass < Math.max(1, Math.round(o.passes)); pass++) {
      const r = seeded(boil * 31 + pass * 7 + 3), jit = o.jitter * (1 + this.startle * 2);
      for (const lp of this.loops) {
        const src = lp.pts, pts = [], hs = [], tag = lp.hair;
        for (let i = 0; i < src.length; i += lp.closed ? step : 1) { pts.push([snap(src[i][0] + (r() - 0.5) * jit), snap(src[i][1] + (r() - 0.5) * jit)]); hs.push(tag ? tag[i] : 0); }
        if (lp.closed && pts.length < 3) continue;
        const n = lp.closed ? pts.length : pts.length - 1;
        for (let i = 0; i < n; i++) { if (o.breaks && r() < o.breaks * 0.5) continue; const a = pts[i], b = pts[(i + 1) % pts.length];
          if (px > 0 && a[0] === b[0] && a[1] === b[1]) continue;
          const ha = hs[i], hb = hs[(i + 1) % pts.length], hh = ha && hb;   // a segment is hair only when both ends are
          es.push(a[0], a[1], b[0], b[1]); const ca = colAt(lp.kind, a[1], hh); ec.push(ca.r, ca.g, ca.b); const cb = colAt(lp.kind, b[1], hh); ec.push(cb.r, cb.g, cb.b);
          // shadow stroke: a second line just inside the outline on the side away from the light
          if (o.shade > 0 && lp.kind === 0 && pass === 0) { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, e = 0.01, gx = this.field(mx + e, my) - this.field(mx - e, my), gy = this.field(mx, my + e) - this.field(mx, my - e), gl = Math.hypot(gx, gy) || 1;
            const nx = gx / gl, ny = gy / gl; if (nx * LIGHT[0] + ny * LIGHT[1] < -0.2) { const off = 0.022 * o.shade; es.push(a[0] - nx * off, a[1] - ny * off, b[0] - nx * off, b[1] - ny * off); const cc = colAt(4, a[1]); ec.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b); } }
        }
      }
    }
    return true;
  }
  // how the spirit gets about (o.move; o.legs false = it floats): line parts in spirit space, no feet (Moss 2026-12-15)
  //   legs: two stick legs   quad: four, trotting, every knee bent forward, and a tail   spider: six splayed legs, scuttling
  //   slither: one line, a snake tail on the ground with the flame reared up on its neck like a cobra   wheel: a spoked wheel on a fork
  //   tentacles: dangling wavy strands under a floating flame. All tuck up or trail in the air.
  legs(put) {
    const o = this.o, m = this.walk, air = this.ground ? 0 : 1, L = o.legLen, lift = this.lift, mv = o.move || 'legs', ph = this.phase, t = this.t || 0;
    const knee = (a, b, k, sx = 0) => [(a[0] + b[0]) / 2 + sx, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 + k];
    if (mv === 'quad') {
      // the back knees bend the same way as the front ones (Moss 2026-12-19)
      const zb = Math.max(0.1, o.stance + 0.06);
      for (const [sx, sz, off] of [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]]) {
        const p = ph + off, z0 = sz * zb, sw = Math.sin(p) * 0.07 * m * (1 - air), up = Math.max(0, Math.cos(p)) * 0.05 * m * (1 - air);
        const hip = [sx * o.stance * 0.8, lift + 0.03, z0 * 0.8], ank = [sx * o.stance * 0.9, this.y + 0.004 + up + air * L * 0.4, z0 + sw - air * 0.03 * sz];
        const k = knee(hip, ank, o.knee * L * 0.4 + air * 0.04, sx * 0.01); put(hip, k); put(k, ank);
      }
      // the tail: one line from the rump, arching up and back, wagging (faster as it trots)
      const n = 6, tl = 0.16 + L * 0.35, wag = Math.sin(t * (4 + 6 * m)) * (0.05 + 0.04 * m); let prev = [0, lift + 0.03, -zb * 0.8];
      for (let i = 1; i <= n; i++) { const u = i / n, q = [wag * u * u + Math.sin(t * 1.3) * 0.01 * u, lift + 0.03 + Math.sin(u * 2.2) * tl * 0.55 - air * u * u * 0.05, -zb * 0.8 - tl * u * 0.85]; put(prev, q); prev = q; }
    } else if (mv === 'spider') {
      for (let i = 0; i < 6; i++) {
        const sx = i < 3 ? 1 : -1, a = sx * (0.55 + (i % 3) * 1.0), p = ph * 1.4 + (i % 2 ? Math.PI : 0), up = Math.max(0, Math.cos(p)) * 0.06 * m * (1 - air);
        const ca = Math.sin(a), sa = Math.cos(a), reach = 0.2 + L * 0.55 + o.stance, sw = Math.sin(p) * 0.06 * m;
        const hip = [ca * 0.08, lift + 0.04, sa * 0.08], ank = [ca * reach * (1 - air * 0.4) - sa * sw, this.y + 0.004 + up + air * L * 0.3, sa * reach * (1 - air * 0.4) + ca * sw];
        const kn = [ca * reach * 0.55, lift + 0.08 + L * 0.25 + o.knee * 0.06, sa * reach * 0.55]; put(hip, kn); put(kn, ank);
      }
    } else if (mv === 'slither') {
      // cobra: the neck rises from the ground under the flame; the tail runs back along the ground in S waves
      const n = 12, len = 0.55 + L * 1.4, wav = 0.05 + 0.1 * m, sp = ph * 1.6;
      const pts = [];
      for (let i = 0; i <= 4; i++) { const u = i / 4; pts.push([Math.sin(t * 1.3) * 0.02 * u, lift + 0.02 - (lift - this.y - 0.02) * Math.sin(u * Math.PI / 2), 0.03 - 0.1 * u * u]); }
      for (let i = 1; i <= n; i++) { const u = i / n, z = -0.07 - len * u, lift2 = air * u * u * 0.25;
        pts.push([Math.sin(z * 9 + sp) * wav * u * 1.6 + Math.sin(t * 0.9 + u * 3) * 0.03 * (1 - m), this.y + 0.012 + lift2 + (i === n ? 0.04 * (1 - m) : 0), z]); }
      // one line down the middle, neck to tail tip (Moss 2026-12-19)
      for (let i = 0; i < pts.length - 1; i++) put(pts[i], pts[i + 1]);
    } else if (mv === 'wheel') {
      const R = Math.max(0.08, (lift - this.y) * 0.42), cy = this.y + R, rot = this.dist / R, N = 10;
      for (const sx of [0.05, -0.05]) put([sx, lift + 0.03, 0], [sx, cy, 0]);   // fork
      for (let i = 0; i < N; i++) { const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2; put([0, cy + Math.cos(a0) * R, Math.sin(a0) * R], [0, cy + Math.cos(a1) * R, Math.sin(a1) * R]); }
      for (let i = 0; i < 3; i++) { const a = rot + i * Math.PI / 3; put([0, cy + Math.cos(a) * R, Math.sin(a) * R], [0, cy - Math.cos(a) * R, -Math.sin(a) * R]); }
    } else if (mv === 'tentacles') {
      const n = 5, drag = [-this.lx * 0.15, -this.lz * 0.15];
      for (let j = 0; j < n; j++) {
        const a = j / n * Math.PI * 2 + 0.3, r0 = 0.07 + o.stance * 0.3; let prev = [Math.sin(a) * r0, lift + 0.02, Math.cos(a) * r0];
        for (let i = 1; i <= 5; i++) { const u = i / 5, wv = Math.sin(t * 2.4 + j * 1.7 - u * 3) * 0.05 * u;
          const q = [Math.sin(a) * (r0 + 0.08 * u) + Math.cos(a) * wv + drag[0] * u * u, lift + 0.02 - (lift - this.y - 0.06) * u * (1 - air * 0.4), Math.cos(a) * (r0 + 0.08 * u) - Math.sin(a) * wv + drag[1] * u * u];
          put(prev, q); prev = q; }
      }
    } else {
      for (const sx of [1, -1]) {
        const p = ph + (sx > 0 ? 0 : Math.PI), sw = Math.sin(p) * 0.09 * m * (1 - air), up = Math.max(0, Math.cos(p)) * 0.06 * m * (1 - air);
        const hip = [sx * o.stance, lift + 0.03, 0], ank = [sx * (o.stance + 0.012), this.y + 0.004 + up + air * L * 0.45, sw - air * 0.04];
        const k = knee(hip, ank, o.knee * L * 0.45 + air * 0.06, sx * 0.012); put(hip, k); put(k, ank);
      }
    }
  }
  // how high the flame rides: on its legs, reared up on a cobra neck, bobbing as it floats
  get lift() {
    if (this.mounted) return 0;
    const o = this.o, m = this.walk, walking = this.ground && m > 0.02, t = this.t || 0;
    if (!o.legs) return 0.16 + this.y;
    switch (o.move) {
      case 'slither': return o.legLen * 0.9 + 0.12 + this.y + Math.sin(t * 1.6) * 0.015;
      case 'spider': return o.legLen * 0.55 + 0.06 + this.y + (walking ? Math.abs(Math.sin(this.phase * 1.4)) * 0.015 * m : 0);
      case 'tentacles': return o.legLen * 0.85 + 0.1 + this.y + Math.sin(t * 2) * 0.03;
      case 'wheel': return o.legLen + this.y;
      default: return o.legLen + this.y + (walking ? Math.abs(Math.sin(this.phase)) * 0.03 * m : 0);
    }
  }
}

// how high a spirit with options o stands at rest (its legs, neck or float height), for framing
export function restLift(o) {
  if (!o.legs) return 0.16;
  return { slither: o.legLen * 0.9 + 0.12, spider: o.legLen * 0.55 + 0.06, tentacles: o.legLen * 0.85 + 0.1 }[o.move] ?? o.legLen;
}
// how far its legs or tail reach out from its middle (slither tails run back along the ground)
export function moveReach(o) {
  if (!o.legs) return 0;
  return { slither: 0.62 + o.legLen * 1.4, spider: 0.2 + o.legLen * 0.55 + o.stance, quad: Math.max(0.1, o.stance + 0.06) + 0.16 + o.legLen * 0.35 }[o.move] ?? o.stance;
}
// growable line buffer with colours
class LineBuf {
  constructor(mat) { this.g = new THREE.BufferGeometry(); this.obj = new THREE.LineSegments(this.g, mat); this.obj.frustumCulled = false; this.cap = 0; this.n = 0; this.grow(1024); }
  grow(v) { const cap = Math.max(v, this.cap * 2), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3); if (this.P) { P.set(this.P.subarray(0, this.n * 3)); C.set(this.C.subarray(0, this.n * 3)); }
    this.P = P; this.C = C; this.cap = cap; this.g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage)); }
  begin() { this.n = 0; }
  v(x, y, z, r, g, b) { if (this.n >= this.cap) this.grow(this.n + 1); const i = this.n * 3; this.P[i] = x; this.P[i + 1] = y; this.P[i + 2] = z; this.C[i] = r; this.C[i + 1] = g; this.C[i + 2] = b; this.n++; }
  end() { this.g.attributes.position.needsUpdate = true; this.g.attributes.color.needsUpdate = true; this.g.setDrawRange(0, this.n); }
}
const lineMat = (op = 1) => new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: op });

// ---------------------------------------------------------------- one spirit
// makeInkSpirit(opts): opts override INK_DEFAULTS. Each frame: e.drive(vx, vz) (spirit units per second, in the parent's
// space; 0,0 to stand), then e.tick(t, dt, camera). e.jump(), e.act('flare' | 'startle' | 'bow' | 'sway' | 'sigh'), e.set({...}) live.
export function makeInkSpirit(opts = {}) {
  const o = { ...INK_DEFAULTS, ...opts }, B = new InkBody(o);
  if (PAPER.on) return makeClaySpirit(o, B, { INK_LOD, inkLodFor });   // paper: one solid faceted flame (clay-spirit.js)
  const root = new THREE.Group(), body = new THREE.Group(), bb = new THREE.Group(); root.add(body); body.add(bb); bb.matrixAutoUpdate = false;
  const lines = new LineBuf(lineMat()), ghosts = new LineBuf(lineMat(0.9)), legs = new LineBuf(lineMat()); bb.add(lines.obj, ghosts.obj); root.add(legs.obj);
  const fillG = new THREE.BufferGeometry(), fill = new THREE.Mesh(fillG, new THREE.MeshBasicMaterial({ color: 0x020304, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })); fill.frustumCulled = false; bb.add(fill);
  const glow = halo(0xffffff, 1, 1); glow.material.color = B.pal.outer; body.add(glow);
  const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: 0xffffff })); bb.add(eye);
  const hist = []; let lastPos = null;
  const tmpV = new THREE.Vector3(), M = new THREE.Matrix4(), tmpC = new THREE.Color(), tmpL = new THREE.Color();
  const e = { root, body: B, opts: o,
    drive(vx, vz) { B.want.set(vx, vz); },
    jump(p) { return B.jump(p); }, act(n) { B.act(n); },
    set(patch = {}) { Object.assign(o, patch); if ('color' in patch || 'color2' in patch || 'heat' in patch || 'hairColor' in patch) B.setColor(o.color); B.lastQ = -1; B.lastBoil = -1; if ('onion' in patch) hist.length = 0; return true; },
    tick(t, dt = 1 / 60, camera = null) {
      B.step(dt, t);
      root.position.set(B.pos.x, 0, B.pos.z); root.rotation.y = B.heading; body.position.y = B.lift; root.updateMatrixWorld(true);
      const cam = camera ? body.worldToLocal(camera.getWorldPosition(tmpV)) : null;
      if (INK_LOD.on && o.lod !== 'full') { const r = inkLodFor(B, o, cam ? cam.length() : null); if (r.res !== B.resE || r.fps !== B.fpsE) {
        // new settings show at this spirit's own next step, so a level change doesn't re-trace a whole crowd at once
        B.resE = r.res; B.fpsE = r.fps; if (B.lastQ !== -1 && r.fps < 60) B.lastQ = Math.floor(t * r.fps + B.lodPh) / r.fps; } }
      else if (B.fpsE !== undefined) { B.resE = B.fpsE = undefined; B.lastQ = -1; }
      const changed = B.shape(t, cam);
      if (changed) { M.makeBasis(B.basis.r, B.basis.u, B.basis.f); bb.matrix.copy(M); bb.matrixWorldNeedsUpdate = true;
        // onion skins: keep the last few drawn frames, stamped with where the spirit was
        if (o.onion > 0 && lines.n) { hist.unshift({ P: lines.P.slice(0, lines.n * 3), C: lines.C.slice(0, lines.n * 3), n: lines.n, at: root.position.clone(), age: 0 }); hist.length = Math.min(hist.length, Math.round(o.onion)); }
        eye.position.set(B.eye[0], B.eye[1], 0.03); eye.visible = !!o.eye;
        if (o.dark > 0.5 || PAPER.on) { const pos = []; for (let i = 0; i < B.tris.length; i += 2) pos.push(B.tris[i], B.tris[i + 1], -0.004); fillG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); }
        fill.visible = o.dark > 0.5 || PAPER.on; if (PAPER.on) fill.material.color.copy(B.pal.outer).multiplyScalar(0.72); }   // paper: the flame is a cut of its own colour, its outline the lighter edge
      if (B.emit(t) || changed) { lines.begin(); const S = B.es.a, Cc = B.ec.a; for (let i = 0, j = 0; i < B.es.n; i += 4, j += 6) { lines.v(S[i], S[i + 1], 0, Cc[j], Cc[j + 1], Cc[j + 2]); lines.v(S[i + 2], S[i + 3], 0, Cc[j + 3], Cc[j + 4], Cc[j + 5]); } lines.end(); }
      // ghosts trail behind in the world and drift up
      ghosts.begin();
      if (o.onion > 0) { const r = B.basis.r, u = B.basis.u, ch = Math.cos(-B.heading), sh = Math.sin(-B.heading);
        hist.forEach((h, k) => { h.age += dt; const dx = h.at.x - root.position.x, dz = h.at.z - root.position.z, lx = dx * ch + dz * sh, lz = -dx * sh + dz * ch;
          const ox = lx * r.x + lz * r.z, oy = lx * u.x + lz * u.z + h.age * 0.25, f = 0.55 / (k + 1.5);
          for (let i = 0; i < h.n; i++) ghosts.v(h.P[i * 3] + ox, h.P[i * 3 + 1] + oy, -0.01, h.C[i * 3] * f, h.C[i * 3 + 1] * f, h.C[i * 3 + 2] * f); }); }
      ghosts.end();
      legs.begin(); const wp = B.wirePts(); legs.obj.visible = !!o.legs || !!wp;
      if (o.legs) { const c = o.legColor != null && o.legColor >= 0 ? tmpL.set(o.legColor) : B.pal.outer; B.legs((a, b) => { legs.v(a[0], a[1], a[2], c.r, c.g, c.b); legs.v(b[0], b[1], b[2], c.r, c.g, c.b); }); }
      if (wp) { const c = wireColor(o, B.pal, tmpC), ly = B.lift; for (let i = 1; i < wp.length; i++) { const a = wp[i - 1], b = wp[i]; legs.v(a[0], a[1] + ly, a[2], c.r, c.g, c.b); legs.v(b[0], b[1] + ly, b[2], c.r, c.g, c.b); } }
      legs.end();
      const f = B.basis.f, rB = B.F.rB; glow.position.set(-f.x * rB * 1.6, rB * B.s, -f.z * rB * 1.6); glow.scale.setScalar(rB * 9 * (0.3 + o.glow) * (1 + B.flare * 0.5)); glow.material.opacity = o.glow * (1 + B.flare);
    },
    get sockets() { return { top: new THREE.Vector3(0, B.lift + B.F.tip[1] * B.s, 0), belly: new THREE.Vector3(0, B.lift + B.F.rB * B.s, 0), base: new THREE.Vector3() }; },
  };
  e.tick(0, 0);
  return e;
}

// ---------------------------------------------------------------- patron horde
// makeInkHorde({ count, frenzy, spread, seed }): count patrons wander a clearing. frenzy (0..1) is the share of
// instigators; with spread on, frenzy jumps to neighbours and fades when nobody frenzied is near. Every patron
// is drawn into one line buffer (outlines + legs) and one points buffer (mind eyes): 2 draw calls for the crowd.
// Level of detail: outline grid size drops as the crowd grows, and the inner flame goes above 80. Dark fills share one mesh. h.panic() starts a frenzy wave; h.calm() settles all.
const PATRON_CALM = { flicker: 0.7, sway: 0.6, speed: 0.4, fps: 6, roil: 0.25, climb: 0, blobs: 0, jitter: 0, boil: 6 };
const PATRON_WILD = { flicker: 2.5, sway: 2, speed: 1.4, fps: 14, roil: 0.9, climb: 0.8, blobs: 1.2, jitter: 0.014, boil: 24 };
const WILD_COL = new THREE.Color(0xb070ff), HOT_COL = new THREE.Color(0xff3355);
export function makeInkHorde(opts = {}) {
  const cfg = { count: 40, frenzy: 0.15, spread: true, seed: 7, look: 'moss', ...opts }, rnd = seeded(cfg.seed);
  const root = new THREE.Group(), lines = new LineBuf(lineMat()); root.add(lines.obj);
  // solid black fills for every patron (both looks) in one mesh, pushed back so the lines stay on top and patrons behind are hidden
  const fillG = new THREE.BufferGeometry(); let fillP = new Float32Array(3 * 3000); fillG.setAttribute('position', new THREE.BufferAttribute(fillP, 3).setUsage(THREE.DynamicDrawUsage));
  // paper: each patron's cut is its own colour (a colour per vertex, written beside the positions)
  let fillC = PAPER.on ? new Float32Array(fillP.length) : null; if (fillC) fillG.setAttribute('color', new THREE.BufferAttribute(fillC, 3).setUsage(THREE.DynamicDrawUsage));
  const fills = new THREE.Mesh(fillG, new THREE.MeshBasicMaterial({ color: PAPER.on ? 0xffffff : 0x000000, vertexColors: PAPER.on, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 })); fills.frustumCulled = false; fills.renderOrder = -1; root.add(fills);
  const eyeG = new THREE.BufferGeometry(), eyes = new THREE.Points(eyeG, new THREE.PointsMaterial({ color: 0xffffff, size: 3, sizeAttenuation: false })); eyes.frustumCulled = false; root.add(eyes);
  let P = [], R = 4; const stats = { ms: 0, lines: 0 };
  const build = () => {
    P = []; const n = Math.round(cfg.count); R = 2.2 + Math.sqrt(n) * 0.5;
    const lod = n > 120 ? 9 : n > 60 ? 11 : 14, keepCore = n <= 80;
    for (let i = 0; i < n; i++) {
      const base = cfg.look === 'moss' ? { ...INK_DEFAULTS } : { ...INK_DEFAULTS, licks: 3 + Math.floor(rnd() * 4), lickSize: 0.35 + rnd() * 0.15, height: 0.8 + rnd() * 0.35, width: 0.75 + rnd() * 0.2,
        taper: 1.5 + rnd() * 0.7, hook: rnd() * 1.6 - 0.6, asym: 0.5 + rnd() * 0.5, lickLow: 0.5 + rnd() * 0.5, lickOut: 0.3 + rnd() * 0.7 };
      const o = cfg.look === 'moss' ? { ...base, seed: 1 + Math.floor(rnd() * 98), res: Math.min(base.res, lod), core: keepCore ? base.core : 0, overlap: 0, rings: 0, shade: 0, onion: 0, glow: 0, dark: 1 }
        : { ...base, seed: 1 + Math.floor(rnd() * 98), core: 0, res: lod, chunk: 2, overlap: 0, rings: 0, shade: 0, onion: 0, glow: 0, dark: 1, view: 1, legLen: 0.27, stance: 0.06, height: 0.8 + rnd() * 0.35, width: 0.75 + rnd() * 0.2, passes: 1, blobs: 0, blobSize: 0.5, blobRise: 1 };
      if (cfg.look !== 'moss') Object.assign(o, PATRON_CALM);
      const calmSet = {}, wildSet = {}; for (const k in PATRON_WILD) { calmSet[k] = o[k]; wildSet[k] = Math.max(o[k], PATRON_WILD[k]); }
      const B = new InkBody(o), a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * R; B.pos.set(Math.cos(a) * d, 0, Math.sin(a) * d); B.heading = rnd() * 6.28;
      const calm = cfg.look === 'moss' ? new THREE.Color(INK_DEFAULTS.color) : new THREE.Color(DRINKS[i % DRINKS.length].color);
      P.push({ B, calm, calmSet, wildSet, f: 0, inst: false, timer: rnd() * 3, tx: B.pos.x, tz: B.pos.z, sp: 0, rank: rnd(), clock: rnd() * 10 });
    }
    setFrenzy(); eyeG.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  };
  const setFrenzy = () => { const order = [...P].sort((a, b) => a.rank - b.rank); order.forEach((p, i) => { p.inst = i < Math.round(cfg.frenzy * P.length); if (p.inst) p.f = Math.max(p.f, 0.8); }); };
  const col = new THREE.Color(), cam = new THREE.Vector3(), r = new THREE.Vector3(), u = new THREE.Vector3();
  const h = { root, cfg, stats, get patrons() { return P; },
    set(patch) { const rebuild = 'count' in patch || 'look' in patch; Object.assign(cfg, patch); if (rebuild) build(); else if ('frenzy' in patch) setFrenzy(); },
    panic() { if (!P.length) return; const c = P[Math.floor(rnd() * P.length)].B.pos; for (const p of P) if (p.B.pos.distanceTo(c) < 1.6) { p.f = 1; p.B.act('startle'); } },
    calm() { for (const p of P) { p.f = 0; p.inst = false; } cfg.frenzy = 0; },
    tick(t, dt = 1 / 60, camera = null) {
      const t0 = performance.now(); dt = Math.min(dt, 0.05);
      if (camera) root.worldToLocal(camera.getWorldPosition(cam)); else cam.set(0, 4, 12);
      // frenzy: instigators stay wild, neighbours catch it (spread), everyone else calms down
      for (const p of P) { let near = false;
        if (cfg.spread) for (const q of P) if (q !== p && q.f > 0.6 && Math.abs(q.B.pos.x - p.B.pos.x) < 1 && Math.abs(q.B.pos.z - p.B.pos.z) < 1) { near = true; break; }
        p.f += p.inst ? (1 - p.f) * dt * 2 : near ? dt * 0.35 : -dt * 0.2; p.f = Math.min(1, Math.max(0, p.f)); }
      lines.begin(); const E = eyeG.attributes.position; let ei = 0, fi = 0;
      for (const p of P) {
        const B = p.B, o = B.o, f = p.f, w = f * f;
        // behaviour: calm ones stroll or stand, frenzied ones dart, hop and flare
        p.timer -= dt;
        if (p.timer <= 0) {
          if (w > 0.3) { const a = rnd() * 6.28; p.tx = B.pos.x + Math.cos(a) * 2; p.tz = B.pos.z + Math.sin(a) * 2; p.sp = 1.1 + 1.1 * w; p.timer = 0.3 + rnd() * 0.6; if (rnd() < 0.6 * w) B.jump(0.6 + rnd() * 0.6); if (rnd() < 0.2 * w) B.act('flare'); }
          else if (rnd() < 0.45) { p.sp = 0; p.timer = 1 + rnd() * 3; if (rnd() < 0.15) B.act('bow'); else if (rnd() < 0.1) B.jump(0.35); }
          else { const a = rnd() * 6.28, d = rnd() * R; p.tx = Math.cos(a) * d; p.tz = Math.sin(a) * d; p.sp = 0.3 + rnd() * 0.2; p.timer = 2 + rnd() * 4; }
        }
        let wx = p.tx - B.pos.x, wz = p.tz - B.pos.z; const dl = Math.hypot(wx, wz);
        if (dl > 0.05) { wx = wx / dl * p.sp; wz = wz / dl * p.sp; } else { wx = wz = 0; }
        const pr = Math.hypot(B.pos.x, B.pos.z); if (pr > R) { wx -= B.pos.x / pr * (pr - R) * 3; wz -= B.pos.z / pr * (pr - R) * 3; }
        for (const q of P) { if (q === p) continue; const dx = B.pos.x - q.B.pos.x, dz = B.pos.z - q.B.pos.z, d2 = dx * dx + dz * dz; if (d2 < 0.3 && d2 > 1e-6) { const k = (0.3 - d2) * 6; wx += dx * k; wz += dz * k; } }
        B.want.set(wx, wz);
        // blend calm and wild settings by frenzy
        for (const k in p.calmSet) o[k] = p.calmSet[k] + (p.wildSet[k] - p.calmSet[k]) * w;
        col.copy(p.calm).lerp(WILD_COL, w).lerp(HOT_COL, w * 0.5 * (0.5 + 0.5 * Math.sin(t * 9 + p.rank * 20))); if (Math.abs(col.r - B.pal.outer.r) + Math.abs(col.g - B.pal.outer.g) + Math.abs(col.b - B.pal.outer.b) > 0.04) B.setColor(col.getHex());
        B.step(dt, t + p.clock);
        // camera in this patron's shape space
        const ch = Math.cos(-B.heading), sh = Math.sin(-B.heading), lift = B.lift, cx = cam.x - B.pos.x, cz = cam.z - B.pos.z;
        B.shape(t + p.clock, new THREE.Vector3(cx * ch + cz * sh, cam.y - lift, -cx * sh + cz * ch)); B.emit(t + p.clock);
        // write the outline in world space: pos + lift + heading * (r X + u Y)
        const hc = Math.cos(B.heading), hs = Math.sin(B.heading), b = B.basis;
        r.set(b.r.x * hc + b.r.z * hs, b.r.y, -b.r.x * hs + b.r.z * hc); u.set(b.u.x * hc + b.u.z * hs, b.u.y, -b.u.x * hs + b.u.z * hc);
        const S = B.es.a, C = B.ec.a, px = B.pos.x, pz = B.pos.z;
        for (let i = 0, j = 0; i < B.es.n; i += 4, j += 6) {
          lines.v(px + r.x * S[i] + u.x * S[i + 1], lift + r.y * S[i] + u.y * S[i + 1], pz + r.z * S[i] + u.z * S[i + 1], C[j], C[j + 1], C[j + 2]);
          lines.v(px + r.x * S[i + 2] + u.x * S[i + 3], lift + r.y * S[i + 2] + u.y * S[i + 3], pz + r.z * S[i + 2] + u.z * S[i + 3], C[j + 3], C[j + 4], C[j + 5]); }
        // dark fill, same transform as the outline
        if (B.tris.length) { const T = B.tris; if (fi + T.length * 1.5 > fillP.length) { const nf = new Float32Array(Math.max(fillP.length * 2, fi + T.length * 2)); nf.set(fillP.subarray(0, fi)); fillP = nf; fillG.setAttribute('position', new THREE.BufferAttribute(fillP, 3).setUsage(THREE.DynamicDrawUsage));
            if (fillC) { const nc = new Float32Array(fillP.length); nc.set(fillC.subarray(0, fi)); fillC = nc; fillG.setAttribute('color', new THREE.BufferAttribute(fillC, 3).setUsage(THREE.DynamicDrawUsage)); } }
          const pc = B.pal.outer;
          for (let i = 0; i < T.length; i += 2) { if (fillC) { fillC[fi] = pc.r * 0.72; fillC[fi + 1] = pc.g * 0.72; fillC[fi + 2] = pc.b * 0.72; } fillP[fi++] = px + r.x * T[i] + u.x * T[i + 1]; fillP[fi++] = lift + r.y * T[i] + u.y * T[i + 1]; fillP[fi++] = pz + r.z * T[i] + u.z * T[i + 1]; } }
        const c = B.pal.outer; B.legs((a, bq) => { for (const q of [a, bq]) lines.v(px + q[0] * hc + q[2] * hs, q[1], pz - q[0] * hs + q[2] * hc, c.r, c.g, c.b); });
        E.array[ei++] = px + r.x * B.eye[0] + u.x * B.eye[1]; E.array[ei++] = lift + r.y * B.eye[0] + u.y * B.eye[1]; E.array[ei++] = pz + r.z * B.eye[0] + u.z * B.eye[1];
      }
      lines.end(); E.needsUpdate = true; eyeG.setDrawRange(0, P.length); fillG.attributes.position.needsUpdate = true; fillG.setDrawRange(0, fi / 3); if (fillC) fillG.attributes.color.needsUpdate = true;
      stats.ms += (performance.now() - t0 - stats.ms) * 0.05; stats.lines = lines.n / 2;
    },
  };
  build(); h.tick(0, 0);
  return h;
}
