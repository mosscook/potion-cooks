// The Waiter avatar: a tall stick frame for running around and energizing spirits with white brew.
// The player's ink spirit rides on top as head and body. Two-bone legs and two-bone arms all sprout from one hub at the
// spirit's base (Moss 2026-12-15), no feet and no hands: every limb ends at its last bone. A horizontal cylinder tank of
// white brew rides on the back with a quiver tube on its right end. The default applicator is a two-handed mace (one
// line for the handle, a brew-filled orb for the head); the ranged one is a plain arc bow whose arrows are a single
// shaft tipped with a tiny white brew bottle. Whichever is not in use is slung on the back.
// The spirit's mind eye does not sit in the head: it floats beside the frame like a little fairy and flies over the
// targeted spirit (api.fairy, a world-space group the caller adds to the scene).
// Everything here is visual: it reads the waiter's sim state (src/sim/waiter.js) and animates procedurally.
// Legs follow the player's own spirit (Moss 2026-12-19: "keep leg style when using waiter avatar but still add the
// arms"): two legs use the frame's own running legs; four legs, a scuttler's six, a cobra tail, a wheel or jelly
// tentacles are the spirit's own (art/ink.js InkBody.legs) scaled to the hub's height and driven by the run; a floating
// spirit floats, arms and all. Climbing and swimming always use the frame's legs (their poses are made for them).
// On a vine patch (s.cling, sim/climb.js) it faces the wall and climbs hand over hand, feet pushing below; pulling over
// the lip (s.climb) its hands are on the top. In the creek (s.swim, sim/swim.js) it wades, dog-paddles with its head up,
// or swims a front crawl lying along the surface, arms wheeling over and legs fluttering; ripples ring it at the surface.
//
//   const w = makeWaiter(opts, CONTENT.avatars.waiter);  scene.add(w.root, w.fairy);
//   each frame: w.update(view, dt, t, camera, events, { soft, lock })   // soft / lock: { x, y, z } of those targets or null
//   w.eye(out) -> world position of the eyes (the first-person camera);  w.setFirstPerson(on)
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS, InkBody, restLift } from './ink.js';
import { halo, makeBottle } from './assets.js';
import { bombThrow } from '../sim/waiter.js';
import { DRINKS, WHITE } from '../content/drinks.js';

// the brew a Waiter carries (sim/waiter-kit.js: null = white, else a drink index) -> { id, color }
export const potionOf = i => (i != null && DRINKS[i]) || WHITE;

export const WAITER_DEFAULTS = {
  leg: 0.31,        // thigh and shin length (the hub stands about 2 x leg high, knees a little bent)
  arm: 0.29,        // upper arm and forearm length
  stance: 0.07,     // hips: half the width
  head: 0.38,       // spirit height on top of the hub
  eyeUp: 0.26,      // eyes above the hub
  tank: 0.075,      // backpack tank radius
  tankLen: 0.36,    // tank length (it lies across the back)
  handle: 0.6,      // mace handle length
  orb: 0.24,        // mace orb radius (Moss 2026-12-16 twice the first one; 2026-12-17 bigger again)
  bow: 0.23,        // bow half height
  stride: 1,        // stride length (longer = slower, longer steps; Moss 2026-12-16 asked for a longer, smoother run)
  bob: 1,           // body rise and fall with the steps
  lean: 1,          // lean into speed and turns
  swing: 1,         // arm and mace swing while running
  color: 0xfff1cc,  // frame lines
  metal: 0x9ab4bc,  // tank, bow and handle
  brew: 0xffffff,   // white brew
  spirit: { color: 0x9ff5e6 },
};
// [min, max, step, label, group]
export const WAITER_RANGES = {
  leg: [0.2, 0.45, 0.01, 'Leg bones', 'Body'], arm: [0.2, 0.4, 0.01, 'Arm bones', 'Body'], stance: [0.03, 0.14, 0.005, 'Stance', 'Body'],
  head: [0.3, 0.8, 0.01, 'Spirit size', 'Body'], tank: [0.04, 0.12, 0.005, 'Tank size', 'Body'], tankLen: [0.2, 0.5, 0.01, 'Tank length', 'Body'],
  handle: [0.4, 0.9, 0.01, 'Mace handle', 'Gear'], orb: [0.05, 0.3, 0.005, 'Mace orb', 'Gear'], bow: [0.15, 0.32, 0.01, 'Bow size', 'Gear'],
  stride: [0.4, 1.2, 0.01, 'Stride', 'Motion'], bob: [0, 2, 0.05, 'Bob', 'Motion'], lean: [0, 2, 0.05, 'Lean', 'Motion'], swing: [0, 2, 0.05, 'Arm swing', 'Motion'],
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const frac = x => x - Math.floor(x);
const TAU = Math.PI * 2;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// two-bone IK from a toward t, bending toward `hint`; writes the middle joint and the reached end
const _d = new THREE.Vector3(), _p = new THREE.Vector3();
function ik(a, t, l1, l2, hint, mid, end) {
  _d.subVectors(t, a); let dist = _d.length(); const dir = _d.divideScalar(dist || 1);
  dist = clamp(dist, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _p.copy(hint).addScaledVector(dir, -hint.dot(dir)); if (_p.lengthSq() < 1e-8) _p.set(0, 1, 0); _p.normalize();
  mid.copy(a).addScaledVector(dir, x).addScaledVector(_p, h);
  end.copy(a).addScaledVector(dir, dist);
}

function lineBuf(cap) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage));
  const obj = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true })); obj.frustumCulled = false;
  let n = 0;
  return { obj, begin() { n = 0; }, v(p, c) { if (n >= cap) return; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 3] = c.r; C[n * 3 + 1] = c.g; C[n * 3 + 2] = c.b; n++; },
    seg(a, b, c, c2 = c) { this.v(a, c); this.v(b, c2); }, end() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, n); }, get n() { return n; } };
}

// mace poses: grip position (upper-body space, from the hub) and handle direction as yaw a (0 forward, + toward the
// frame's left) and elevation e (up +; past PI/2 points back over the head)
const CARRY = { g: [-0.07, 0.09, 0.23], a: -1.65, e: 1.0 };
const SWINGS = [
  // right-to-left sweep
  { wind: { g: [-0.17, 0.11, 0.04], a: -2.35, e: 0.3 }, from: -2.1, to: 1.75, e0: 0.12, e1: -0.05 },
  // left-to-right sweep
  { wind: { g: [0.17, 0.12, 0.04], a: 2.35, e: 0.35 }, from: 2.1, to: -1.75, e0: 0.15, e1: -0.05 },
  // overhead slam
  { wind: { g: [0, 0.36, 0.0], a: 0, e: 2.3 }, slam: true },
];

export function makeWaiter(opts = {}, move = null) {
  const o = { ...WAITER_DEFAULTS, ...opts, spirit: { ...WAITER_DEFAULTS.spirit, ...(opts.spirit || {}) } };
  const root = new THREE.Group(); root.name = 'waiter';
  const K = o.scale ?? move?.scale ?? 1; root.scale.setScalar(K);   // body size (AVATARS.waiter.scale); the mind eye shrinks with it
  const pivot = new THREE.Group(), inner = new THREE.Group(); root.add(pivot); pivot.add(inner);
  const lines = lineBuf(1100), shadow = lineBuf(64);
  shadow.obj.material.opacity = 0.6;
  inner.add(lines.obj); root.add(shadow.obj);
  // the mace orb: a low-poly glass ball of white brew, glowing a little more on a hit
  const orb = new THREE.Group();
  const orbGeo = new THREE.IcosahedronGeometry(1, 0);
  const orbLines = new THREE.LineSegments(new THREE.EdgesGeometry(orbGeo), new THREE.LineBasicMaterial({ color: o.metal }));
  const orbFill = new THREE.Mesh(new THREE.IcosahedronGeometry(0.78, 0), new THREE.MeshBasicMaterial({ color: o.brew, transparent: true, opacity: 0.85 }));
  const orbGlow = halo(o.brew, 3.5, 0.25);
  orb.add(orbFill, orbLines, orbGlow); inner.add(orb);
  // the nocked arrow's tip: a little brew bottle (Moss 2026-12-16 twice the first size; 2026-12-17 bigger again)
  let tip = makeBottle('white'); tip.scale.setScalar(0.3); inner.add(tip);
  // the bomb held overhead: a big brew bottle (the same size as one in flight, game/waiter-play.js BOMB_SIZE)
  let bombM = makeBottle('white'); bombM.scale.setScalar(0.34 / K); bombM.visible = false; inner.add(bombM);
  // the brew it carries (sim/waiter-kit.js): the orb, the arrow tip, the bomb and the tank take its colour
  let brewKind = 'white';
  const setBrew = i => {
    const d = potionOf(i); if (d.id === brewKind) return; brewKind = d.id;
    o.brew = d.color; col.brew.set(d.color); orbFill.material.color.set(d.color); orbGlow.material.color?.set?.(d.color);
    const swap = (old, sc) => { const m = makeBottle(d.id); m.scale.setScalar(sc); m.visible = old.visible; inner.remove(old); old.traverse(x => { x.geometry?.dispose?.(); }); inner.add(m); return m; };
    tip = swap(tip, 0.3); bombM = swap(bombM, 0.34 / K);
  };
  // the spirit rides on the hub (its mind eye is the fairy, not drawn in the head)
  const headMount = new THREE.Group(), headOff = new THREE.Group(); inner.add(headMount); headMount.add(headOff);
  let ink = null, inkTop = 0.5;
  const buildHead = () => {
    if (ink) headOff.remove(ink.root);
    ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true, eye: false });
    headOff.add(ink.root); inkTop = Math.max(0.2, ink.body.F.tip?.[1] || 0.5);
  };
  buildHead();
  // the spirit's own way of getting about under the hub: null = the frame's two running legs (also for climbing and
  // swimming), 'float' = no legs, else an InkBody that only draws legs, its hips held at the hub's height
  let legStyle = null, legBody = null, legK = 1;
  const buildLegs = () => {
    const sp = o.spirit || {}, mv = sp.legs === false ? 'float' : sp.move || 'legs';
    legStyle = mv === 'legs' ? null : mv; legBody = null;
    if (legStyle && legStyle !== 'float') {
      const lo = { ...INK_DEFAULTS, ...sp, legs: true, mounted: false };
      legBody = new InkBody(lo); legBody.ground = true; legBody.y = 0; legBody.t = 0; legBody.dist = 0;
      // its own legs at their own proportions, scaled so the hips meet the hub (within reason)
      legK = clamp(o.leg * 1.86 / Math.max(0.12, restLift(lo)), 0.8, 1.8);
      Object.defineProperty(legBody, 'lift', { configurable: true, get() { return legBody.liftNow ?? restLift(lo); } });
    }
  };
  buildLegs();
  // the fairy: the spirit's mind eye, a little white orb with a glow, a short trail and a tether when locked
  const fairy = new THREE.Group(); fairy.name = 'waiter-fairy';
  const fOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.03, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const fGlow = halo(0xffffff, 0.32, 0.55), fx = lineBuf(320);
  fx.obj.material.blending = THREE.AdditiveBlending; fx.obj.material.depthWrite = false;
  fairy.add(fOrb, fGlow, fx.obj);

  const col = { frame: new THREE.Color(), metal: new THREE.Color(), brew: new THREE.Color(), dim: new THREE.Color(), string: new THREE.Color(), shadow: new THREE.Color(0x3a4a52), tmp: new THREE.Color(), mark: new THREE.Color(), spirit: new THREE.Color(), legs: new THREE.Color() };
  const setColors = () => { col.frame.set(o.color); col.metal.set(o.metal); col.brew.set(o.brew); col.dim.copy(col.frame).multiplyScalar(0.6); col.string.copy(col.metal).multiplyScalar(0.7); col.spirit.set(o.spirit.color);
    col.legs.set(o.spirit.legColor != null && o.spirit.legColor >= 0 ? o.spirit.legColor : o.color); };   // legs (the frame's two or the spirit's own): its leg colour, else the frame's
  setColors();

  const A = { pack: [], packKey: "", ferry: null, ferryKey: '', ferryC: [], phase: 0, spd: 0, run: 0, air: 0, sq: 0, sqv: 0, lean: 0, roll: 0, bank: 0, flip: -1, flipDir: 1, rollAng: 0, bowK: 0, bombK: 0, lob: -1, hitFlash: 0, loose: -1, prevPhase: 'idle',
    fairy: new THREE.Vector3(), fairyV: new THREE.Vector3(), fairyInit: false, fTrail: [], orbTrail: [], fp: false, mark: 0,
    clK: 0, clPh: 0, lipY: 0, swK: 0, crK: 0, swPh: 0, wetK: 0 };
  const V = () => new THREE.Vector3();
  const hub = V(), hipL = V(), hipR = V(), foot = V(), knee = V(), end = V(), sh = V(), elbow = V(), hand1 = V(), hand2 = V(), G = V(), D = V(), head = V(),
    tmp = V(), tmp2 = V(), F = V(), Rt = V(), U = V(), Ub = V(), P = V(), N = V(), T1 = V(), T2 = V(), E = V(), q1 = V(), q2 = V(), wv = V();
  const qLean = new THREE.Quaternion(), qPivot = new THREE.Quaternion(), eul = new THREE.Euler(), axis = V();
  const KNEE = new THREE.Vector3(0, 0, 1), ELB_L = new THREE.Vector3(0.6, -0.4, -0.5), ELB_R = new THREE.Vector3(-0.6, -0.4, -0.5);
  const up = (out, x, y, z) => out.set(x, y, z).applyQuaternion(qLean).add(hub);       // upper-body space -> root space
  const dirOf = (out, a, e) => out.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)).applyQuaternion(qLean);

  // mace grip + handle direction for the current swing (n, u in 0..1 of the whole swing) or the carry pose
  function macePose(sw, cfg, outG, outD, run, t) {
    let g = CARRY.g, a = CARRY.a, e = CARRY.e;
    const bob = Math.sin(A.phase * TAU * 2) * 0.012 * run * o.swing;
    if (sw && sw.n >= 0 && cfg) {
      const S = SWINGS[Math.min(sw.n, SWINGS.length - 1)], k = sw.n === cfg.combo - 1 ? cfg.slam : 1;
      const wu = cfg.windup * k, ac = cfg.active * (sw.n === cfg.combo - 1 ? 1.25 : 1), rc = cfg.recover * k, tt = sw.t;
      if (tt < wu) { const u = smooth(0, 1, tt / wu); g = mix3(CARRY.g, S.wind.g, u); a = lerp(CARRY.a, S.wind.a, u); e = lerp(CARRY.e, S.wind.e, u); }
      else if (tt < wu + ac) {
        const u = Math.pow((tt - wu) / ac, 0.8);
        if (S.slam) { e = lerp(S.wind.e, -0.85, u * u); a = 0; g = [0, lerp(0.36, 0.02, u), lerp(0, 0.24, u)]; }
        else { a = lerp(S.from, S.to, u); e = lerp(S.e0, S.e1, u); const r = 0.17; g = [Math.sin(a) * r, 0.1, Math.cos(a) * r * 0.9]; }
      } else {
        const u = smooth(0, 1, (tt - wu - ac) / rc);
        const endP = S.slam ? { g: [0, 0.02, 0.24], a: 0, e: -0.85 } : { g: [Math.sin(S.to) * 0.17, 0.1, Math.cos(S.to) * 0.15], a: S.to, e: S.e1 };
        g = mix3(endP.g, CARRY.g, u); a = lerp(endP.a, CARRY.a, u); e = lerp(endP.e, CARRY.e, u);
      }
    }
    up(outG, g[0], g[1] + bob, g[2]); dirOf(outD, a, e);
  }
  const mix3 = (p, q, u) => [lerp(p[0], q[0], u), lerp(p[1], q[1], u), lerp(p[2], q[2], u)];

  // white sparks and rings drawn by the fairy buffer
  const drawTri = (c, r, y, rot, color, k) => {
    for (let i = 0; i < 3; i++) {
      const a = rot + i * TAU / 3, cx = c.x + Math.sin(a) * r, cz = c.z + Math.cos(a) * r;
      // a small downward-pointing triangle tick around the target
      q1.set(cx + Math.sin(a + 1.57) * 0.05 * k, y + 0.07 * k, cz + Math.cos(a + 1.57) * 0.05 * k);
      q2.set(cx - Math.sin(a + 1.57) * 0.05 * k, y + 0.07 * k, cz - Math.cos(a + 1.57) * 0.05 * k);
      tmp.set(cx, y, cz);
      fx.seg(q1, q2, color); fx.seg(q2, tmp, color); fx.seg(tmp, q1, color);
    }
  };

  // ---- climbing: hands go up the vines in turn (each holds while the body rises past it, then reaches up again), feet
  // push below; pulling over the lip, both hands are on the top. In root space (body units), the wall just ahead.
  const WALL = 0.27;
  function climbHand(i, out) {
    const q = frac(A.clPh + i * 0.5), side = i === 0 ? 1 : -1, span = 0.34, top = hub.y + 0.5;
    const y = q < 0.5 ? top - span * (q / 0.5) : top - span + span * smooth(0, 1, (q - 0.5) / 0.5);
    out.set(side * 0.1, y, WALL - (q >= 0.5 ? 0.06 * Math.sin(Math.PI * (q - 0.5) / 0.5) : 0));
    return mantling ? out.set(side * 0.12, A.lipY + 0.02, WALL + 0.06) : out;
  }
  function climbFoot(i, side, out) {
    const q = frac(A.clPh + i * 0.5 + 0.25), span = 0.3, top = hub.y - 0.3;
    const y = q < 0.5 ? top - span * (q / 0.5) : top - span + span * smooth(0, 1, (q - 0.5) / 0.5);
    out.set(side * o.stance * 1.4, Math.max(0, y), WALL - 0.04 - (q >= 0.5 ? 0.07 * Math.sin(Math.PI * (q - 0.5) / 0.5) : 0));
    return mantling ? out.set(side * o.stance * 1.2, hub.y - 0.22, WALL - 0.08) : out;
  }
  let mantling = false;
  // ---- swimming: the crawl wheels each arm over in turn (a reach ahead, a pull down and back under the body) with the
  // legs fluttering behind; the paddle churns small circles in front with the head held up and the legs cycling below.
  // Hands in upper-body space (they lean with the body), feet in root space.
  function swimHand(i, out) {
    const side = i === 0 ? 1 : -1, th = (A.swPh + i * 0.5) * TAU;
    const cx = side * 0.13, cy = 0.1 + 0.32 * Math.cos(th), cz = 0.02 + 0.34 * Math.sin(th);   // crawl: a wheel along the body
    const px = side * (0.12 + 0.03 * Math.cos(th * 2)), py = -0.06 + 0.07 * Math.sin(th * 2), pz = 0.24 + 0.08 * Math.cos(th * 2);   // paddle
    const k = A.crK;
    return up(out, lerp(px, cx, k), lerp(py, cy, k), lerp(pz, cz, k));
  }
  function swimFoot(i, side, out) {
    const f = Math.sin((A.swPh * 3 + i * 0.5) * TAU), b = (A.swPh * 2 + i * 0.5) * TAU, k = A.crK;
    // crawl: trailing out behind along the surface; paddle: cycling under the body
    return out.set(side * o.stance * lerp(1.2, 1.1, k), lerp(hub.y - 0.46 + 0.07 * Math.sin(b), hub.y - 0.16 + 0.05 * f, k), lerp(0.05 + 0.08 * Math.cos(b), -0.6, k));
  }
  // ripples at the surface (shadow buffer, root space): two wobbling rings, and a wake behind when it moves
  function ripples(y, t, sp) {
    const c = col.tmp.copy(col.frame).multiplyScalar(0.55);
    for (const [r0, ph] of [[0.3, 0], [0.48, 1.7]]) {
      const rr = r0 + 0.04 * Math.sin(t * 2.2 + ph); let p0 = null;
      for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, w = 1 + 0.06 * Math.sin(a * 3 + t * 3 + ph); const p = q1.set(Math.sin(a) * rr * w, y, Math.cos(a) * rr * w * 1.15); if (p0) shadow.seg(p0, p, c); p0 = (p0 || V()).copy(p); }
    }
    if (sp > 0.4) {   // a V of wake behind, longer the faster it goes
      const L = Math.min(1.6, 0.4 + sp * 0.25), spread = 0.45;
      for (const sd of [1, -1]) shadow.seg(q1.set(sd * 0.12, y, -0.15), q2.set(sd * L * spread, y, -0.15 - L), c);
    }
  }

  function update(s, dt, t, camera = null, events = [], world = {}) {
    dt = Math.min(dt, 0.1);
    const cfg = move || {}, M = cfg.mace, ks = cfg.speedScale ?? 1, top = (cfg.maxSpeed || 5) * ks;
    const sp = Math.hypot(s.vx, s.vy * 0, s.vz), run = clamp(sp / top, 0, 1);
    for (const e of events) {
      if (e.type === 'jump') { A.sqv += 2.6; if (e.n > 0 && s.mode !== 'bow') { A.flip = 0; } if (ink) ink.body.sv += 3; }
      if (e.type === 'land') { A.sqv -= Math.min(4, e.impact * 0.3); if (ink) ink.body.sv -= Math.min(5, e.impact * 0.35); A.flip = -1; }
      if (e.type === 'hit' && e.by === 'mace') A.hitFlash = 1;
      if (e.type === 'loose') A.loose = 0;
      if (e.type === 'lob') A.lob = 0;
      if (e.type === 'squirt') A.sqz = 1;
      if (e.type === 'swing' && ink) ink.body.sv += e.slam ? 2 : 1;
    }
    A.hitFlash = Math.max(0, A.hitFlash - dt * 3); A.sqz = Math.max(0, (A.sqz || 0) - dt * 6);
    setBrew(s.potion ?? null);
    const squeezer = s.gear === 'squeezer';
    if (A.loose >= 0) A.loose += dt;
    if (A.lob >= 0) { A.lob += dt; if (A.lob > 0.35) A.lob = -1; }
    const BB = s.bomb || { phase: 'none', t: 0, charge: 0 }, holding = BB.phase !== 'none';
    A.bombK += ((holding || A.lob >= 0 ? 1 : 0) - A.bombK) * damp(holding ? 18 : 10, dt);
    // local velocity (x left, z forward) for the step direction and the lean
    const ch = Math.cos(s.heading), shh = Math.sin(s.heading);
    const lx = s.vx * ch - s.vz * shh, lz = s.vx * shh + s.vz * ch;
    A.run += (run - A.run) * damp(8, dt);
    A.air += ((s.ground ? 0 : 1) - A.air) * damp(s.ground ? 20 : 12, dt);
    A.sqv += (-90 * A.sq - 2 * Math.sqrt(90) * 0.5 * A.sqv) * dt; A.sq += A.sqv * dt; A.sq = clamp(A.sq, -0.3, 0.25);
    A.bowK += ((s.mode === 'bow' ? 1 : 0) - A.bowK) * damp(14, dt);
    // climbing (on the vines, or pulling over the lip) and swimming (floating in deep water) blend in their own poses
    const climbing = !!(s.cling || s.climb), swimming = s.swim === 'paddle' || s.swim === 'crawl';
    A.clK += ((climbing ? 1 : 0) - A.clK) * damp(climbing ? 16 : 9, dt);
    if (s.cling) A.clPh = s.cling.ph || 0;
    if (s.climb) A.lipY = (s.climb.y1 - s.y) / K;
    mantling = !!s.climb;
    A.swK += ((swimming ? 1 : 0) - A.swK) * damp(8, dt);
    A.crK += ((s.swim === 'crawl' ? 1 : 0) - A.crK) * damp(5, dt);
    A.wetK += ((s.swim ? 1 : 0) - A.wetK) * damp(6, dt);
    if (swimming) A.swPh = frac(A.swPh + dt * lerp(0.9 + sp * 0.35, 0.55 + sp * 0.1, A.crK));
    // steps: the stride grows with speed (a run bounds along in long strides with a moment in the air between them) and
    // follows a smoothed speed, so a change of pace never snaps the feet. In body lengths: a small frame takes quicker steps.
    A.spd += (sp - A.spd) * damp(9, dt);
    const spB = A.spd / K, strideLen = o.stride * (0.55 + 0.16 * spB), freq = spB / strideLen;
    if (s.ground && s.roll <= 0) A.phase = frac(A.phase + Math.max(freq, Math.abs(s.yawRate || 0) * 0.15) * dt);
    const moving = smooth(0.05, 0.5, sp);
    // lean: forward with speed and acceleration, sideways into turns
    const leanF = clamp((lz / top) * 0.22 + clamp((s.accel || 0) * 0.004, -0.08, 0.1), -0.25, 0.3) * o.lean * (1 - A.bowK * 0.8);
    const leanS = clamp(-(s.yawRate || 0) * run * 0.05, -0.25, 0.25) * o.lean - (lx / top) * 0.15 * o.lean;
    const leanW = lerp(lerp(leanF, 0.22, A.swK), 1.05, A.swK * A.crK);
    const leanC = lerp(leanW, s.climb ? 0.4 : 0.12, A.clK);
    A.lean += (leanC - A.lean) * damp(10, dt); A.bank += (lerp(leanS, leanS * 0.3, Math.max(A.clK, A.swK)) - A.bank) * damp(10, dt);

    root.position.set(s.x, s.y, s.z); root.rotation.y = s.heading;
    // ---- pivot: front flip on an air jump, a tucked roll for a roll dash (about the waist)
    const hubRest = o.leg * 1.86;
    let tuck = 0, rot = 0; axis.set(1, 0, 0);
    if (s.roll > 0 || (s.rollT > 0 && s.roll > 0)) {
      const total = (cfg.roll?.time || 0.42), u = clamp((s.rollT || 0) / total, 0, 1);
      if (s.rollAir) { tuck = 0.5 * Math.sin(Math.PI * u); rot = 0; }
      else { tuck = Math.sin(Math.PI * Math.min(1, u * 1.15)); rot = TAU * smooth(0.02, 0.92, u); }
      // roll about the axis across the roll direction, in root space
      const rlx = s.rollX * ch - s.rollZ * shh, rlz = s.rollX * shh + s.rollZ * ch;
      axis.set(rlz, 0, -rlx).normalize();
    } else if (A.flip >= 0) {
      A.flip += dt; const u = clamp(A.flip / 0.5, 0, 1); rot = TAU * smooth(0, 1, u); tuck = Math.sin(Math.PI * u); if (u >= 1) A.flip = -1;
    }
    const pivY = hubRest * 0.75;
    pivot.position.set(0, pivY, 0); inner.position.set(0, -pivY, 0); qPivot.setFromAxisAngle(axis, rot); pivot.quaternion.copy(qPivot);
    // ---- hub height: bob on the steps, squash on landing, crouch when tucked
    // a smooth wave twice per stride: lowest as each foot passes under the hub, highest in the float between steps; the
    // run sits a little lower (knees bent) and floats a little more; the hips sway gently over the standing foot
    const duty = lerp(0.62, 0.3, A.run), bobA = 0.03 * (1 + 0.5 * A.run) * o.bob * moving * (1 - A.air);
    const wave = 0.5 + 0.5 * Math.cos(TAU * 2 * (A.phase - duty / 2));
    const hubY = hubRest * (1 - 0.07 * A.run * moving) - bobA * wave + A.sq * 0.4 - tuck * hubRest * 0.35 - A.air * 0.02;
    hub.set(-lx * 0.004 + Math.cos(TAU * (A.phase - duty / 2)) * o.stance * 0.18 * moving * (1 - A.air), hubY, lz * 0.01);
    if (A.clK > 0.001) hub.set(lerp(hub.x, 0, A.clK), lerp(hub.y, hubRest * 0.95, A.clK), lerp(hub.z, -0.04, A.clK));
    if (A.swK > 0.001) hub.y = lerp(hub.y, hubRest + Math.sin(A.swPh * TAU * 2) * 0.012, A.swK);
    eul.set(A.lean, 0, A.bank, 'YXZ'); qLean.setFromEuler(eul);

    lines.begin();
    const c = col.frame;
    // ---- legs: hips at the hub, two bones each, knees forward; the steps follow the local velocity (so strafing steps
    // sideways); tucked in the air and in rolls
    // the planted foot sweeps back as far as the body travels while it stands (so it never slides), as far as the leg reaches
    const vl = Math.hypot(lx, lz), sdx = vl > 0.05 ? lx / vl : 0, sdz = vl > 0.05 ? lz / vl : 1;
    const reach = 2 * Math.sqrt(Math.max(0, (o.leg * 2 * 0.99) ** 2 - (hub.y - 0.02) ** 2));
    const sweep = moving * Math.min(duty * strideLen, reach) * (1 - A.air), lift = (0.07 + 0.1 * A.run) * moving;
    const ownLegs = legStyle && A.clK < 0.5 && A.swK < 0.5;
    if (ownLegs && legBody) {
      // the spirit's own legs: hips at the hub, stepping with the frame's stride, in the spirit's proportions (legK)
      const L = legBody, dPh = frac(A.phase - (A.lastPh ?? A.phase)); A.lastPh = A.phase;
      L.walk = moving; L.phase += dPh * TAU; L.ground = A.air < 0.5; L.vy = s.vy || 0; L.y = 0; L.t = t;
      L.dist += sp / K / legK * dt; L.lx = clamp(lx / K / legK, -1.5, 1.5); L.lz = clamp(lz / K / legK, -1.5, 1.5); L.liftNow = Math.max(0.05, hub.y / legK);
      L.legs((a, b) => { knee.set(a[0] * legK + hub.x, a[1] * legK, a[2] * legK + hub.z); end.set(b[0] * legK + hub.x, b[1] * legK, b[2] * legK + hub.z); lines.seg(knee, end, col.legs); });
    } else if (!ownLegs) A.lastPh = A.phase;
    if (!ownLegs) for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1, hip = i === 0 ? hipL : hipR, p = frac(A.phase + i * 0.5);
      hip.set(hub.x + side * o.stance, hub.y, hub.z);
      let fx2 = side * o.stance * 1.05, fy = -s.y * 0, fz = 0, along = 0;
      if (p < duty) along = 0.5 - p / duty;
      else {
        // the swing: leaves the ground at the planted speed and eases forward (no stop at either end), the heel kicking up
        // behind early in a run, then reaching out to land
        const u = (p - duty) / (1 - duty), mv = -0.35 * (1 - duty) / duty, e = u * u * (3 - 2 * u) + mv * (u * (1 - u) * (1 - u) - u * u * (1 - u));
        along = e - 0.5; fy += lift * Math.sin(Math.PI * Math.pow(u, lerp(1, 0.7, A.run)));
      }
      fx2 += sdx * sweep * along; fz += sdz * sweep * along;
      // air: knees come up on the way up and reach down to land; tucked tight in a flip or roll
      const airY = lerp(hub.y - 0.32 - (i ? 0.04 : 0.1), hub.y - o.leg * 1.6, s.vy < 0 ? 0.7 : 0);
      foot.set(fx2, lerp(fy, airY, A.air), lerp(fz, (i ? -0.06 : 0.1), A.air));
      if (tuck > 0) foot.lerp(tmp.set(side * o.stance, hub.y - o.leg * 0.55, 0.12), tuck);
      foot.y = Math.max(foot.y, 0);
      if (A.swK > 0.001) foot.lerp(swimFoot(i, side, tmp), A.swK);
      if (A.clK > 0.001) foot.lerp(climbFoot(i, side, tmp), A.clK);
      ik(hip, foot, o.leg, o.leg * 1.02, KNEE, knee, end);
      lines.seg(hip, knee, col.legs); lines.seg(knee, end, col.legs);
    }
    if (!ownLegs) lines.seg(hipL, hipR, col.legs);

    // ---- gear: mace and bow, in hand or slung on the back. bowK blends the arms between the two
    macePose(s.swing, M, G, D, A.run, t);
    // the bulb squeezer (Moss 2026-12-17, a test idea): a rubber bulb of brew held in both hands at the chest, its nozzle
    // pointing ahead a little up; it jerks back a touch on each squirt
    if (squeezer) { up(G, 0, 0.1 + Math.sin(A.phase * TAU * 2) * 0.01 * A.run, 0.2 - A.sqz * 0.03); dirOf(D, 0, 0.15); }
    const handleL = o.handle, bk = A.bowK;
    // bow frame: aim direction in root space
    const aY = angDiff(s.heading, s.aimYaw ?? s.heading), aP = s.aimPitch ?? 0;
    F.set(Math.sin(aY) * Math.cos(aP), Math.sin(aP), Math.cos(aY) * Math.cos(aP));
    Rt.set(-Math.cos(aY), 0, Math.sin(aY)); U.crossVectors(Rt, F).normalize();
    // the bow is held out to the left and canted, top limb out, so the reticle stays clear (as in first-person shooters);
    // the arrow runs from the string at the cheek to the grip
    const cant = 0.38; Ub.copy(U).multiplyScalar(Math.cos(cant)).addScaledVector(Rt, -Math.sin(cant));
    E.set(hub.x, hub.y + o.eyeUp, hub.z + 0.03);
    const B = s.bow || { phase: 'idle', draw: 0, t: 0 }, bcfg = cfg.bow || { nock: 0.42, steady: 0.75, decay: 1.8, spreadMin: 0.004, spreadLoose: 0.07 };
    // tremble once the hold starts losing accuracy
    const shake = B.phase === 'draw' && B.draw >= 1 ? smooth(bcfg.steady, bcfg.steady + bcfg.decay, B.hold || 0) : 0;
    const tr = shake * 0.012;
    tmp2.set(Math.sin(t * 23) + Math.sin(t * 37 + 1) * 0.5, Math.sin(t * 29 + 2) + Math.sin(t * 41) * 0.5, 0).multiplyScalar(tr);
    const draw = B.phase === 'draw' ? B.draw : 0, bend = 0.06 + draw * 0.035;
    P.copy(E).addScaledVector(F, 0.42).addScaledVector(Rt, -0.075).addScaledVector(U, -0.07).add(tmp2);
    T1.copy(P).addScaledVector(Ub, o.bow).addScaledVector(F, -bend); T2.copy(P).addScaledVector(Ub, -o.bow).addScaledVector(F, -bend);
    // string nock point: braced, drawn back to the cheek, or snapping back after a shot
    const restN = q1.lerpVectors(T1, T2, 0.5);
    // full draw: at the cheek, just under and right of the eye
    const fullN = tmp.copy(E).addScaledVector(F, 0.06).addScaledVector(U, -0.05).addScaledVector(Rt, 0.012);
    N.lerpVectors(restN, fullN, draw * draw * (3 - 2 * draw));
    if (A.loose >= 0 && A.loose < 0.5) N.addScaledVector(F, 0.025 * Math.sin(A.loose * 55) * Math.exp(-A.loose * 11));
    N.add(tmp2);
    // right hand: on the string while drawing; reaching back to the quiver to reload; following through after a shot
    const quiver = up(q2, -o.tankLen * 0.5 - 0.02, 0.33, -0.2);
    let arrowVis = false, arrowFrom = null;
    hand2.copy(N);
    if (B.phase === 'nock') {
      const u = clamp((B.t || 0) / bcfg.nock, 0, 1);
      if (u < 0.45) hand2.lerpVectors(restN, quiver, smooth(0, 1, u / 0.45));
      else if (u < 0.85) { hand2.lerpVectors(quiver, restN, smooth(0, 1, (u - 0.45) / 0.4)); arrowVis = true; arrowFrom = 'hand'; }
      else { hand2.copy(restN); arrowVis = true; }
    } else if (B.phase === 'loose' || (A.loose >= 0 && A.loose < 0.3 && B.phase !== 'draw')) {
      const u = clamp(A.loose / 0.25, 0, 1);
      hand2.copy(E).addScaledVector(F, 0.04).addScaledVector(Rt, 0.05 + 0.1 * u).addScaledVector(U, -0.02 - 0.05 * u);
    } else if (B.phase === 'ready' || B.phase === 'draw') arrowVis = true;
    if (B.phase === 'draw' && draw > 0) hand2.copy(N);
    else if (B.phase === 'ready') hand2.copy(restN);
    // hands for the bow pose
    const bowHand1 = P, bowHand2 = hand2;
    // hands for the mace pose (lower hand at the grip, upper hand a little up the handle)
    hand1.copy(G); tmp.copy(G).addScaledVector(D, 0.13);
    const mh1 = q1.clone(), mh2 = tmp.clone();
    mh1.copy(G);
    if (squeezer) { const side = V().set(1, 0, 0).applyQuaternion(qLean).multiplyScalar(o.orb * 0.55 * (1 - A.sqz * 0.25)); mh1.copy(G).add(side); mh2.copy(G).sub(side); }
    // blend
    hand1.lerpVectors(mh1, bowHand1, bk); const h2 = V().lerpVectors(mh2, bowHand2, bk);
    // the bomb: lifted from the chest to overhead, drawn back as it charges, flung forward on the throw
    const BC = V(), bH = cfg.bomb?.height ?? 1.25, bch = BB.charge || 0;
    if (A.lob >= 0) { const u = smooth(0, 1, A.lob / 0.2); BC.set(0, lerp(bH, hub.y + 0.32, u), lerp(0.02, 0.34, u)); }
    else if (BB.phase === 'lift') { const u = smooth(0, 1, (BB.t || 0) / (cfg.bomb?.lift || 0.22)); BC.set(0, lerp(hub.y + 0.15, bH, u), lerp(0.14, 0.02, u)); }
    else BC.set(0, bH - bch * 0.03 + Math.sin(t * 9) * 0.006 * bch, 0.02 - bch * 0.12);
    if (A.bombK > 0.01) {
      const k = smooth(0, 1, A.bombK);
      hand1.lerp(tmp.set(BC.x + 0.085, BC.y - 0.07, BC.z), k); h2.lerp(tmp.set(BC.x - 0.085, BC.y - 0.07, BC.z), k);
    }
    if (A.swK > 0.001) { hand1.lerp(swimHand(0, tmp), A.swK); h2.lerp(swimHand(1, tmp), A.swK); }
    if (A.clK > 0.001) { hand1.lerp(climbHand(0, tmp), A.clK); h2.lerp(climbHand(1, tmp), A.clK); }
    bombM.visible = holding && A.lob < 0; if (bombM.visible) { bombM.position.set(BC.x, BC.y - 0.21, BC.z); bombM.rotation.set(-bch * 0.3, 0, 0); }
    // arms: both sprout from the hub, elbows out and down
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? 1 : -1, hd = i === 0 ? hand1 : h2;
      sh.set(hub.x + side * o.stance * 0.6, hub.y + 0.015, hub.z + 0.02);
      // in the bow pose the left hand (+x) holds the bow and the right (-x) draws; in the mace pose the right hand is low
      ik(sh, hd, o.arm, o.arm, i === 0 ? ELB_L : ELB_R, elbow, end);
      lines.seg(sh, elbow, c); lines.seg(elbow, end, c);
    }

    // ---- the mace: in hand, or slung on the back while the bow is out
    const backMaceG = up(V(), 0.13, 0.02, -0.22), backMaceD = dirOf(V(), -2.6, 1.1);
    const sling = smooth(0.3, 0.7, Math.max(bk, A.bombK, A.clK, A.swK));   // slung on the back while the bow or a bomb is in hand, climbing or swimming
    const mG = V().lerpVectors(G, backMaceG, sling), mD = V().copy(D).lerp(backMaceD, sling).normalize();
    if (squeezer) {   // the bulb in the hands, squashed on a squirt, and a short nozzle out of its front
      const bs = o.orb * 0.65; orb.position.copy(mG); orb.scale.set(bs * (1 + A.sqz * 0.3), bs * (1 - A.sqz * 0.15), bs * (1 - A.sqz * 0.35));
      tmp.copy(mG).addScaledVector(mD, bs * 0.85); head.copy(mG).addScaledVector(mD, bs * 0.85 + 0.15);
      lines.seg(tmp, head, col.metal); lines.seg(head, q1.copy(head).addScaledVector(mD, 0.03), col.brew);
    } else {
      tmp.copy(mG).addScaledVector(mD, -0.08); head.copy(mG).addScaledVector(mD, handleL);
      lines.seg(tmp, head, col.metal);
      orb.position.copy(head).addScaledVector(mD, o.orb * 0.9); orb.scale.setScalar(o.orb);
    }
    orbGlow.material.opacity = 0.18 + A.hitFlash * 0.6; orbGlow.scale.setScalar(3.2 + A.hitFlash * 4);
    orb.rotation.set(squeezer ? 0 : t * 0.7, squeezer ? 0 : t * 0.5, 0);
    // orb trail while swinging (world space, fades)
    const swinging = s.swing && s.swing.n >= 0 && M;
    orb.updateMatrixWorld(true);
    const ow = orb.getWorldPosition(V());
    A.orbTrail.unshift({ p: ow, a: swinging ? 1 : 0 }); if (A.orbTrail.length > 10) A.orbTrail.length = 10;

    // ---- the bow: in the left hand, or slung on the back across the tank
    const bowBackC = up(V(), 0, 0.2, -0.27), bowBackU = dirOf(V(), Math.PI / 2, 0.9), bowBackF = dirOf(V(), Math.PI, 0);
    const bk2 = smooth(0.3, 0.7, bk);
    const bC = V().lerpVectors(bowBackC, P, bk2), bU = V().copy(bowBackU).lerp(Ub, bk2).normalize(), bF = V().copy(bowBackF).lerp(F, bk2).normalize();
    const bBend = lerp(0.06, bend, bk2);
    let prev = null;
    for (let i = 0; i <= 8; i++) {
      const u = i / 4 - 1; tmp.copy(bC).addScaledVector(bU, u * o.bow).addScaledVector(bF, -bBend * u * u);
      if (prev) lines.seg(prev, tmp, col.metal); prev = (prev || V()).copy(tmp);
    }
    const t1 = V().copy(bC).addScaledVector(bU, o.bow).addScaledVector(bF, -bBend), t2 = V().copy(bC).addScaledVector(bU, -o.bow).addScaledVector(bF, -bBend);
    const nk = bk2 > 0.5 ? N : V().lerpVectors(t1, t2, 0.5);
    lines.seg(t1, nk, col.string); lines.seg(nk, t2, col.string);
    // the arrow: a single shaft with a white brew bottle tip
    tip.visible = false;
    if (bk2 > 0.5 && arrowVis) {
      const aB = V(), aD = V();
      if (arrowFrom === 'hand') { aB.copy(hand2); aD.copy(F).multiplyScalar(0.6).add(V().copy(U).multiplyScalar(0.8)).normalize(); }
      else { aB.copy(N); aD.subVectors(P, N); if (aD.lengthSq() < 0.01) aD.copy(F); aD.normalize(); }
      const aT = V().copy(aB).addScaledVector(aD, 0.42);
      lines.seg(aB, aT, col.frame);
      // fletch: two tiny ticks at the back
      lines.seg(aB, tmp.copy(aB).addScaledVector(aD, 0.05).addScaledVector(Rt, 0.015), col.dim);
      lines.seg(aB, tmp.copy(aB).addScaledVector(aD, 0.05).addScaledVector(Rt, -0.015), col.dim);
      tip.visible = true; tip.position.copy(aT); tip.quaternion.setFromUnitVectors(tmp.set(0, 1, 0), aD);
    }

    // ---- the tank: a horizontal six-sided cylinder of white brew across the back, a quiver tube on its right end
    const tr2 = o.tank, hl = o.tankLen / 2, cy = 0.2, cz = -0.17, brew = clamp(s.brew ?? 1, 0, 1);
    const ring = (x, out) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52; out.push(up(V(), x, cy + Math.cos(a) * tr2, cz + Math.sin(a) * tr2)); } return out; };
    const rA = ring(hl, []), rB = ring(-hl, []);
    if (!A.fp) {
      for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; lines.seg(rA[i], rA[j], col.metal); lines.seg(rB[i], rB[j], col.metal); lines.seg(rA[i], rB[i], col.metal); }
      // brew level: a chord across the tank at the fill height, sloshing with the motion
      const lvl = -tr2 + 2 * tr2 * brew * 0.92, slosh = clamp(-lx * 0.012, -0.02, 0.02) + Math.sin(t * 3) * 0.004;
      const w2 = Math.sqrt(Math.max(0, tr2 * tr2 - lvl * lvl)) * 0.95;
      for (const sx of [-1, 1]) lines.seg(up(V(), -hl * 0.95, cy + lvl + slosh * sx, cz - w2 * sx * 0), up(V(), hl * 0.95, cy + lvl - slosh * sx, cz - w2 * sx * 0), col.brew);
      lines.seg(up(V(), -hl * 0.95, cy + lvl + slosh, cz - w2), up(V(), -hl * 0.95, cy + lvl + slosh, cz + w2), col.brew);
      lines.seg(up(V(), hl * 0.95, cy + lvl - slosh, cz - w2), up(V(), hl * 0.95, cy + lvl - slosh, cz + w2), col.brew);
      // straps to the hub and a valve on top
      lines.seg(up(V(), hl * 0.6, cy - tr2 * 0.7, cz + tr2 * 0.6), up(V(), o.stance * 0.5, 0.02, 0), col.dim);
      lines.seg(up(V(), -hl * 0.6, cy - tr2 * 0.7, cz + tr2 * 0.6), up(V(), -o.stance * 0.5, 0.02, 0), col.dim);
      lines.seg(up(V(), 0, cy + tr2, cz), up(V(), 0, cy + tr2 + 0.035, cz), col.metal);
      lines.seg(up(V(), -0.02, cy + tr2 + 0.035, cz), up(V(), 0.02, cy + tr2 + 0.035, cz), col.metal);
      // the forage sling under the tank (Moss, 2026-12-16): a net slung between the straps, one little glowing bundle per
      // carried ingredient (api.setPack), filling from the middle out
      const sy = cy - tr2 - 0.012, sag = 0.03 + Math.min(1, A.pack.length / 4) * 0.025;
      for (const dz of [-0.025, 0.025]) { let p0 = null; for (let i = 0; i <= 6; i++) { const u = i / 6, x = -hl * 0.75 + u * hl * 1.5; const p = up(V(), x, sy - Math.sin(u * Math.PI) * sag, cz + dz); if (p0) lines.seg(p0, p, col.dim); p0 = p; } }
      A.pack.forEach((c, i) => {
        const row = Math.floor(i / 4), k = i % 4, x = [0.5, -0.5, 1.5, -1.5][k] * hl * 0.32, r = 0.026;
        const y = sy - Math.cos(x / (hl * 0.75) * Math.PI / 2) * sag - r * 0.6 + row * 0.03, z = cz + (row % 2 ? 0.02 : -0.01);
        const T = up(V(), x, y + r, z), Bt = up(V(), x, y - r, z), L = up(V(), x - r, y, z), R = up(V(), x + r, y, z), F = up(V(), x, y, z + r), Bk = up(V(), x, y, z - r);
        for (const e of [L, R, F, Bk]) { lines.seg(T, e, c); lines.seg(Bt, e, c); }
        lines.seg(L, F, c); lines.seg(F, R, c); lines.seg(R, Bk, c); lines.seg(Bk, L, c);
      });
      // quiver: a tube angled up off the right end, three shafts poking out
      const qa = up(V(), -hl - 0.01, cy, cz), qb = up(V(), -hl - 0.05, cy + 0.15, cz - 0.03);
      lines.seg(qa, qb, col.metal);
      for (let i = 0; i < 3; i++) lines.seg(up(V(), -hl - 0.03 - i * 0.01, cy + 0.08, cz - 0.02 + (i - 1) * 0.012), up(V(), -hl - 0.06 - i * 0.012, cy + 0.2 + i * 0.01, cz - 0.04 + (i - 1) * 0.015), col.dim);
    }
    lines.end();

    // ---- the spirit on the hub: it feels the run as drag and leans with the body
    const sc = o.head / inkTop;
    up(headMount.position, 0, 0.0, 0); headMount.scale.setScalar(sc);
    headMount.quaternion.copy(qLean);
    headMount.visible = !A.fp;
    if (ink) {
      const k = 0.16 / Math.max(0.3, sc);
      ink.drive(clamp(-lx * k, -2.5, 2.5), clamp(lz * k, -2.5, 2.5));
      ink.body.pos.set(0, 0, 0); ink.body.heading = 0;
      headMount.updateMatrixWorld(true);
      ink.tick(t, dt, camera);
    }

    // ---- shadow
    shadow.begin();
    if (s.ground || A.groundY === undefined) A.groundY = s.y;   // the ground under it: where it last stood
    const airUp = Math.max(0, s.y - A.groundY), hs = clamp(1 - airUp / 2.5, 0.3, 1), rr = 0.2 * hs;
    col.tmp.copy(col.shadow).multiplyScalar(hs);
    let p0 = null;
    if (!s.swim && !s.cling) for (let i = 0; i <= 20; i++) { const a = i / 20 * TAU; const p = V().set(Math.sin(a) * rr, (0.01 - airUp) / K, Math.cos(a) * rr * 1.2); if (p0) shadow.seg(p0, p, col.tmp); p0 = p; }
    if (s.swim && Number.isFinite(s.waterY)) ripples((s.waterY - s.y) / K + 0.005, t, sp);
    shadow.end();

    // ---- fairy (world space): over the shoulder, darting to the soft target, hovering over the locked one
    root.updateMatrixWorld(true);
    const eyeW = api.eye(wv);
    const lockP = world.lock, softP = world.soft;
    const want = V(), away = A.ferry;   // away: the buddy is flying the Waiter's pickings home (sim/ferry.js, api.setFerry)
    if (away) want.set(away.x, away.y + Math.sin(t * 5) * 0.03, away.z);
    else if (lockP) want.set(lockP.x, lockP.y + 0.32 + Math.sin(t * 3) * 0.03, lockP.z);
    else {
      // behind and above the right shoulder, drifting in a lazy loop
      want.set(-0.24 + Math.sin(t * 1.3) * 0.04, o.eyeUp * 0.4 + 0.28 + Math.sin(t * 2.1) * 0.035, -0.14 + Math.cos(t * 1.1) * 0.04).multiplyScalar(K).applyAxisAngle(tmp.set(0, 1, 0), s.heading);
      want.add(tmp.set(s.x, s.y + hubRest * K, s.z));
      // a spirit in view: the mind eye leans a little toward it, glancing now and then
      if (softP) { tmp.set(softP.x - want.x, 0, softP.z - want.z); const l = tmp.length() || 1; want.addScaledVector(tmp, (0.1 + 0.05 * Math.max(0, Math.sin(t * 1.7)) ** 4) * K / l); }
    }
    if (!A.fairyInit) { A.fairy.copy(want); A.fairyInit = true; }
    // a springy flight: quick, with a little overshoot
    tmp.subVectors(want, A.fairy);
    const snappy = lockP || away;
    A.fairyV.addScaledVector(tmp, (snappy ? 220 : 140) * dt).multiplyScalar(Math.exp(-dt * (snappy ? 16 : 12)));
    A.fairy.addScaledVector(A.fairyV, dt);
    fOrb.position.copy(A.fairy); fGlow.position.copy(A.fairy);
    const pulse = 1 + 0.25 * Math.sin(t * (lockP ? 10 : 4));
    // flying off alone it grows with its distance from the camera, so it still reads far away, like a firefly
    const far = away && camera ? Math.max(1, A.fairy.distanceTo(camera.position) / 5) : 1;
    fGlow.scale.setScalar(0.3 * pulse * (away ? 1.6 * far : lockP ? 1.3 : 1) * Math.sqrt(K)); fOrb.scale.setScalar(Math.sqrt(K) * (away ? 2.4 * far : 1));
    A.fTrail.unshift(A.fairy.clone()); if (A.fTrail.length > 12) A.fTrail.length = 12;
    fx.begin();
    for (let i = 1; i < A.fTrail.length; i++) { col.tmp.setScalar(0.7 * (1 - i / A.fTrail.length)); fx.seg(A.fTrail[i - 1], A.fTrail[i], col.tmp); }
    A.mark += dt;
    if (lockP) {
      // locked: three bright triangle ticks circle the spirit, and a faint tether back to the spirit's head
      col.mark.setRGB(1, 0.95, 0.75);
      drawTri(lockP, 0.36 - 0.04 * Math.sin(t * 6), lockP.y, t * 1.6, col.mark, 1);
      if (!away) { const n = 10; for (let i = 0; i < n; i += 2) { q1.lerpVectors(eyeW, A.fairy, i / n); q2.lerpVectors(eyeW, A.fairy, (i + 1) / n); col.tmp.setScalar(0.18); fx.seg(q1, q2, col.tmp); } }
    } else if (softP) {
      col.mark.setScalar(0.35);
      drawTri(softP, 0.42, softP.y, t * 0.6, col.mark, 0.8);
    }
    // ferrying: a little basket hangs under the buddy on two threads, with a bundle per ingredient it carries
    if (away) {
      const w = 0.08 * far, d = 0.09 * far, by = A.fairy.y - d, cx = A.fairy.x, cz = A.fairy.z, h = s.heading, ux = Math.cos(h) * w, uz = -Math.sin(h) * w;
      col.tmp.setScalar(0.55);
      fx.seg(A.fairy, q1.set(cx - ux, by, cz - uz), col.tmp); fx.seg(A.fairy, q2.set(cx + ux, by, cz + uz), col.tmp);
      let p0 = null; for (let i = 0; i <= 6; i++) { const u = i / 6 * 2 - 1, p = new THREE.Vector3(cx + ux * u, by - (1 - u * u) * 0.05 * far, cz + uz * u); if (p0) fx.seg(p0, p, col.tmp); p0 = p; }
      fx.seg(q1.set(cx - ux, by, cz - uz), q2.set(cx + ux, by, cz + uz), col.tmp);
      A.ferryC.forEach((c, i) => {
        const u = A.ferryC.length === 1 ? 0 : (i / (A.ferryC.length - 1) * 2 - 1) * 0.6, r = 0.026 * far, x = cx + ux * u, z = cz + uz * u, y = by - (0.012 - (i % 2) * 0.01) * far;
        const T = q1.set(x, y + r, z).clone(), Bt = q2.set(x, y - r, z).clone();
        for (const e of [[x - r, y, z], [x + r, y, z], [x, y, z - r], [x, y, z + r]]) { const E = new THREE.Vector3(...e); fx.seg(T, E, c); fx.seg(Bt, E, c); }
      });
    }
    // the bomb's arc while it is held: dashes to where it will land, and the splash ring there
    if (holding && cfg.bomb) {
      const b = bombThrow(s, cfg, lockP ? { x: lockP.x, y: lockP.y, z: lockP.z, h: 0 } : null, world.groundAt), g = cfg.bomb.gravity, n = 14;
      const at = (u, out) => { const tt = b.T * u; return out.set(b.x + b.vx * tt, b.y + b.vy * tt - 0.5 * g * tt * tt, b.z + b.vz * tt); };
      const k = BB.phase === "hold" ? 1 : 0.4;
      for (let i = 0; i < n; i++) { col.tmp.setScalar(k * (0.5 + 0.5 * i / n)); fx.seg(at(i / n, q1), at((i + 0.5) / n, q2), col.tmp); }
      const R = cfg.bomb.splash, m = 24; col.tmp.setScalar(k * 0.8);
      for (let i = 0; i < m; i += 2) { const a0 = i / m * TAU + t * 0.8, a1 = (i + 1) / m * TAU + t * 0.8; fx.seg(q1.set(b.tx + Math.cos(a0) * R, b.ty + 0.06, b.tz + Math.sin(a0) * R), q2.set(b.tx + Math.cos(a1) * R, b.ty + 0.06, b.tz + Math.sin(a1) * R), col.tmp); }
    }
    // mace trail: a white smear behind the orb while it swings
    for (let i = 1; i < A.orbTrail.length; i++) { const a = A.orbTrail[i - 1], b = A.orbTrail[i]; const k = Math.min(a.a, b.a) * (1 - i / A.orbTrail.length); if (k <= 0) continue; col.tmp.copy(col.brew).multiplyScalar(k * 0.8); fx.seg(a.p, b.p, col.tmp); }
    fx.end();
  }

  const api = {
    root, fairy, opts: o, anim: A,
    update,
    get head() { return ink; },
    // how its legs go: null = the frame's two running legs, 'float', or the spirit's own move (quad, spider, ...)
    get legStyle() { return legStyle; },
    // eye position in world space (follows bob, lean and squash)
    eye(out = new THREE.Vector3()) { out.set(hub.x, hub.y + o.eyeUp, hub.z + 0.03); inner.localToWorld(out); return out; },
    get fairyPos() { return A.fairy; },
    setFirstPerson(on) { A.fp = !!on; },
    // what it carries in its forage sling, as colours in order (sim/forage.js player.pack)
    // the buddy away ferrying (sim/ferry.js): where it is (world point) and the colours of what it carries; null = home
    setFerry(f = null) {
      if (!f) { A.ferry = null; return; }
      A.ferry = A.ferry || { x: 0, y: 0, z: 0 }; A.ferry.x = f.x; A.ferry.y = f.y; A.ferry.z = f.z;
      const k = (f.colors || []).join(','); if (k !== A.ferryKey) { A.ferryKey = k; A.ferryC = (f.colors || []).map(c => new THREE.Color(c)); }
    },
    setPack(colors = []) { const k = colors.join(','); if (k === A.packKey) return; A.packKey = k; A.pack = colors.map(c => new THREE.Color(c)); },
    set(patch = {}) {
      const sp = patch.spirit; Object.assign(o, patch); if (sp) o.spirit = { ...o.spirit, ...sp };
      if (sp) { if (Object.keys(sp).some(k => !['color', 'heat'].includes(k))) { buildHead(); buildLegs(); } else ink.set(sp); }
      if ('color' in patch || 'metal' in patch || sp) { setColors(); orbLines.material.color.copy(col.metal); }
      return true;
    },
    dispose() { for (const g of [root, fairy]) g.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); },
  };
  return api;
}
