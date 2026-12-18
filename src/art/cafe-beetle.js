// The Cozy beetle: the walking cafe as a chibi, squat dung beetle that spirits live in.
//
//   const b = makeCafeBeetle(BEETLE_STYLES.cozy);   scene.add(b.g);
//   each frame: b.updateLegs(phase, moving, 0, tuck)   b.aim(yaw, pitch)   b.setEnergy(glow, max)   b.tick(t, dt)
//   riders:     b.seats.pilot / b.seats.gunner / b.seats.counter are groups to hold a player's spirit (or a bot);
//               b.setPilot(k) fades the head shell away (k 0..1) so the spirit becomes the head; b.setGunner(k)
//               opens the launcher seat; b.setCounter(k) lights the serving window for whoever works the counter.
//
// Parts (Moss, 2026-12-15):
// - body: a big round wing-cover dome on a short pronotum, an ellipsoid head (no eyes; the pilot's orb is its mind)
// - abdomen: the energy sac poking out behind the wing covers; it swells with stored Glow, sized by the capacity
// - launcher: a swivel base (yaw) and a separate nozzle (pitch) so both follow the player's aim, with a seat on
//   top where the gunner's spirit appears
// - legs: one thin line per bone, low and splayed, and tucked under the body while the cafe is open, so they
//   stay clear of the counter window
// - lived-in cafe bits: counter bay with ledge, awning and sign, portholes, a stove chimney with smoke, a crystal
//   antenna lantern, glow conduits, fairy lights, an exit hatch for avatars
// - a little ecosystem riding along: moss, mushrooms, a fern, a snail, moths at the lantern, a dangling spider
// Static decor is batched (art/batch.js) so the whole model stays around 20 draw calls.
import * as THREE from 'three';
import { wire, polyline, halo, shellGeo, rimLine, shellLine, makeBeetle, BEETLE_STYLES, SHELL, RIM, LIMB, HULL } from './assets.js';
import { makeBatch, makeDots } from './batch.js';
import { makeGlowSac } from './glow-sac.js';
import { makeGolem } from './golems.js';
import { PAPER } from './paper.js';
import { PAL, M, mix, rng, clay } from './claymesh.js';
const lerp = (a, b, k) => a + (b - a) * k;

// ---------------------------------------------------------------- paper look: chunky stone, wood and plants
// Moss 2026-12-18: the whole cafe should feel chunky stone, wood and plant, and the launcher's nozzle a chunky stone
// blossom trumpet. In the paper look the shell is hewn stone, the pronotum and trim are carved wood, a garden grows
// on top and the nozzle is a stone flower. The wire look (landing diorama) keeps its old shapes.
const ST = { lo: 0x5a5368, mid: 0x857c90, hi: 0xaea4b4, deep: 0x3a3446 };
const SAND = { lo: 0x7e6a52, mid: 0xa48e6c, hi: 0xc9b48c };   // warm sandstone, for every other row of slats
const WD = { lo: PAL.bark, mid: PAL.wood, hi: PAL.woodTop, dark: mix(PAL.bark, 0x1c1210, 0.35) };
const LEAF = [PAL.moss, PAL.mossLight, mix(PAL.moss, 0xb8e07a, 0.45), PAL.mossDark];
const BLOSSOM = mix(PAL.stoneTop, 0xff8fa8, 0.42), BLOSSOM_D = mix(PAL.stone, 0xd0607e, 0.3);
// a shape's corners nudged by a seeded amount (the same nudge for every copy of a corner, so it stays closed):
// hewn stone. k: how far, out: the share of it that may push outward (0 = only inward)
function hewn(k, seed, out = 0.5) {
  const R = rng(seed), seen = new Map();
  return v => { const key = `${Math.round(v.x * 60)},${Math.round(v.y * 60)},${Math.round(v.z * 60)}`;
    if (!seen.has(key)) seen.set(key, 1 + (R() - (1 - out)) * k); v.multiplyScalar(seen.get(key)); };
}
// a placement matrix that turns a cut-paper leaf (clay.js leaf(): along +x, width along z) to point along dir with
// its face toward up, length len, width wid
const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
function leafM(p, dir, up, len, wid) {
  _x.set(...dir).normalize(); _z.crossVectors(_x, _y.set(...up)).normalize(); _y.crossVectors(_z, _x);
  return new THREE.Matrix4().makeBasis(_x, _y, _z).multiply(new THREE.Matrix4().makeScale(len, len, wid)).setPosition(p[0], p[1], p[2]);
}
// a placement that stands a shape on point p with its up along n
const loop = pts => [...pts, pts[0]];
// everything clay c adds until c.calm() sways in the wind, k at full height: rooted at y0, swaying fully h above it
const sway = (c, k, y0, h, phase = 0) => { c.wind = { k, y0, h, pow: 1.5 }; c.phase = phase; };
const _q = new THREE.Quaternion(), _UP = new THREE.Vector3(0, 1, 0);
function standM(p, n, s = [1, 1, 1], spin = 0) {
  _q.setFromUnitVectors(_UP, _y.set(...n).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(_UP, spin));
  return new THREE.Matrix4().compose(new THREE.Vector3(...p), _q, new THREE.Vector3(...s));
}
// the stone blossom trumpet: a thick-walled bell along +z from the throat (z 0) to its five-petal lip (z ~0.66),
// built in clay c. Moss 2026-12-18.
export function blossomTrumpet(c, { petals = 5, sides = 15, veins = true } = {}) {
  // [radius, along]: up the outside to the lip, then back down the inside, so the lip is a chunky stone rim
  const prof = [[0.13, 0], [0.15, 0.16], [0.2, 0.32], [0.29, 0.45], [0.41, 0.55], [0.5, 0.61], [0.5, 0.67], [0.4, 0.63], [0.28, 0.53], [0.18, 0.4], [0.11, 0.22], [0.09, 0.05]];
  const lobe = (v, w) => { const a = Math.atan2(v.z, v.x), k = THREE.MathUtils.smoothstep(v.y, 0.3, 0.62), cs = Math.cos(a * petals);
    const r = 1 + 0.2 * cs * k; v.x *= r; v.z *= r; v.y -= 0.07 * (1 - cs) * 0.5 * k * w; };
  c.at(new THREE.Matrix4().makeRotationX(Math.PI / 2), () => {
    c.lathe(prof, { smooth: false, sides, color: ST.mid, top: BLOSSOM, warp: v => lobe(v, 1) });
    // a pale vein up the middle of each petal, carved proud of the bell
    if (veins) for (let i = 0; i < petals; i++) { const a = i / petals * Math.PI * 2, at = (r, y) => [Math.cos(a) * r * (1 + 0.2 * THREE.MathUtils.smoothstep(y, 0.3, 0.62)), y, Math.sin(a) * r * (1 + 0.2 * THREE.MathUtils.smoothstep(y, 0.3, 0.62))];
      c.tube([at(0.2, 0.32), at(0.3, 0.46), at(0.43, 0.56), at(0.53, 0.64)], [0.022, 0.03], { color: BLOSSOM_D, top: BLOSSOM, sides: 3 }); }
  });
}

const TAU = Math.PI * 2;
const WARM = 0xffc070, AMBER = 0xffa040, GLOW = 0x9ff5e6, TEAL = 0x7fe0d0, ROSE = 0xff6f91, ROSE_D = 0x0a0508, WOOD = 0x8a7a60;
const MOSS = 0x8be36b, MOSS_D = 0x4f8a3e, CAPS = [0x6fa8ff, 0xff9f6b, 0xc49bff];

export const COZY_DEFAULTS = {
  size: 1,                 // whole model scale
  dome: [1.75, 1.25, 1.5], // wing-cover dome radii (x, y up, z long)
  pro: [1.42, 0.62, 0.7],  // pronotum shield radii
  head: [0.68, 0.54, 0.6], // ellipsoid head radii
  y: 0.86,                 // body centre height (low: a squat beetle on short legs)
  abdomen: 1,              // energy sac size at full capacity
  legReach: 1,             // how far the feet splay out
  launcher: 0.6,           // launcher size (Moss 2026-12-16: smaller; was 0.82)
  decor: 1,                // 0 hides the creatures and cafe trim (for metamorphosis stages later)
  headLift: 0.16,          // head raised over the pronotum (Moss 2026-12-15)
  abdLift: 0.4,            // energy sac raised (Moss 2026-12-15), then level with the body (Moss 2026-12-18; was 0.16)
  lumber: 1,               // how much the body plods, rolls and nods with the steps
  ornate: 1,               // 0: the plain young beetle (no roof slats, sapling or bloom stalk; the young stage, art/larva.js)
  turret: 1,               // 0: no launcher yet (the young stage)
  twist: 1,                // how far the roll and sway lag from head to abdomen (a twisting wave, Moss 2026-12-15)
};

// segments of an ellipse ring (rx, rz at height y) as polyline points
const ring = (rx, rz, y, n = 24, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.sin(a) * rx, y, Math.cos(a) * rz]; });
const ellipsoid = (rx, ry, rz, w = 10, h = 7) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz);

// the plodding lumber of the body at walk phase `phase` (moving 0..1): its dip, roll, yaw sway and head nod.
// The cabin's Glow tank uses it too, so the liquid inside sloshes in step with the walk outside.
export function lumberAt(phase, moving, lumber = COZY_DEFAULTS.lumber) {
  const L = lumber * moving, step = Math.abs(Math.cos(phase));   // step: 1 at each footfall (two per stride)
  return { dy: L * (0.075 * step * step - 0.05), roll: L * 0.05 * Math.sin(phase), yaw: L * 0.032 * Math.sin(phase - 0.4), nod: L * 0.07 * Math.sin(phase * 2 + 0.7) };
}

export function makeCafeBeetle(S0 = {}, over = {}) {
  const S = { ...COZY_DEFAULTS, ...S0, ...over };
  const PP = PAPER.on;   // paper look: stone, wood and plants (see the top of this file)
  const C = PP ? { shell: ST.mid, head: ST.lo, rim: WD.hi, limb: WD.lo, hull: HULL, groove: ST.deep, ...(over.colors || {}) }
    : { shell: SHELL, rim: RIM, limb: LIMB, hull: HULL, groove: 0x8f8468, ...(over.colors || {}) };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.rotation.order = 'YXZ'; body.scale.setScalar(S.size);
  const [ex, ey, ez] = S.dome, [px, py, pz] = S.pro, [hx, hy, hz] = S.head, y = S.y;
  const zD = -0.35, zP = zD + ez * 0.98, zH = zP + pz * 0.72 + hz * 0.42, yH = y - 0.04 + S.headLift;
  const domeTop = y + ey;
  const B = makeBatch();
  const sw = (geo, t, line = C.shell, fill = C.hull) => B.wire(geo, line, fill, t);

  // ---------------------------------------------------------------- shell: dome, pronotum, seams
  const eT = uz => 1 - Math.max(0, -uz) * 0.06, pT = uz => 1 - Math.max(0, uz) * 0.14;
  const onTop = (rx, ry, rz, ux, uz) => Math.sqrt(Math.max(0, 1 - ux * ux - uz * uz)) * ry;
  if (PP) B.clay(c => {
    // the wing covers: one hewn stone boulder, flat underneath, split by a deep seam with a groove down each cover
    c.ball({ m: M(0, y, zD, 0, 0, 0, ex, ey, ez), dome: 0.38, lod: 2, color: S.ornate ? ST.deep : ST.lo, top: S.ornate ? ST.lo : ST.hi, warp: hewn(0.06, 3, 0.12) });   // (under the slats; the young beetle's bare stone is paler)
    c.tube(shellLine(ex, ey, ez, eT, 0, -0.97, 0.92).map(([a, b, d]) => [a, y + b - 0.02, zD + d]), 0.06, { color: ST.deep, sides: 4 });
    for (const s of [-1, 1]) c.tube(shellLine(ex, ey, ez, eT, s * 0.5, -0.85, 0.85, 12).map(([a, b, d]) => [a, y + b - 0.03, zD + d]), 0.035, { color: ST.deep, sides: 3 });
    // the pronotum: a hewn stone shield bound with three thick wooden straps, pegged down
    const yP = y + 0.08;
    c.ball({ m: M(0, yP, zP, 0, 0, 0, px, py, pz), dome: 0.38, lod: 1.5, color: ST.lo, top: ST.hi, warp: hewn(0.07, 5, 0.2) });
    for (const uz of [-0.45, 0.05, 0.5]) c.tube(Array.from({ length: 9 }, (_, i) => { const ux = -0.97 + 1.94 * i / 8, ux2 = ux * Math.sqrt(Math.max(0, 1 - uz * uz)); return [ux2 * px * 1.02, yP + onTop(px, py, pz, ux2, uz) * 1.02 + 0.01, zP + uz * pz]; }), 0.05, { color: WD.mid, top: WD.hi, sides: 3 });
    for (const [ux, uz] of [[-0.55, 0.32], [0.55, 0.32], [-0.55, -0.38], [0.55, -0.38]]) c.ball({ m: M(ux * px, yP + onTop(px, py, pz, ux, uz) + 0.02, zP + uz * pz, 0, 0, 0, 0.05), color: ST.hi, lod: 0.3 });
    c.tube(loop(rimLine(px, py, pz, pT, 20)).map(([a, b, d]) => [a * 1.01, yP + b, zP + d * 1.01]), 0.045, { color: WD.dark, sides: 4 });
    // a thick wooden collar where the head sits
    c.tube(Array.from({ length: 13 }, (_, i) => { const a = i / 12 * TAU; return [Math.cos(a) * hx * 0.9, yH + Math.sin(a) * hy * 0.86, zP + pz * 0.8]; }), 0.06, { color: WD.mid, top: WD.hi, sides: 3 });
  });
  else {
    sw(shellGeo(ex, ey, ez, 14, 9, eT, 'z'), { p: [0, y, zD] });
    B.line(shellLine(ex, ey, ez, eT, 0, -0.97, 0.92), C.shell, { t: { p: [0, y, zD] } });
    for (const s of [-1, 1]) B.line(shellLine(ex, ey, ez, eT, s * 0.45, -0.85, 0.85, 12), C.groove, { t: { p: [0, y, zD] } });
    B.line(rimLine(ex, ey, ez, eT, 40), C.rim, { loop: true, t: { p: [0, y, zD] } });
    sw(shellGeo(px, py, pz, 10, 6, pT, 'x'), { p: [0, y + 0.08, zP] });
    B.line(rimLine(px, py, pz, pT, 28), C.rim, { loop: true, t: { p: [0, y + 0.08, zP] } });
    // panel seams and rivets on the pronotum: it's a machine someone keeps up
    for (const s of [-1, 1]) B.line(ring(px * 0.62, pz * 0.62, 0, 8, s * 0.35, s * 1.25).map(([a, , c]) => [a, y + 0.08 + py * 0.78, zP + c]), C.groove);
    // collar ring where the head sits
    { const col = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU; col.push([Math.cos(a) * hx * 0.88, yH + Math.sin(a) * hy * 0.85, zP + pz * 0.8]); } B.line(col, C.rim); }
  }

  // ---------------------------------------------------------------- head: an ellipsoid shell that the pilot replaces
  const head = new THREE.Group(); head.position.set(0, yH, zH); body.add(head);
  // paper: a hewn stone block (it fades as the pilot's spirit takes its place)
  const headGeo = PP ? (() => { const g = new THREE.IcosahedronGeometry(1, 1), p = g.attributes.position, w = hewn(0.12, 9, 0.3), v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { w(v.fromBufferAttribute(p, i)); if (v.y < 0) v.y *= 0.75; p.setXYZ(i, v.x * hx, v.y * hy, v.z * hz); } g.computeVertexNormals(); return g; })() : ellipsoid(hx, hy, hz, 10, 7);
  const headShell = wire(headGeo, C.head ?? C.shell, C.hull); head.add(headShell);
  const headMats = [headShell.userData.lines.material, headShell.userData.fill.material]; headMats.forEach(m => { m.transparent = true; });
  // the dung beetle's toothed shovel lip under the head, and clubbed antennae
  const lip = []; for (let i = 0; i <= 10; i++) { const a = -0.95 + 1.9 * i / 10, r = i % 2 ? 0.9 : 1.02; lip.push([Math.sin(a) * hx * r, -hy * 0.55, Math.cos(a) * hz * r + 0.05]); }
  if (PP) B.clay(c => {
    // paper: a chunky stone shovel with five blunt teeth, and antennae of twig, each clubbed with a fan of leaves
    const at = (a, r) => [Math.sin(a) * hx * r, yH - hy * 0.55, zH + Math.cos(a) * hz * r + 0.05];
    c.tube(Array.from({ length: 9 }, (_, i) => at(-0.95 + 1.9 * i / 8, 0.98)), 0.06, { color: ST.lo, top: ST.mid, sides: 4 });
    for (let i = 0; i < 5; i++) { const a = -0.8 + 1.6 * i / 4, p = at(a, 1.06); c.slab(0.13, 0.09, 0.12, { m: M(p[0], p[1] - 0.01, p[2], 0, a, 0), color: ST.deep, top: ST.lo, rough: 0.03, seed: 20 + i }); }
    for (const s of [-1, 1]) {
      const a0 = [s * hx * 0.55, yH + hy * 0.55, zH + hz * 0.5], a1 = [s * hx * 1.15, yH + hy * 1.25, zH + hz * 0.95];
      c.tube([a0, [s * hx * 0.95, yH + hy * 1.05, zH + hz * 0.62], a1], [0.045, 0.03], { color: WD.lo, top: WD.mid, sides: 4, curve: true });
      sway(c, 0.25, a1[1] - 0.05, 0.4, s > 0 ? 0.2 : 0.7);
      [[0.5, 0.3], [0.15, 0.7], [-0.2, 0.55]].forEach(([dy, dz], i) => c.leaf({ m: leafM(a1, [s * 0.55, dy, dz], [s * 0.2, 1, -0.4], 0.3, 0.17), color: LEAF[i % 2 ? 0 : 3], top: LEAF[i % 2 ? 1 : 2], bend: 0.2 }));
      c.calm();
    }
  });
  else {
    B.line(lip.map(([a, b, c]) => [a, yH + b, zH + c]), C.rim);
    for (const s of [-1, 1]) {
      const a0 = [s * hx * 0.55, yH + hy * 0.55, zH + hz * 0.5], a1 = [s * hx * 1.15, yH + hy * 1.25, zH + hz * 0.95];
      B.line([a0, a1], C.limb);
      for (const [dy, dz] of [[0.2, 0.08], [0.1, 0.2], [-0.02, 0.24]]) B.line([a1, [a1[0] + s * 0.16, a1[1] + dy, a1[2] + dz]], C.shell);
    }
  }
  const pilotSeat = new THREE.Group(); pilotSeat.position.set(0, -hy * 0.35, 0); head.add(pilotSeat);
  const pilotGlow = halo(GLOW, 2.2, 0); head.add(pilotGlow);
  // the pilot's capsule (Moss 2026-12-18): inside the head sits a half-dome pod, a stone and wood bowl with a glass
  // canopy over it. Shut, the head's stone hides it; when someone steers, the stone fades and the pilot sits in the pod.
  let canopy = null;
  if (PP) {
    const cr = [hx * 0.8, hz * 0.8];
    head.add(clay(c => {
      c.at(M(0, -0.02, 0.02, 0, 0, 0, cr[0], 1, cr[1]), () => c.lathe([[0.02, -hy * 0.62], [0.55, -hy * 0.58], [0.88, -hy * 0.38], [1, -hy * 0.12], [1.06, 0], [0.94, 0.02], [0.86, -hy * 0.1]], { smooth: false, sides: 10, color: ST.lo, top: ST.mid }));
      c.tube(ring(cr[0] * 1.07, cr[1] * 1.07, -0.01, 14).map(([a, b, q]) => [a, b, q + 0.02]), 0.05, { color: WD.mid, top: WD.hi, sides: 4 });
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.26; c.ball({ m: M(Math.sin(a) * cr[0] * 1.07, 0.02, Math.cos(a) * cr[1] * 1.07 + 0.02, 0, 0, 0, 0.045), color: ST.hi, lod: 0.3 }); }
    }));
    canopy = new THREE.Group(); canopy.position.set(0, -0.01, 0.02); head.add(canopy);
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xcffaff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    canopy.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 5, 0, TAU, 0, Math.PI / 2).scale(cr[0] * 1.02, hy * 1.05, cr[1] * 1.02), glassMat));
    const ribs = new THREE.Group(); canopy.add(ribs);   // the canopy's frame: two arches of wood over the glass
    ribs.add(clay(c => { for (const a of [0, Math.PI / 2]) c.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return [Math.cos(t) * cr[0] * 1.04 * Math.cos(a), Math.sin(t) * hy * 1.07, Math.cos(t) * cr[1] * 1.04 * Math.sin(a)]; }), 0.035, { color: WD.mid, top: WD.hi, sides: 4 }); }, { own: true }));
    canopy.userData = { glassMat, ribs: ribs.children[0].material };
  }

  // ---------------------------------------------------------------- abdomen: the energy sac (swells with Glow)
  // hinged at the back edge of the wing covers, so it grows backward and down
  const abd = new THREE.Group(); abd.position.set(0, y - 0.05 + S.abdLift, zD - ez * 0.72); body.add(abd);
  // the sac itself (membrane, sloshing Glow liquid, core and sparks) is shared with the cabin's tank (art/glow-sac.js)
  const glowSac = makeGlowSac({ size: S.abdomen }); abd.add(glowSac.root);
  const sac = glowSac.swell, { AR, AZ } = glowSac;
  // glow conduits: tubes from the sac over the dome to the launcher (they brighten with the charge)
  const conduitMat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.8 });
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const u = -0.95 + i / 12 * 0.95, ux = s * 0.22, uy = Math.sqrt(Math.max(0, 1 - ux * ux - u * u)); const o = PP ? 1.09 : 1.03; pts.push(new THREE.Vector3(ux * ex * o, y + uy * ey * o + 0.02, zD + u * ez * 1.02)); }
    const cl = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), conduitMat); cl.userData.stripW = 0.045; body.add(cl);
  }

  // ---------------------------------------------------------------- counter bay on the right flank (-x)
  const wy = y + 0.22, wz = zD + 0.05, wx = -(ex * Math.sqrt(1 - (0.22 / ey) ** 2)) + 0.04, WL = 1.35, WH = 0.62;
  const win = new THREE.Group(); win.position.set(wx - 0.02, wy, wz); body.add(win);
  // arched window frame and glowing pane
  const arch = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; arch.push([0, WH * 0.2 + Math.sin(a) * WH * 0.32, Math.cos(a) * WL / 2]); }
  const winPts = [[0, -WH / 2, WL / 2], ...arch, [0, -WH / 2, -WL / 2]];
  const paneShape = new THREE.Shape(winPts.map(([, b, c]) => new THREE.Vector2(c, b)));
  B.glass(new THREE.ShapeGeometry(paneShape), AMBER, { p: [wx - 0.03, wy, wz], r: [0, -Math.PI / 2, 0] });
  const wp = ([a, b, c], dx = -0.05) => [wx + dx + a, wy + b, wz + c];
  if (PP) B.clay(c => {
    // paper: a carved wooden frame and mullion, set in an arch of chunky stone blocks
    c.tube(loop(winPts).map(q => wp(q, -0.06)), 0.055, { color: WD.mid, top: WD.hi, sides: 3 });
    c.tube([wp([0, -WH / 2, 0], -0.06), wp([0, WH * 0.52, 0], -0.06)], 0.035, { color: WD.lo, top: WD.mid, sides: 4 });
    const A = WL / 2 + 0.1, Bh = WH * 0.32 + 0.1;
    for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6, n = [Math.cos(a) / A, Math.sin(a) / Bh], p = wp([0, WH * 0.2 + Math.sin(a) * Bh, Math.cos(a) * A], -0.03);
      c.slab(0.16, 0.17, i === 3 ? 0.17 : 0.2, { m: M(p[0], p[1], p[2], Math.atan2(n[0], n[1]), 0, 0), color: ST.mid, top: i === 3 ? ST.hi : mix(ST.mid, ST.hi, 0.5), rough: 0.04, seed: 40 + i }); }
    for (const sz of [-1, 1]) for (const [b, h] of [[0.02, 0.2], [-0.2, 0.2]]) { const p = wp([0, b, sz * (WL / 2 + 0.1)], -0.03); c.slab(0.16, h, 0.18, { m: M(...p), color: ST.lo, top: ST.mid, rough: 0.04, seed: 50 + b * 10 + sz }); }
  });
  else {
    B.line(winPts, WARM, { loop: true, t: { p: [wx - 0.05, wy, wz] } });
    B.line(winPts.map(([a, b, c]) => [a, b * 1.12, c * 1.08]), 0x8a6a48, { loop: true, t: { p: [wx - 0.03, wy, wz] } });
    B.line([[0, -WH / 2, 0], [0, WH * 0.52, 0]], 0x8a6a48, { t: { p: [wx - 0.05, wy, wz] } });
  }
  // the ledge spirits are served across, its brackets, and a flower box under it
  const ledgeY = wy - WH / 2 - 0.04;
  if (PP) B.clay(c => {
    // paper: a thick plank counter on stout wooden brackets, and a planter box spilling leaves and flowers
    c.slab(0.48, 0.11, WL + 0.36, { m: M(wx - 0.21, ledgeY - 0.01, wz), color: WD.mid, top: WD.hi, rough: 0.02, seed: 61 });
    for (const z of [-WL / 2, WL / 2]) c.tube([[wx - 0.38, ledgeY - 0.06, wz + z], [wx - 0.02, ledgeY - 0.34, wz + z]], 0.045, { color: WD.lo, top: WD.mid, sides: 4 });
    c.slab(0.26, 0.2, WL * 0.82, { m: M(wx - 0.13, ledgeY - 0.25, wz), color: WD.lo, top: WD.mid, rough: 0.02, seed: 62 });
    sway(c, 0.35, ledgeY - 0.18, 0.3, 0.3);
    for (let i = 0; i < 8; i++) { const z = wz - WL * 0.36 + i * WL * 0.103, r = [wx - 0.16, ledgeY - 0.16, z];
      c.leaf({ m: leafM(r, [-0.7, 0.55 - (i % 3) * 0.25, (i % 2 ? 0.3 : -0.3)], [-0.3, 1, 0], 0.2 + (i % 3) * 0.04, 0.13), color: LEAF[i % 4 === 3 ? 0 : 3], top: LEAF[1 + (i % 2)], bend: 0.25 }); }
    c.calm();
    for (const [i, col] of [[1, 0xff9f6b], [3, 0xfff0d2], [4, 0xc49bff], [6, 0xffd27a]]) { const z = wz - WL * 0.36 + i * WL * 0.12;
      c.ball({ m: M(wx - 0.18, ledgeY - 0.1, z, 0, i, 0, 0.065, 0.045, 0.065), color: col, top: mix(col, 0xffffff, 0.35), lod: 0.5 }); }
  });
  else {
    B.wire(new THREE.BoxGeometry(0.42, 0.06, WL + 0.3), WARM, 0x0a0805, { p: [wx - 0.2, ledgeY, wz] });
    for (const z of [-WL / 2, WL / 2]) B.line([[wx - 0.36, ledgeY - 0.03, wz + z], [wx - 0.02, ledgeY - 0.3, wz + z]], WOOD);
    B.wire(new THREE.BoxGeometry(0.22, 0.16, WL * 0.8), WOOD, 0x0a0805, { p: [wx - 0.12, ledgeY - 0.24, wz] });
    for (let i = 0; i < 7; i++) { const z = wz - WL * 0.36 + i * WL * 0.12, h = 0.12 + (i % 3) * 0.05; B.line([[wx - 0.14, ledgeY - 0.16, z], [wx - 0.2 - (i % 2) * 0.05, ledgeY - 0.16 + h, z + 0.03]], MOSS); }
    for (const [i, c] of [[1, 0xff9f6b], [4, 0xc49bff], [6, 0xffd27a]]) { const z = wz - WL * 0.36 + i * WL * 0.12; B.edges(new THREE.OctahedronGeometry(0.035, 0), c, { p: [wx - 0.22, ledgeY + 0.04, z] }); }
  }
  // a cup and a little tip jar on the ledge
  B.wire(new THREE.CylinderGeometry(0.06, 0.045, 0.1, 6), 0xfff1cc, 0x0a0805, { p: [wx - 0.24, ledgeY + 0.08, wz - 0.4] });
  B.wire(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6), 0x9ff5e6, null, { p: [wx - 0.22, ledgeY + 0.1, wz + 0.42] });
  // scalloped awning over the bay
  const awY = wy + WH * 0.62, aw = [];
  for (let i = 0; i <= 8; i++) { const z = wz - WL / 2 - 0.12 + (WL + 0.24) * i / 8; aw.push([wx - 0.42, awY - (i % 2 ? 0.1 : 0), z]); }
  if (PP) B.clay(c => {
    // paper: an awning of big overlapping leaves sprouting from a gnarled branch over the arch
    const z0 = wz - WL / 2 - 0.2, z1 = wz + WL / 2 + 0.2;
    c.tube(Array.from({ length: 7 }, (_, i) => { const z = z0 + (z1 - z0) * i / 6; return [wx + 0.02 - Math.sin(i * 1.7) * 0.02, awY + 0.24 + Math.sin(i * 2.3) * 0.03, z]; }), [0.06, 0.045], { color: WD.lo, top: WD.mid, sides: 4 });
    sway(c, 0.3, awY + 0.2, 0.5, 0.6);
    for (let row = 0; row < 2; row++) for (let i = 0; i < 7 - row; i++) {
      const z = z0 + 0.08 + (z1 - z0 - 0.16) * (i + row * 0.5) / 6, dip = row ? 0.38 : 0.62, len = row ? 0.5 : 0.68;
      c.leaf({ m: leafM([wx + 0.02, awY + 0.26 + row * 0.05, z], [-Math.cos(dip), -Math.sin(dip), (i % 2 ? 0.08 : -0.08)], [-Math.sin(dip), Math.cos(dip), 0], len, row ? 0.3 : 0.38),
        color: LEAF[row ? 0 : 3], top: LEAF[(i + row) % 2 ? 1 : 2], bend: 0.12 });
    }
    c.calm();
  });
  else {
    B.line(aw, WARM).line([[wx - 0.04, awY + 0.22, wz - WL / 2 - 0.12], [wx - 0.42, awY, wz - WL / 2 - 0.12], [wx - 0.42, awY, wz + WL / 2 + 0.12], [wx - 0.04, awY + 0.22, wz + WL / 2 + 0.12]], WARM);
    for (let i = 0; i <= 8; i += 2) { const z = wz - WL / 2 - 0.12 + (WL + 0.24) * i / 8; B.line([[wx - 0.04, awY + 0.22, z], [wx - 0.42, awY, z]], 0xfff1cc); }
  }
  // hanging cup sign beside the window
  const sgZ = wz + WL / 2 + 0.32;
  if (PP) B.clay(c => c.tube([[wx + 0.02, awY + 0.05, sgZ], [wx - 0.36, awY + 0.05, sgZ], [wx - 0.36, awY - 0.08, sgZ]], 0.03, { color: WD.lo, top: WD.mid, sides: 4 }));
  else B.line([[wx - 0.02, awY + 0.05, sgZ], [wx - 0.36, awY + 0.05, sgZ], [wx - 0.36, awY - 0.08, sgZ]], WOOD);
  B.wire(new THREE.CircleGeometry(0.16, 8), WARM, 0x0a0805, { p: [wx - 0.36, awY - 0.25, sgZ], r: [0, Math.PI / 2, 0] });
  B.line([[0, -0.07, -0.06], [0, -0.07, 0.06], [0, 0.05, 0.07], [0, 0.05, -0.07], [0, -0.07, -0.06]], WARM, { t: { p: [wx - 0.38, awY - 0.25, sgZ] } });
  B.line([[0, 0.02, 0.07], [0, 0.0, 0.11], [0, -0.04, 0.07]], WARM, { t: { p: [wx - 0.38, awY - 0.25, sgZ] } });
  const winGlow = halo(AMBER, 2.6, 0.45); winGlow.position.set(wx - 0.15, wy, wz); body.add(winGlow);
  // whoever works the counter shows in the opening, leaning on the ledge and facing out (Moss 2026-12-15)
  const counterSeat = new THREE.Group(); counterSeat.position.set(wx - 0.12, ledgeY + 0.03, wz - 0.12); counterSeat.rotation.y = -Math.PI / 2; body.add(counterSeat);
  // a vine trailing off the awning, with a spider on a thread (it bobs: see tick)
  { const v = []; for (let i = 0; i <= 8; i++) v.push([wx - 0.42 - Math.sin(i * 0.6) * 0.04, awY - i * 0.07, wz - WL / 2 - 0.08 + Math.sin(i * 0.9) * 0.05]);
    if (PP) B.clay(c => { c.tube(v, [0.03, 0.018], { color: PAL.mossDark, sides: 3 });
      for (let i = 1; i < 8; i += 2) c.leaf({ m: leafM(v[i], [i % 4 === 1 ? 0.3 : -0.3, -0.2, i % 4 === 1 ? 0.6 : -0.6], [-1, 0.4, 0], 0.15, 0.1), color: LEAF[0], top: LEAF[1] }); });
    else { B.line(v, MOSS_D); for (let i = 1; i < 8; i += 2) B.edges(new THREE.TetrahedronGeometry(0.04, 0), MOSS, { p: v[i] }); } }
  const spider = new THREE.Group(); spider.position.set(wx - 0.42, awY - 0.02, wz + WL / 2 - 0.05); body.add(spider);
  const thread = polyline([[0, 0, 0], [0, -0.4, 0]], 0x6a6a7a); spider.add(thread);
  const spBody = new THREE.Group(); spider.add(spBody);
  spBody.add(wire(new THREE.OctahedronGeometry(0.05, 0), 0xc49bff, 0x07050a));
  { const legsP = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const a = -0.6 + i * 0.4; legsP.push([0, 0, 0], [s * 0.07, 0.03, a * 0.1], [s * 0.07, 0.03, a * 0.1], [s * 0.11, -0.05, a * 0.14]); }
    spBody.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(legsP.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: 0xc49bff }))); }

  // ---------------------------------------------------------------- lived-in bits: portholes, chimney, hatch, antenna
  // two warm portholes on the left flank (+x)
  for (const [u, v, r] of [[0.35, 0.3, 0.2], [-0.35, 0.18, 0.16]]) {
    const zz = zD + u * ez, yy = y + v * ey, xx = ex * Math.sqrt(Math.max(0, 1 - u * u - v * v)) + 0.01;
    const a = Math.atan2(u * ez, xx) * 0.6;
    B.glass(new THREE.CircleGeometry(r, 10), AMBER, { p: [xx, yy, zz], r: [0, Math.PI / 2 + a, 0] });
    if (PP) B.clay(c => c.at(M(xx + 0.01, yy, zz, 0, a, 0), () => {   // paper: a chunky stone ring with a wooden cross
      c.tube(ring(r * 1.12, r * 1.12, 0, 8).map(([a1, , q]) => [0, a1, q]), 0.06, { color: ST.lo, top: ST.hi, sides: 3 });
      c.tube([[0.01, -r, 0], [0.01, r, 0]], 0.025, { color: WD.lo, sides: 3 }); c.tube([[0.01, 0, -r], [0.01, 0, r]], 0.025, { color: WD.lo, sides: 3 });
    }));
    else {
      B.line(ring(r, r, 0, 12).map(([a1, , c]) => [0, a1, c]), WARM, { t: { p: [xx + 0.01, yy, zz], r: [0, a, 0] } });
      B.line(ring(r * 1.25, r * 1.25, 0, 12).map(([a1, , c]) => [0, a1, c]), 0x8a6a48, { t: { p: [xx, yy, zz], r: [0, a, 0] } });
      B.line([[0, -r, 0], [0, r, 0]], 0x8a6a48, { t: { p: [xx + 0.012, yy, zz], r: [0, a, 0] } });
    }
  }
  const portGlow = halo(AMBER, 1.8, 0.35); portGlow.position.set(ex * 0.95, y + 0.3, zD + 0.1); body.add(portGlow);
  // exit hatch on the left flank toward the back: the round door avatars leave by, with a little ramp
  const hu = -0.62, hv = -0.05, hzz = zD + hu * ez, hxx = ex * Math.sqrt(Math.max(0, 1 - hu * hu - hv * hv)) * 0.98, hyy = y + hv * ey;
  const hatch = new THREE.Group(); hatch.position.set(hxx + 0.02, hyy, hzz); hatch.rotation.y = Math.atan2(hu * ez, hxx) * 0.85; body.add(hatch);
  const door = new THREE.Group(); door.position.z = -0.3; hatch.add(door);   // hinged on the back edge
  if (PP) {   // paper: a round plank door in an arch of stone blocks
    B.clay(c => c.at(M(hxx + 0.02, hyy, hzz, 0, hatch.rotation.y, 0), () => {
      for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, p = [0, Math.sin(a) * 0.42, Math.cos(a) * 0.37];
        c.slab(0.14, 0.15, 0.2, { m: M(...p, Math.PI / 2 - a, 0, 0), color: ST.lo, top: ST.hi, rough: 0.04, seed: 70 + i }); }
    }));
    door.add(clay(c => {
      c.cyl(0.32, 0.32, { m: M(-0.02, 0, 0.3, 0, 0, -Math.PI / 2, 1.13, 0.07, 1), sides: 10, color: WD.mid, top: WD.hi });
      for (const dz of [-0.11, 0.11]) c.tube([[0.055, -0.34, 0.3 + dz], [0.055, 0.34, 0.3 + dz]], 0.018, { color: WD.dark, sides: 3 });
      c.ball({ m: M(0.08, 0, 0.5, 0, 0, 0, 0.04), color: ST.hi, lod: 0.3 });
    }));
  } else {
    B.line(ring(0.36, 0.3, 0, 16).map(([a1, , c]) => [0, a1 * 1.15, c]), 0x9fb4ff, { loop: true, t: { p: [hxx + 0.02, hyy, hzz], r: [0, hatch.rotation.y, 0] } });
    door.add(wire(new THREE.CircleGeometry(0.32, 10).scale(1, 1.13, 1).rotateY(Math.PI / 2).translate(0, 0, 0.3), 0x9fb4ff, 0x05060a));
    door.add(polyline([[0.01, 0, 0.5], [0.01, 0, 0.56]], 0x9fb4ff));
  }
  // the ladder hinges under the door: folded short and flat against the hull while walking or shut (Moss 2026-12-15),
  // swung down to the ground when the hatch opens. Built along local -y, rotated about the hinge (z).
  const rampLen = Math.hypot(0.56, hyy - 0.38), rampOut = Math.atan2(0.56, hyy - 0.38);
  const ramp = new THREE.Group(); ramp.position.set(hxx + 0.04, hyy - 0.36, hzz); body.add(ramp);
  const rp = [[0, 0, -0.3], [0, -rampLen, -0.32], [0, -rampLen, 0.28], [0, 0, 0.3]].map(([x, y, z]) => [x, y, z]);
  const rungs = [rp]; for (let i = 1; i < 4; i++) { const y = -rampLen * i / 4; rungs.push([[0, y, -0.3], [0, y, 0.28]]); }
  rungs.forEach(r => ramp.add(polyline(r, WOOD)));
  const hatchGlow = halo(0x9fb4ff, 1.4, 0); hatchGlow.position.set(hxx + 0.1, hyy, hzz); body.add(hatchGlow);
  // stove chimney out of the dome's upper back left, puffing smoke rings
  const chim = [ex * 0.42, y + ey * 0.83, zD - ez * 0.32];
  if (PP) B.clay(c => c.at(M(chim[0], chim[1], chim[2], 0, 0.3, -0.15), () => {   // paper: a stack of rough fieldstones
    [[0.36, 0.2, 0.02], [0.3, 0.2, 0.22], [0.27, 0.17, 0.41], [0.34, 0.08, 0.55]].forEach(([w, h, yy], i) =>
      c.slab(w, h, w * 0.92, { m: M(0, yy, 0, 0, i * 0.5, 0), color: i === 3 ? ST.mid : ST.lo, top: i === 3 ? ST.hi : ST.mid, rough: 0.05, seed: 80 + i }));
  }));
  else {
    B.wire(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 6), WOOD, 0x0a0805, { p: [chim[0], chim[1] + 0.25, chim[2]], r: [0, 0, -0.15] });
    B.wire(new THREE.CylinderGeometry(0.16, 0.12, 0.12, 6), WOOD, 0x0a0805, { p: [chim[0] + 0.08, chim[1] + 0.58, chim[2]], r: [0, 0, -0.15] });
  }
  const smokeTop = new THREE.Vector3(chim[0] + 0.09, chim[1] + 0.66, chim[2]);
  // the Brewor tends a little pot on the roof beside the stove chimney, so it shows from outside (Moss 2026-12-18)
  const brewSeat = new THREE.Group(); { const bx = 0.34, u = -0.5; brewSeat.position.set(bx, y + ey * Math.sqrt(Math.max(0, 1 - u * u - (bx / ex) ** 2)) * (PP ? 1.04 : 1), zD + u * ez); brewSeat.rotation.y = 2.2; } body.add(brewSeat);
  if (PP) B.clay(c => c.at(M(brewSeat.position.x + 0.2, brewSeat.position.y, brewSeat.position.z + 0.16), () => {   // the roof pot: stone, on three stubby feet
    c.lathe([[0.02, 0.03], [0.13, 0.05], [0.17, 0.13], [0.15, 0.22], [0.12, 0.23], [0.12, 0.2]], { smooth: false, sides: 8, color: ST.deep, top: ST.mid });
    c.cyl(0.11, 0.11, { m: M(0, 0.19, 0, 0, 0, 0, 1, 0.012, 1), sides: 8, color: 0xc49bff, top: 0xe2ccff, glow: 0.8 });
  }));
  const smoke = Array.from({ length: 4 }, () => { const r = polyline(ring(0.12, 0.12, 0, 9), 0x8a8f9a, { o: 0.6 }); r.position.copy(smokeTop); body.add(r); return r; });
  // crystal antenna on the pronotum: the cafe's lantern and beacon
  const antBase = [-px * 0.3, y + 0.08 + py * 0.85, zP - pz * 0.1];
  if (PP) B.clay(c => c.tube([antBase, [antBase[0] - 0.06, antBase[1] + 0.3, antBase[2] - 0.02], [antBase[0] - 0.05, antBase[1] + 0.58, antBase[2] - 0.08]], [0.045, 0.025], { color: WD.lo, top: WD.mid, sides: 4, curve: true }));
  else B.line([antBase, [antBase[0] - 0.05, antBase[1] + 0.55, antBase[2] - 0.08]], WOOD);
  const tip = new THREE.Vector3(antBase[0] - 0.05, antBase[1] + 0.68, antBase[2] - 0.08);
  B.wire(new THREE.OctahedronGeometry(0.13, 0).scale(0.7, 1.3, 0.7), GLOW, null, { p: tip.toArray() });
  B.glass(new THREE.OctahedronGeometry(0.11, 0).scale(0.7, 1.3, 0.7), GLOW, { p: tip.toArray() });
  const lamp = halo(GLOW, 1.6, 0.6); lamp.position.copy(tip); body.add(lamp);
  // a little radio dish on the back of the pronotum (sci-fi: the cafe listens for hungry spirits)
  // (paper: a little stone bloom on a stalk that listens, a small echo of the launcher's trumpet)
  if (PP && S.ornate) B.clay(c => { const b = [px * 0.45, y + 0.08 + py * 0.72, zP - pz * 0.35];
    c.tube([b, [b[0] + 0.02, b[1] + 0.22, b[2] - 0.03]], 0.03, { color: PAL.mossDark, top: PAL.moss, sides: 3 });
    c.at(M(b[0] + 0.02, b[1] + 0.2, b[2] - 0.03, -1.9, 0.4, 0, 0.42), () => blossomTrumpet(c, { sides: 10, veins: false })); });
  else {
    B.wire(new THREE.ConeGeometry(0.2, 0.08, 8, 1, true).rotateX(-0.9), 0xc4b490, 0x07060a, { p: [px * 0.45, y + 0.08 + py * 0.8, zP - pz * 0.35] });
    B.line([[px * 0.45, y + 0.08 + py * 0.72, zP - pz * 0.35], [px * 0.45, y + 0.08 + py * 0.95, zP - pz * 0.3]], 0xc4b490);
  }
  // fairy lights strung along the dome's rim
  const fairy = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI * (0.12 + 0.76 * i / 16) + Math.PI, sag = Math.abs(Math.sin(i * Math.PI / 2)) * 0.06; fairy.push([Math.sin(a) * -ex * 0.86 * (i % 2 ? 1 : 1), y + ey * 0.42 - sag, zD + Math.cos(a) * ez * 0.86]); }
  const fairyR = fairy.map(([a, b, c]) => [a, b, c]), fairyL = fairy.map(([a, b, c]) => [-a, b, c]);
  B.line(fairyR, 0x6a5a48).line(fairyL, 0x6a5a48);
  // paper: the wing covers are roofed in overlapping stone slats, four rows a side like shingles, each with a thick
  // scalloped lower lip (Moss 2026-12-18: roof-shell slats), with gaps left for the counter, the hatch and the portholes
  if (PP && S.ornate) B.clay(c => {
    const ROWS = [[0.1, 0.5], [0.44, 0.84], [0.78, 1.18], [1.12, 1.52]], TONE = [[SAND.mid, SAND.hi], [ST.lo, ST.hi], [SAND.lo, SAND.hi], [ST.deep, ST.mid]];
    const uz = z => (z - zD) / ez, port = [[0.35, 0.2], [-0.35, 0.16]];
    for (const side of [-1, 1]) ROWS.forEach(([f0, f1], r) => {
      // where this row may run along the body (u from back -0.9 to front 0.9), cut round what sits on the flank
      let cuts = [];
      if (side < 0 && f1 > 0.75) cuts.push([uz(wz - WL / 2 - 0.28), uz(wz + WL / 2 + 0.28)]);
      if (side > 0 && f1 > 1.3) cuts.push([uz(hzz) - 0.34, uz(hzz) + 0.34]);
      if (side > 0 && f1 > 1.1) for (const [u, rr] of port) cuts.push([u - (rr + 0.12) / ez, u + (rr + 0.12) / ez]);
      cuts = cuts.sort((a, b) => a[0] - b[0]);
      const spans = []; let u0 = -0.9; for (const [a, b] of cuts) { if (a > u0 + 0.08) spans.push([u0, a]); u0 = Math.max(u0, b); } if (u0 < 0.82) spans.push([u0, r === 0 ? 0.86 : 0.9]);
      for (const [a, b] of spans) slat(c, side, f0, f1, a, b, TONE[r], r);
    });
  });
  function slat(c, side, f0, f1, u0, u1, [lo, hi], r) {
    const nu = Math.max(3, Math.round((u1 - u0) * 10)), P = [], at = (f, u, o) => { const q = Math.sqrt(Math.max(0, 1 - u * u)), k = 1 + o;
      return [side * ex * eT(u) * Math.sin(f) * q * k, y + ey * Math.cos(f) * q * k, zD + u * ez * (1 + o * 0.6)]; };
    for (let i = 0; i <= nu; i++) { const u = u0 + (u1 - u0) * i / nu, sc = Math.abs(Math.cos((u + r * 0.13) * Math.PI / 0.26)), fb = f1 + 0.1 * sc;
      P.push(at(f0, u, 0.012), at((f0 + fb) / 2, u, 0.05), at(fb, u, 0.1), at(fb + 0.01, u, 0.01)); }
    const idx = [];
    for (let i = 0; i < nu; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k, b = a + 4; if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    for (const e of [0, nu]) { const a = e * 4; if ((side > 0) === (e === 0)) idx.push(a, a + 1, a + 2, a, a + 2, a + 3); else idx.push(a, a + 2, a + 1, a, a + 3, a + 2); }   // end caps
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.setIndex(idx); g.computeVertexNormals();
    c.add(g, { color: lo, top: hi });
  }
  // paper: a belt of thick wooden planks round the rim of the stone wing covers (gaps for the counter and the hatch)
  if (PP) B.clay(c => { const NP = 22;
    for (let i = 0; i < NP; i++) {
      const t = (i + 0.5) / NP * TAU, uz = Math.cos(t), ux = Math.sin(t), x = ux * eT(uz) * ex * 1.01, z = zD + uz * ez * 1.01;
      if ((x < 0 && Math.abs(z - wz) < WL / 2 + 0.22) || (x > 0 && Math.abs(z - hzz) < 0.5)) continue;
      const tx = Math.cos(t) * ex, tz = -Math.sin(t) * ez, len = Math.hypot(tx, tz) * TAU / NP * 0.94;
      c.slab(len, 0.2 + (i % 3) * 0.04, 0.12, { m: M(x, y - 0.03 + (i % 2) * 0.02, z, 0, Math.atan2(-tz, tx), 0), color: i % 2 ? WD.lo : WD.dark, top: i % 2 ? WD.hi : WD.mid, rough: 0.025, seed: 90 + i });
    } });
  const lights = makeDots([...fairyR.filter((_, i) => i % 2), ...fairyL.filter((_, i) => i % 2)], [0xff9f6b, 0x6fc8ff, 0x8be36b, 0xffd27a], 4); body.add(lights);

  // ---------------------------------------------------------------- the forest riding along
  if (S.decor) {
    if (PP) B.clay(c => {
      // paper: a little garden on the stone. A point on the wing covers at (u along, v up, side) and its outward normal
      const onDome = (u, v, side, k = 1) => { const p = [side * ex * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * k, y + v * ey * k, zD + u * ez * k];
        return { p, n: [p[0] / (ex * ex), (p[1] - y) / (ey * ey), (p[2] - zD) / (ez * ez)] }; };
      const R = rng(17);
      // moss carpets with grass blades
      for (const [u, v, side, w] of [[-0.45, 0.72, 1, 0.46], [0.15, 0.86, 1, 0.36], [-0.2, 0.8, -1, 0.42], [0.55, 0.62, -1, 0.3], [-0.75, 0.42, 1, 0.3], [0.3, 0.8, -1, 0.28], [-0.1, 0.95, 1, 0.3]]) {
        const { p, n } = onDome(u, v, side, 1.05);
        c.ball({ m: standM(p, n, [w, 0.09, w * 0.8], R() * 3), color: PAL.mossDark, top: PAL.mossLight, lod: 0.5 });
        sway(c, 0.5, p[1], 0.3, R());
        for (let i = 0; i < (w > 0.33 ? 2 : 1); i++) { const a = R() * TAU, l = 0.16 + R() * 0.16, q = [p[0] + Math.cos(a) * w * 0.4, p[1] + 0.03, p[2] + Math.sin(a) * w * 0.35];
          c.tube([q, [q[0] + Math.cos(a) * 0.04 + n[0] * 0.2 * l, q[1] + l * 0.6, q[2] + Math.sin(a) * 0.04], [q[0] + Math.cos(a) * 0.1 + n[0] * 0.3 * l, q[1] + l, q[2] + Math.sin(a) * 0.1]], [0.025, 0.004], { color: PAL.grass, top: PAL.grassTip, sides: 3 }); }
        c.calm();
      }
      // a couple of loose stones and pebbles resting on the top
      for (const [u, v, side, r, sd] of [[0.3, 0.9, 1, 0.13, 1], [0.38, 0.86, 1, 0.08, 2], [-0.2, 0.62, 1, 0.1, 3]]) { const { p, n } = onDome(u, v, side, 1.05);
        c.ball({ m: standM(p, n, [r * 1.3, r * 0.8, r], sd), color: ST.lo, top: ST.hi, lod: 0.5, warp: hewn(0.25, sd + 30) }); }
      // mushrooms sprouting at the back of the cover
      for (const [u, v, side, k, ci] of [[-0.72, 0.5, 1, 1.1, 0], [-0.82, 0.36, 1, 0.75, 1], [-0.62, 0.62, -1, 0.9, 2], [-0.68, 0.55, -1, 0.6, 0]]) {
        const { p, n } = onDome(u, v, side, 1.03), up = [n[0] * 0.3, 1, n[2] * 0.3], top = [p[0] + up[0] * 0.2 * k, p[1] + 0.2 * k, p[2] + up[2] * 0.2 * k];
        c.tube([p, top], [0.05 * k, 0.035 * k], { color: mix(PAL.stem, 0x9a8a70, 0.3), top: PAL.stem, sides: 4 });
        c.ball({ m: M(top[0], top[1], top[2], 0, ci, 0, 0.16 * k, 0.11 * k, 0.16 * k), dome: 0.25, color: mix(CAPS[ci], 0x2a2040, 0.3), top: mix(CAPS[ci], 0xffffff, 0.15), lod: 0.5 });
      }
      // a sapling growing out of the back of the shell: a crooked little trunk and a faceted crown
      if (S.ornate) { const { p } = onDome(-0.5, 0.66, -1, 1.02), t1 = [p[0] - 0.08, p[1] + 0.4, p[2] - 0.05], t2 = [p[0] - 0.02, p[1] + 0.72, p[2] - 0.12];
        c.tube([p, t1, t2], [0.07, 0.035], { color: WD.lo, top: WD.mid, sides: 4, curve: true });
        c.tube([t1, [t1[0] - 0.2, t1[1] + 0.16, t1[2] + 0.04]], [0.03, 0.015], { color: WD.lo, top: WD.mid, sides: 3 });
        sway(c, 0.35, p[1] + 0.3, 0.6, 0.4);
        for (const [dx, dy, dz, r, ci] of [[0, 0.12, 0, 0.3, 0], [-0.2, 0.02, 0.06, 0.2, 2], [0.14, -0.02, -0.08, 0.22, 3], [-0.22, -0.12, 0.08, 0.14, 1]])
          c.ball({ m: M(t2[0] + dx, t2[1] + dy, t2[2] + dz, 0, ci, 0, r, r * 0.85, r), color: mix(LEAF[ci], 0x1e3a3a, 0.25), top: LEAF[ci === 3 ? 1 : ci], lod: 0.5 });
        c.calm(); }
      // a fern unfurling on the pronotum by the antenna
      { const f = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * 2.4; f.push([px * 0.15 + Math.sin(a) * 0.06 * t, y + 0.08 + py * 0.88 + t * 0.5 - (t > 0.75 ? (t - 0.75) * 0.6 : 0), zP - 0.15 - Math.sin(a) * 0.18 * t]); }
        sway(c, 0.4, f[0][1], 0.5, 0.9);
        c.tube(f, [0.03, 0.012], { color: PAL.mossDark, top: PAL.moss, sides: 3 });
        for (let i = 2; i < 8; i++) for (const s of [-1, 1]) c.leaf({ m: leafM(f[i], [s, 0.25, -0.2], [0, 1, 0.3], 0.16 * (1 - i / 11), 0.07), color: LEAF[3], top: LEAF[i % 2 ? 1 : 2], bend: 0.3 });
        c.calm(); }
    });
    else {
      // moss tufts on the dome shoulders and the pronotum edge
      const tuft = (u, v, side, n = 6) => { const zz = zD + u * ez, yy = y + v * ey, xx = side * ex * Math.sqrt(Math.max(0, 1 - u * u - v * v));
        for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.06 + (i % 3) * 0.04, h = 0.1 + (i % 4) * 0.04; B.line([[xx + Math.cos(a) * r * 0.5, yy, zz + Math.sin(a) * r], [xx + Math.cos(a) * r * 0.5 + side * 0.03, yy + h, zz + Math.sin(a) * r * 1.2]], i % 2 ? MOSS : MOSS_D); } };
      tuft(-0.45, 0.72, 1, 8); tuft(0.15, 0.85, 1, 6); tuft(-0.2, 0.8, -1, 7); tuft(0.62, 0.55, -1, 5); tuft(-0.75, 0.4, 1, 6);
      // lichen dots
      for (const [u, v, s, r] of [[0.1, 0.92, -1, 0.1], [-0.55, 0.6, -1, 0.08], [0.45, 0.7, 1, 0.07]]) {
        const zz = zD + u * ez, yy = y + v * ey, xx = s * ex * Math.sqrt(Math.max(0, 1 - u * u - v * v));
        B.line(ring(r, r, 0, 8).map(([a, , c]) => [xx + a * 0.3, yy + 0.01 + a * 0.4, zz + c]), 0x9fbf7a, { loop: true });
      }
      // mushrooms sprouting at the back of the dome
      for (const [u, v, s, k, ci] of [[-0.72, 0.5, 1, 1, 0], [-0.8, 0.38, 1, 0.7, 1], [-0.66, 0.62, -1, 0.85, 2]]) {
        const zz = zD + u * ez, yy = y + v * ey, xx = s * ex * Math.sqrt(Math.max(0, 1 - u * u - v * v)) * 0.98;
        B.line([[xx, yy, zz], [xx + s * 0.04, yy + 0.22 * k, zz - 0.04]], 0xd9c9a6);
        B.wire(new THREE.SphereGeometry(0.13 * k, 7, 3, 0, TAU, 0, Math.PI / 2), CAPS[ci], 0x07060a, { p: [xx + s * 0.04, yy + 0.2 * k, zz - 0.04] });
      }
      // a curling fern frond on the pronotum by the antenna
      { const f = []; for (let i = 0; i <= 10; i++) { const t = i / 10, a = t * 2.6; f.push([px * 0.15 + Math.sin(a) * 0.06 * t, y + 0.08 + py * 0.9 + t * 0.55 - (t > 0.75 ? (t - 0.75) * 0.6 : 0), zP - 0.15 - Math.sin(a) * 0.18 * t]); }
        B.line(f, MOSS); for (let i = 2; i < 9; i++) for (const s of [-1, 1]) { const q = f[i]; B.line([q, [q[0] + s * 0.12 * (1 - i / 10), q[1] + 0.03, q[2] - 0.04]], MOSS_D); } }
    }
    // a snail hitching a ride on the abdomen's flank
    { const sx = AR[0] * 0.62, sy = -0.05 + AR[1] * 0.62, sz = AZ - 0.1;
      const sp = []; for (let i = 0; i <= 26; i++) { const a = i / 26 * TAU * 2.2, r = 0.02 + i / 26 * 0.15; sp.push([0.06, Math.sin(a) * r + 0.15, Math.cos(a) * r]); }
      const snail = new THREE.Group(); snail.position.set(sx, sy, sz); snail.rotation.z = -0.7; sac.add(snail);
      snail.add(polyline(sp, 0xffcf6b), polyline([[0, 0, -0.22], [0, 0.01, 0.2], [0, 0.12, 0.27], [0, 0.18, 0.25]], 0xd9c9a6), polyline([[0, 0.12, 0.27], [0, 0.2, 0.3]], 0xd9c9a6)); }
  }
  // moths circling the antenna lantern (animated in tick)
  const moths = [0, 1].map(i => { const m = new THREE.Group(); body.add(m); const wl = polyline([[0, 0, 0], [0.08, 0.04, -0.03], [0.1, 0, 0.02], [0, 0, 0]], 0xfff1cc), wr = polyline([[0, 0, 0], [-0.08, 0.04, -0.03], [-0.1, 0, 0.02], [0, 0, 0]], 0xfff1cc);
    m.add(wl, wr, polyline([[0, 0, 0.04], [0, 0, -0.06]], 0xd9c9a6)); m.userData = { wl, wr, ph: i * Math.PI, r: 0.32 + i * 0.12 }; return m; });

  // ---------------------------------------------------------------- launcher: swivel base (yaw) + nozzle (pitch) + seat
  const turret = new THREE.Group(); turret.position.set(0, domeTop - 0.03, zD - 0.05); turret.scale.setScalar(S.launcher); body.add(turret); turret.visible = !!S.turret;
  const LB = makeBatch();
  if (PP) LB.clay(c => {
    // paper: a hewn millstone that swivels in a wooden ring, two stout wooden cheeks holding the nozzle, and the
    // gunner's seat a little coopered tub behind it (Moss 2026-12-18: chunky stone, wood and plant)
    c.cyl(0.74, 0.64, { m: M(0, 0, 0, 0, 0, 0, 1, 0.2, 1), sides: 9, color: ST.lo, top: ST.hi, warp: v => { const k = 1 + (Math.sin(Math.atan2(v.z, v.x) * 9 * 0.5 + 1) * 0.5) * 0.06; v.x *= k; v.z *= k; } });
    c.tube(ring(0.74, 0.74, 0.04, 12), 0.06, { color: WD.lo, top: WD.mid, sides: 3 });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.3; c.ball({ m: M(Math.sin(a) * 0.5, 0.21, Math.cos(a) * 0.5, 0, a, 0, 0.07, 0.03, 0.07), color: ST.hi, lod: 0.3 }); }
    for (const s of [-1, 1]) c.slab(0.14, 0.56, 0.34, { m: M(s * 0.31, 0.44, 0.12), color: WD.lo, top: WD.hi, taper: 0.25, rough: 0.03, seed: 100 + s });
    c.lathe([[0.17, 0.18], [0.27, 0.2], [0.3, 0.4], [0.25, 0.41], [0.2, 0.24]], { smooth: false, sides: 8, m: M(0, 0, -0.32), color: WD.mid, top: WD.hi });
    for (const yy of [0.25, 0.36]) c.tube(ring(0.3 - (0.4 - yy) * 0.5, 0.3 - (0.4 - yy) * 0.5, yy, 8).map(([a, b, q]) => [a, b, q - 0.32]), 0.022, { color: WD.dark, sides: 3 });
    c.tube(ring(0.36, 0.32, 0.52, 8, Math.PI * 0.55, Math.PI * 1.45).map(([a, b, q]) => [a, b, q - 0.32]), 0.035, { color: WD.lo, top: WD.mid, sides: 4 });
    for (const a of [Math.PI * 0.6, Math.PI, Math.PI * 1.4]) c.tube([[Math.sin(a) * 0.34, 0.3, Math.cos(a) * 0.3 - 0.32], [Math.sin(a) * 0.36, 0.52, Math.cos(a) * 0.32 - 0.32]], 0.03, { color: WD.lo, sides: 3 });
    // the feed is a root growing down into the shell: the launcher draws drinks from the rack below
    c.tube([[0.44, 0.14, -0.2], [0.58, 0.04, -0.38], [0.64, -0.16, -0.5]], [0.06, 0.035], { color: WD.dark, top: WD.lo, sides: 4, curve: true });
  });
  else {
  LB.wire(new THREE.CylinderGeometry(0.6, 0.72, 0.16, 8), ROSE, ROSE_D, { p: [0, 0.08, 0] });
  LB.line(ring(0.66, 0.66, 0.17, 16), 0x7a4050);
  for (const s of [-1, 1]) LB.wire(new THREE.BoxGeometry(0.1, 0.5, 0.26), ROSE, ROSE_D, { p: [s * 0.3, 0.38, 0.12] });
  // the gunner's seat: a little cup with a rail behind the nozzle
  LB.wire(new THREE.CylinderGeometry(0.26, 0.18, 0.18, 8, 1, true), ROSE, ROSE_D, { p: [0, 0.28, -0.32] });
  LB.line(ring(0.34, 0.3, 0.52, 10, Math.PI * 0.55, Math.PI * 1.45).map(([a, b, c]) => [a, b, c - 0.32]), 0x7a4050);
  for (const a of [Math.PI * 0.6, Math.PI, Math.PI * 1.4]) LB.line([[Math.sin(a) * 0.34, 0.2, Math.cos(a) * 0.3 - 0.32], [Math.sin(a) * 0.34, 0.52, Math.cos(a) * 0.3 - 0.32]], 0x7a4050);
  // a feed pipe from the base down into the dome: the launcher draws drinks from the rack below
  LB.line([[0.42, 0.12, -0.2], [0.55, 0.0, -0.4], [0.62, -0.18, -0.5]], TEAL);
  }
  turret.add(LB.build());
  const gunSeat = new THREE.Group(); gunSeat.position.set(0, 0.3, -0.32); turret.add(gunSeat);
  const seatGlow = halo(PP ? BLOSSOM : ROSE, 1.2, 0); seatGlow.position.set(0, 0.4, -0.32); turret.add(seatGlow);
  const pivot = new THREE.Group(); pivot.position.set(0, 0.5, 0.12); pivot.rotation.x = -0.6; turret.add(pivot);
  const NB = makeBatch(), BL = 1.05;
  if (PP) NB.clay(c => {
    // paper: the nozzle is a chunky stone blossom trumpet (Moss 2026-12-18): a stone stem barrel on a wooden axle,
    // five leafy sepals cupping the flower, and a thick five-petalled stone bell that opens at the muzzle
    c.cyl(0.19, 0.19, { m: M(-0.27, 0, 0, 0, 0, -Math.PI / 2, 1, 0.54, 1), sides: 8, color: WD.lo, top: WD.mid });
    for (const s of [-1, 1]) c.cyl(0.21, 0.21, { m: M(s * 0.27 - 0.02, 0, 0, 0, 0, -Math.PI / 2, 1, 0.04, 1), sides: 8, color: WD.dark });
    c.at(M(0, 0, -0.18, Math.PI / 2, 0, 0), () => c.cyl(0.18, 0.15, { m: M(0, 0, 0, 0, 0, 0, 1, 0.66, 1), sides: 7, color: ST.lo, top: ST.mid, warp: hewn(0.06, 111, 0.6) }));
    for (const z of [-0.05, 0.3]) c.at(M(0, 0, z, Math.PI / 2, 0, 0), () => c.cyl(0.2, 0.2, { m: M(0, 0, 0, 0, 0, 0, 1, 0.07, 1), sides: 7, color: ST.mid, top: ST.hi }));
    for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * TAU, o = [Math.cos(a), Math.sin(a), 0];
      c.leaf({ m: leafM([o[0] * 0.13, o[1] * 0.13, 0.4], [o[0] * 0.55, o[1] * 0.55, 1], o, 0.3, 0.2), color: PAL.mossDark, top: PAL.mossLight, bend: 0.25 }); }
    c.at(M(0, 0, BL - 0.62), () => blossomTrumpet(c));
  });
  else {
  NB.wire(new THREE.CylinderGeometry(0.15, 0.2, BL, 7).rotateX(Math.PI / 2).translate(0, 0, BL / 2 - 0.15), ROSE, ROSE_D);
  NB.wire(new THREE.CylinderGeometry(0.26, 0.16, 0.24, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, BL - 0.05), ROSE, ROSE_D);
  NB.line(ring(0.27, 0.27, 0, 12).map(([a, , c]) => [a, c, BL + 0.07]), 0xffb0c0);
  NB.wire(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 8).rotateZ(Math.PI / 2), ROSE, ROSE_D);   // trunnion
  // ammo bulb on the barrel: glass, tinted with the loaded drink (setAmmo)
  NB.line(ring(0.05, 0.05, 0, 6).map(([a, , c]) => [a, 0.2 + c * 0, 0.25 + c]), ROSE);
  }
  pivot.add(NB.build());
  const ammo = wire(new THREE.IcosahedronGeometry(0.14, 0), 0xffffff, 0xffffff, { fo: 0.3, add: true }); ammo.position.set(0, 0.26, 0.28); pivot.add(ammo);
  if (!PP) pivot.add(polyline(ring(0.08, 0.08, 0, 8).map(([a, , c]) => [a, c + 0.28, 0.75]), 0xffb0c0));
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, BL + 0.08); pivot.add(muzzle);

  // ---------------------------------------------------------------- legs: single thin lines, low and splayed
  const LEGS = 6, SEG = 3, legPos = new Float32Array(LEGS * SEG * 6);
  const legGeo = new THREE.BufferGeometry(); legGeo.setAttribute('position', new THREE.BufferAttribute(legPos, 3));
  const legs = new THREE.LineSegments(legGeo, new THREE.LineBasicMaterial({ color: C.limb })); legs.frustumCulled = false; body.add(legs);
  legs.userData.stripW = 0.1;   // paper look: sturdy strip legs
  const HZ = [zP - 0.05, zD + 0.25, zD - 0.65], belly = y - ey * 0.38;
  const lr = S.legReach;
  // [hip, knee, ankle, foot] for leg k on side s, open (walking) and tucked (cafe open)
  const REST = (k, s) => { const z = HZ[k], dz = [0.45, 0.05, -0.45][k];
    return [[s * 0.82, belly + 0.08, z], [s * 1.5 * lr, belly + 0.18, z + dz * 0.5], [s * 1.95 * lr, 0.24, z + dz], [s * 2.08 * lr, 0, z + dz * 1.35]]; };
  const TUCK = (k, s) => { const z = HZ[k], dz = [0.3, 0.02, -0.3][k];
    return [[s * 0.82, belly + 0.08, z], [s * 1.3, belly - 0.08, z + dz * 0.5], [s * 1.55, 0.12, z + dz], [s * 1.62, 0, z + dz * 1.25]]; };
  const TRIPOD = [true, false, true, false, true, false];
  const mixPt = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  let walking = 0;   // last leg speed, so the hatch can stay shut while walking
  // the plodding lumber (Moss 2026-12-15): a heavy dip on every tripod footfall, a slow side-to-side roll once per
  // stride and a nod of the head; feet are counter-moved so they stay planted
  const lum = { dy: 0, roll: 0, yaw: 0, nod: 0, sway: 0 };
  const updateLegs = (phase, moving, ground = 0, tuck = 0) => {
    walking = moving;
    const L = S.lumber * moving, step = Math.abs(Math.cos(phase));   // 1 at each footfall (two per stride)
    // the roll and a slight yaw sway travel down the body as a wave: the head leads, the shell follows, the
    // abdomen trails and swings widest, so the segments twist against each other (Moss 2026-12-15)
    const tw = S.twist, rollAt = (amp, lag) => L * 0.05 * amp * Math.sin(phase - lag * tw), yawAt = (amp, lag) => L * 0.032 * amp * Math.sin(phase - 0.4 - lag * tw);
    Object.assign(lum, lumberAt(phase, moving, S.lumber)); lum.sway = L * Math.sin(phase - 0.5);
    body.position.y = lum.dy; body.rotation.z = lum.roll; body.rotation.y = lum.yaw;
    head.rotation.x = lum.nod; head.rotation.z = rollAt(0.45, -0.75) - lum.roll; head.rotation.y = yawAt(-0.7, -0.6) - lum.yaw;
    abd.rotation.z = rollAt(1.5, 1.05) - lum.roll; abd.rotation.y = yawAt(-1.6, 1.2) - lum.yaw; abd.rotation.x = -lum.nod * 0.5;
    // feet stay planted: undo the body's dip, yaw and roll (rotation order YXZ) on the lower leg points
    const cr = Math.cos(-lum.roll), sr = Math.sin(-lum.roll), cy = Math.cos(-lum.yaw), sy = Math.sin(-lum.yaw);
    const plant = (q, f) => { const yv = q[1] - lum.dy * f, x = q[0] * cy + q[2] * sy, z = q[2] * cy - q[0] * sy;
      return [x * cr - yv * sr, x * sr + yv * cr, z]; };
    let o = 0; const put = (a, b) => { legPos[o++] = a[0]; legPos[o++] = a[1]; legPos[o++] = a[2]; legPos[o++] = b[0]; legPos[o++] = b[1]; legPos[o++] = b[2]; };
    let i = 0;
    for (const s of [1, -1]) for (let k = 0; k < 3; k++, i++) {
      const R = REST(k, s), T = TUCK(k, s), P = R.map((q, j) => mixPt(q, T[j], Math.min(1, tuck)));
      const ph = phase + (TRIPOD[i] ? 0 : Math.PI), swg = Math.sin(ph) * 0.32 * moving, lift = Math.max(0, Math.cos(ph)) * 0.26 * moving;
      const [hip, kn0, an0, ft0] = P;
      const kn = [kn0[0], kn0[1] + lift * 0.5 + ground * 0.2, kn0[2] + swg * 0.4], an = [an0[0], an0[1] + lift + ground, an0[2] + swg * 0.8], ft = [ft0[0], ft0[1] + lift * 0.6 + ground, ft0[2] + swg];
      put(hip, kn); put(kn, plant(an, 0.6)); put(plant(an, 0.6), plant(ft, 1));   // no claws or foot segments (Moss 2026-12-15)
    }
    legGeo.attributes.position.needsUpdate = true;
  };
  updateLegs(0, 0);
  body.add(B.build({ glassOpacity: 0.4 }));

  // ---------------------------------------------------------------- live state
  let pilotK = 0, gunK = 0, cntK = 0, hatchK = 0, hatchTo = 0;
  const api = {
    g, body, turret, pivot, legs, win, ball: null, head, abdomen: abd, hatch, style: 'cozy', kind: 'cozy', colors: C,
    launcher: { base: turret, nozzle: pivot, seat: gunSeat, muzzle },
    seats: { pilot: pilotSeat, gunner: gunSeat, counter: counterSeat, brew: brewSeat },
    // the crew bots seen from outside (Moss 2026-12-18): k 0..1 for each of nav (in the pilot's pod), lob (in the
    // gunner's seat) and brew (at the porthole). The Servor at the counter is world-view's. Call each frame with the time.
    setBots(ks, t = 0) {
      for (const [id, k] of Object.entries(ks)) {
        let b = crew[id]; if (!b && !(k > 0.03)) continue;
        if (!b) { const seat = BOT_SEATS[id]; if (!seat) continue; const g = makeGolem(id), h = new THREE.Group(); h.add(g); h.position.y = seat.y; h.rotation.y = seat.ry || 0; seat.at.add(h); b = crew[id] = { h, g, size: seat.size }; }
        b.h.visible = k > 0.03; if (b.h.visible) { b.h.scale.setScalar(Math.max(0.01, k) * b.size); b.g.userData.act(t, true); }
      }
    },
    updateLegs,
    // swivel base yaw (radians, 0 = forward) and nozzle pitch (radians up)
    aim(yaw, pitch) { if (yaw !== undefined && yaw !== null) turret.rotation.y = yaw; if (pitch !== undefined && pitch !== null) pivot.rotation.x = -pitch; },
    // stored Glow and capacity: the sac's size follows capacity, its swell and brightness follow how full it is
    setEnergy(glow, max = 150, ref = 150) { glowSac.setEnergy(glow, max, ref); },
    get energy() { return glowSac.energy; },
    setPilot(k) { pilotK = k; },
    setGunner(k) { gunK = k; },
    setCounter(k) { cntK = k; },
    setAmmo(color) { ammo.userData.lines.material.color.setHex(color); ammo.userData.fill.material.color.setHex(color); },
    openHatch(on) { hatchTo = on ? 1 : 0; },
    tick(t, dt) {
      const k = 1 - Math.exp(-dt * 4);
      // the Glow sac swells, glows and sloshes against the lumber; its liquid stays level in the tilting body
      glowSac.tick(t, dt, { nod: lum.nod, roll: lum.roll, frameX: abd.rotation.x, frameZ: abd.rotation.z + body.rotation.z });
      const energy = glowSac.energy;
      conduitMat.opacity = 0.25 + 0.7 * energy * (0.8 + 0.2 * Math.sin(t * 3));
      // the pilot's spirit replaces the head shell
      for (const m of headMats) m.opacity = 1 - pilotK * (m === headMats[0] ? 0.82 : 1);
      headShell.visible = !PP || pilotK < 0.98;
      if (canopy) { canopy.visible = pilotK > 0.02; canopy.userData.glassMat.opacity = pilotK * 0.22; canopy.userData.ribs.opacity = pilotK; canopy.userData.ribs.transparent = pilotK < 1; }
      pilotGlow.material.opacity = pilotK * (PP ? 0.14 : 0.35);
      seatGlow.material.opacity = gunK * 0.4; winGlow.material.opacity = 0.45 + cntK * 0.25;
      // hatch door swings open while an avatar is out (or leaving)
      // ...but stays shut, ladder tucked, while the cafe walks (Moss 2026-12-15)
      hatchK += ((walking > 0.08 ? 0 : hatchTo) - hatchK) * k; door.rotation.y = hatchK * 1.7; hatchGlow.material.opacity = hatchK * 0.6;
      const rk = Math.max(0, Math.min(1, hatchK * 1.4 - 0.2)); ramp.rotation.z = lerp(-0.12, rampOut, rk); ramp.scale.y = lerp(0.3, 1, rk);
      // chimney smoke rings rise and fade
      smoke.forEach((r, i) => { const u = (t * 0.35 + i / smoke.length) % 1; r.position.set(smokeTop.x + u * 0.25 + Math.sin(t + i) * 0.05, smokeTop.y + u * 1.1, smokeTop.z - u * 0.2); r.scale.setScalar(0.6 + u * 1.6); r.material.opacity = 0.55 * (1 - u) * Math.min(1, u * 6); });
      // moths loop around the lantern, wings flapping
      moths.forEach(m => { const u = m.userData, a = t * (1.6 + u.ph * 0.1) + u.ph; m.position.set(tip.x + Math.cos(a) * u.r, tip.y + Math.sin(a * 2.3) * 0.12, tip.z + Math.sin(a) * u.r); m.rotation.y = -a; const f = Math.sin(t * 28 + u.ph) * 0.9; u.wl.rotation.z = f; u.wr.rotation.z = -f; });
      // the spider bobs on its thread
      const d = 0.32 + Math.sin(t * 1.1) * 0.1; spBody.position.y = -d; thread.geometry.attributes.position.setY(1, -d); thread.geometry.attributes.position.needsUpdate = true; spBody.rotation.y = Math.sin(t * 0.7) * 0.6;
      // fairy lights twinkle
      lights.material.opacity = 0.75 + Math.sin(t * 3) * 0.25;
      lamp.material.opacity = 0.45 + Math.sin(t * 2.2) * 0.15;
    },
  };
  const crew = {}, BOT_SEATS = { nav: { at: pilotSeat, size: 0.17, y: -0.14 }, lob: { at: gunSeat, size: 0.4, y: -0.12 }, brew: { at: brewSeat, size: 0.26, y: -0.02 } };
  // named attach points (body-local) for accessories and enhancements
  api.sockets = { horn: tip.clone(), back: turret.position.clone(), flank: win.position.clone(), rear: new THREE.Vector3(0, y, zD - ez - AR[2]),
    head: head.position.clone(), hatch: hatch.position.clone(), chimney: smokeTop.clone(), abdomen: abd.position.clone() };
  api.hips = HZ.flatMap(z => [1, -1].map(s => ({ s, p: new THREE.Vector3(s * 0.82, belly + 0.08, z) })));
  api.dims = { E: S.dome, P: S.pro, y, zE: zD, zP, hY: yH, hZ: zH, wl: WL, wz, domeTop, size: S.size };
  api.tick(0, 0);
  return api;
}

// the numbers the sim needs from this body (body-local, before g.scale; mirrors the builder above)
export function cozyGeometry(S0 = {}) {
  const S = { ...COZY_DEFAULTS, ...S0 }, k = S.size, [ex, ey] = S.dome, zD = -0.35, L = S.launcher;
  const base = S.y + ey - 0.03, pivotY = base + 0.5 * L, pitch = 0.6, BL = 1.05 * L;
  return { shellTop: (S.y + ey * Math.sqrt(Math.max(0, 1 - (0.9 / ex) ** 2))) * k,
    launcher: { y: (pivotY + Math.sin(pitch) * BL) * k, z: (zD - 0.05 + 0.12 * L) * k, reach: Math.cos(pitch) * BL * k } };
}

// build whichever cafe body a BEETLE_STYLES preset asks for: the Cozy beetle, or the classic makeBeetle presets
export function makeCafeBody(style = 'cozy', over = {}) {
  const st = BEETLE_STYLES[style];
  return st && st.kind === 'cozy' ? makeCafeBeetle(st, over) : makeBeetle(style, over);
}
