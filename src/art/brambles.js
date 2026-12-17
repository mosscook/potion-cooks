// Bramble mazes (sim/brambles.js) in the wireframe style: dark thickets of twisted thorny vines, a black floor that
// swallows the moonlit ground lines, arches over the two doors, the glowing bramble heart in the deepest cell, and
// the shadow spirits with their sight fans (what they can see, cut short by the hedges, drawn on the ground).
//
//   addBrambleBody(B, b, hgt)  the static thicket into a makeBatch(): hedges, floor, door arches. b = a world.brambles entry
//   makeBrambleHeart()         { root, set(ready, t) }: the heart's thorn cradle and its glow
//   makeShadowSpirit(seed, k)  { g, e, fan, set(st), tick(...) }: a dark ink spirit on smoky tendrils with a sight fan
import * as THREE from 'three';
import { halo } from './assets.js';
import { makeInkSpirit, INK_DEFAULTS } from './ink.js';
import { PAPER } from './paper.js';

const VINE = 0x8a62a8, VINE_DIM = 0x4e3a5e, CREST = 0xb48ad8, LEAF = 0x2c2240, THORN = 0xc8a0e0, BERRY = 0xb0305e, HEDGE_FILL = 0x020103, FLOOR = 0x000000;
export const HEDGE_H = 1.5;   // drawn height: twice a spirit, low enough for the chase camera to see over the maze
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export function addBrambleBody(B, b, hgt) {
  // the floor: a black skin just over the ground, a little bigger than the maze, so the moonlit ground lines vanish
  {
    const m = 0.9, nx = b.cols * 2 + 2, nz = b.rows * 2 + 2, w = b.x1 - b.x0 + m * 2, d = b.z1 - b.z0 + m * 2;
    const g = new THREE.PlaneGeometry(w, d, nx, nz); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (b.x0 + b.x1) / 2, z = p.getZ(i) + (b.z0 + b.z1) / 2; p.setXYZ(i, x, hgt(x, z) + 0.06, z); }
    B.fill(g, FLOOR);
    // faint leaf-litter lines across the floor, one down each row of cells, so the paths read from above
    for (let z = b.z0 + b.cell / 2; z < b.z1; z += b.cell) { const pts = []; for (let x = b.x0; x <= b.x1 + 1e-6; x += b.cell / 2) pts.push([x, hgt(x, z) + 0.08, z + (hash(x, z) - 0.5) * 0.4]); B.line(pts, LEAF); }
    // a ragged thorny rim round it, low on the ground
    const rim = [], N = 40, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    for (let k = 0; k < N; k++) {
      const u = k / N, per = 2 * (w + d), s = u * per; let x, z;
      if (s < w) { x = b.x0 - m + s; z = b.z0 - m; } else if (s < w + d) { x = b.x1 + m; z = b.z0 - m + (s - w); }
      else if (s < 2 * w + d) { x = b.x1 + m - (s - w - d); z = b.z1 + m; } else { x = b.x0 - m; z = b.z1 + m - (s - 2 * w - d); }
      const j = (hash(k, b.i) - 0.5) * 0.5; x += Math.sign(x - cx) * j; z += Math.sign(z - cz) * j;
      rim.push([x, hgt(x, z) + 0.08 + hash(b.i, k) * 0.15, z]);
    }
    B.line(rim, VINE_DIM, { loop: true });
  }
  // the hedges: a dark wall skin (it hides what is behind it) wound round with a few twisted vines and thorns
  for (const [ax, az, bx, bz] of b.walls) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 0.6)), tx = (bx - ax) / L, tz = (bz - az) / L, nx = -tz, nz = tx;
    const pos = [], idx = [];
    for (let i = 0; i <= n; i++) { const u = i / n, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = hgt(x, z); pos.push(x, y - 0.2, z, x, y + HEDGE_H * (0.86 + 0.14 * hash(x, z)), z); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    B.fill(g, HEDGE_FILL);
    const crest = []; for (let i = 0; i <= n; i++) crest.push([pos[i * 6 + 3], pos[i * 6 + 4], pos[i * 6 + 5]]);
    B.line(crest, CREST);   // the crest: the maze's lines, seen from above
    const seed = ax * 3.1 + az * 1.7;
    for (let v = 0; v < 2; v++) {   // vines: zig-zag up and down along the hedge, one on each face
      const pts = [], side = v % 2 ? 1 : -1, base = 0.25 + v * 0.45, amp = 0.35 + 0.15 * hash(seed, v), steps = Math.max(3, Math.round(L / 0.5));
      for (let i = 0; i <= steps; i++) {
        const u = i / steps, x = ax + (bx - ax) * u, z = az + (bz - az) * u, y = hgt(x, z);
        const off = side * (0.12 + 0.08 * hash(seed + i, v)), h = base + amp * Math.sin(u * Math.PI * (2 + v) + seed) + (hash(i, seed + v) - 0.5) * 0.25;
        pts.push([x + nx * off, y + Math.max(0.1, Math.min(HEDGE_H, h + v * 0.25)), z + nz * off]);
      }
      B.line(pts, VINE);
      for (let i = 1; i < pts.length; i += 2) {   // thorns poke out of the vine
        const [x, y, z] = pts[i], s = side * (0.18 + 0.1 * hash(i, seed)), up = (hash(seed, i) - 0.3) * 0.2;
        B.line([[x, y, z], [x + nx * s + tx * 0.05, y + up, z + nz * s + tz * 0.05]], THORN);
      }
    }
    if (hash(seed, 9) < 0.35) {   // now and then a dark berry
      const u = hash(seed, 3), x = ax + (bx - ax) * u + nx * 0.2, z = az + (bz - az) * u + nz * 0.2, y = hgt(x, z) + 0.6 + hash(seed, 4) * 1.2;
      B.edges(new THREE.OctahedronGeometry(0.07, 0), BERRY, { p: [x, y, z] });
    }
    // spiky tops: a thorn sprig standing up off the crest here and there
    for (let i = 1; i < n; i += 2) {
      const [x, y, z] = crest[i], s = i % 4 === 1 ? 1 : -1;
      B.line([[x, y, z], [x + nx * 0.14 * s + tx * 0.06, y + 0.24, z + nz * 0.14 * s + tz * 0.06]], THORN);
    }
  }
  // door arches: two leaning posts and a hump of vine over each way in
  for (const d of b.doors) {
    const zA = d.z - b.cell / 2, zB = d.z + b.cell / 2, x = d.x - d.nx * b.cell / 2, gA = hgt(x, zA), gB = hgt(x, zB), pts = [];
    for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([x + Math.sin(u * 13) * 0.08, gA + (gB - gA) * u + (HEDGE_H + 0.5) * Math.sin(u * Math.PI) ** 0.6, zA + (zB - zA) * u]); }
    B.line(pts, VINE); B.line(pts.map(([px, py, pz], i) => [px + d.nx * 0.15, py - 0.12 - 0.05 * (i % 2), pz]), VINE_DIM);
  }
}

// the bramble heart: a cradle of thorns round a slowly turning gold seed, lit while it is grown
export function makeBrambleHeart() {
  const root = new THREE.Group(), seed = new THREE.Group(); root.add(seed);
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), new THREE.MeshBasicMaterial({ color: 0xffcf6b, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.3, 0)), new THREE.LineBasicMaterial({ color: 0xffe0a0 }));
  seed.add(core, edge); seed.position.y = 0.75;
  const glow = halo(0xffcf6b, 2.4, 0.55); glow.position.y = 0.75; root.add(glow);
  const cradle = [];
  for (let k = 0; k < 5; k++) {   // thorny ribs curling up round it
    const a = k / 5 * Math.PI * 2, pts = [];
    for (let i = 0; i <= 6; i++) { const u = i / 6, r = 0.15 + Math.sin(u * Math.PI) * 0.35; pts.push(new THREE.Vector3(Math.sin(a + u * 0.8) * r, u * 1.2, Math.cos(a + u * 0.8) * r)); }
    cradle.push(...pts.slice(0, -1).flatMap((p, i) => [p, pts[i + 1]]));
  }
  const rib = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(cradle), new THREE.LineBasicMaterial({ color: VINE })); root.add(rib);
  let k = 1;
  return {
    root,
    set(ready, t, dt) {
      k += ((ready ? 1 : 0) - k) * Math.min(1, dt * 4);
      seed.visible = glow.visible = k > 0.03; seed.scale.setScalar(Math.max(0.01, k)); seed.rotation.y = t * 0.8; seed.position.y = 0.75 + Math.sin(t * 1.7) * 0.06;
      glow.material.opacity = k * (0.45 + 0.15 * Math.sin(t * 2.3));
    },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}

// colours by what a shadow is doing: its ember (the dim "mind eye"), and its sight fan on the ground
const MOOD = {
  patrol: { eye: 0xa03a80, fan: 0x9a70e0, op: 0.65 },
  search: { eye: 0xffa040, fan: 0xffb050, op: 0.6 },
  chase: { eye: 0xff3d7f, fan: 0xff3d7f, op: 0.85 },
  stun: { eye: 0xffffff, fan: 0xffffff, op: 0 },
};
export const SHADOW_INK = { ...INK_DEFAULTS, color: 0xa478e8, heat: 0.05, height: 0.42, width: 1.05, taper: 2.6, licks: 7, lickSize: 0.7, flicker: 2.2, sway: 1.6, speed: 0.9,
  roil: 0.6, climb: 0.5, blobs: 1.1, blobRise: 2.2, core: 0, glow: 0, fps: 10, legs: true, move: 'tentacles', legLen: 0.45, eye: true,
  // paper: a cut of dark violet paper burning up to lilac, its mind eye a glowing ember in its mood's colour (a black spot would not show on it)
  ...(PAPER.on ? { color: 0x45358a, tip: 0xb48cf0, eyeColor: 0xa03a80, eyeGlow: 1, halo: 0.12 } : {}) };
const FAN_N = 14;

// a shadow spirit: ink body (scale k) on dangling smoky tendrils, and a sight fan the sim's sight rules match
export function makeShadowSpirit(seed, k = 0.75) {
  const e = makeInkSpirit({ ...SHADOW_INK, seed }), g = new THREE.Group(), flame = new THREE.Group();
  flame.scale.setScalar(k); flame.add(e.root); g.add(flame);
  const aura = halo(MOOD.patrol.fan, 1.8 * k / 0.75, 0.4); aura.position.y = 0.5 * k / 0.75; g.add(aura);   // a dim glow, so it shows on the black floor
  const mats = [];
  let eye = null; e.root.traverse(o => { if (o.material) mats.push(o.material); if (o.isMesh && o.geometry.type === 'IcosahedronGeometry') eye = o; });
  eye = e.eye ?? eye;
  // the fan: a fill (additive, faint) and its outline, rebuilt from ray lengths each frame (local to the shadow)
  const fpos = new Float32Array((FAN_N + 1) * 3 * 3), lpos = new Float32Array((FAN_N + 2) * 2 * 3);
  const fillGeo = new THREE.BufferGeometry(); fillGeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const lineGeo = new THREE.BufferGeometry(); lineGeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
  const fill = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: MOOD.patrol.fan, transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const outline = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({ color: MOOD.patrol.fan, transparent: true, opacity: 0.3 }));
  const fan = new THREE.Group(); fan.add(fill, outline); fill.frustumCulled = outline.frustumCulled = false;
  let mood = null, up = 0;
  const api = {
    g, e, fan, flame,
    // st: the sim state; rays: FAN_N + 1 ray lengths from -half to +half (world units), half: the cone's half angle
    set(st) {
      const m = MOOD[st] || MOOD.patrol; if (st === mood) return; mood = st;
      if (eye) { eye.material.color.setHex(m.eye); e.body.lastQ = -1; }
      aura.material.color.setHex(st === 'stun' ? 0xffffff : m.fan); aura.material.opacity = st === 'chase' ? 0.6 : 0.4;
      fill.material.color.setHex(m.fan); outline.material.color.setHex(m.fan); outline.material.opacity = m.op; fill.material.opacity = m.op * 0.06;
      if (st === 'chase') e.act('startle'); if (st === 'stun') e.act('flare');
    },
    // place the fan: x, y, z of the shadow, heading h, rays from rayAt(angle) -> length, ground(x, z) -> height
    fanAt(x, z, h, half, rayAt, ground, show) {
      fan.visible = show; if (!show) return;
      const P = [];
      for (let i = 0; i <= FAN_N; i++) { const a = h - half + 2 * half * i / FAN_N, L = rayAt(a), px = x + Math.sin(a) * L, pz = z + Math.cos(a) * L; P.push([px, ground(px, pz) + 0.12, pz]); }
      const o = [x, ground(x, z) + 0.12, z];
      for (let i = 0; i < FAN_N; i++) { fpos.set(o, i * 9); fpos.set(P[i], i * 9 + 3); fpos.set(P[i + 1], i * 9 + 6); }
      let j = 0; const seg = (a, b) => { lpos.set(a, j); lpos.set(b, j + 3); j += 6; };
      seg(o, P[0]); seg(o, P[FAN_N]); for (let i = 0; i < FAN_N; i++) seg(P[i], P[i + 1]);
      fillGeo.attributes.position.needsUpdate = true; lineGeo.attributes.position.needsUpdate = true;
      fillGeo.setDrawRange(0, FAN_N * 3); lineGeo.setDrawRange(0, j / 3);
    },
    // rising out of the ground (k01 0..1) and fading as it sinks
    rise(k01) { up = k01; flame.scale.setScalar(k * Math.max(0.02, k01)); aura.scale.setScalar(1.8 * k / 0.75 * Math.max(0.02, k01)); for (const mt of mats) { mt.transparent = true; mt.opacity = Math.min(1, k01 * 1.3); } },
    dispose() { e.dispose?.(); aura.material.dispose(); fillGeo.dispose(); lineGeo.dispose(); fill.material.dispose(); outline.material.dispose(); },
    get up() { return up; },
  };
  return api;
}
export const SHADOW_FAN_N = FAN_N;
