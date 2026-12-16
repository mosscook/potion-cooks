// Towers the Overseer drops (sim/towers.js), as the cafe's ecosystem creatures from the plan:
//   sprinkler  a small stone golem, stacked rough slabs with a spout on top that turns to the spirit it mists and a
//              glass tank on its back showing how much white brew is left
//   snare      a spittlebug squatting in its foam: a lumpy patch of bubbles that slows spirits wading through it
//   lure       a glowworm lantern hanging from a bent stalk, swaying and pulsing; a faint dotted ring shows how far its
//              pull reaches. Ferals come to chew it instead of the cafe.
//   glowcap    a clump of mushrooms, one big cap and two little ones, with gold spots; a bead of Glow swells under the
//              big cap as it ripens and pops up into the air when it does (ripe())
// Each shows its level as diamond pips at its foot and, round the base, a payback arc: it fills as the tower earns
// back the Glow put into it, and turns gold once it has paid for itself. A broken tower slumps and goes grey.
//
//   const t = makeTower('sprinkler', { range, radius });   scene.add(t.root);
//   each frame: t.update(state, dt, time, { range, radius })   state: the sim's tower ({ lvl, hp, tank, broken, ... })
//   t.aim(x, z) turns the spout toward a point; t.ripe() pops a glowcap's bead; t.dispose()
import * as THREE from 'three';
import { halo, polyline, circlePts } from './assets.js';
import { makeBatch } from './batch.js';

const LURE = 0xb6f08c, CAP = 0xe8c9a0, STALK = 0x8a7a60;
const STONE = 0xa39c8e, STONE_D = 0x6f685c, FILL = 0x0a0908, BREW = 0xffffff, GOLD = 0xffcf6b, FOAM = 0xd8f0e8, BUG = 0x8be36b, GREY = 0x4a5054;
const TAU = Math.PI * 2;
function rng(seed) { let s = (seed * 9301 + 49297) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; }
function slab(w, h, d, seed = 1, rough = 0.14) {
  const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, r = rng(seed), seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, [(r() - 0.5) * rough * w, (r() - 0.5) * rough * h, (r() - 0.5) * rough * d]);
    const [dx, dy, dz] = seen.get(k); p.setXYZ(i, p.getX(i) + dx, p.getY(i) + dy, p.getZ(i) + dz);
  }
  return g;
}
// a ground arc (0..k of a full turn) as a line, rebuilt when k changes
function arcLine(r, color) {
  const n = 40, pos = new Float32Array((n + 1) * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 })); l.frustumCulled = false;
  let last = -1;
  l.set = k => { k = Math.max(0, Math.min(1, k)); if (Math.abs(k - last) < 0.004) return; last = k; const m = Math.max(1, Math.round(n * k));
    for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + i / n * TAU; pos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3); }
    g.setDrawRange(0, k > 0 ? m + 1 : 0); g.attributes.position.needsUpdate = true; };
  return l;
}

export function makeTower(kind, stats = {}) {
  const root = new THREE.Group(); root.name = 'tower-' + kind;
  const body = new THREE.Group(); root.add(body); body.scale.setScalar(1.5);   // big enough to read from the Overseer's height
  const mats = [];   // line materials to grey out when broken
  const track = g => { g.traverse(x => { if (x.material && x.isLineSegments) mats.push({ m: x.material, c: x.material.color.clone() }); }); return g; };
  let spout = null, tankFill = null, bubbles = [], areaRing = null, rangeRing = null, bug = null, lantern = null, lanternGlow = null, bead = null, beadGlow = null, pops = [];
  if (kind === 'sprinkler') {
    const B = makeBatch();
    B.wire(slab(0.7, 0.36, 0.6, 3), STONE, FILL, { p: [0, 0.2, 0] });             // feet slab
    B.wire(slab(0.56, 0.42, 0.5, 7), STONE, FILL, { p: [0, 0.58, 0], r: [0, 0.2, 0] });   // body
    B.wire(slab(0.2, 0.3, 0.2, 9), STONE_D, FILL, { p: [-0.36, 0.6, 0.04], r: [0, 0, 0.4] });  // stubby arms
    B.wire(slab(0.2, 0.3, 0.2, 11), STONE_D, FILL, { p: [0.36, 0.6, 0.04], r: [0, 0, -0.4] });
    B.line([[-0.12, 0.62, 0.26], [0, 0.7, 0.27], [0.12, 0.62, 0.26]], 0xffffff);  // a rune of white brew on its chest
    body.add(track(B.build()));
    // tank on its back: a glass cylinder whose fill shows the brew left
    const tank = new THREE.Group(); tank.position.set(0, 0.62, -0.32); body.add(tank);
    tank.add(track(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.13, 0.13, 0.4, 7)), new THREE.LineBasicMaterial({ color: 0x9ab4bc }))));
    tankFill = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 7), new THREE.MeshBasicMaterial({ color: BREW, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
    tankFill.geometry.translate(0, 0.19, 0); tankFill.position.y = -0.19; tank.add(tankFill);
    // spout: a head stone with a pipe, turning to its target
    spout = new THREE.Group(); spout.position.set(0, 0.86, 0); body.add(spout);
    const SB = makeBatch();
    SB.wire(slab(0.3, 0.2, 0.3, 13), STONE, FILL, { p: [0, 0.08, 0] });
    SB.wire(new THREE.CylinderGeometry(0.05, 0.07, 0.36, 5), 0x9ab4bc, FILL, { p: [0, 0.2, 0.2], r: [1.0, 0, 0] });
    spout.add(track(SB.build()));
    const tip = halo(BREW, 0.35, 0.5); tip.position.set(0, 0.3, 0.36); spout.add(tip); spout.userData.tip = tip;
    rangeRing = polyline(circlePts(1, 48), 0xffffff, { loop: true, o: 0.14 }); rangeRing.position.y = 0.06; root.add(rangeRing);
  } else if (kind === 'lure') {
    // a stalk out of a root knot that rises and bends over like a shepherd's crook, a glowworm lantern hanging from its tip
    const B = makeBatch(), stalk = [];
    for (let i = 0; i <= 8; i++) { const k = i / 8; stalk.push([Math.sin(k * 1.1) * 0.12, k * 1.45, 0]); }                     // up
    for (let i = 1; i <= 6; i++) { const a = i / 6 * Math.PI * 0.85; stalk.push([0.12 + 0.24 - Math.cos(a) * 0.24, 1.45 + Math.sin(a) * 0.22, 0]); }   // and over
    B.line(stalk, STALK).line(stalk.map(([x, y, z]) => [x * 0.96 - 0.03, y, z + 0.03]), STALK);
    B.wire(slab(0.42, 0.18, 0.38, 17), STALK, FILL, { p: [0, 0.08, 0] });   // the root knot
    for (const a of [0.4, 2.3, 4.2]) B.line([[0, 0.08, 0], [Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4], [Math.cos(a + 0.3) * 0.55, 0, Math.sin(a + 0.3) * 0.55]], STALK);
    for (const [y, s] of [[0.7, 1], [1.05, -1]]) B.line([[0.05, y, 0], [0.18 * s + 0.05, y + 0.1, 0.05], [0.26 * s + 0.05, y + 0.06, 0]], 0x8be36b);   // two leaves
    const top = stalk.at(-1);
    body.add(track(B.build()));
    // the lantern: a segmented glowworm curled in a little cage, swinging under the hook
    lantern = new THREE.Group(); lantern.position.set(top[0], top[1], top[2]); body.add(lantern);
    const LB = makeBatch();
    LB.line([[0, 0, 0], [0, -0.22, 0]], 0xfff1cc);
    for (let i = 0; i < 4; i++) LB.wire(new THREE.IcosahedronGeometry(0.085 - i * 0.008, 0), LURE, 0x1a2a10, { p: [Math.sin(i * 1.4) * 0.05, -0.3 - i * 0.075, Math.cos(i * 1.4) * 0.05] });
    for (const a of [0, 2.1, 4.2]) LB.line([[0, -0.22, 0], [Math.cos(a) * 0.16, -0.36, Math.sin(a) * 0.16], [Math.cos(a) * 0.12, -0.58, Math.sin(a) * 0.12], [0, -0.64, 0]], 0xfff1cc);
    lantern.add(track(LB.build()));
    lanternGlow = halo(LURE, 1.6, 0.7); lanternGlow.position.y = -0.42; lantern.add(lanternGlow);
    // the pull: a dotted ring (pairs of points drawn as segments)
    areaRing = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(circlePts(1, 40).map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: LURE, transparent: true, opacity: 0.3 }));
    areaRing.position.y = 0.05; root.add(areaRing);
  } else if (kind === 'glowcap') {
    // one big cap and two little ones, gills under the caps, gold spots on top; a bead ripens under the big one
    const B = makeBatch();
    const cap = (x, z, h, r, seed) => {
      B.wire(new THREE.CylinderGeometry(r * 0.22, r * 0.3, h, 6), CAP, FILL, { p: [x, h / 2, z] });
      B.wire(new THREE.SphereGeometry(r, 8, 3, 0, TAU, 0, Math.PI / 2), CAP, FILL, { p: [x, h, z], s: [1, 0.62, 1] });
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; B.line([[x + Math.cos(a) * r * 0.25, h, z + Math.sin(a) * r * 0.25], [x + Math.cos(a) * r * 0.95, h - 0.01, z + Math.sin(a) * r * 0.95]], STALK); }
      const R = rng(seed); for (let i = 0; i < 4; i++) { const a = R() * TAU, d = 0.3 + R() * 0.4; B.line(circlePts(r * 0.09, 5).map(([px, , pz]) => [x + Math.cos(a) * d * r + px, h + r * 0.62 * Math.sqrt(1 - d * d) + 0.01, z + Math.sin(a) * d * r + pz]), GOLD, { loop: true }); }
    };
    cap(0, 0, 0.62, 0.42, 3); cap(0.42, 0.18, 0.3, 0.2, 5); cap(-0.3, 0.3, 0.22, 0.15, 8);
    body.add(track(B.build()));
    bead = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.1, 0)), new THREE.LineBasicMaterial({ color: GOLD, transparent: true }));
    bead.position.set(0, 0.48, 0); body.add(bead);
    beadGlow = halo(GOLD, 0.9, 0.5); beadGlow.position.copy(bead.position); body.add(beadGlow);
  } else {
    // snare: a hunched spittlebug in a lumpy foam patch
    const B = makeBatch(), r = rng(5);
    B.wire(new THREE.IcosahedronGeometry(0.22, 0), BUG, FILL, { p: [0, 0.2, 0], s: [1, 0.7, 1.4] });
    B.line([[0, 0.3, 0.28], [0.08, 0.38, 0.4]], BUG).line([[0, 0.3, 0.28], [-0.08, 0.38, 0.4]], BUG);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.line([[s * 0.15, 0.14, -0.15 + k * 0.15], [s * 0.3, 0.02, -0.2 + k * 0.17]], BUG);
    bug = track(B.build()); body.add(bug);
    const bGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 0));
    for (let i = 0; i < 16; i++) {
      const m = new THREE.LineSegments(bGeo, new THREE.LineBasicMaterial({ color: FOAM, transparent: true, opacity: 0.75 }));
      const a = r() * TAU, d = Math.sqrt(r()); m.userData = { a, d, s: 0.08 + r() * 0.12, ph: r() * TAU };
      body.add(m); bubbles.push(m); mats.push({ m: m.material, c: m.material.color.clone() });
    }
    areaRing = polyline(circlePts(1, 18).map(([x, y, z], i) => [x * (1 + (i % 3) * 0.05), y, z * (1 + ((i + 1) % 3) * 0.05)]), FOAM, { loop: true, o: 0.55 });
    areaRing.position.y = 0.05; root.add(areaRing);
  }
  // level pips and the payback arc
  const pipGeo = new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.07, 0)), pips = [];
  for (let i = 0; i < 3; i++) { const m = new THREE.LineSegments(pipGeo, new THREE.LineBasicMaterial({ color: GOLD })); m.position.set(-0.3 + i * 0.3, 0.1, 0.8); m.scale.setScalar(1.4); root.add(m); pips.push(m); }
  const payBase = polyline(circlePts(0.95, 32), 0x3a3f44, { loop: true, o: 0.6 }); payBase.position.y = 0.04; root.add(payBase);
  const pay = arcLine(0.95, 0x9ff5e6); pay.position.y = 0.05; root.add(pay);
  let yaw = 0, aimYaw = 0, slump = 0, hitT = 0;
  const api = { root, kind };
  api.aim = (x, z) => { aimYaw = Math.atan2(x - root.position.x, z - root.position.z); };
  api.hit = () => { hitT = 0.25; };
  api.ripe = () => { if (!bead) return; const p = halo(GOLD, 0.8, 0.9); p.position.copy(bead.position); body.add(p); pops.push({ p, t: 0 }); };
  api.update = (s, dt, t, st = {}) => {
    const broken = !!s.broken;
    slump += ((broken ? 1 : 0) - slump) * (1 - Math.exp(-6 * dt));
    body.rotation.set(slump * 0.5, 0, slump * 0.25); body.position.y = -slump * 0.12;
    if (hitT > 0) { hitT -= dt; body.position.x = Math.sin(t * 80) * 0.04; } else body.position.x = 0;
    for (const { m, c } of mats) m.color.copy(c).lerp(new THREE.Color(GREY), slump);
    pips.forEach((p, i) => { p.visible = i < s.lvl; p.rotation.y = t * 1.5 + i; });
    const k = s.spent > 0 ? s.earned / s.spent : 0;
    pay.set(k); pay.material.color.setHex(k >= 1 ? GOLD : 0x9ff5e6);
    if (kind === 'sprinkler') {
      yaw += Math.atan2(Math.sin(aimYaw - yaw), Math.cos(aimYaw - yaw)) * (1 - Math.exp(-5 * dt));
      spout.rotation.y = yaw;
      const full = st.tank || 1; tankFill.scale.y = Math.max(0.02, (s.tank || 0) / full); tankFill.visible = !broken && s.tank > 0;
      spout.userData.tip.material.opacity = broken || !s.tank ? 0 : 0.35 + Math.sin(t * 4) * 0.15;
      rangeRing.scale.setScalar(st.range || 6); rangeRing.visible = !broken;
    } else if (kind === 'lure') {
      lantern.rotation.z = Math.sin(t * 1.3) * 0.18; lantern.rotation.x = Math.sin(t * 0.9 + 1) * 0.12;
      lanternGlow.material.opacity = broken ? 0.08 : 0.55 + Math.sin(t * 2.4) * 0.2;
      lanternGlow.scale.setScalar(1.4 + (s.lvl - 1) * 0.35 + Math.sin(t * 2.4) * 0.15);
      areaRing.scale.setScalar(st.pull || 7); areaRing.rotation.y = t * 0.05; areaRing.visible = !broken;
    } else if (kind === 'glowcap') {
      const every = st.every || 8, k = broken ? 0 : Math.max(0, Math.min(1, 1 - (s.cd || 0) / every));   // how ripe the bead is
      bead.scale.setScalar(0.3 + k * 1.1); bead.position.y = 0.5 - k * 0.08; bead.material.opacity = broken ? 0.2 : 0.5 + k * 0.5;
      beadGlow.position.y = bead.position.y; beadGlow.material.opacity = broken ? 0 : 0.15 + k * 0.5 + Math.sin(t * 3) * 0.05 * k;
      for (let i = pops.length - 1; i >= 0; i--) { const q = pops[i]; q.t += dt; const u = q.t / 1.1;
        q.p.position.y = 0.5 + u * 1.6; q.p.material.opacity = 0.9 * (1 - u); q.p.scale.setScalar(0.8 - u * 0.4);
        if (u >= 1) { body.remove(q.p); q.p.material.dispose(); pops.splice(i, 1); } }
    } else {
      const R = st.radius || 2.4;
      areaRing.scale.setScalar(R); areaRing.material.opacity = broken ? 0.15 : 0.55;
      for (const b of bubbles) { const u = b.userData, sc = u.s * (1 + Math.sin(t * 2 + u.ph) * 0.2) * (broken ? 0.3 : 1);
        b.position.set(Math.cos(u.a) * u.d * R * 0.57, 0.04 + sc * 0.6 + Math.abs(Math.sin(t * 1.3 + u.ph)) * 0.04, Math.sin(u.a) * u.d * R * 0.57); b.scale.setScalar(sc); }
    }
  };
  api.dispose = () => root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); });
  return api;
}

// quick white mist arcs from a sprinkler's spout to the spirits it hit, fading out
export function makeMists(scene) {
  const live = [];
  return {
    add(from, tos) {
      for (const to of tos) {
        const pts = [], up = 0.6 + Math.hypot(to.x - from.x, to.z - from.z) * 0.08;
        for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push([from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k + up * 4 * k * (1 - k), from.z + (to.z - from.z) * k]); }
        const segs = []; for (let i = 0; i < 10; i += 2) segs.push(pts[i], pts[i + 1]);
        const g = new THREE.BufferGeometry().setFromPoints(segs.map(p => new THREE.Vector3(...p)));
        const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: BREW, transparent: true, opacity: 0.9 }));
        const puff = halo(BREW, 0.9, 0.6); puff.position.set(to.x, to.y, to.z);
        scene.add(l, puff); live.push({ l, puff, t: 0 });
      }
    },
    step(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const m = live[i]; m.t += dt; const k = m.t / 0.5;
        m.l.material.opacity = 0.9 * (1 - k); m.puff.material.opacity = 0.6 * (1 - k); m.puff.scale.setScalar(0.9 + k * 1.2);
        if (k >= 1) { m.l.parent?.remove(m.l); m.puff.parent?.remove(m.puff); m.l.geometry.dispose(); m.l.material.dispose(); m.puff.material.dispose(); live.splice(i, 1); }
      }
    },
  };
}
