// Mushroom Hollow, the town (content/town.js, sim/town.js): its houses, shops, square, trees and gate, in the
// game's black-ground line style. Everything that never moves is one batch (three draw calls); the shop signs and
// lamps that sway or glow are their own small objects.
//
//   const town = makeTown(TOWN, townSpots(world));   scene.add(town.root);   town.tick(t);
import * as THREE from 'three';
import { makeBatch } from './batch.js';
import { PAPER } from './paper.js';
import { halo, label, circlePts, makeBottle, HULL } from './assets.js';
import { makeCargoPack } from './cargo-pack.js';
import { addSignpost } from './fen.js';
import { makePet } from './pets.js';

const faceOf = h => h.face ?? Math.PI;   // as sim/town.js: doors look south, toward the camera, unless given

const GROUND = 0x1d2a33, GROUND2 = 0x2c3d48, COBBLE = 0x4a5560, STEM = 0xd8d2c0, WOOD = 0x9a7a5a, WOOD2 = 0x6a5440, LEAF = 0x4f9a7a, LEAF2 = 0x2f6650, WARM = 0xffb050;

// a tiny seeded random for decor (the same town every time)
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// a mushroom house at the origin facing +z: stem with a door and a lit window, a broad spotted cap
function house(B, r, cap, { door = true } = {}) {
  const sr = r * 0.46, sh = r * 1.05;
  B.wire(new THREE.CylinderGeometry(sr * 0.92, sr, sh, 7), STEM, HULL, { p: [0, sh / 2, 0] });
  const cg = new THREE.SphereGeometry(r, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2); cg.scale(1, 0.68, 1);
  B.wire(cg, cap, 0x0b0809, { p: [0, sh * 0.92, 0] });
  B.line(circlePts(r * 1.002, 18, sh * 0.92), cap, { loop: true });
  // spots on the cap
  for (let k = 0; k < 6; k++) {
    const a = k * 1.05 + 0.4, e = 0.35 + (k % 2) * 0.28, x = Math.sin(a) * Math.cos(e) * r, y = sh * 0.92 + Math.sin(e) * r * 0.68, z = Math.cos(a) * Math.cos(e) * r;
    const n = new THREE.Vector3(x, (y - sh * 0.92) / 0.68, z).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    const o = new THREE.Object3D(); o.position.set(x * 1.01, y, z * 1.01); o.quaternion.copy(q); o.updateMatrix();
    B.line(circlePts(r * 0.12, 6).map(([px, , pz]) => [px, pz, 0]), 0xfff1cc, { loop: true, t: o.matrix });
  }
  if (door) {   // an arched door, a step and a round window above it, warm light inside
    const dz = sr * 0.98, dw = sr * 0.42, dh = sh * 0.55, arch = [];
    for (let i = 0; i <= 6; i++) { const a = Math.PI * i / 6; arch.push([Math.cos(a) * dw, dh + Math.sin(a) * dw * 0.8, dz]); }
    B.line([[dw, 0.02, dz], ...arch, [-dw, 0.02, dz]], WOOD);
    B.glass(new THREE.PlaneGeometry(dw * 1.7, dh * 0.9), 0x6a3a10, { p: [0, dh * 0.48, dz - 0.01] });
    B.wire(new THREE.BoxGeometry(dw * 2.6, 0.12, 0.5), WOOD2, HULL, { p: [0, 0.06, dz + 0.2] });
    B.glass(new THREE.CircleGeometry(sr * 0.22, 8), 0xffa040, { p: [0, sh * 0.8, dz + 0.02] });
    B.line(circlePts(sr * 0.22, 8).map(([x, , z]) => [x, sh * 0.8 + z, dz + 0.03]), 0xffc070, { loop: true });
  }
}
// a shop stall at the origin facing +z (the keeper stands behind it at -z): a counter, and a striped banner on two
// posts behind the keeper (no roof: the camera looks down on the keeper from above)
function stall(B, cap) {
  const w = 2.4, d = 0.8, h = 0.95, by = 2.55, bz = -1.5;
  B.wire(new THREE.BoxGeometry(w, h, d), WOOD, HULL, { p: [0, h / 2, 0] });
  B.wire(new THREE.BoxGeometry(w + 0.2, 0.08, d + 0.2), cap, 0x0c0a0b, { p: [0, h + 0.04, 0] });
  B.line([[-w / 2, h * 0.55, d / 2 + 0.002], [w / 2, h * 0.55, d / 2 + 0.002]], WOOD2);
  for (const x of [-w / 2 - 0.1, w / 2 + 0.1]) B.line([[x, 0, bz], [x, by + 0.2, bz]], WOOD);
  const top = by, bot = by - 0.55, sc = [];
  B.fill(new THREE.PlaneGeometry(w + 0.2, top - bot), 0x0c0a0b, { p: [0, (top + bot) / 2, bz] });
  B.line([[-w / 2 - 0.1, top, bz], [w / 2 + 0.1, top, bz]], cap);
  for (let i = 1; i < 6; i++) { const x = -w / 2 - 0.1 + (w + 0.2) * i / 6; B.line([[x, top, bz + 0.01], [x, bot + 0.08, bz + 0.01]], i % 2 ? cap : 0xfff1cc); }
  for (let i = 0; i <= 12; i++) { const x = -w / 2 - 0.1 + (w + 0.2) * i / 12; sc.push([x, bot + (i % 2 ? 0 : 0.14), bz + 0.01]); } B.line(sc, cap);   // scalloped edge
}
function tree(B, r, R) {
  const h = 1.2 + R() * 0.6;
  B.wire(new THREE.CylinderGeometry(0.16 * r, 0.24 * r, h, 5), WOOD, HULL, { p: [0, h / 2, 0] });
  let y = h * 0.7;
  for (let k = 0; k < 3; k++) {
    const rr = r * (1.25 - k * 0.3), hh = r * (1.5 - k * 0.25);
    B.wire(new THREE.ConeGeometry(rr, hh, 6), k % 2 ? LEAF2 : LEAF, 0x040807, { p: [0, y + hh / 2, 0], r: [0, k * 0.5 + R(), 0] });
    y += hh * 0.55;
  }
}
function lampPost(B) { B.line([[0, 0, 0], [0, 2.1, 0]], WOOD2); B.line([[0, 2.0, 0], [0.35, 2.15, 0]], WOOD2); }

export function makeTown(TOWN, spots) {
  const root = new THREE.Group(), B = makeBatch(), R = rng(7), glows = [], swing = [];
  const RAD = TOWN.walk.radius;
  // ---- the ground: faint rings and spokes fading out past the fence, the cobbled square, paths to every door
  const GR = RAD + 9, step = 2.5, SQ = 9.6;   // a faint tiled ground, cut to a circle, left out of the cobbled square
  if (PAPER.on) {   // paper: a mossy sheet for the clearing and a pale stone one for the cobbled square
    const PT = TOWN.palette || {};   // a town's own ground colours (Dewmere's damp teal, content/dewmere.js)
    B.fill(new THREE.CircleGeometry(GR + 30, 48), PT.moss ?? 0x1d5148, { p: [0, -0.04, 0], r: [-Math.PI / 2, 0, 0] });
    B.fill(new THREE.CircleGeometry(GR, 48), PT.clearing ?? 0x2a6a55, { p: [0, -0.03, 0], r: [-Math.PI / 2, 0, 0] });
    B.fill(new THREE.CircleGeometry(9.4, 40), PT.square ?? 0x6f6890, { p: [0, -0.02, 0], r: [-Math.PI / 2, 0, 0] });
  }
  for (let v = -GR + step; v < GR; v += step) {
    const h = Math.sqrt(GR * GR - v * v), s = Math.abs(v) < SQ ? Math.sqrt(SQ * SQ - v * v) : 0;
    const spans = s ? [[-h, -s], [s, h]] : [[-h, h]];
    for (const [u0, u1] of spans) { B.line([[v, 0, u0], [v, 0, u1]], GROUND2); B.line([[u0, 0, v], [u1, 0, v]], GROUND2); }
  }
  B.line(circlePts(9, 40), COBBLE, { loop: true }); B.line(circlePts(9.4, 40), GROUND2, { loop: true });
  for (let ring = 2.6; ring < 9; ring += 1.6) {   // cobbles: short arcs, staggered
    const n = Math.round(ring * 3.2);
    for (let i = 0; i < n; i++) { const a0 = (i + (ring * 3 % 1)) / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n * 0.78; B.line([[Math.cos(a0) * ring, 0.01, Math.sin(a0) * ring], [Math.cos(a1) * ring, 0.01, Math.sin(a1) * ring]], COBBLE); }
  }
  const path = (x0, z0, x1, z1, w = 1.1) => {
    const d = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / d * w, nz = (x1 - x0) / d * w;
    B.line([[x0 + nx, 0.01, z0 + nz], [x1 + nx, 0.01, z1 + nz]], COBBLE); B.line([[x0 - nx, 0.01, z0 - nz], [x1 - nx, 0.01, z1 - nz]], COBBLE);
    for (let t = 0.6; t < d; t += 0.9) { const u = t / d, x = x0 + (x1 - x0) * u, z = z0 + (z1 - z0) * u; B.line([[x + nx * 0.6, 0.01, z + nz * 0.6], [x - nx * 0.6, 0.01, z - nz * 0.6]], GROUND2); }
  };
  const G = TOWN.gate;
  const toSquare = (x, z, w) => { const d = Math.hypot(x, z); if (d > 9.6) path(x * 9.3 / d, z * 9.3 / d, x, z, w); };   // a path from the square's edge to (x, z)
  toSquare(G.board[0], G.board[1], 1.4);
  path(G.board[0], G.board[1], (G.posts[0][0] + G.posts[1][0]) / 2 - 3, (G.posts[0][1] + G.posts[1][1]) / 2, 1.6);   // and out through the gate
  for (const s of TOWN.shops) { const k = spots.shops[s.id].stall, h = faceOf(s); toSquare(k.x + Math.sin(h) * 1.2, k.z + Math.cos(h) * 1.2, 1.1); }
  for (const h of TOWN.houses) { const f = faceOf(h), e = h.r * 0.5 + 0.5; toSquare(h.x + Math.sin(f) * e, h.z + Math.cos(f) * e, 0.8); }

  // ---- shops and houses, doors toward the camera
  for (const s of TOWN.shops) {
    const o = new THREE.Object3D(); o.position.set(s.x, 0, s.z); o.rotation.y = faceOf(s); o.updateMatrix();
    const H = makeBatch(); house(H, s.r, s.cap); const hg = H.build(); hg.applyMatrix4(o.matrix); root.add(hg);
    const st = spots.shops[s.id].stall, so = new THREE.Object3D(); so.position.set(st.x, 0, st.z); so.rotation.y = st.h; so.updateMatrix();
    const SB = makeBatch(); stall(SB, s.cap); const sg = SB.build(); sg.applyMatrix4(so.matrix); root.add(sg);
    // what the shop sells, out on the counter (bobbing a little, so it catches the eye)
    const sign = new THREE.Group(); sign.position.set(st.x, 1.0, st.z); sign.rotation.y = st.h; root.add(sign);
    const hang = new THREE.Group(); hang.position.x = 0.55; sign.add(hang);
    const emblem = s.icon === 'pack' ? packSign() : s.icon === 'brew' ? makeBottle('moss', 0x8fe07a) : s.icon === 'pet' ? petSign() : lantern();
    if (s.icon === 'pack') { emblem.position.y = -1.0; emblem.rotation.y = Math.PI / 2; }
    else if (s.icon === 'pet') { emblem.position.set(-0.45, 0.02, 0); }
    else if (s.icon === 'brew') { emblem.scale.setScalar(1.6); emblem.position.y = 0.02; const b2 = makeBottle('ember'); b2.scale.setScalar(1.3); b2.position.set(-1.05, 0.02, 0.05); hang.add(b2); const b3 = makeBottle('dew'); b3.scale.setScalar(1.3); b3.position.set(-0.62, 0.02, -0.1); hang.add(b3); }
    else emblem.position.y = 0.3;
    hang.add(emblem); swing.push({ g: hang, ph: s.x });
    const hl = halo(s.cap, 2.4, 0.2); hl.position.set(0.3, 0.4, 0.1); sign.add(hl);
    const nm = label(s.name, s.cap); nm.scale.multiplyScalar(0.85); nm.position.set(s.x, s.r * 1.85 + 0.9, s.z); nm.material.depthTest = true; root.add(nm);
    const win = halo(WARM, s.r * 1.4, 0.35); win.position.set(s.x + Math.sin(st.h) * s.r * 0.5, s.r * 0.85, s.z + Math.cos(st.h) * s.r * 0.5); root.add(win); glows.push({ m: win, base: 0.35, ph: s.z });
    if (s.pen) pen(B, s.pen, s.cap);   // the pet shop's pen beside the stall (its critters: game/town-view.js)
  }
  for (const h of TOWN.houses) {
    const o = new THREE.Object3D(); o.position.set(h.x, 0, h.z); o.rotation.y = faceOf(h); o.updateMatrix();
    const H = makeBatch(); house(H, h.r, h.cap); const hg = H.build(); hg.applyMatrix4(o.matrix); root.add(hg);
    const win = halo(WARM, h.r * 1.4, 0.3); win.position.set(h.x + Math.sin(o.rotation.y) * h.r * 0.5, h.r * 0.85, h.z + Math.cos(o.rotation.y) * h.r * 0.5); root.add(win); glows.push({ m: win, base: 0.3, ph: h.x });
  }
  // the tea house gets a bench and a little table out front (Old Steep sits by it)
  const tea = TOWN.houses.find(h => h.id === 'teahouse');
  if (tea) { const f = faceOf(tea), tx = tea.x + Math.sin(f) * (tea.r + 1.6), tz = tea.z + Math.cos(f) * (tea.r + 1.6);
    B.wire(new THREE.CylinderGeometry(0.55, 0.55, 0.08, 7), WOOD, HULL, { p: [tx - 1.2, 0.62, tz] }); B.line([[tx - 1.2, 0, tz], [tx - 1.2, 0.6, tz]], WOOD2);
    B.wire(new THREE.BoxGeometry(1.6, 0.1, 0.5), WOOD, HULL, { p: [tx + 1.1, 0.42, tz + 0.2] }); for (const dx of [-0.65, 0.65]) B.line([[tx + 1.1 + dx, 0, tz + 0.2], [tx + 1.1 + dx, 0.4, tz + 0.2]], WOOD2);
    for (const dx of [-0.25, 0.15]) B.wire(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 6), 0x7fe0d0, HULL, { p: [tx - 1.2 + dx, 0.73, tz + 0.1] }); }

  // ---- the well in the middle of the square: stone ring, posts, a pointed roof, a bucket on its rope
  if (TOWN.well) {
    const [wx, wz, wr] = TOWN.well;
    B.wire(new THREE.CylinderGeometry(wr * 0.82, wr * 0.88, 0.75, 9, 1, true), 0xa9b4c0, HULL, { p: [wx, 0.375, wz] });
    B.line(circlePts(wr * 0.62, 9, 0.7).map(([x, y, z]) => [x + wx, y, z + wz]), 0x6fa8ff, { loop: true });
    B.glass(new THREE.CircleGeometry(wr * 0.62, 9), 0x0a2a44, { p: [wx, 0.55, wz], r: [-Math.PI / 2, 0, 0] });
    for (const sx of [-1, 1]) B.line([[wx + sx * wr * 0.8, 0.7, wz], [wx + sx * wr * 0.8, 2.3, wz]], WOOD);
    B.wire(new THREE.ConeGeometry(wr * 1.15, 1.0, 4), 0xc49bff, 0x0b0809, { p: [wx, 2.75, wz], r: [0, Math.PI / 4, 0] });
    B.line([[wx - wr * 0.8, 2.05, wz], [wx + wr * 0.8, 2.05, wz]], WOOD2); B.line([[wx, 2.05, wz], [wx, 1.25, wz]], 0x8a7a60);
    B.wire(new THREE.CylinderGeometry(0.2, 0.16, 0.3, 6), WOOD, HULL, { p: [wx, 1.1, wz] });
  }
  // ---- lamps round the square
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2 + Math.PI / 6, x = Math.cos(a) * 10.2, z = Math.sin(a) * 10.2;
    const o = new THREE.Object3D(); o.position.set(x, 0, z); o.rotation.y = -a; o.updateMatrix(); lampPost({ line: (p, c) => B.line(p, c, { t: o.matrix }) });
    const lp = new THREE.Vector3(0.35, 2.0, 0).applyMatrix4(o.matrix);
    const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffd27a })); bulb.position.copy(lp); root.add(bulb);
    const h = halo(WARM, 2.6, 0.45); h.position.copy(lp); root.add(h); glows.push({ m: h, base: 0.45, ph: k * 1.7 });
  }
  // ---- trees round the edge, with a few more out in the dark beyond the fence
  if (G.sign) {   // the signpost by the gate, an arm for each road out of town (game/town-ui.js picks one)
    const SB = makeBatch(), roads = (TOWN.roads || [{ a: -Math.PI / 2, color: 0xffcf6b }, { a: -Math.PI / 2 + 0.5, color: 0x7fe0d0 }]); addSignpost(SB, roads);
    const sg = SB.build(); sg.position.set(G.sign[0], 0, G.sign[1]); sg.name = 'signpost'; root.add(sg);
    const sh = halo(0xffcf6b, 1.2, 0.4); sh.position.set(G.sign[0], 2.75, G.sign[1]); root.add(sh); glows.push({ m: sh, base: 0.4, ph: 3 });
  }
  for (const [x, z] of G.posts) {   // the gateposts
    B.wire(new THREE.CylinderGeometry(0.28, 0.34, 2.8, 6), WOOD, HULL, { p: [x, 1.4, z] });
    B.wire(new THREE.ConeGeometry(0.45, 0.5, 6), 0xffcf6b, 0x0b0809, { p: [x, 3.05, z] });
  }
  for (const [x, z, r] of TOWN.trees) {
    const o = new THREE.Object3D(); o.position.set(x, 0, z); o.updateMatrix(); const T = makeBatch(); tree(T, r, R);
    const tg = T.build(); tg.applyMatrix4(o.matrix); root.add(tg);
  }
  for (let k = 0; k < 26; k++) {
    const a = k / 26 * Math.PI * 2 + R() * 0.2, rr = RAD + 3.5 + R() * 7, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (Math.abs(Math.atan2(Math.sin(a - G.dir), Math.cos(a - G.dir))) < 0.5) continue;   // keep the road out through the gate open
    const o = new THREE.Object3D(); o.position.set(x, 0, z); o.updateMatrix(); tree({ wire: (g, c, f, t) => B.wire(g, c, f, { p: [t.p[0] + x, t.p[1], t.p[2] + z], r: t.r }), line: () => {} }, 1.4 + R() * 0.8, R);
  }
  // ---- the fence round the town, open at the gate, and the gate's arch with the town's name
  {
    const fr = RAD + 1.3, gap = Math.asin(G.gap / fr), a0 = G.dir + gap, a1 = G.dir + Math.PI * 2 - gap, n = 64;
    let prev = null;
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, x = Math.cos(a) * fr, z = Math.sin(a) * fr;
      B.line([[x, 0, z], [x, 0.75, z]], WOOD2);
      if (prev) { B.line([[prev[0], 0.6, prev[1]], [x, 0.6, z]], WOOD2); B.line([[prev[0], 0.3, prev[1]], [x, 0.3, z]], WOOD2); }
      prev = [x, z];
    }
    const [gl, gr] = G.posts;
    if (gl && gr) {
      const arch = []; for (let i = 0; i <= 10; i++) { const u = i / 10; arch.push([gl[0] + (gr[0] - gl[0]) * u, 2.8 + Math.sin(u * Math.PI) * 0.9, gl[1] + (gr[1] - gl[1]) * u]); }
      B.line(arch, 0xffcf6b); B.line(arch.map(([x, y, z]) => [x, y - 0.25, z]), WOOD);
      const nm = label(TOWN.name, 0xffcf6b); nm.position.set((gl[0] + gr[0]) / 2, 4.3, (gl[1] + gr[1]) / 2); nm.scale.multiplyScalar(1.1); nm.material.depthTest = true; root.add(nm);
    }
  }
  // ---- the pond: dark water, ripple rings, lily pads, reeds; the vegetable rows beside it
  if (TOWN.pond) {
    const [px, pz, pr] = TOWN.pond, R2 = rng(11);
    B.glass(new THREE.CircleGeometry(pr, 14), 0x062038, { p: [px, 0.02, pz], r: [-Math.PI / 2, 0, 0] });
    B.line(circlePts(pr, 14, 0.03).map(([x, y, z]) => [x * (1 + Math.sin(z * 3) * 0.04) + px, y, z + pz]), 0x6fa8ff, { loop: true });
    for (const k of [0.45, 0.7]) B.line(circlePts(pr * k, 12, 0.03).map(([x, y, z]) => [x + px + 0.3, y, z + pz - 0.2]), 0x2a5a8a, { loop: true });
    for (let i = 0; i < 5; i++) { const a = R2() * 6.28, d = pr * (0.3 + R2() * 0.55), lx = px + Math.cos(a) * d, lz = pz + Math.sin(a) * d, pts = circlePts(0.35, 7, 0.04).map(([x, y, z]) => [x + lx, y, z + lz]); pts.splice(1, 1, [lx, 0.04, lz]); B.line(pts, LEAF, { loop: true }); }
    for (let i = 0; i < 12; i++) { const a = R2() * 6.28, rx = px + Math.cos(a) * (pr + 0.2), rz = pz + Math.sin(a) * (pr + 0.2), h = 0.6 + R2() * 0.8; B.line([[rx, 0, rz], [rx + (R2() - 0.5) * 0.3, h, rz]], LEAF2); }
  }
  if (TOWN.garden) {
    const { x: gx, z: gz, w, d } = TOWN.garden, R3 = rng(5);
    B.line([[gx - w / 2, 0.01, gz - d / 2], [gx + w / 2, 0.01, gz - d / 2], [gx + w / 2, 0.01, gz + d / 2], [gx - w / 2, 0.01, gz + d / 2]], WOOD2, { loop: true });
    for (let r = 0; r < 4; r++) {
      const z = gz - d / 2 + (r + 0.5) * d / 4; B.line([[gx - w / 2 + 0.3, 0.02, z], [gx + w / 2 - 0.3, 0.02, z]], 0x3a2c20);
      for (let x = gx - w / 2 + 0.6; x < gx + w / 2 - 0.4; x += 0.8) { const h = 0.2 + R3() * 0.25; B.line([[x, 0, z], [x, h, z]], LEAF); B.line([[x, h, z], [x - 0.15, h + 0.1, z]], LEAF); B.line([[x, h, z], [x + 0.15, h + 0.12, z]], LEAF); }
    }
  }
  // ---- little mushrooms and flowers scattered round the edges
  for (let k = 0; k < 60; k++) {
    const a = R() * Math.PI * 2, rr = 10.5 + R() * (RAD - 11), x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (spots.solid.some(([sx, sz, sr]) => Math.hypot(x - sx, z - sz) < sr + 0.8) || Math.hypot(x - G.board[0], z - G.board[1]) < 4) continue;
    const c = [0xff9f6b, 0xc49bff, 0x6fa8ff, 0x7fe0d0, 0xffcf6b][k % 5];
    if (k % 3) { const s = 0.18 + R() * 0.2; B.line([[x, 0, z], [x, s * 1.6, z]], STEM); B.wire(new THREE.ConeGeometry(s, s * 0.7, 5), c, 0x0b0809, { p: [x, s * 1.75, z] }); }
    else { for (let j = 0; j < 3; j++) { const fx = x + (R() - 0.5) * 0.6, fz = z + (R() - 0.5) * 0.6, fh = 0.25 + R() * 0.3; B.line([[fx, 0, fz], [fx, fh, fz]], LEAF); B.line(circlePts(0.07, 5, fh).map(([px, py, pz]) => [px + fx, py, pz + fz]), c, { loop: true }); } }
  }
  root.add(B.build());

  return {
    root,
    tick(t) {
      for (const s of swing) s.g.position.y = Math.max(0, Math.sin(t * 2.2 + s.ph)) * 0.06;
      for (const g of glows) g.m.material.opacity = g.base * (0.85 + Math.sin(t * 2.1 + g.ph) * 0.1 + Math.sin(t * 7.3 + g.ph * 3) * 0.05);
    },
  };
}
// a little round pen of stakes and two rails, a straw floor inside, a tuft of hay by the fence
function pen(B, [x, z, r], cap) {
  const n = 14, fr = r + 0.05;
  if (PAPER.on) B.fill(new THREE.CircleGeometry(r, 14), 0x8a7a4a, { p: [x, 0.0, z], r: [-Math.PI / 2, 0, 0] });
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const a = i / n * Math.PI * 2, px = x + Math.cos(a) * fr, pz = z + Math.sin(a) * fr;
    if (i < n) B.wire(new THREE.CylinderGeometry(0.05, 0.06, 0.62, 5), WOOD, HULL, { p: [px, 0.31, pz] });
    if (prev) { B.line([[prev[0], 0.48, prev[1]], [px, 0.48, pz]], WOOD2); B.line([[prev[0], 0.24, prev[1]], [px, 0.24, pz]], WOOD2); }
    prev = [px, pz];
  }
  for (const a of [0.4, 2.6, 4.4]) B.wire(new THREE.SphereGeometry(0.22, 6, 3), 0xd9b86a, HULL, { p: [x + Math.cos(a) * r * 0.62, 0.08, z + Math.sin(a) * r * 0.62], s: [1, 0.45, 1] });
  B.wire(new THREE.ConeGeometry(0.12, 0.2, 5), cap, HULL, { p: [x + fr, 0.72, z] });   // the gatepost's little cap
}
// the pet shop's sign: a mossling sitting on the counter
function petSign() { const p = makePet('mossling'); p.root.scale.setScalar(1.3); return p.root; }
// the pack shop's sign: a cargo pack with all its bundles in
function packSign() { const p = makeCargoPack(1.4, 4); p.set([0xff9f6b, 0x6fa8ff, 0x8fe07a, 0xc49bff]); return p.root; }
// a little hanging lantern (the lamp shop's sign): a wire cage round a glowing bulb
function lantern() {
  const g = new THREE.Group(), B = makeBatch();
  B.wire(new THREE.CylinderGeometry(0.18, 0.22, 0.42, 6), 0xffcf6b, null);
  B.wire(new THREE.ConeGeometry(0.24, 0.18, 6), 0xffcf6b, HULL, { p: [0, 0.3, 0] });
  g.add(B.build());
  const bulb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), new THREE.MeshBasicMaterial({ color: 0xffe0a0 })); g.add(bulb);
  const h = halo(WARM, 1.2, 0.6); g.add(h);
  return g;
}
