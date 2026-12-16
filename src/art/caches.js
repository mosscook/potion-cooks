// The Waiter's energy out on the route (sim/caches.js), in the moonlit wireframe style:
//
//   addCacheBody(B, c)   the parts that never change, added to a makeBatch() (shrub stems and leaves, a hive's bent stalk)
//   makeCacheBit(c)      the part that glows, pays out and grows back: one small object with
//                        set({ ready, growth }, time, dt) and hit(act) for a whack ('rustle' | 'energy' | 'clank')
//
// c is a world.caches entry ({ kind, x, y, z, rot, ... }); bodies are placed in world space, bits are positioned by
// the caller at (c.x, c.y, c.z). Sizes at the game's scale: a Waiter is about 0.7 tall.
import * as THREE from 'three';
import { makeBatch } from './batch.js';
import { halo } from './assets.js';

export const CACHE_LOOK = {
  shrub: { leaf: 0x6fbf8a, stem: 0x5f7c6a, glow: 0xd8ffb0 },
  hive: { stalk: 0x8a7258, thread: 0xb7a88a, glow: 0xffc46b },
  crack: { stone: 0x8b9cab, glow: 0xffe9a8 },
};
const TAU = Math.PI * 2;
// the hive stalk: from its root up and over to above the hive, a few straight bones
export function hiveStalk(c, hang) {
  const top = c.y + hang + 0.75, pts = [];
  for (let i = 0; i <= 5; i++) {
    const u = i / 5, e = Math.sin(u * Math.PI / 2);
    pts.push([c.bx + (c.x - c.bx) * (1 - Math.cos(u * Math.PI / 2)), c.by + (top + 0.35 - c.by) * e - (u > 0.8 ? (u - 0.8) * 1.2 : 0), c.bz + (c.z - c.bz) * (1 - Math.cos(u * Math.PI / 2))]);
  }
  pts[pts.length - 1] = [c.x, top, c.z];
  return pts;
}

export function addCacheBody(B, c, hang = 2.5) {
  const L = CACHE_LOOK[c.kind];
  if (c.kind === 'shrub') {
    const t = { p: [c.x, c.y, c.z], r: [0, c.rot, 0] };
    // a round leafy mound on short stems: three tiers of leaves
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * TAU, r = 0.28 + (i % 2) * 0.08, h = 0.26 + (i % 3) * 0.06;
      B.line([[0, 0, 0], [Math.cos(a) * r * 0.5, h * 0.6, Math.sin(a) * r * 0.5], [Math.cos(a) * r, h, Math.sin(a) * r]], L.stem, { t });
    }
    const g = new THREE.IcosahedronGeometry(0.4, 0); g.scale(1, 0.62, 1);
    B.wire(g, L.leaf, 0x050a07, { p: [c.x, c.y + 0.3, c.z], r: [0, c.rot, 0] });
    const g2 = new THREE.IcosahedronGeometry(0.24, 0); g2.scale(1, 0.7, 1);
    B.edges(g2, L.leaf, { p: [c.x + Math.cos(c.rot) * 0.22, c.y + 0.5, c.z + Math.sin(c.rot) * 0.22], r: [0, c.rot * 2, 0] });
  } else if (c.kind === 'hive') {
    B.line(hiveStalk(c, hang), L.stalk);
    // a couple of leaves on the stalk
    const pts = hiveStalk(c, hang);
    for (const k of [2, 3]) { const p = pts[k]; B.line([p, [p[0] + 0.18, p[1] + 0.12, p[2] + 0.05], [p[0] + 0.3, p[1] + 0.02, p[2]], p], CACHE_LOOK.shrub.leaf); }
  }
}

export function makeCacheBit(c, hang = 2.5) {
  const L = CACHE_LOOK[c.kind], root = new THREE.Group(), glow = new THREE.Color(L.glow);
  const st = { shake: 0, fall: -1, fallY: 0, flash: 0, broke: false };
  const lineMat = col => new THREE.LineBasicMaterial({ color: col, transparent: true });
  let set;
  if (c.kind === 'shrub') {
    // glowing berries tucked in the leaves
    const B = makeBatch();
    for (let i = 0; i < 7; i++) { const a = c.rot + i / 7 * TAU + 0.4, r = 0.26 + (i % 2) * 0.1, y = 0.34 + (i % 3) * 0.12;
      B.edges(new THREE.OctahedronGeometry(0.05, 0), L.glow, { p: [Math.cos(a) * r, y, Math.sin(a) * r] }); }
    const berries = B.build(), mat = berries.userData.lines.material; mat.transparent = true; root.add(berries);
    const h = halo(L.glow, 1.3, 0.3); h.position.y = 0.4; root.add(h);
    set = ({ ready, growth }, time, dt) => {
      st.shake = Math.max(0, st.shake - dt * 3); st.flash = Math.max(0, st.flash - dt * 2);
      const k = ready ? 0.8 + 0.2 * Math.sin(time * 2.6 + c.x) : 0.15 + 0.35 * growth;
      mat.color.copy(glow).multiplyScalar(k + st.flash); berries.scale.setScalar(ready ? 1 : 0.6 + 0.4 * growth);
      h.visible = ready || st.flash > 0; h.material.opacity = 0.2 + 0.1 * Math.sin(time * 2 + c.z) + st.flash * 0.6;
      berries.rotation.z = Math.sin(time * 40) * 0.06 * st.shake; berries.rotation.x = Math.cos(time * 37) * 0.06 * st.shake;
    };
  } else if (c.kind === 'hive') {
    // a teardrop of comb with bands, a glowing core and a slow drip, hanging on a thread
    const top = hang + 0.75, hive = new THREE.Group(); root.add(hive);
    const prof = [[0, -0.36], [0.12, -0.3], [0.24, -0.16], [0.28, 0], [0.24, 0.14], [0.14, 0.24], [0.05, 0.3], [0.03, 0.36]].map(([r, y]) => new THREE.Vector2(r, y));
    const geo = new THREE.LatheGeometry(prof, 7);
    const body = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0b0804, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, transparent: true }));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), lineMat(L.glow));
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: L.glow, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    const h = halo(L.glow, 1.6, 0.4);
    hive.add(body, edges, core, h);
    const thread = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, top, 0), new THREE.Vector3(0, hang + 0.36, 0)]), lineMat(L.thread));
    root.add(thread);
    const drip = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshBasicMaterial({ color: L.glow }));
    root.add(drip);
    set = ({ ready, growth }, time, dt) => {
      st.flash = Math.max(0, st.flash - dt * 2);
      if (st.fall >= 0) {   // shot down: drops, then bursts on the ground
        st.fall += dt; const y = hang - 0.5 * 16 * st.fall * st.fall;
        hive.position.set(0, Math.max(0.2, y), 0); hive.rotation.z += dt * 6; thread.visible = false; drip.visible = false;
        if (y <= 0.2) { st.fall = -1; hive.visible = false; }
        return;
      }
      const sway = Math.sin(time * 1.1 + c.x) * 0.06, sz = ready ? 1 : Math.max(0, growth - 0.15) / 0.85;
      hive.visible = sz > 0.02; thread.visible = true;
      hive.scale.setScalar(Math.max(0.02, sz)); hive.position.set(sway * (top - hang), hang + 0.36 * (1 - sz), 0); hive.rotation.set(0, time * 0.3, -sway);
      edges.material.color.copy(glow).multiplyScalar(ready ? 0.85 + 0.15 * Math.sin(time * 3 + c.z) : 0.45);
      core.material.opacity = ready ? 0.45 + 0.15 * Math.sin(time * 2.2 + c.x) : 0.15;
      h.visible = ready; h.material.opacity = 0.3 + st.flash * 0.6;
      thread.geometry.attributes.position.setXYZ(1, hive.position.x, hive.position.y + 0.36 * sz, 0); thread.geometry.attributes.position.needsUpdate = true;
      const u = (time * 0.4 + c.z * 0.1) % 1; drip.visible = ready; drip.position.set(hive.position.x, hang - 0.36 - u * (hang - 0.4), 0); drip.scale.setScalar(1 - u * 0.6);
    };
  } else {
    // a plug of rubble in the stone's face, glowing seams of the energy locked behind it; broken, a dark hollow and scattered rocks
    const plug = new THREE.Group(), rubble = new THREE.Group(); root.add(plug, rubble); root.rotation.y = c.rot;
    const PB = makeBatch(), RB = makeBatch();
    const chunks = [[0, 0.45, 0.05, 0.36], [-0.32, 0.22, 0.02, 0.26], [0.3, 0.2, 0.04, 0.28], [-0.16, 0.78, -0.02, 0.24], [0.2, 0.72, 0, 0.22], [0.02, 0.12, 0.16, 0.2]];
    chunks.forEach(([x, y, z, r], i) => { const g = new THREE.IcosahedronGeometry(r, 0); g.scale(1, 0.8, 0.7); PB.wire(g, L.stone, 0x05070a, { p: [x, y, z], r: [i, i * 2, 0] }); });
    // seams: zigzags between the chunks
    const seams = [[[-0.5, 0.05, 0.22], [-0.18, 0.36, 0.3], [0.06, 0.28, 0.34], [0.14, 0.6, 0.3], [0.42, 0.88, 0.22]], [[0.5, 0.1, 0.22], [0.2, 0.32, 0.32], [-0.08, 0.62, 0.3], [-0.36, 0.95, 0.2]], [[-0.06, 0, 0.3], [0, 0.18, 0.34], [-0.1, 0.4, 0.34]]];
    const SB = makeBatch(); for (const s of seams) SB.line(s, L.glow);
    const seamObj = SB.build(), seamMat = seamObj.userData.lines.material; seamMat.transparent = true;
    plug.add(PB.build(), seamObj);
    const h = halo(L.glow, 2, 0.35); h.position.set(0, 0.45, 0.3); plug.add(h);
    // broken: a ring of glowing-dim hollow and chunks on the ground in front
    RB.line([[-0.4, 0.05, 0.05], [-0.42, 0.5, 0.08], [-0.2, 0.85, 0.1], [0.2, 0.85, 0.1], [0.42, 0.5, 0.08], [0.4, 0.05, 0.05]], 0x3a4a52);
    for (let i = 0; i < 5; i++) { const g = new THREE.IcosahedronGeometry(0.12 + (i % 2) * 0.06, 0); RB.wire(g, L.stone, 0x05070a, { p: [-0.6 + i * 0.3, 0.08, 0.5 + (i % 3) * 0.25], r: [i, i, i] }); }
    rubble.add(RB.build()); rubble.visible = false;
    set = ({ ready }, time, dt) => {
      st.flash = Math.max(0, st.flash - dt * 2); st.shake = Math.max(0, st.shake - dt * 4);
      plug.visible = ready; rubble.visible = !ready;
      if (!ready) return;
      seamMat.color.copy(glow).multiplyScalar(0.7 + 0.3 * Math.sin(time * 1.7 + c.x) + st.flash);
      h.material.opacity = 0.25 + 0.1 * Math.sin(time * 1.7 + c.x) + st.flash * 0.5;
      plug.position.x = Math.sin(time * 50) * 0.02 * st.shake;
    };
  }
  return {
    root, kind: c.kind,
    set,
    // a whack: 'rustle' (shrub shakes, nothing this time), 'energy' (it paid out), 'clank' (a crack wants a bomb)
    hit(act) {
      if (act === 'rustle') st.shake = 1;
      if (act === 'clank') { st.shake = 1; st.flash = 0.3; }
      if (act === 'energy') { st.flash = 1; st.shake = 1; if (c.kind === 'hive') st.fall = 0; }
    },
  };
}
