// The Beast avatar: a compact little fox-wolf with the player's ink spirit riding as its head.
// Paper look (Moss 2026-12-17: "sturdier, huskier, more like a fox or wolf with a thicker, fuller tail", then "less
// creepy/gangly, more compact/chibi and cool/elegant. Still solid, very low poly"): the bones carry one solid clay
// body, rebuilt each frame: a round trunk hanging below the back line, short sturdy legs in dark socks (opts.legs),
// a pale collar (ears off since 2026-12-19; opts.ears brings them back) seating a bigger head, and a full brush of a tail tipped with white brew.
// The spine and tail are one angular line of a few bones (neck, back, tail); scapula and pelvis hang the legs off
// the shoulders and hips; front and hind legs each have their own Z of three bones, ending at the paw (no toe: Moss
// 2026-12-15). A few rib hoops give the chest some depth. Proportions follow Moss's skeleton sketch of 2026-12-15.
// Everything here is visual: it reads the avatar's movement state (src/sim/avatar.js) each frame and animates
// the frame procedurally (gait cycles, spine flex, banking, a spring tail). It never changes the sim state.
//
//   const b = makeBeast(opts, CONTENT.avatars.beast, { groundAt });  scene.add(b.root);   // groundAt(x, z): terrain height (flat 0 if left out)
//   each frame: b.update(viewState, dt, t, camera, events)   // viewState: x y z heading speed vx vy vz yawRate accel ground
//                                                             // (+ tail { on, g, a } and camo, sim/beast.js)
// The tail swing (Moss 2026-12-16): while viewState.tail is out the tail pulls out long and sleek to the sim's ball
// (angle a round the hips, grown g) and its brew tuft swells into the applicator ball; rooted, the Beast braces: chest
// down between spread forelegs, hips up, leaning away from the ball, the tail's middle trailing behind a fast swing.
// Camouflage (viewState.camo > 0) fades the whole frame to a faint shimmer.
// The rolling orb (Moss 2026-12-18: "curl up and hurl with/inside the potion"): while viewState.ride is set the Beast
// tucks its legs, rounds its back, tucks its head and wraps its tail round itself, and tumbles head over heels inside a
// see-through shell of white brew the size of the sim's orb (move.orb.r), rolling with the distance covered.
// An air jump (event jump with n >= 1: the Spring paws double jump) is a quick tucked front flip.
// b.anim.saddle { p, q } is where a pack sits on its back, in root space (art/cargo-pack.js follows it).
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { PAPER } from './paper.js';
import { ClayBuf, clay } from './claymesh.js';
import { Halo } from './halos.js';
import { makeBottle } from './assets.js';

// Moss's Beast defaults of 2026-12-15 (pasted from the viewer's Copy settings)
export const BEAST_DEFAULTS = {
  height: 0.6,      // shoulder height (world units); opts.scale multiplies it (the game uses LOOKS.beast.scale)
  length: 0.75,     // shoulders to hips, as a share of height
  neck: 0.2,       // neck length, as a share of height
  neckUp: 0.8,        // neck angle above level (rad)
  head: 1.4,       // spirit size
  legBend: 1,    // leg bone length: longer bones fold into a deeper Z
  legs: 0.56,     // how long the legs are (1 = the long legs of the first line frame; shorter stands lower and reads chibi)
  ears: 0,        // size of two ears on the collar behind the head (0 = none: Moss had them taken off, 2026-12-19, "earlike pokes on the top of the neck"; was 1)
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
  tail: 1.2,        // tail length, as a share of height (1.4 until its root moved out onto the rump, 2026-12-19)
  tailCurl: -0.15,    // extra curl toward the tip (+ up, - down)
  tailFlow: 1.5,    // looser = more lag and whip (2.5 until Moss found it too wobbly, 2026-12-19)
  color: 0xfff1cc,  // frame lines
  spirit: { color: 0xc49bff }, // ink spirit options over Moss's ink defaults (INK_DEFAULTS)
};
// [min, max, step, label, group]
export const BEAST_RANGES = {
  height: [0.6, 1.6, 0.05, 'Height', 'Body'], length: [0.8, 2, 0.05, 'Length', 'Body'], neck: [0.2, 0.9, 0.05, 'Neck', 'Body'],
  neckUp: [0, 1.4, 0.05, 'Neck angle', 'Body'], head: [0.5, 2, 0.05, 'Head size', 'Body'], legBend: [0.95, 1.4, 0.01, 'Leg Z', 'Body'], legs: [0.4, 1, 0.02, 'Leg length', 'Body'], ears: [0, 1.6, 0.05, 'Ears', 'Body'],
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
// where the tail leaves the body: back along the spine from the hip joint, and a little down (shares of height)
const TAIL_ROOT = { back: 0.24, down: 0.02 };
// the tail's calm sway when slow (Moss 2026-12-19: stiffer, more graceful, less floppy): amp = how far it swings
// (rad, at the tip), rate = how fast (rad/s), lag = how far the wave trails down the tail, flick = the stalk's tip
// twitch; keep = share of its own motion the tail keeps each 1/120 s (less = steadier); tipLoose = how much softer
// the tip's spring is than the root's
const TAIL_SWAY = { amp: 0.2, rate: 1.15, lag: 1.4, flick: 0.18, keep: 0.8, tipLoose: 0.35 };
// the ruff's profile: [how far back along the neck, radius], in body heights
const RUFF = [[-0.02, 0.1], [0.05, 0.225], [0.13, 0.25], [0.21, 0.16]];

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
  // paper look: the whole body is one clay mesh re-cut from the bones each frame (drawBody below)
  const cb = PAPER.on ? new ClayBuf(2048) : null;
  if (cb) { root.remove(spine.obj, legs.obj, shadow.obj); root.add(cb.mesh); }
  // the tail swing's applicator ball: a low-poly white brew orb on the tail tip (unit size; scaled to the sim's ball)
  const ball = new THREE.Group();   // on the root only while it is out (so a plain run costs no extra draws)
  root.userData.ball = ball;
  if (cb) { const m = clay(c => c.ball({ color: 0xdfe9ee, top: 0xffffff, glow: [0.35, 0.7], lod: 1.2 }), { own: true }); ball.add(m); ball.userData.core = new THREE.Group(); }   // paper: a ball of white brew
  else { const ico = new THREE.IcosahedronGeometry(1, 1);
    const fill = new THREE.Mesh(ico, new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(ico), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 }));
    const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.45, 0)), new THREE.LineBasicMaterial({ color: 0xbff7ff, transparent: true, opacity: 0.7 }));
    ball.add(fill, edges, core); ball.userData.core = core; }
  // the pounce's bottle of white brew, held crosswise in the mouth under the head (sim/pounce.js); made the first time it
  // is needed and on the root only while it is held. It keeps showing through the camouflage (its materials are the
  // shared bottle ones, which the fade must not touch), so the player can see where their shimmering Beast is.
  let mouth = null;
  const mouthBottle = () => { if (!mouth) { mouth = new THREE.Group(); const b = makeBottle('white'); b.rotation.z = Math.PI / 2; b.position.x = (b.userData.height || 1) * 0.5; mouth.add(b);
    mouth.traverse(x => { x.userData.noCamo = true; }); root.userData.mouth = mouth; } return mouth; };
  // the spirit rides as the head
  const headMount = new THREE.Group(), headOff = new THREE.Group(); root.add(headMount); headMount.add(headOff);
  let ink = null;
  const buildHead = () => {
    if (ink) headOff.remove(ink.root);
    ink = makeInkSpirit({ ...INK_DEFAULTS, ...o.spirit, legs: false, mounted: true });
    headOff.add(ink.root);
  };
  buildHead();
  const col = { frame: new THREE.Color(), spirit: new THREE.Color(), tip: new THREE.Color(), shadow: new THREE.Color(0x3a4a52), tmp: new THREE.Color(), low: new THREE.Color(), pale: new THREE.Color(), sock: new THREE.Color(), belly: new THREE.Color(), crest: new THREE.Color(), brew: new THREE.Color(0xf4f9ff) };
  const LOW = new THREE.Color(0xb98a5e), WHITE = new THREE.Color(0xffffff), SOCK = new THREE.Color(0x3d2a26), CUT_SHADOW = 0x1a3a4a;
  const setColors = () => { col.frame.set(o.color); col.spirit.set(o.spirit.color ?? INK_DEFAULTS.color); col.tip.copy(col.frame).multiplyScalar(0.55); col.low.copy(col.frame).lerp(LOW, 0.55); col.pale.copy(col.frame).lerp(WHITE, 0.7); col.sock.copy(col.frame).lerp(SOCK, 0.72); col.belly.copy(col.frame).lerp(WHITE, 0.4); col.crest.copy(col.pale).lerp(col.spirit, 0.45); };
  setColors();

  // animation state (visual only)
  const A = { phase: 0, air: 0, rise: 0, power: 0, f: 1, vy0: 5, land: 0, landPw: 0, sq: 0, sqv: 0, pitch: 0, roll: 0, bend: 0, acc: 0, lastT: 0, gaitW: {}, tailInit: false, camo: 0, camoWas: false, root: 0, pc: 0, spin: 0, tailA: null, curl: 0, tumble: 0, flip: 0, lift: 0,
    saddle: { p: new THREE.Vector3(), q: new THREE.Quaternion(), on: false },   // where a pack sits on the back, in root space (art/cargo-pack.js follows it)
    tail: Array.from({ length: TAIL_N + 1 }, () => ({ p: new THREE.Vector3(), q: new THREE.Vector3() })), neckY: null };
  const G = {}; // blended gait params
  const V = () => new THREE.Vector3();
  const S = V(), H = V(), TR = V(), T = V(), K = V(), N = V(), Nm = V(), J = V(), B = V(), r1 = V(), r2 = V(), pivot = V(), tmp = V(), tmp2 = V(), fwd = new THREE.Vector3(0, 0, 1), back = new THREE.Vector3(0, 0, -1);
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


  // ---- paper look: the solid body. Everything is in root space, from the bones update() has just placed.
  // Compact and chibi (Moss 2026-12-17: "less creepy/gangly, more compact/chibi and cool/elegant"): one deep, round
  // trunk hangs BELOW the back line and swallows the upper legs, so only short, sturdy lower legs show under it; they
  // end blunt, in dark socks. A pale ruff with two swept-back points seats the spirit's head, and the brush of a tail
  // ends in a tuft of white brew, which is what swells into the applicator ball in the tail swing.
  const _r = V(), _f = V(), _dn = V(), _c = V(), _e = V(), _a = V(), _u = V(), _w = V();
  const TAIL_PTS = Array.from({ length: TAIL_N * 2 + 1 }, () => [0, 0, 0]);
  // a leg: shoulder or haunch (mostly inside the trunk) and a short lower leg, thick and blunt at the ground
  function drawLeg(front, h, J, knee, ankle, paw, girdleTop) {
    const up = _c.lerpVectors(J, girdleTop, front ? 0.5 : 0.35), low = front ? knee : ankle, rEnd = (front ? 0.064 : 0.062) * h;
    _e.subVectors(low, paw).normalize().multiplyScalar(rEnd).add(paw);   // the rounded end just touches the ground
    cb.grad(paw.y + 0.04 * h, col.sock, paw.y + 0.36 * h, col.frame);   // dark socks, as on a fox
    if (front) {
      cb.capsule(up.x, up.y, up.z, 0.16 * h, knee.x, knee.y, knee.z, 0.1 * h, 6, true, true);
      cb.capsule(knee.x, knee.y, knee.z, 0.094 * h, _e.x, _e.y, _e.z, rEnd, 5, false, true);
    } else {
      cb.capsule(up.x, up.y, up.z, 0.2 * h, knee.x, knee.y, knee.z, 0.115 * h, 6, true, true);
      cb.capsule(knee.x, knee.y, knee.z, 0.105 * h, ankle.x, ankle.y, ankle.z, 0.074 * h, 5, false, true);
      cb.capsule(ankle.x, ankle.y, ankle.z, 0.072 * h, _e.x, _e.y, _e.z, rEnd, 5, false, true);
    }
  }
  function drawBody(h, sw, breathe, gy, alt, sp01, ballG, ballR, thin) {
    // the trunk: a loft of hoops from the neck tip to the rump. [bone point, half width, depth, rise above the back line]
    const k = sw / (0.2 * h), rd = o.ribDepth / 0.4 * breathe;
    const secs = [[N, 0.1, 0.2, 0.07], [Nm, 0.19 * k, 0.36, 0.07], [S, 0.31 * k, 0.54 * rd, 0.06], [T, 0.305 * k, 0.53 * rd, 0.045], [K, 0.26 * k, 0.44 * rd, 0.04], [H, 0.265 * k, 0.41 * rd, 0.04]];
    _r.set(1, 0, 0).applyQuaternion(bodyQ);
    cb.grad(S.y - 0.5 * h, col.belly, S.y - 0.05 * h, col.frame); cb.open(8);   // pale belly under a coloured back
    cb.ring(N.x, N.y, N.z, 1, 0, 0, 0, 1, 0, 0);
    for (let i = 0; i < secs.length; i++) {
      const [c, w, d, top] = secs[i], a = secs[Math.max(0, i - 1)][0], b = secs[Math.min(secs.length - 1, i + 1)][0];
      _f.subVectors(a, b).normalize(); _dn.crossVectors(_r, _f).normalize();   // across the spine, pointing down
      _c.copy(c).addScaledVector(_dn, (d / 2 - top) * h);
      cb.ring(_c.x, _c.y, _c.z, _r.x, _r.y, _r.z, _dn.x, _dn.y, _dn.z, w * h, d / 2 * h, Math.PI / 8);
    }
    // round off behind the croup, where the tail leaves
    _f.subVectors(K, H).normalize(); _dn.crossVectors(_r, _f).normalize(); _c.copy(H).addScaledVector(_f, -0.15 * h).addScaledVector(_dn, 0.15 * h);
    cb.ring(_c.x, _c.y, _c.z, _r.x, _r.y, _r.z, _dn.x, _dn.y, _dn.z, 0.17 * h * k, 0.15 * h, Math.PI / 8); cb.ring(_c.x - _f.x * 0.07 * h, _c.y - _f.y * 0.07 * h, _c.z - _f.z * 0.07 * h, 1, 0, 0, 0, 1, 0, 0);
    // a proud pale chest under the neck
    _f.subVectors(S, T).normalize(); _dn.crossVectors(_r, _f).normalize(); _c.copy(S).addScaledVector(_f, 0.1 * h).addScaledVector(_dn, 0.26 * h * rd);
    cb.grad(_c.y - 0.2 * h, col.belly, _c.y + 0.2 * h, col.pale); cb.ball(_c.x, _c.y, _c.z, 0.235 * h * k, 6, 0.2 * h, 0.18 * h, 3);
    // the ruff: a pale faceted collar that seats the spirit's head, and two pointed ears behind it, tipped in the
    // spirit's colour (they lie back at a gallop and in a stalk)
    _a.subVectors(N, Nm).normalize(); _u.copy(_r).addScaledVector(_a, -_r.dot(_a)).normalize(); _w.crossVectors(_a, _u); if (_w.y < 0) _w.negate();   // _a along the neck, _u across, _w up
    const cx = N.x + _a.x * 0.02 * h, cy = N.y + _a.y * 0.02 * h, cz = N.z + _a.z * 0.02 * h, E = o.ears ?? 1;
    cb.grad(cy - 0.3 * h, col.belly, cy + 0.2 * h, col.pale); cb.open(6);
    for (const [back, r] of RUFF) cb.ring(cx - _a.x * back * h, cy - _a.y * back * h - back * 0.25 * h, cz - _a.z * back * h, _u.x, _u.y, _u.z, _w.x, _w.y, _w.z, r * h * k, r * h * 1.08, Math.PI / 6);
    if (E > 0.01) {
      const perk = clamp(1 - 0.7 * sp01 - 0.6 * (A.gaitW.stalk || 0) - 0.7 * A.root - 0.8 * A.pc, 0, 1), len = 0.34 * h * E, out = 0.3 + 0.1 * perk, bk = 0.95 - 0.75 * perk;   // perked: up and a little out; laid back: along the neck
      for (const sd of [1, -1]) {
        const bx = cx + (_u.x * sd * 0.13 + _w.x * 0.13 - _a.x * 0.1) * h, by = cy + (_u.y * sd * 0.13 + _w.y * 0.13 - _a.y * 0.1) * h, bz = cz + (_u.z * sd * 0.13 + _w.z * 0.13 - _a.z * 0.1) * h;
        _e.copy(_w).addScaledVector(_u, sd * out).addScaledVector(_a, -bk).normalize().multiplyScalar(len);
        cb.grad(by, col.pale, by + len * 0.8, col.crest); cb.capsule(bx, by, bz, 0.085 * h * E, bx + _e.x, by + _e.y, bz + _e.z, 0, 4, false, false);
      }
    }
    // the tail: a full brush, thickest past the middle, ending in a round tuft of white brew. Smoothed through the
    // spring chain's points. In the tail swing it pulls out long and sleek, and the tuft opens into a cup round the ball.
    const pts = TAIL_PTS; let n = 0; for (let i = 0; i < TAIL_N; i++) { const a = tailLocal[Math.max(0, i - 1)], b = tailLocal[i], c = tailLocal[i + 1], d = tailLocal[Math.min(TAIL_N, i + 2)];
      let q = pts[n++]; q[0] = b.x; q[1] = b.y; q[2] = b.z; q = pts[n++]; q[0] = 0.5625 * (b.x + c.x) - 0.0625 * (a.x + d.x); q[1] = 0.5625 * (b.y + c.y) - 0.0625 * (a.y + d.y); q[2] = 0.5625 * (b.z + c.z) - 0.0625 * (a.z + d.z); }
    { const q = pts[n++], e = tailLocal[TAIL_N]; q[0] = e.x; q[1] = e.y; q[2] = e.z; }
    const cut = Math.round((n - 1) * 0.72), fat = 0.19 * h * (o.tailFat ?? 1) * (1 - 0.3 * sp01);   // sleeker as it streams out at speed
    const brush = u => (0.4 + 0.6 * smooth(0, 0.5, u)) * (1 - 0.68 * smooth(0.6, 1, u)), cord = u => 0.55 - 0.25 * u;
    const rad = u => Math.max(fat * lerp(brush(u), cord(u), ballG * 0.45) * thin, u > 0.9 ? ballR * 0.62 * smooth(0.9, 1, u) : 0);
    let lo = Infinity, hi = -Infinity; for (let i = 0; i <= cut; i++) { lo = Math.min(lo, pts[i][1]); hi = Math.max(hi, pts[i][1]); }
    cb.grad(lo - fat, col.low, hi + fat, col.frame);
    cb.tube(pts.slice(0, cut + 1), t => rad(t * cut / (n - 1)), 6, 'open');
    cb.flat(col.brew, 0.3 + 0.3 * ballG); cb.tube(pts.slice(cut), t => rad((cut + t * (n - 1 - cut)) / (n - 1)) * 1.04, 6, ballG > 0.5 ? 'open' : 'cap');
    // a cut-paper shadow on the ground, smaller the higher the beast is
    const hs = clamp(1 - alt / (2.2 * h), 0.25, 1), rx = h * 0.4 * hs, rz = o.length * h * 0.72 * hs, y = gy + 0.025;
    cb.flat(CUT_SHADOW); for (let i = 0; i < 10; i++) { const a0 = i / 10 * TAU, a1 = (i + 1) / 10 * TAU; cb.v(0, y, 0); cb.v(Math.sin(a0) * rx, y, Math.cos(a0) * rz); cb.v(Math.sin(a1) * rx, y, Math.cos(a1) * rz); }
  }

  // the rolling orb's shell: see-through white brew round the curled-up Beast (unit size; on the root only while it rides)
  const shell = new THREE.Group(), shellIn = new THREE.Group(); shell.add(shellIn); root.userData.shell = shell;
  if (cb) { const m = clay(c => c.ball({ color: 0xdfe9ee, top: 0xffffff, glow: [0.35, 0.7], lod: 1.4 }), { own: true, opacity: 0.42 }); m.material.depthWrite = false; m.renderOrder = 2; shellIn.add(m); }
  else { const ico = new THREE.IcosahedronGeometry(1, 1); shellIn.add(new THREE.LineSegments(new THREE.EdgesGeometry(ico), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }))); }
  const shellHalo = PAPER.on ? new Halo(0xeaf6ff, 1, 0.22) : null;
  const qYaw = new THREE.Quaternion(), qTum = new THREE.Quaternion(), XAX = new THREE.Vector3(1, 0, 0), YAX = new THREE.Vector3(0, 1, 0), curlC = new THREE.Vector3(), curlW = new THREE.Vector3();
  function update(s, dt, t, camera = null, events = []) {
    dt = Math.min(dt, 0.1);
    // the rolling orb: curl up and tumble with the distance covered; the rest of the rig sees a Beast tucked up at a standstill
    const riding = !!(s.ride && move?.orb);
    // an air jump (the Spring paws upgrade, sim/avatar.js) is a quick tucked front flip
    if (A.flip > 0 && !riding) { A.flip = Math.min(1, A.flip + dt / 0.42); A.tumble = TAU * smooth(0, 1, A.flip); if (A.flip >= 1) { A.flip = 0; A.tumble = 0; } }
    else A.flip = 0;
    A.curl += ((riding ? 1 : A.flip > 0 ? 0.75 * Math.sin(Math.PI * A.flip) : 0) - A.curl) * damp(riding ? 16 : 14, dt);
    A.lift += ((riding ? 1 : 0) - A.lift) * damp(10, dt);
    if (riding) { A.tumble += Math.hypot(s.vx, s.vz) * dt / move.orb.r; s = { ...s, speed: 0, vx: 0, vz: 0, vy: 0, yawRate: 0, accel: 0, ground: false, tail: null }; A.power = 0; }
    else if (A.tumble && !A.flip) { const up = Math.round(A.tumble / TAU) * TAU, d = up - A.tumble; A.tumble = Math.abs(d) <= 16 * dt ? 0 : A.tumble + Math.sign(d) * 16 * dt; }   // uncurled: rolls the short way back onto its feet, quickly
    const curl = A.curl;
    // the movement's speedScale slows every gait: pose by the unscaled ("nominal") speed, step at the real one
    const ks = move?.speedScale ?? 1, h = o.height * (o.scale ?? 1), spR = Math.hypot(s.vx, s.vz), sp = spR / ks, yaw = s.yawRate || 0;
    const sN = s.speed / ks, sp01 = clamp(sp / (move?.maxSpeed || 10), 0, 1);
    blendGait(s.ground ? sN : Math.max(sN, sp));
    for (const e of events) {
      if (e.type === 'jump' && e.n >= 1 && !s.ride) A.flip = 1e-4;   // an air jump: flip
      if (e.type === 'jump') { A.sqv += 2.2 * h; A.power = e.power; A.f = 0; A.vy0 = Math.sqrt(2 * (move?.gravity ?? 30) * lerp(move?.jumpHeight ?? 1, move?.jumpHeightRun ?? 1.5, e.power)); if (ink) ink.body.sv += 3; }
      if (e.type === 'land') { A.land = 1; A.landPw = A.power; A.sqv -= Math.min(4, e.impact * 0.28) * h; if (ink) ink.body.sv -= Math.min(5, e.impact * 0.35); }
    }
    // stride: longer and quicker with speed; turning on the spot still steps
    const turnStep = Math.abs(yaw) * 0.35 * h, eff = Math.max(sN, turnStep);
    // stride grows with speed in body heights per second, so a small beast keeps the same cadence as a big one;
    // paws step at the real speed so they stay planted
    const strideLen = h * o.stride * (0.5 + 0.3 * eff / h) * (0.4 + 0.6 * (o.legs ?? 1)), freq = Math.max(s.speed, turnStep) / strideLen;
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

    root.position.set(s.x, s.y, s.z); root.rotation.set(0, s.heading, 0);
    // the ground under the body (terrain in the game, flat 0 in the viewer); the rig works relative to it
    const floor = groundAt ? groundAt(s.x, s.z) : 0, alt = Math.max(0, s.y - floor);
    const cosH = Math.cos(s.heading), sinH = Math.sin(s.heading);
    // ---- the spine, in root space (x left, y up, z forward; ground at y = floor - s.y)
    const ph = A.phase, duty = G.duty, flexW = G.flex * o.flex;
    // gallop flex: back rounds up when gathered (hinds under the body) and stretches flat when extended
    const flexWave = Math.cos(TAU * (ph - 0.95)) * flexW * moving;
    const L = o.length * h * (1 - 0.14 * flexWave - 0.25 * curl) * (1 + A.air * key(lf, LEAP_F, LEAP.stretch) * lpw * o.reach * 0.5);
    // rooted for the tail swing: it crouches a little, braced
    const TS = s.tail && move?.tail ? s.tail : null; A.root += ((TS?.on ? 1 : 0) - A.root) * damp(10, dt);
    // crouched for a pounce (sim/pounce.js): flat to the ground, hips a touch up and wiggling faster as the aim winds up
    const PC = s.pounce?.ph === 'crouch' ? s.pounce : null; A.pc += ((PC ? 1 : 0) - A.pc) * damp(PC ? 12 : 8, dt);
    const pc = A.pc, wig = pc * Math.sin(t * (9 + 10 * (PC?.k || 0))) * (0.3 + 0.7 * (PC?.k || 0));
    // braced for the swing: chest down between spread forelegs, hips up to anchor the tail, leaning away from the ball
    // (more the faster it goes round). bSide: which side of the body the ball is on; A.spin: how fast it swings (rad/s)
    let bSide = 0;
    if (TS) { const da = A.tailA === null ? 0 : Math.atan2(Math.sin(TS.a - A.tailA), Math.cos(TS.a - A.tailA)); A.tailA = TS.a; if (dt > 1e-4) A.spin += (clamp(da / dt, -16, 16) - A.spin) * damp(10, dt); bSide = Math.sin(TS.a - s.heading); }
    else { A.tailA = null; A.spin *= Math.exp(-8 * dt); }
    const brace = A.root, lean = brace * bSide * (0.14 + 0.16 * clamp(Math.abs(A.spin) / 10, 0, 1));
    const lg = o.legs ?? 1, crouch = h * ((G.crouch + A.air * 0.05) * lg * lg + 0.05 * brace + 0.75 * (1 - lg) + 0.3 * pc);   // (short legs have less room to crouch)
    // footfall load per girdle: a girdle sinks while its paws carry weight, and rises between
    const legP = i => frac(ph + G.off[i]);
    const load = (i, j) => { let l = 0; for (const k of [i, j]) { const p = legP(k); if (p < duty) l += Math.sin(Math.PI * p / duty); } return l; };
    const meanLoad = 4 * duty / Math.PI, bobA = G.bob * o.bob * h * lg * moving * (1 - A.air);
    const yS = h - crouch - bobA * (load(0, 1) - meanLoad) + A.sq * lg - 0.2 * h * brace - 0.06 * h * pc, yH = h * 1.02 - crouch * 0.8 + 0.07 * h * pc - 0.15 * h * (1 - lg) - bobA * (load(2, 3) - meanLoad) + A.sq * lg + 0.03 * h * brace;
    // back: withers S -> mid back T -> loin K -> croup H, a few straight bones
    S.set(0, yS, L / 2); H.set(0, yH, -L / 2);
    const arch = (o.arch + 0.2 * flexWave + A.air * lerp(0.08, key(lf, LEAP_F, LEAP.arch) * o.reach * 0.5, lpw) + 0.06 * landW + 0.32 * curl) * h - (G.crouch > 0.1 ? 0.04 * h : 0);   // (curled up: a round back)
    T.set(0, lerp(yS, yH, 0.36) + arch * 0.85, L / 2 - L * 0.36); K.set(0, lerp(yS, yH, 0.7) + arch * 0.8, L / 2 - L * 0.7);
    // body rotation (pitch + roll) about the middle of the back
    pivot.set(0, (yS + yH) / 2, 0);
    eul.set(-A.pitch, 0, A.roll + lean, 'YXZ'); bodyQ.setFromEuler(eul);
    const rot = v => v.sub(pivot).applyQuaternion(bodyQ).add(pivot);
    rot(S); rot(H); rot(T); rot(K);
    // walking rock: each girdle tilts up on the side of its planted paw and shifts over it (the hips less)
    const stanceOf = i => { const p = legP(i); return p < duty ? Math.sin(Math.PI * p / duty) : 0; };
    const rockW = o.sway * moving * (1 - A.air) * ((A.gaitW.walk || 0) + 0.7 * (A.gaitW.stalk || 0) + 0.35 * (A.gaitW.trot || 0));
    const rockS = rockW * (stanceOf(0) - stanceOf(1)), rockH = rockW * (stanceOf(2) - stanceOf(3)) * 0.6;
    eul.set(-A.pitch, 0, A.roll + lean + 0.28 * rockS, 'YXZ'); qS.setFromEuler(eul);
    eul.set(-A.pitch, 0, A.roll + lean + 0.28 * rockH, 'YXZ'); qH.setFromEuler(eul);
    const shiftS = 0.09 * h * rockS + 0.02 * h * brace * bSide, shiftH = 0.09 * h * rockH - 0.1 * h * brace * bSide + 0.05 * h * wig;   // (braced: the hips swing out away from the ball; crouched: the wiggle)
    S.x += shiftS; H.x += shiftH; T.x += lerp(shiftS, shiftH, 0.36); K.x += lerp(shiftS, shiftH, 0.7);
    // curve into a turn: head and tail swing toward the inside
    const bendAt = v => { v.x += A.bend * (v.z * v.z) / Math.max(0.5, h); return v; };
    bendAt(S); bendAt(H); bendAt(T); bendAt(K);
    // neck: two bones; lower in fast gaits and stalking, level-ish in a leap; the head stays steadier than the body
    const nAng = o.neckUp + G.neck - A.pitch * 0.5 + A.air * (A.rise - 0.5) * 0.3 + 0.2 * brace - 1.7 * curl - 0.75 * pc, nl = o.neck * h;   // (crouched: head low and forward)   // (curled up: the head tucked down to the chest)
    N.set(0, Math.sin(nAng) * nl, Math.cos(nAng) * nl).applyQuaternion(bodyQ).add(S);
    bendAt(N);
    // the neck soaks up most of the shoulders' sway; the head keeps some of it
    N.x -= shiftS * 0.55;
    if (A.neckY === null) A.neckY = N.y;
    A.neckY += (N.y - A.neckY) * damp(s.ground ? 18 : 30, dt); N.y = lerp(N.y, A.neckY, 0.6);
    Nm.lerpVectors(S, N, 0.5); Nm.y += nl * 0.12; Nm.z -= nl * 0.06;
    // girdle joints, offset to each side: shoulder joint below-forward of the withers, hip joint below-behind the croup
    const sw = o.stance * h;
    // where a pack sits: on top of the back behind the shoulders, turned with the spine (rocking and leaning with it)
    { const sd = A.saddle; _f.subVectors(T, K).normalize(); _r.set(1, 0, 0).applyQuaternion(bodyQ); _r.addScaledVector(_f, -_r.dot(_f)).normalize(); _dn.crossVectors(_f, _r);
      bodyM.makeBasis(_r, _dn, _f); sd.q.setFromRotationMatrix(bodyM); sd.p.lerpVectors(T, K, 0.3).addScaledVector(_dn, 0.04 * h); sd.on = true; }
    const girdle = (out, front, side) => { out.set(side * sw, front ? -0.25 * h : -0.16 * h, front ? 0.11 * h : -0.09 * h).applyQuaternion(front ? qS : qH).add(front ? S : H); return bendAt(out); };

    // ---- tail: spring chain in world space so it lags, streams and whips
    root.updateMatrixWorld(true); inv.copy(root.matrixWorld).invert();
    const tailLen = o.tail * h, seg = tailLen / TAIL_N;
    // the root sits out on the rump, where the brush leaves the body (Moss 2026-12-19: it joined "too far into the
    // body"; it used to start at the hip joint, deep inside the trunk)
    TR.subVectors(H, K).normalize().multiplyScalar(TAIL_ROOT.back * h).add(H); TR.y -= TAIL_ROOT.down * h;
    const baseAng = G.tail + A.air * (0.35 - A.rise * 0.5) + flexWave * -0.25 + Math.max(0, -A.acc) * 0.01 - 0.35 * A.pc;   // (crouched: low)
    // slow: a calm, graceful sway that travels down the tail (Moss 2026-12-19: "stiffer and more graceful, less floppy
    // wagging"; it was a big whole-tail wag); fast: stiff, straight and sleek
    const slow = (1 - sp01) ** 1.5, SW = TAIL_SWAY;
    // slow: a relaxed, happy upward sweep along the whole tail; fast: it straightens out
    const tipCurl = o.tailCurl * (1 - 0.85 * sp01), happy = 0.34 * slow;
    const flick = ((A.gaitW.stalk || 0) + A.pc) * Math.max(0, Math.sin(t * 2.3)) ** 6 * Math.sin(t * 9) * SW.flick;   // (stalking or crouched: a twitch of the tip)
    const T0 = A.tail[0];
    tmp.copy(TR).applyMatrix4(root.matrixWorld); T0.p.copy(tmp); T0.q.copy(tmp);
    if (!A.tailInit) { for (let i = 1; i <= TAIL_N; i++) { tmp2.set(0, 0, -seg * i).add(TR).applyMatrix4(root.matrixWorld); A.tail[i].p.copy(tmp2); A.tail[i].q.copy(tmp2); } A.tailInit = true; }
    // rest pose, segment by segment, in root space
    rest.copy(TR); let ang = baseAng; const sub = Math.max(1, Math.ceil(dt / (1 / 120))), h2 = dt / sub;
    const restPts = tailLocal;
    restPts[0].copy(TR);
    for (let i = 1; i <= TAIL_N; i++) {
      const u = i / TAIL_N; ang += happy * (1.2 - 0.4 * u) + tipCurl * 0.5 * u * u;
      const side = (SW.amp * slow * Math.sin(t * SW.rate - u * SW.lag) + flick * u * u) * u;
      rest.add(tmp.set(Math.sin(side) * seg, Math.sin(ang) * seg, -Math.cos(ang) * Math.cos(side) * seg).applyQuaternion(bodyQ));
      restPts[i].copy(rest);
    }
    // the tail swing: the tail stretches out straight (a slight upward bow) to the sim's ball, grown g, angle a round the hips
    let segNow = seg, ballG = 0;
    if (TS && TS.g > 0.001) {
      const TC = move.tail, R = TC.reach * (0.35 + 0.65 * TS.g); ballG = TS.g;
      tmp2.set(s.x + Math.sin(TS.a) * R, s.y + TC.height * (0.5 + 0.5 * TS.g), s.z + Math.cos(TS.a) * R).applyMatrix4(inv);   // the ball, in root space
      // a slight upward bow, and the middle of the tail trails behind the ball as it swings round
      const len = tmp2.distanceTo(TR), lag = clamp(A.spin / 11, -1, 1) * len * 0.2, ca = Math.cos(TS.a - s.heading), sa = Math.sin(TS.a - s.heading);
      let path = 0; rest.copy(TR);
      for (let i = 1; i <= TAIL_N; i++) { const u = i / TAIL_N, bow = Math.sin(Math.PI * u); tmp.lerpVectors(TR, tmp2, u); tmp.y += bow * len * 0.1; tmp.x -= ca * lag * bow; tmp.z += sa * lag * bow;
        path += tmp.distanceTo(rest); rest.copy(tmp); restPts[i].lerp(tmp, ballG); }
      segNow = lerp(seg, path / TAIL_N, ballG);
    }
    const stiff = 220 / (o.tailFlow * o.tailFlow) * (1 + 6 * sp01 * sp01) * (1 + 5 * ballG), floorY = root.matrixWorld.elements[13] - alt + 0.02;
    for (let k = 0; k < sub; k++) {
      for (let i = 1; i <= TAIL_N; i++) {
        const P = A.tail[i], u = i / TAIL_N, kk = stiff * (1 - SW.tipLoose * u * (1 - 0.7 * sp01));   // the tip a little looser, so it still follows through
        tmp.copy(restPts[i]).applyMatrix4(root.matrixWorld);
        // damp only the motion relative to the running body, so speed alone never drags the tail around
        const bx = s.vx * h2, by = s.vy * h2, bz = s.vz * h2, dmp = lerp(SW.keep, 0.7, sp01);
        const vx = (P.p.x - P.q.x) - bx, vy = (P.p.y - P.q.y) - by, vz = (P.p.z - P.q.z) - bz;
        P.q.copy(P.p);
        P.p.x += bx + vx * dmp + (tmp.x - P.p.x) * kk * h2 * h2; P.p.y += by + vy * dmp + (tmp.y - P.p.y) * kk * h2 * h2 - 0.4 * h2 * h2; P.p.z += bz + vz * dmp + (tmp.z - P.p.z) * kk * h2 * h2;
      }
      for (let it = 0; it < 2; it++) for (let i = 1; i <= TAIL_N; i++) { const a = A.tail[i - 1].p, b = A.tail[i].p; tmp.subVectors(b, a); const l = tmp.length() || 1; b.copy(a).addScaledVector(tmp, segNow / l); if (b.y < floorY) b.y = floorY; }
    }
    for (let i = 0; i <= TAIL_N; i++) tailLocal[i].copy(A.tail[i].p).applyMatrix4(inv);
    // curled up: the tail wraps down round the hips and forward under the belly, along one side
    if (curl > 0.001) {
      curlC.set(0, pivot.y - 0.08 * h, 0);
      const a0 = Math.atan2(H.y - curlC.y, H.z - curlC.z), R0 = Math.hypot(H.y - curlC.y, H.z - curlC.z);
      for (let i = 1; i <= TAIL_N; i++) {
        const u = i / TAIL_N, a = a0 + u * Math.PI * 1.15, R = lerp(R0, 0.5 * h, u);
        tmp.set(0.2 * h * Math.sin(u * Math.PI * 0.8), curlC.y + Math.sin(a) * R, curlC.z + Math.cos(a) * R);
        tailLocal[i].lerp(tmp, curl);
      }
    }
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
    legs.begin(); if (cb) { cb.begin(); cb.grad(0.42 * h, col.low, 1.02 * h, col.frame); }
    let pawLow = Infinity;
    const gy = floor - s.y, sweepK = moving * Math.min(duty * strideLen, 1.1 * h * lg), liftH = h * lg * G.lift * moving;
    for (let i = 0; i < 4; i++) {
      const front = i < 2, side = i % 2 === 0 ? 1 : -1, p = legP(i);
      girdle(J, front, side);
      const lb = o.legBend, l1 = h * lg * (front ? 0.36 : 0.4) * lb, l2 = h * lg * (front ? 0.37 * lb + 0.12 : 0.4 * lb), l3 = h * lg * 0.26;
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
      paw.set(side * sw * (0.92 + Math.abs(A.roll) * 0.5) * (1 + (front ? 0.55 : 0.2) * brace), py, pz + (front ? 0.14 : -0.04) * h * brace);
      // leap pose relative to the girdle joint, keyed on the flight phase; a standing hop (pw 0) tucks everything up
      let leapBeta = null;
      if (A.air > 0.001) {
        const Rz = o.reach * 0.5 * (0.6 + 0.4 * lpw);
        if (front) tmp.set(paw.x, J.y - h * lg * lerp(HOP.frontY, key(lf, LEAP_F, LEAP.frontY), lpw), J.z + h * lerp(HOP.frontZ, key(lf, LEAP_F, LEAP.frontZ) * Rz, lpw));
        else { tmp.set(paw.x, J.y - h * lg * lerp(HOP.hindY, key(lf, LEAP_F, LEAP.hindY), lpw), J.z + h * lerp(HOP.hindZ, key(lf, LEAP_F, LEAP.hindZ) * Rz, lpw)); leapBeta = lerp(HOP.hindBeta, key(lf, LEAP_F, LEAP.hindBeta), lpw); }
        paw.lerp(tmp, A.air);
      }
      // just landed from a leap: the forelegs take the weight and the hind paws plant forward, under the belly
      if (!front && landW > 0.001) { paw.z = lerp(paw.z, J.z + 0.32 * h, landW); paw.y = lerp(paw.y, pgy, landW); }
      const c = col.frame;
      if (front) {
        // shoulder -> elbow -> paw: two bones, the forearm ends on the ground
        ik(J, paw, l1, l2, back, knee, tmp2); paw.copy(tmp2);
        pawLow = Math.min(pawLow, paw.y);
        if (cb) { drawLeg(true, h, J, knee, null, paw, S); continue; }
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
      pawLow = Math.min(pawLow, paw.y);
      if (cb) { drawLeg(false, h, J, knee, ankle, paw, H); continue; }
      legs.v(H, c); legs.v(J, c);
      legs.v(J, c); legs.v(knee, c); legs.v(knee, c); legs.v(ankle, c); legs.v(ankle, c); legs.v(paw, c);
    }
    // ---- ribs: hoops hanging down and back from the front of the back, shallower toward the belly
    const nr = cb ? 0 : Math.round(o.ribs), breathe = 1 + 0.035 * Math.sin(t * 2.2) * (1 - moving * 0.5);
    if (cb) drawBody(h, sw, breathe, gy, alt, sp01, ballG, out ? move.tail.ball * ballG : 0, clamp(Math.sqrt(seg / segNow), 0.8, 1));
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
    legs.end(); if (cb) cb.end();
    root.userData.pawY = pawLow;   // the lowest paw, in root space (tests check it stands on the ground)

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
    // ---- the pounce: a bottle in its mouth while crouched and in the leap (gone as it bursts)
    const holds = !!s.pounce;
    if (holds !== !!mouth?.parent) { if (holds) root.add(mouthBottle()); else root.remove(mouth); }
    if (holds) { const w = rH * 1.15; mouth.position.copy(headMount.position).addScaledVector(tmp, rH * 0.95); mouth.position.y -= rH * 1.0; mouth.rotation.set(0.25, 0.65, -0.2); mouth.scale.setScalar(w * 2 / (mouth.children[0].userData.height || 1)); }   // (turned a little, so it reads from behind and from the side)
    // ---- camouflage: the whole frame fades to a faint shimmer (its black fills step aside so nothing shows its outline)
    A.camo += ((s.camo > 0 ? 1 : 0) - A.camo) * damp(s.camo > 0 ? 10 : 5, dt);
    if (A.camo > 0.002 || A.camoWas) {
      const op = 1 - A.camo * (0.84 + 0.08 * Math.sin(t * 19) * Math.sin(t * 7.3)), hide = A.camo > 0.35;
      root.traverse(x => {
        const m = x.material; if (!m || x.userData.noCamo) return;
        if (x.isMesh && m.color && m.color.getHex() < 0x101010) { if (x.visible === hide) x.visible = !hide; return; }   // a black fill
        if (m.userData.op0 === undefined) { m.userData.op0 = m.opacity; if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } }
        m.opacity = m.userData.op0 * op;
      });
      A.camoWas = A.camo > 0.002;
    }
    // ---- the rolling orb: tumble head over heels about the curled body's middle, inside the shell
    const tum = Math.abs(A.tumble) > 1e-3 || curl > 0.002;
    if (tum) {
      curlC.set(0, pivot.y - 0.08 * h, 0);
      qYaw.setFromAxisAngle(YAX, s.heading); qTum.setFromAxisAngle(XAX, A.tumble);
      root.quaternion.copy(qYaw).multiply(qTum);
      // the middle rises to the orb's centre as it curls up
      curlW.copy(curlC).applyQuaternion(qYaw).add(root.position); curlW.y += ((move?.orb?.r ?? curlC.y) - curlC.y) * curl * A.lift;   // (not in a flip)
      root.position.copy(curlW).sub(tmp.copy(curlC).applyQuaternion(root.quaternion));
    }
    if (riding) {
      if (shell.parent !== root) { root.add(shell); if (shellHalo) root.add(shellHalo); }
      const r = move.orb.r * (0.4 + 0.6 * curl);
      shell.position.copy(curlC); shell.scale.setScalar(r); shell.quaternion.copy(qTum).invert();   // the shell stays upright: the Beast tumbles inside it
      shellIn.rotation.y = t * 0.6;
      if (shellHalo) { shellHalo.position.copy(curlC); shellHalo.scale.set(r * 2.3, r * 2.3, 1); }
    } else if (shell.parent === root) { root.remove(shell); if (shellHalo) root.remove(shellHalo); }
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
    dispose() { root.remove(ball); root.remove(shell); for (const r of [root, ball, shell]) r.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); },
  };
  return api;
}
