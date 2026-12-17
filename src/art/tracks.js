// Burrower tracks (sim/tracks.js): the three-toed prints that wind from the path to a buried stash, and the stash's
// mound of turned earth.
//
//   printGeometry()        one print, flat on the ground in the xz plane, toes pointing +z (a right foot; mirror x
//                          for a left one). About 0.24 long.
//   makePrintField(cap)    every print on show as ONE instanced draw: field.begin(); field.add(x, y, z, h, side, k)
//                          for each (h = heading, side = -1 | 1, k = 0..1 how strongly it shows); field.end()
//   makeStash()            the mound: { root, set({ reveal, dig, open }, time, dt), burst(), dispose() }. reveal 0..1
//                          fades it in, dig 0..1 shakes it and throws dirt, open shows the dug hole instead.
//
// The prints are dusted with Glow: pale gold, added to whatever is under them, so they read on moss and sand alike
// and fade to nothing (k = 0) without any sorting. Everything here is visual.
import * as THREE from 'three';
import { halo } from './assets.js';
import { clay, M, PAL } from './claymesh.js';

export const TRACK_LOOK = { print: 0xffd98a, earth: 0x5c4434, earthTop: 0x9a7552, hole: 0x150f0c, glint: 0xffd98a };

export function printGeometry() {
  const P = [];
  const tri = (a, b, c) => P.push(a[0], 0, a[1], b[0], 0, b[1], c[0], 0, c[1]);
  // the heel pad: a little hexagon a touch behind the toes
  const hx = 0, hz = -0.045;
  for (let i = 0; i < 6; i++) {
    const a0 = i / 6 * Math.PI * 2, a1 = (i + 1) / 6 * Math.PI * 2;
    tri([hx, hz], [hx + Math.sin(a0) * 0.042, hz + Math.cos(a0) * 0.05], [hx + Math.sin(a1) * 0.042, hz + Math.cos(a1) * 0.05]);
  }
  // three toes splayed forward like an arrow head, the outer one a little longer; each a thin claw-tipped wedge
  for (const [a, L] of [[-0.6, 0.1], [0, 0.15], [0.62, 0.125]]) {
    const dx = Math.sin(a), dz = Math.cos(a), bx = dx * 0.025, bz = 0.01 + dz * 0.025, w = 0.02;
    tri([bx - dz * w, bz + dx * w], [bx + dz * w, bz - dx * w], [bx + dx * L, bz + dz * L]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  return g;
}

export function makePrintField(cap = 600) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const mesh = new THREE.InstancedMesh(printGeometry(), mat, cap); mesh.name = 'trackPrints';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color(TRACK_LOOK.print), out = new THREE.Color();
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(x, y, z, h, side, k, size = 0.95) {
      if (n >= cap || k <= 0.01) return;
      q.setFromAxisAngle(up, h); p.set(x, y, z); s.set(side * size, 1, size);
      mesh.setMatrixAt(n, m.compose(p, q, s)); mesh.setColorAt(n, out.copy(c).multiplyScalar(Math.min(1, k))); n++;
    },
    end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; mesh.visible = n > 0; },
    dispose() { mesh.geometry.dispose(); mat.dispose(); mesh.dispose?.(); },
  };
}

export function makeStash() {
  const L = TRACK_LOOK, root = new THREE.Group(), outer = new THREE.Group(); outer.name = 'trackStash'; outer.add(root); root.scale.setScalar(0.62);   // a burrower's stash: small beside a Beast
  // the mound: a low dome of turned earth with a few clods tumbled off it
  const mound = clay(c => {
    c.ball({ m: M(0, 0, 0, 0, 0.4, 0, 0.46, 0.17, 0.4), color: L.earth, top: L.earthTop, dome: 0.1 });
    for (const [x, z, r] of [[0.42, 0.18, 0.07], [-0.36, 0.3, 0.06], [0.1, -0.44, 0.08], [-0.3, -0.28, 0.05]]) c.ball({ m: M(x, r * 0.4, z, x, z, 0, r, r * 0.8, r), color: L.earth, top: L.earthTop, lod: 0.5 });
  }, { own: true });
  root.add(mound);
  // the dug hole: dark in the middle, its earth thrown up round it
  const hole = clay(c => {
    c.ball({ m: M(0, 0.01, 0, 0, 0, 0, 0.34, 0.02, 0.3), color: L.hole, lod: 0.6 });
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3, r = 0.46 + (i % 2) * 0.08; c.ball({ m: M(Math.cos(a) * r, 0.03, Math.sin(a) * r, a, i, 0, 0.12, 0.07, 0.1), color: L.earth, top: L.earthTop, lod: 0.5 }); }
    c.ball({ m: M(0.12, 0.05, 0.05, 0, 0, 0, 0.03, 0.03, 0.03), color: PAL.trim, glow: 0.8, lod: 0.3 });   // a last fleck of Glow
  }, { own: true });
  hole.visible = false; root.add(hole);
  // clods thrown up while digging
  const clods = [];
  for (let i = 0; i < 5; i++) { const m = clay(c => c.ball({ m: M(0, 0, 0, i, i * 2, 0, 0.05, 0.045, 0.05), color: L.earthTop, lod: 0.4 })); m.visible = false; root.add(m); clods.push({ m, a: i / 5 * Math.PI * 2 + i, t: i / 5 }); }
  const glint = halo(L.glint, 0.9, 0); glint.position.y = 0.25; root.add(glint);
  for (const mesh of [mound, hole]) mesh.material.transparent = true;
  let burstT = -1, rev = 0;
  const api = { root: outer };
  api.set = ({ reveal = 0, dig = 0, open = false }, time, dt) => {
    rev += (reveal - rev) * Math.min(1, dt * 6);
    outer.visible = rev > 0.02 || burstT >= 0;
    mound.visible = !open; hole.visible = open;
    const o = open ? Math.max(rev, burstT >= 0 ? 1 : 0) : rev;
    mound.material.opacity = hole.material.opacity = o;
    // digging: the mound shudders and sinks, clods fly up and fall back
    const dg = open ? 0 : dig;
    mound.position.set(dg > 0 ? Math.sin(time * 41) * 0.03 : 0, -dg * 0.08, dg > 0 ? Math.cos(time * 37) * 0.02 : 0);
    mound.scale.set(1 + dg * 0.15, 1 - dg * 0.45, 1 + dg * 0.15);
    for (const c of clods) {
      c.m.visible = dg > 0;
      if (!c.m.visible) continue;
      const u = (time * 2.2 + c.t) % 1, r = 0.2 + u * 0.5;
      c.m.position.set(Math.cos(c.a + time) * r, 0.1 + u * (1 - u) * 1.6, Math.sin(c.a + time) * r);
    }
    // a faint glint over a buried stash, brighter as it is dug; a burst when it comes up
    if (burstT >= 0) {
      burstT += dt; const u = Math.min(1, burstT / 0.6);
      glint.material.opacity = 0.9 * (1 - u); glint.scale.setScalar(0.9 + u * 2.4);
      if (u >= 1) burstT = -1;
    } else {
      glint.material.opacity = open ? 0 : rev * (0.18 + 0.1 * Math.sin(time * 2.6) + dg * 0.5); glint.scale.setScalar(0.9 + dg * 0.6);
    }
  };
  api.burst = () => { burstT = 0; };
  api.dispose = () => { root.traverse(x => x.geometry?.dispose()); mound.material.dispose(); hole.material.dispose(); };   // (the clods share the common clay material: leave it)
  return api;
}
