// Boobytraps (sim/traps.js) in the paper look: clay models with paper-strip threads.
//
//   makeTrap(t, kind)   t: a world.traps entry ({ kind, x, z, y, rot, ... }), kind: balance.traps.kinds[t.kind].
//                       Returns { root, kind, set(st, time, dt), burst(), clank() }; the caller places root at
//                       (t.x, t.y, t.z) and calls set every frame with
//                         st = { armed, rearm (0..1: how far it has set itself again), gone, w (swell / wound, 0..1),
//                                held: { x, y, z } | null (who it holds, world), lift: { x, y, z } | null (the Overseer
//                                winding a tripsilk, world) }
//   TRAP_LOOK           each kind's colour (also the map mark's and the beacon's)
//
// Sizes at the game's scale: the half-size Beast's shoulder is about 0.3 high, a Waiter about 0.7 tall.
import * as THREE from 'three';
import { clay, M, PAL, mix } from './claymesh.js';
import { halo } from './assets.js';

export const TRAP_LOOK = {
  tangleroot: { color: 0xffa64d, bark: 0x5e3f33, barkTop: 0x9a6a4c },
  tripsilk: { color: 0xa8ecff, post: 0x7a5a44, postTop: 0xb48a62 },
  burrshot: { color: 0xff7ab8, pod: 0x7a3f74, podTop: 0xc0609a, burr: 0xe6b0ff },
};
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- tangleroot: roots in the leaf litter
// open: roots lie in a loose ring round a glowing knot, a few leaves over them; sprung: they curl up into a cage;
// cleared: chopped stubs
function tangleroot(t) {
  const L = TRAP_LOOK.tangleroot, root = new THREE.Group(); root.rotation.y = t.rot;
  const N = 6, ring = (a, r, y) => [Math.cos(a) * r * 0.72, y, Math.sin(a) * r * 0.72];
  const bark = { color: L.bark, top: L.barkTop, sides: 4 };
  const open = clay(c => {
    for (let i = 0; i < N; i++) { const a = i / N * TAU; c.tube([ring(a + 0.3, 1.0, -0.02), ring(a + 0.15, 0.75, 0.07), ring(a, 0.45, 0.06), ring(a - 0.2, 0.22, 0.02)], [0.04, 0.016], bark); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.5; c.leaf({ m: M(Math.cos(a) * 0.4, 0.08, Math.sin(a) * 0.4, 0, -a + 0.8, 0.1, 0.24, 0.18, 0.18), color: mix(PAL.mossDark, PAL.bark, 0.4), top: PAL.moss }); }
  });
  const cage = clay(c => {
    for (let i = 0; i < N; i++) { const a = i / N * TAU; c.tube([ring(a + 0.3, 0.85, -0.02), ring(a + 0.15, 0.6, 0.18), ring(a, 0.38, 0.42), ring(a - 0.25, 0.16, 0.5)], [0.042, 0.014], bark); }
  });
  const stubs = clay(c => {
    for (let i = 0; i < N; i++) { const a = i / N * TAU; c.tube([ring(a + 0.3, 1.0, -0.02), ring(a + 0.15, 0.75, 0.07), ring(a + 0.07, 0.6, 0.06)], [0.04, 0.032], { ...bark, color: mix(L.bark, 0x222222, 0.3) }); }
  });
  const knot = clay(c => c.ball({ m: M(0, 0.06, 0, 0, 0, 0, 0.14, 0.09, 0.14), color: L.color, top: 0xffe0a8, glow: 0.8 }), { own: true });
  const h = halo(L.color, 0.9, 0.35); h.position.y = 0.15;
  root.add(open, cage, stubs, knot, h);
  let shut = 0;
  return {
    root,
    set(st, time, dt) {
      const want = st.held ? 1 : 0; shut += (want - shut) * Math.min(1, dt * (want ? 14 : 3));
      open.visible = !st.gone && shut < 0.5; cage.visible = !st.gone && shut >= 0.5; stubs.visible = !!st.gone;
      cage.scale.set(1, 0.5 + shut * 0.5, 1);
      knot.visible = !st.gone; h.visible = !st.gone && st.armed;
      knot.material.glow = st.armed ? 0.5 + 0.3 * Math.sin(time * 2.2 + t.x) : 0.15 + 0.35 * st.rearm;
      h.material.opacity = 0.2 + 0.1 * Math.sin(time * 2.2 + t.x);
    },
  };
}

// ---------------------------------------------------------------- tripsilk: a glowing thread between two twigs
// taut and glinting when set; pulled to whoever it holds; lifted toward the Overseer winding it; slack on the
// ground while it sets itself again; gone, the twigs lean apart
function tripsilk(t, KC) {
  const L = TRAP_LOOK.tripsilk, root = new THREE.Group(), H = KC.h;
  const A = [t.ax - t.x, 0, t.az - t.z], B = [t.bx - t.x, 0, t.bz - t.z];
  const post = (p, lean) => { const ox = p[0] * 0.08 * lean, oz = p[2] * 0.08 * lean; return [[p[0], -0.03, p[2]], [p[0] + ox * 0.5, H * 0.8, p[2] + oz * 0.5], [p[0] + ox, H + 0.2, p[2] + oz]]; };
  const posts = clay(c => {
    for (const p of [A, B]) { const pts = post(p, 1); c.tube(pts, [0.045, 0.02], { color: L.post, top: L.postTop, sides: 4 });
      c.leaf({ m: M(pts[1][0], pts[1][1], pts[1][2], 0, Math.atan2(p[0], p[2]), 0.3, 0.16, 0.12, 0.12), color: PAL.mossDark, top: PAL.mossLight }); }
  });
  const fallen = clay(c => { for (const p of [A, B]) c.tube(post(p, 4), [0.045, 0.02], { color: mix(L.post, 0x222222, 0.3), top: L.post, sides: 4 }); });
  const NP = 13, pos = new Float32Array(NP * 3), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const thread = new THREE.Line(g, new THREE.LineBasicMaterial({ color: L.color, transparent: true })); thread.frustumCulled = false; thread.userData.stripW = 0.03;
  const glint = halo(L.color, 0.5, 0.5);
  root.add(posts, fallen, thread, glint);
  const col = new THREE.Color(L.color), mid = new THREE.Vector3();
  return {
    root,
    set(st, time, dt) {
      posts.visible = !st.gone; fallen.visible = !!st.gone; thread.visible = !st.gone; glint.visible = !st.gone && st.armed;
      if (st.gone) return;
      // the thread from post to post (sagging to the ground while it sets itself again), then its middle pulled
      // toward whoever it holds, or lifted toward the Overseer winding it up
      const slack = st.armed ? 0 : 1 - st.rearm, sag = (H - 0.03) * slack;
      mid.set(0, 0, 0);
      if (st.held) mid.set(st.held.x - t.x, st.held.y - t.y + H * 0.7 - (H - sag), st.held.z - t.z);
      else if (st.lift && st.w > 0) mid.set((st.lift.x - t.x) * st.w * 0.5, Math.min(st.lift.y - t.y - H, 2) * st.w * 0.6, (st.lift.z - t.z) * st.w * 0.5);
      const pinch = st.held ? 0 : st.w * 0.45;   // winding: gathered in toward the middle
      for (let i = 0; i < NP; i++) {
        const u = i / (NP - 1), e = 1 - (2 * u - 1) ** 2, uu = 0.5 + (u - 0.5) * (1 - pinch);   // e: 0 at the posts, 1 in the middle
        pos[i * 3] = A[0] + (B[0] - A[0]) * uu + mid.x * e;
        pos[i * 3 + 1] = H + 0.02 - sag * e + mid.y * e + (st.armed && !st.held ? Math.sin(time * 3 + u * 6) * 0.006 : 0);
        pos[i * 3 + 2] = A[2] + (B[2] - A[2]) * uu + mid.z * e;
      }
      g.attributes.position.needsUpdate = true;
      thread.material.color.copy(col).multiplyScalar(st.armed ? 0.85 + 0.15 * Math.sin(time * 4 + t.z) : 0.5);
      glint.position.set(pos[(NP >> 1) * 3], pos[(NP >> 1) * 3 + 1], pos[(NP >> 1) * 3 + 2]); glint.material.opacity = 0.25 + 0.2 * Math.max(0, Math.sin(time * 1.3 + t.x * 3));
    },
  };
}

// ---------------------------------------------------------------- burrshot: a spiky pod pointing up
// swells (and blushes white) as it takes aim; fired, it is a deflated husk that slowly fills again; smashed when cleared
function burrshot(t) {
  const L = TRAP_LOOK.burrshot, root = new THREE.Group(); root.rotation.y = t.rot;
  const pod = new THREE.Group();
  const body = clay(c => {
    c.lathe([[0.05, 0], [0.2, 0.1], [0.25, 0.24], [0.2, 0.38], [0.1, 0.46], [0.05, 0.5]], { color: L.pod, top: L.podTop, sides: 7 });
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, y = 0.18 + (i % 3) * 0.1, r = 0.24 - (i % 3) * 0.03;
      c.tube([[Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(a) * (r + 0.12), y + 0.08, Math.sin(a) * (r + 0.12)]], [0.025, 0.002], { color: L.burr, sides: 3 }); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.tube([[Math.cos(a) * 0.05, 0.48, Math.sin(a) * 0.05], [Math.cos(a) * 0.11, 0.6, Math.sin(a) * 0.11]], [0.02, 0.008], { color: L.podTop, top: L.color, glow: [0, 0.6], sides: 3 }); }
  }, { own: true });
  pod.add(body);
  const stem = clay(c => {
    c.tube([[0, -0.02, 0], [0.02, 0.06, 0.01]], [0.06, 0.05], { color: PAL.mossDark, top: PAL.moss, sides: 5 });
    for (let i = 0; i < 4; i++) c.leaf({ m: M(0, 0.02, 0, 0, i / 4 * TAU, 0.15, 0.34, 0.2, 0.24), color: PAL.mossDark, top: PAL.mossLight });
  });
  const husk = clay(c => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.leaf({ m: M(Math.cos(a) * 0.05, 0.04, Math.sin(a) * 0.05, 0, -a, -0.2, 0.3, 0.2, 0.22), color: mix(L.pod, 0x222222, 0.4), top: L.pod }); } });
  const h = halo(L.color, 1, 0.3); h.position.y = 0.35;
  root.add(stem, pod, husk, h);
  return {
    root,
    set(st, time, dt) {
      pod.visible = !st.gone; husk.visible = !!st.gone; h.visible = !st.gone && st.armed;
      if (st.gone) return;
      const fill = st.armed ? 1 : 0.35 + 0.65 * st.rearm, sw = st.armed ? st.w : 0;
      pod.scale.set(fill * (1 + 0.35 * sw), fill * (1 + 0.25 * sw) * (0.7 + 0.3 * fill), fill * (1 + 0.35 * sw));
      pod.position.x = sw > 0 ? Math.sin(time * 60) * 0.015 * sw : 0;
      body.material.flashK = sw * 0.55;
      body.material.glow = st.armed ? 0.1 + 0.08 * Math.sin(time * 1.8 + t.z) : 0;
      h.material.opacity = 0.18 + sw * 0.5;
    },
  };
}

const MAKERS = { tangleroot, tripsilk, burrshot };
export function makeTrap(t, KC = {}) {
  const m = MAKERS[t.kind](t, KC);
  return { kind: t.kind, ...m };
}
// burrs stuck all over a caught Overseer's balloon (an envelope of radius r round the group's middle): a cluster the
// caller moves with it
export function makeBurrs(n = 9, r = 1.3) {
  const g = new THREE.Group();
  const one = clay(c => {
    c.ball({ m: M(0, 0, 0, 0, 0, 0, 0.13), color: TRAP_LOOK.burrshot.pod, top: TRAP_LOOK.burrshot.burr, lod: 0.3 });
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.tube([[0, 0, 0], [Math.cos(a) * 0.24, (i % 2 ? 0.1 : -0.1), Math.sin(a) * 0.24]], [0.03, 0.003], { color: TRAP_LOOK.burrshot.burr, sides: 3 }); }
  });
  for (let i = 0; i < n; i++) {   // spread all over the envelope
    const a = i * 2.4, y = 0.75 - 1.4 * ((i * 0.37) % 1), q = Math.sqrt(1 - y * y), b = one.clone();
    b.position.set(Math.cos(a) * q * r, y * r, Math.sin(a) * q * r); b.rotation.set(i, i * 2, 0); g.add(b);
  }
  return g;
}
