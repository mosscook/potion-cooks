// The Beast avatar: a wolf/feline line frame with the player's ink spirit riding as its head.
// The spine and tail are one angular line of a few bones (neck, back, tail); scapula and pelvis hang the legs off
// the shoulders and hips; front and hind legs each have their own Z of three bones, ending at the paw (no toe: Moss
// 2026-12-15). A few rib hoops give the chest some depth. Proportions follow Moss's skeleton sketch of 2026-12-15.
// Everything here is visual: it reads the avatar's movement state (src/sim/avatar.js) each frame and animates
// the frame procedurally (gait cycles, spine flex, banking, a spring tail). It never changes the sim state.
//
//   const b = makeBeast(opts, CONTENT.avatars.beast, { groundAt });  scene.add(b.root);   // groundAt(x, z): terrain height (flat 0 if left out)
//   each frame: b.update(viewState, dt, t, camera, events)   // viewState: x y z heading speed vx vy vz yawRate accel ground
//                                                             // (+ tail { on, g, a } and camo, sim/beast.js)
// The tail swing (Moss 2026-12-16): while viewState.tail is out the tail stretches out to the sim's ball (angle a round
// the hips, grown g) and a white brew applicator ball grows on its tip; rooted, the Beast crouches a little. Camouflage
// (viewState.camo > 0) fades the whole frame to a faint shimmer.
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { PAPER, paperMat } from './paper.js';

// Moss's Beast defaults of 2026-12-15 (pasted from the viewer's Copy settings)
export const BEAST_DEFAULTS = {
  height: 0.6,      // shoulder height (world units); opts.scale multiplies it (the game uses LOOKS.beast.scale)
  length: 0.8,      // shoulders to hips, as a share of height
  neck: 0.2,       // neck length, as a share of height
  neckUp: 0.8,        // neck angle above level (rad)
  head: 1.2,       // spirit size
  legBend: 1,    // leg bone length: longer bones fold into a deeper Z
  stance: 0.2,     // half the width of shoulders and hips (legs hang from there)
  ribs: 3,          // rib hoops each side
  ribDepth: 0.4,   // chest depth below the back, as a share of height
  arch: 0.1,        // resting arch of the back
  stride: 1.6,        // stride length (longer = slower, loping steps)
  bob: 2,           // body rise and fall with the footfalls
  flex: 0.95,       // gallop spine flex and stretch
  bank: 2,          // lean and curve into turns
  sway: 0.4,          // walking: shoulders and hips rock side to side over the planted paw; the head follows a little
  reach: 2,         // how far the legs stretch out in a leap
  tail: 1.4,        // tail length, as a share of height
  tailCurl: -0.15,    // extra curl toward the tip (+ up, - down)
  tailFlow: 2.5,    // looser = more lag and whip
  color: 0xfff1cc,  // frame lines
  spirit: { color: 0xc49bff }, // ink spirit options over Moss's ink defaults (INK_DEFAULTS)
};
// [min, max, step, label, group]
export const BEAST_RANGES = {
  height: [0.6, 1.6, 0.05, 'Height', 'Body'], length: [0.8, 2, 0.05, 'Length', 'Body'], neck: [0.2, 0.9, 0.05, 'Neck', 'Body'],
  neckUp: [0, 1.4, 0.05, 'Neck angle', 'Body'], head: [0.5, 2, 0.05, 'Head size', 'Body'], legBend: [0.95, 1.4, 0.01, 'Leg Z', 'Body'],
  stance: [0.04, 0.35, 0.01, 'Stance', 'Body'], ribs: [0, 8, 1, 'Ribs', 'Body'], ribDepth: [0, 0.7, 0.02, 'Rib depth', 'Body'], arch: [-0.1, 0.25, 0.01, 'Back arch', 'Body'],
  stride: [0.6, 1.6, 0.05, 'Stride', 'Motion'], bob: [0, 2, 0.05, 'Bob', 'Motion'], flex: [0, 2, 0.05, 'Spine flex', 'Motion'],
  bank: [0, 2, 0.05, 'Banking', 'Motion'], sway: [0, 3, 0.05, 'Walk sway', 'Motion'], reach: [0, 2, 0.05, 'Leap reach', 'Motion'],
  tail: [0.3, 2, 0.05, 'Tail length', 'Tail'], tailCurl: [-1.5, 1.5, 0.05, 'Tip curl', 'Tail'], tailFlow: [0.3, 2.5, 0.05, 'Flow', 'Tail'],
};

// Gait poses. off = phase offset of each leg [LF, RF, LH, RH] within a stride; duty = share of the stride a paw is
// down. Neighbouring gaits are written so their offsets blend smoothly as the speed changes.
//   walk: lateral sequence LH LF RH RF · trot: diagonal pairs · lope (canter): LH, RH+LF, RF lead · gallop: rotary LH RH RF LF
export const BEAST_GAITS = {
  stand:  { off: [0.25, 0.75, 0, 0.5], duty: 0.8,  crouch: 0,    bob: 0,     lift: 0.06, neck: 0.1,   tail: -0.3, flex: 0,   ears: 0 },
  stalk:  { off: [0.25, 0.75, 0, 0.5], duty: 0.8,  crouch: 0.3,  bob: 0.012, lift: 0.07, neck: -0.75, tail: -0.25, flex: 0,   ears: 0 },
  walk:   { off: [0.25, 0.75, 0, 0.5], duty: 0.66, crouch: 0,    bob: 0.025, lift: 0.1,  neck: 0,     tail: -0.3,  flex: 0,   ears: 0 },
  trot:   { off: [0.5, 1.0, 0, 0.5],   duty: 0.5,  crouch: 0.02, bob: 0.04,  lift: 0.14, neck: -0.2,  tail: -0.25,  flex: 0.1, ears: 0 },
  lope:   { off: [0.3, 0.55, 0, 0.3],  duty: 0.42, crouch: 0.04, bob: 0.07,  lift: 0.18, neck: -0.35, tail: -0.2,  flex: 0.55, ears: 0 },
  gallop: { off: [0.6, 0.5, 0, 0.1],   duty: 0.3,  crouch: 0.06, bob: 0.08,  lift: 0.22, neck: -0.55, tail: -0.05, flex: 1,   ears: 0 },
};
const GAIT_IDS = Object.keys(BEAST_GAITS);
const GKEYS = ['duty', 'crouch', 'bob', 'lift', 'neck', 'tail', 'flex'];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// eased keyframes: key(x, [x0, x1, ...], [v0, v1, ...])
const key = (x, xs, vs) => { if (x <= xs[0]) return vs[0]; for (let i = 1; i < xs.length; i++) if (x <= xs[i]) return lerp(vs[i - 1], vs[i], smooth(xs[i - 1], xs[i], x)); return vs[vs.length - 1]; };
// the leap, by flight phase f (0 take-off, 0.5 apex, 1 touch-down), from a cat's jump: push off the hind legs with the
// forelegs tucked, stretch out at the apex, reach down with the forelegs while the hind legs swing forward under the body,
// land front first. Paw offsets from the girdle joint in body heights (y down, z forward), for a running leap at reach 2.
const LEAP_F = [0, 0.15, 0.5, 0.8, 1];
const LEAP = {
  frontY: [0.36, 0.3, 0.36, 0.6, 0.72], frontZ: [0.06, 0.16, 0.55, 0.45, 0.3],
  hindY: [0.8, 0.62, 0.46, 0.4, 0.55], hindZ: [-0.42, -0.6, -0.55, -0.08, 0.22],
  hindBeta: [-1.0, -1.1, -0.9, 0.5, 0.45],   // metatarsal: trailing straight back off the push, folded up as it swings forward
  pitch: [0.32, 0.3, 0.02, -0.26, -0.36],   // nose up off the hind legs, level at the apex, nose down to land on the forelegs
  stretch: [0.04, 0.1, 0.14, 0.02, -0.06], // back length
  arch: [-0.04, -0.06, -0.08, 0.06, 0.1],   // back extended in the push and the stretch, rounding as the hind legs come under
};
// a standing hop (no run-up): everything tucked up under the body
const HOP = { frontY: 0.42, frontZ: 0.16, hindY: 0.44, hindZ: 0.02, hindBeta: 0.7 };
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const frac = x => x - Math.floor(x);
const TAU = Math.PI * 2, TAIL_N = 5;

// two-bone IK: from a toward t with bone lengths l1, l2, knee bending toward `hint`. Writes knee and end.
const _d = new THREE.Vector3(), _p = new THREE.Vector3();
function ik(a, t, l1, l2, hint, knee, end) {
  _d.subVectors(t, a); let dist = _d.length(); const dir = _d.divideScalar(dist || 1);
  dist = clamp(dist, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  _p.copy(hint).addScaledVector(dir, -hint.dot(dir)).normalize();
  knee.copy(a).addScaledVector(dir, x).addScaledVector(_p, h);
  end.copy(a).addScaledVector(dir, dist);
}

// growable coloured line buffer (LineSegments or Line)
function lineBuf(strip, cap = 256) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage));
  const obj = new (strip ? THREE.Line : THREE.LineSegments)(g, new THREE.LineBasicMaterial({ vertexColors: true })); obj.frustumCulled = false;
  let n = 0;
  return { obj, begin() { n = 0; }, v(p, c) { if (n >= cap) return; P[n * 3] = p.x; P[n * 3 + 1] = p.y; P[n * 3 + 2] = p.z; C[n * 3] = c.r; C[n * 3 + 1] = c.g; C[n * 3 + 2] = c.b; n++; },
    end() { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, n); }, get n() { return n; } };
}

export function makeBeast(opts = {}, move = null, { groundAt = null } = {}) {
  const o = { ...BEAST_DEFAULTS, ...opts, spirit: { ...(opts.spirit || {}) } };
  const gaitFrom = Object.fromEntries((move?.gaits || [{ id: 'stand', from: 0 }, { id: 'stalk', from: 0.15 }, { id: 'walk', from: 1.3 }, { id: 'trot', from: 2.7 }, { id: 'lope', from: 5 }, { id: 'gallop', from: 7.8 }]).map(g => [g.id, g.from]));
  const root = new THREE.Group(); root.name = 'beast';
  const spine = lineBuf(true, 32), legs = lineBuf(false, 192), shadow = lineBuf(true, 40);
  shadow.obj.material.transparent = true; shadow.obj.material.opacity = 0.6;
  root.add(spine.obj, legs.obj, shadow.obj);
  // paper look: a faceted hide over the back and ribs (five six-sided hoops from the neck to the croup, re-cut each
  // frame from the same bones). The legs and tail stay sticks, like the spirits' own legs.
  const HIDE_N = 5, HIDE_K = 6, hideP = new Float32Array(((HIDE_N - 1) * HIDE_K * 2 + HIDE_K * 2) * 9), hideG = new THREE.BufferGeometry();
  hideG.setAttribute('position', new THREE.BufferAttribute(hideP, 3).setUsage(THREE.DynamicDrawUsage));
  const hideCol = new THREE.Color(), hide = PAPER.on ? new THREE.Mesh(hideG, paperMat({ color: hideCol })) : null, hoops = Array.from({ length: HIDE_N + 2 }, () => Array.from({ length: HIDE_K }, () => new THREE.Vector3()));
  if (hide) { hide.frustumCulled = false; root.add(hide); }
  // the tail swing's applicator ball: a low-poly white brew orb on the tail tip (unit size; scaled to the sim's ball)
  const ball = new THREE.Group();   // on the root only while it is out (so a plain run costs no extra draws)
  { const ico = new THREE.IcosahedronGeometry(1, 1);
    const fill = new THREE.Mesh(ico, new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(ico), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
    const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.45, 0)), new THREE.LineBasicMaterial({ color: 0xbff7ff, transparent: true, opacity: 0.7 }));
    ball.add(fill, edges, core); ball.userData.core = core; }
  // the spirit rides as the head
  const headMount = new THREE.Group(), headOff = new THREE.Group(); root.add(headMount); headMount.add(headOff);
  let ink = null;
  const buildHead = () => {
    if (ink) headOff.remove(ink.root);
    ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true });
    headOff.add(ink.root);
  };
  buildHead();
  const col = { frame: new THREE.Color(), spirit: new THREE.Color(), tip: new THREE.Color(), shadow: new THREE.Color(0x3a4a52), tmp: new THREE.Color() };
  const setColors = () => { col.frame.set(o.color); col.spirit.set(o.spirit.color ?? INK_DEFAULTS.color); col.tip.copy(col.frame).multiplyScalar(0.55); hideCol.copy(col.frame).multiplyScalar(0.82); };
  setColors();

  // animation state (visual only)
  const A = { phase: 0, air: 0, rise: 0, power: 0, f: 1, vy0: 5, land: 0, landPw: 0, sq: 0, sqv: 0, pitch: 0, roll: 0, bend: 0, acc: 0, lastT: 0, gaitW: {}, tailInit: false, camo: 0, camoWas: false, root: 0,
    tail: Array.from({ length: TAIL_N + 1 }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3() })), neckY: null };
  const G = {}; // blended gait params
  const V = () => new THREE.Vector3();
  const S = V(), H = V(), T = V(), K = V(), N = V(), Nm = V(), J = V(), B = V(), r1 = V(), r2 = V(), pivot = V(), tmp = V(), tmp2 = V(), fwd = new THREE.Vector3(0, 0, 1), back = new THREE.Vector3(0, 0, -1);
  const knee = V(), ankle = V(), paw = V();
  const bodyM = new THREE.Matrix4(), bodyQ = new THREE.Quaternion(), qS = new THREE.Quaternion(), qH = new THREE.Quaternion(), eul = new THREE.Euler(), inv = new THREE.Matrix4(), rest = V();
  const ctrl = [], tailLocal = Array.from({ length: TAIL_N + 1 }, V);

  // blend the gait table by speed: each gait fades in across a short zone around where it starts
  function blendGait(speed) {
    let g = 0; for (let i = 1; i < GAIT_IDS.length; i++) { const f = gaitFrom[GAIT_IDS[i]], w = i === 1 ? 0.12 : Math.max(0.25, f * 0.08); g += smooth(f - w, f + w, speed); }
    const i0 = Math.min(GAIT_IDS.length - 2, Math.floor(g)), t = g - i0, a = BEAST_GAITS[GAIT_IDS[i0]], b = BEAST_GAITS[GAIT_IDS[i0 + 1]];
    for (const k of GKEYS) G[k] = lerp(a[k], b[k], t);
    G.off = (G.off || [0, 0, 0, 0]); for (let i = 0; i < 4; i++) G.off[i] = lerp(a.off[i], b.off[i], t);
    for (const id of GAIT_IDS) A.gaitW[id] = 0; A.gaitW[GAIT_IDS[i0]] = 1 - t; A.gaitW[GAIT_IDS[i0 + 1]] = t;
    return g;
  }

  function update(s, dt, t, camera = null, events = []) {
    dt = Math.min(dt, 0.1);
    // the movement's speedScale slows every gait: pose by the unscaled ("nominal") speed, step at the real one
    const ks = move?.speedScale ?? 1, h = o.height * (o.scale ?? 1), spR = Math.hypot(s.vx, s.vz), sp = spR / ks, yaw = s.yawRate || 0;
    const sN = s.speed / ks, sp01 = clamp(sp / (move?.maxSpeed || 10), 0, 1);
    blendGait(s.ground ? sN : Math.max(sN, sp));
    for (const e of events) {
      if (e.type === 'jump') { A.sqv += 2.2 * h; A.power = e.power; A.f = 0; A.vy0 = Math.sqrt(2 * (move?.gravity ?? 30) * lerp(move?.jumpHeight ?? 1, move?.jumpHeightRun ?? 1.5, e.power)); if (ink) ink.body.sv += 3; }
      if (e.type === 'land') { A.land = 1; A.landPw = A.power; A.sqv -= Math.min(4, e.impact * 0.28) * h; if (ink) ink.body.sv -= Math.min(5, e.impact * 0.35); }
    }
    // stride: longer and quicker with speed; turning on the spot still steps
    const turnStep = Math.abs(yaw) * 0.35 * h, eff = Math.max(sN, turnStep);
    // stride grows with speed in body heights per second, so a small beast keeps the same cadence as a big one;
    // paws step at the real speed so they stay planted
    const strideLen = h * o.stride * (0.5 + 0.3 * eff / h), freq = Math.max(s.speed, turnStep) / strideLen;
    if (s.ground || A.air < 0.5) A.phase = frac(A.phase + freq * dt);
    const moving = smooth(0.04, 0.35, eff);
    // air: blends the leap pose in; rise = 1 going up, 0 coming down
    A.air += ((s.ground ? 0 : 1) - A.air) * damp(s.ground ? 22 : 14, dt);
    A.rise += ((s.vy > 0 ? 1 : 0) - A.rise) * damp(8, dt);
    // squash spring: dips on landing, stretches on take-off
    A.sqv += (-70 * A.sq - 2 * Math.sqrt(70) * 0.55 * A.sqv) * dt; A.sq += A.sqv * dt; A.sq = clamp(A.sq, -0.35 * h, 0.25 * h);
    // lean: nose up in the air with the flight path, sit back when braking, bank and curve into turns
    A.acc += (clamp((s.accel || 0) / ks, -30, 30) - A.acc) * damp(6, dt);
    // flight phase from the vertical speed (rising 0 -> 0.5 at the apex -> 1 at touch-down)
    if (!s.ground) { const vf = A.vy0 * Math.sqrt(move?.fallGravity ?? 1.45); A.f = s.vy > 0 ? 0.5 * (1 - clamp(s.vy / A.vy0, 0, 1)) : 0.5 + 0.5 * clamp(-s.vy / vf, 0, 1); }
    A.land = Math.max(0, A.land - dt / 0.32);
    const lpw = A.power, lf = A.f, landW = A.land * A.land * A.landPw * (1 - A.air);
    const airPitch = key(lf, LEAP_F, LEAP.pitch) * (0.35 + 0.65 * lpw) * A.air - 0.22 * landW;
    A.pitch += (airPitch + clamp(-A.acc * 0.012, -0.12, 0.2) * (1 - A.air) - A.pitch) * damp(10, dt);
    A.roll += (clamp(-yaw * Math.min(sp, 10) * 0.035 * o.bank, -0.4, 0.4) * (1 - A.air * 0.5) - A.roll) * damp(8, dt);
    A.bend += (clamp(yaw / Math.max(1.2, sp) * 0.55 * o.bank, -0.7, 0.7) - A.bend) * damp(10, dt);

    root.position.set(s.x, s.y, s.z); root.rotation.y = s.heading;
    // the ground under the body (terrain in the game, flat 0 in the viewer); the rig works relative to it
    const floor = groundAt ? groundAt(s.x, s.z) : 0, alt = Math.max(0, s.y - floor);
    const cosH = Math.cos(s.heading), sinH = Math.sin(s.heading);
    // ---- the spine, in root space (x left, y up, z forward; ground at y = floor - s.y)
    const ph = A.phase, duty = G.duty, flexW = G.flex * o.flex;
    // gallop flex: back rounds up when gathered (hinds under the body) and stretches flat when extended
    const flexWave = Math.cos(TAU * (ph - 0.95)) * flexW * moving;
    const L = o.length * h * (1 - 0.14 * flexWave) * (1 + A.air * key(lf, LEAP_F, LEAP.stretch) * lpw * o.reach * 0.5);
    // rooted for the tail swing: it crouches a little, braced
    const TS = s.tail && move?.tail ? s.tail : null; A.root += ((TS?.on ? 1 : 0) - A.root) * damp(10, dt);
    const crouch = h * (G.crouch + A.air * 0.05 + 0.14 * A.root);
    // footfall load per girdle: a girdle sinks while its paws carry weight, and rises between
    const legP = i => frac(ph + G.off[i]);
    const load = (i, j) => { let l = 0; for (const k of [i, j]) { const p = legP(k); if (p < duty) l += Math.sin(Math.PI * p / duty); } return l; };
    const meanLoad = 4 * duty / Math.PI, bobA = G.bob * o.bob * h * moving * (1 - A.air);
    const yS = h - crouch - bobA * (load(0, 1) - meanLoad) + A.sq, yH = h * 1.02 - crouch * 0.8 - bobA * (load(2, 3) - meanLoad) + A.sq;
    // back: withers S -> mid back T -> loin K -> croup H, a few straight bones
    S.set(0, yS, L / 2); H.set(0, yH, -L / 2);
    const arch = (o.arch + 0.2 * flexWave + A.air * lerp(0.08, key(lf, LEAP_F, LEAP.arch) * o.reach * 0.5, lpw) + 0.06 * landW) * h - (G.crouch > 0.1 ? 0.04 * h : 0);
    T.set(0, lerp(yS, yH, 0.36) + arch * 0.85, L / 2 - L * 0.36); K.set(0, lerp(yS, yH, 0.7) + arch * 0.8, L / 2 - L * 0.7);
    // body rotation (pitch + roll) about the middle of the back
    pivot.set(0, (yS + yH) / 2, 0);
    eul.set(-A.pitch, 0, A.roll, 'YXZ'); bodyQ.setFromEuler(eul);
    const rot = v => v.sub(pivot).applyQuaternion(bodyQ).add(pivot);
    rot(S); rot(H); rot(T); rot(K);
    // walking rock: each girdle tilts up on the side of its planted paw and shifts over it (the hips less)
    const stanceOf = i => { const p = legP(i); return p < duty ? Math.sin(Math.PI * p / duty) : 0; };
    const rockW = o.sway * moving * (1 - A.air) * ((A.gaitW.walk || 0) + 0.7 * (A.gaitW.stalk || 0) + 0.35 * (A.gaitW.trot || 0));
    const rockS = rockW * (stanceOf(0) - stanceOf(1)), rockH = rockW * (stanceOf(2) - stanceOf(3)) * 0.6;
    eul.set(-A.pitch, 0, A.roll + 0.28 * rockS, 'YXZ'); qS.setFromEuler(eul);
    eul.set(-A.pitch, 0, A.roll + 0.28 * rockH, 'YXZ'); qH.setFromEuler(eul);
    const shiftS = 0.09 * h * rockS, shiftH = 0.09 * h * rockH;
    S.x += shiftS; H.x += shiftH; T.x += lerp(shiftS, shiftH, 0.36); K.x += lerp(shiftS, shiftH, 0.7);
    // curve into a turn: head and tail swing toward the inside
    const bendAt = v => { v.x += A.bend * (v.z * v.z) / Math.max(0.5, h); return v; };
    bendAt(S); bendAt(H); bendAt(T); bendAt(K);
    // neck: two bones; lower in fast gaits and stalking, level-ish in a leap; the head stays steadier than the body
    const nAng = o.neckUp + G.neck - A.pitch * 0.5 + A.air * (A.rise - 0.5) * 0.3, nl = o.neck * h;
    N.set(0, Math.sin(nAng) * nl, Math.cos(nAng) * nl).applyQuaternion(bodyQ).add(S);
    bendAt(N);
    // the neck soaks up most of the shoulders' sway; the head keeps some of it
    N.x -= shiftS * 0.55;
    if (A.neckY === null) A.neckY = N.y;
    A.neckY += (N.y - A.neckY) * damp(s.ground ? 18 : 30, dt); N.y = lerp(N.y, A.neckY, 0.6);
    Nm.lerpVectors(S, N, 0.5); Nm.y += nl * 0.12; Nm.z -= nl * 0.06;
    // girdle joints, offset to each side: shoulder joint below-forward of the withers, hip joint below-behind the croup
    const sw = o.stance * h;
    const girdle = (out, front, side) => { out.set(side * sw, front ? -0.25 * h : -0.16 * h, front ? 0.11 * h : -0.09 * h).applyQuaternion(front ? qS : qH).add(front ? S : H); return bendAt(out); };

    // ---- tail: spring chain in world space so it lags, streams and whips
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const tailLen = o.tail * h, seg = tailLen / TAIL_N;
    const baseAng = G.tail + A.air * (0.35 - A.rise * 0.5) + flexWave * -0.25 + Math.max(0, -A.acc) * 0.01;
    // slow: a strong, lazy sway; fast: stiff, straight and sleek
    const slow = (1 - sp01) ** 1.5, swayIdle = (Math.sin(t * 1.4) * 0.55 + Math.sin(t * 2.6 + 1) * 0.12) * slow;
    // slow: a relaxed, happy upward sweep along the whole tail; fast: it straightens out
    const curl = o.tailCurl * (1 - 0.85 * sp01), happy = 0.26 * slow;
    const flick = (A.gaitW.stalk || 0) * Math.max(0, Math.sin(t * 2.3)) ** 6 * Math.sin(t * 14) * 0.5;
    const T0 = A.tail[0];
    tmp.copy(H).applyMatrix4(root.matrixWorld); T0.p.copy(tmp); T0.q.copy(tmp);
    if (!A.tailInit) { for (let i = 1; i <= TAIL_N; i++) { tmp2.set(0, 0, -seg * i).add(H).applyMatrix4(root.matrixWorld); A.tail[i].p.copy(tmp2); A.tail[i].q.copy(tmp2); } A.tailInit = true; }
    // rest pose, segment by segment, in root space
    rest.copy(H); let ang = baseAng; const sub = Math.max(1, Math.ceil(dt / (1 / 120))), h2 = dt / sub;
    const restPts = tailLocal;
    restPts[0].copy(H);
    for (let i = 1; i <= TAIL_N; i++) {
      const u = i / TAIL_N; ang += happy * (1.2 - 0.4 * u) + curl * 0.5 * u * u;
      const side = (swayIdle + flick * u * u) * u;
      rest.add(tmp.set(Math.sin(side) * seg, Math.sin(ang) * seg, -Math.cos(ang) * Math.cos(side) * seg).applyQuaternion(bodyQ));
      restPts[i].copy(rest);
    }
    // the tail swing: the tail stretches out straight (a slight upward bow) to the sim's ball, grown g, angle a round the hips
    let segNow = seg, ballG = 0;
    if (TS && TS.g > 0.001) {
      const TC = move.tail, R = TC.reach * (0.35 + 0.65 * TS.g); ballG = TS.g;
      tmp2.set(s.x + Math.sin(TS.a) * R, s.y + TC.height * (0.5 + 0.5 * TS.g), s.z + Math.cos(TS.a) * R).applyMatrix4(inv);   // the ball, in root space
      const len = tmp2.distanceTo(H); segNow = lerp(seg, len / TAIL_N, ballG);
      for (let i = 1; i <= TAIL_N; i++) { const u = i / TAIL_N; tmp.lerpVectors(H, tmp2, u); tmp.y += Math.sin(Math.PI * u) * len * 0.12; restPts[i].lerp(tmp, ballG); }
    }
    const stiff = 220 / (o.tailFlow * o.tailFlow) * (1 + 6 * sp01 * sp01) * (1 + 5 * ballG), floorY = root.matrixWorld.elements[13] - alt + 0.02;
    for (let k = 0; k < sub; k++) {
      for (let i = 1; i <= TAIL_N; i++) {
        const P = A.tail[i], u = i / TAIL_N, kk = stiff * (1 - 0.62 * u * (1 - 0.7 * sp01));   // the tip stays loose enough to whip, not so loose it sags into a kink
        tmp.copy(restPts[i]).applyMatrix4(root.matrixWorld);
        // damp only the motion relative to the running body, so speed alone never drags the tail around
        const bx = s.vx * h2, by = s.vy * h2, bz = s.vz * h2, dmp = lerp(0.9, 0.7, sp01);
        const vx = (P.p.x - P.q.x) - bx, vy = (P.p.y - P.q.y) - by, vz = (P.p.z - P.q.z) - bz;
        P.q.copy(P.p);
        P.p.x += bx + vx * dmp + (tmp.x - P.p.x) * kk * h2 * h2; P.p.y += by + vy * dmp + (tmp.y - P.p.y) * kk * h2 * h2 - 0.4 * h2 * h2; P.p.z += bz + vz * dmp + (tmp.z - P.p.z) * kk * h2 * h2;
      }
      for (let it = 0; it < 2; it++) for (let i = 1; i <= TAIL_N; i++) { const a = A.tail[i - 1].p, b = A.tail[i].p; tmp.subVectors(b, a); const l = tmp.length() || 1; b.copy(a).addScaledVector(tmp, segNow / l); if (b.y < floorY) b.y = floorY; }
    }
    for (let i = 0; i <= TAIL_N; i++) tailLocal[i].copy(A.tail[i].p).applyMatrix4(inv);
    // the applicator ball on the tip
    const out = ballG > 0.01; if (out !== !!ball.parent) { if (out) root.add(ball); else root.remove(ball); }
    if (out) { ball.position.copy(tailLocal[TAIL_N]); ball.scale.setScalar(move.tail.ball * ballG); ball.rotation.set(t * 0.7, TS.a * 1.5, 0); ball.userData.core.rotation.y = -t * 2.2; }

    // ---- draw the spine + tail as one angular line: neck tip -> withers -> back -> croup -> tail tip
    ctrl.length = 0; ctrl.push(N, Nm, S, T, K, H); for (let i = 1; i <= TAIL_N; i++) ctrl.push(tailLocal[i]);
    spine.begin();
    for (let i = 0; i < ctrl.length; i++) {
      const u = i / (ctrl.length - 1), c = col.tmp;
      if (u < 0.15) c.copy(col.spirit).lerp(col.frame, u / 0.15); else if (u > 0.5) c.copy(col.frame).lerp(col.tip, (u - 0.5) / 0.5); else c.copy(col.frame);
      spine.v(ctrl[i], c);
    }
    spine.end();

    // ---- legs: paws follow the gait cycle on the ground, or take the leap pose in the air.
    // Front: scapula, humerus (elbow points back), forearm; the forearm's end is the paw. Hind: pelvis, femur
    // (knee points forward), tibia, long metatarsal from the hock; the metatarsal's end is the paw. No feet.
    legs.begin();
    const gy = floor - s.y, sweepK = moving * Math.min(duty * strideLen, 1.1 * h), liftH = h * G.lift * moving;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, side = i % 2 === 0 ? 1 : -1, p = legP(i);
      girdle(J, front, side);
      const lb = o.legBend, l1 = h * (front ? 0.36 : 0.4) * lb, l2 = h * (front ? 0.37 * lb + 0.12 : 0.4 * lb), l3 = h * 0.26;
      const nz = front ? J.z - 0.04 * h : J.z + 0.03 * h;
      let pz, py, swingU = 0;
      // each paw steps on the terrain under it (kept within reach on steep ground)
      const px0 = side * sw, pgy = groundAt ? gy + clamp(groundAt(s.x + px0 * cosH + nz * sinH, s.z - px0 * sinH + nz * cosH) - floor, -0.35 * h, 0.35 * h) : gy;
      if (p < duty) { pz = nz + sweepK * (0.5 - p / duty); py = pgy; }
      else {
        const u = (p - duty) / (1 - duty), e = u * u * (3 - 2 * u);
        // hind legs snap up early in the swing (a predator's tight, quick recovery) and reach out late to plant
        swingU = front ? Math.sin(Math.PI * u) : Math.sin(Math.PI * Math.pow(u, 0.65));
        pz = nz + sweepK * (e - 0.5); py = pgy + liftH * swingU * (front ? 1 : 1.5);
      }
      paw.set(side * sw * (0.92 + Math.abs(A.roll) * 0.5), py, pz);
      // leap pose relative to the girdle joint, keyed on the flight phase; a standing hop (pw 0) tucks everything up
      let leapBeta = null;
      if (A.air > 0.001) {
        const Rz = o.reach * 0.5 * (0.6 + 0.4 * lpw);
        if (front) tmp.set(paw.x, J.y - h * lerp(HOP.frontY, key(lf, LEAP_F, LEAP.frontY), lpw), J.z + h * lerp(HOP.frontZ, key(lf, LEAP_F, LEAP.frontZ) * Rz, lpw));
        else { tmp.set(paw.x, J.y - h * lerp(HOP.hindY, key(lf, LEAP_F, LEAP.hindY), lpw), J.z + h * lerp(HOP.hindZ, key(lf, LEAP_F, LEAP.hindZ) * Rz, lpw)); leapBeta = lerp(HOP.hindBeta, key(lf, LEAP_F, LEAP.hindBeta), lpw); }
        paw.lerp(tmp, A.air);
      }
      // just landed from a leap: the forelegs take the weight and the hind paws plant forward, under the belly
      if (!front && landW > 0.001) { paw.z = lerp(paw.z, J.z + 0.32 * h, landW); paw.y = lerp(paw.y, pgy, landW); }
      const c = col.frame;
      if (front) {
        // shoulder -> elbow -> paw: two bones, the forearm ends on the ground
        ik(J, paw, l1, l2, back, knee, tmp2); paw.copy(tmp2);
        legs.v(S, c); legs.v(J, c); legs.v(J, c); legs.v(knee, c); legs.v(knee, c); legs.v(paw, c);
        continue;
      }
      // hock behind and above the paw. In the swing the hock flexes hard: the metatarsal folds up toward the shin
      // and the paw is carried tight under the body rather than dangling (a slack, herbivore-like swing)
      let beta = 0.32 + 0.8 * swingU;
      if (leapBeta !== null) beta = lerp(beta, leapBeta, A.air);
      ankle.set(paw.x, paw.y + Math.cos(beta) * l3, paw.z - Math.sin(beta) * l3);
      ik(J, ankle, l1, l2, fwd, knee, tmp2);
      // if the leg is fully stretched the paw rides along
      tmp.subVectors(tmp2, ankle); paw.add(tmp); ankle.copy(tmp2);
      legs.v(H, c); legs.v(J, c);
      legs.v(J, c); legs.v(knee, c); legs.v(knee, c); legs.v(ankle, c); legs.v(ankle, c); legs.v(paw, c);
    }
    // ---- ribs: hoops hanging down and back from the front of the back, shallower toward the belly
    const nr = hide ? 0 : Math.round(o.ribs), breathe = 1 + 0.035 * Math.sin(t * 2.2) * (1 - moving * 0.5);
    if (hide) {
      // hoops at: mid neck, withers, back, loin, croup  [bone point, half width, depth]
      const rd = o.ribDepth * h * breathe, secs = [[Nm, sw * 0.5, 0.26 * h], [S, sw * 1.2, rd], [T, sw * 1.12, rd * 0.86], [K, sw * 0.95, rd * 0.62], [H, sw * 0.72, rd * 0.5]];
      for (let i = 0; i < HIDE_N; i++) { const [c, w, d] = secs[i], R = hoops[i + 1];
        [[0, 0.04 * h, 0], [w * 0.85, -0.22 * d, -0.06 * d], [w, -0.62 * d, -0.2 * d], [0, -d, -0.34 * d], [-w, -0.62 * d, -0.2 * d], [-w * 0.85, -0.22 * d, -0.06 * d]].forEach(([x, y, z], k) => R[k].set(x, y, z).applyQuaternion(bodyQ).add(c)); }
      for (let k = 0; k < HIDE_K; k++) { hoops[0][k].copy(N); hoops[HIDE_N + 1][k].copy(H).addScaledVector(tmp.set(0, -0.06 * h, -0.14 * h).applyQuaternion(bodyQ), 1); }   // the neck tip and the tail root close the ends
      let n = 0; const put = v => { hideP[n++] = v.x; hideP[n++] = v.y; hideP[n++] = v.z; };
      for (let i = 0; i <= HIDE_N; i++) for (let k = 0; k < HIDE_K; k++) { const a = hoops[i][k], b = hoops[i][(k + 1) % HIDE_K], c = hoops[i + 1][k], d = hoops[i + 1][(k + 1) % HIDE_K];
        if (i > 0) { put(a); put(c); put(b); } if (i < HIDE_N) { put(b); put(c); put(d); } }
      hideG.attributes.position.needsUpdate = true; hideG.setDrawRange(0, n / 3);
    }
    for (let k = 0; k < nr; k++) {
      const u = (k + 0.5) / nr, q = u * 1.45;
      if (q < 1) B.lerpVectors(S, T, q); else B.lerpVectors(T, K, q - 1);
      const d = o.ribDepth * h * (1 - 0.5 * u * u) * breathe, w = sw * 1.15 * (1 - 0.2 * u);
      col.tmp.copy(col.frame).multiplyScalar(0.7);
      for (const side of [1, -1]) {
        // three straight bones per rib: out from the spine, down the flank, in toward the breastbone
        r1.set(side * w * 0.85, -0.22 * d, -0.06 * d).applyQuaternion(bodyQ).add(B);
        r2.set(side * w, -0.62 * d, -0.2 * d).applyQuaternion(bodyQ).add(B);
        J.set(side * w * 0.4, -d, -0.34 * d).applyQuaternion(bodyQ).add(B);
        legs.v(B, col.tmp); legs.v(r1, col.tmp); legs.v(r1, col.tmp); legs.v(r2, col.tmp); legs.v(r2, col.tmp); legs.v(J, col.tmp);
      }
    }
    legs.end();

    // ---- shadow: a ring on the ground, smaller and dimmer the higher the beast is
    shadow.begin();
    const hs = clamp(1 - alt / (2.2 * h), 0.25, 1), cz = 0, rx = h * 0.32 * hs, rz = o.length * h * 0.6 * hs;
    col.tmp.copy(col.shadow).multiplyScalar(hs);
    for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU; shadow.v(tmp.set(Math.sin(a) * rx, gy + 0.01, cz + Math.cos(a) * rz), col.tmp); }
    shadow.end();

    // ---- head: the ink spirit, just in front of the neck tip (its back touches the tip); it feels the run as drag
    const sc = o.head * h * 0.62, rH = (ink?.body.F.rB || 0.1) * sc;
    tmp.subVectors(N, Nm).normalize();
    headMount.position.copy(N).addScaledVector(tmp, rH * 1.05); headMount.scale.setScalar(sc);
    headMount.rotation.set(-A.pitch * 0.4, 0, A.roll * 0.5);
    if (ink) {
      const B = ink.body, rB = B.F.rB || 0.1;
      headOff.position.set(0, -rB, 0);
      const k = 0.1 / Math.max(0.3, sc), lx = s.vx * Math.cos(s.heading) - s.vz * Math.sin(s.heading), lz = s.vx * Math.sin(s.heading) + s.vz * Math.cos(s.heading);
      ink.drive(clamp(-lx * k + A.bend * 0.6, -2.5, 2.5), clamp(lz * k, -2.5, 2.5));
      B.pos.set(0, 0, 0); B.heading = 0;
      headMount.updateMatrixWorld(true);
      ink.tick(t, dt, camera);
    }
    // ---- camouflage: the whole frame fades to a faint shimmer (its black fills step aside so nothing shows its outline)
    A.camo += ((s.camo > 0 ? 1 : 0) - A.camo) * damp(s.camo > 0 ? 10 : 5, dt);
    if (A.camo > 0.002 || A.camoWas) {
      const op = 1 - A.camo * (0.84 + 0.08 * Math.sin(t * 19) * Math.sin(t * 7.3)), hide = A.camo > 0.35;
      root.traverse(x => {
        const m = x.material; if (!m) return;
        if (x.isMesh && m.color && m.color.getHex() < 0x101010) { if (x.visible === hide) x.visible = !hide; return; }   // a black fill
        if (m.userData.op0 === undefined) { m.userData.op0 = m.opacity; if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } }
        m.opacity = m.userData.op0 * op;
      });
      A.camoWas = A.camo > 0.002;
    }
  }

  const api = {
    root, opts: o, anim: A,
    update,
    get head() { return ink; },
    // live changes; returns true when applied without a rebuild
    set(patch = {}) {
      const sp = patch.spirit; Object.assign(o, patch); if (sp) o.spirit = { ...o.spirit, ...sp };
      if (sp) { if (Object.keys(sp).some(k => !['color', 'heat'].includes(k))) buildHead(); else ink.set(sp); }
      if ('color' in patch || sp) setColors();
      if ('tail' in patch) A.tailInit = false;
      return true;
    },
    dispose() { root.remove(ball); for (const r of [root, ball]) r.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); },
  };
  return api;
}
