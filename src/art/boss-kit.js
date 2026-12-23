// Models for the boss kit's bosses (sim/boss-kit.js, content/boss-kit.js). A body plan is drawn here from code in
// body space (x right, y up, z toward the cafe), sized to the slots content/boss-kit.js gives it, so the glowing focus
// points sit where the sim thinks they are. One clay mesh (ClayBuf), rebuilt each frame as it walks, kneels and its
// focus points open; tissue halos under each closed focus point in the colour of the seat that opens it.
//
//   const m = makeKitBoss(def, BOSSKIT);         def: a boss def (named or rolled)
//   m.update({ t, dt, walk, kneel, foci: [{ look, slot, i, seat, state: 'closed' | 'open' | 'hidden', k }],
//              roots: { x, z } | null, stag, drink, top });   foci in the phase's order, roots: the cafe in body space
//   m.root                                          a Group: place it at the boss (rotation.y = heading, scale = size)
//
// No eyes anywhere (Moss): the stag and the toad read by their shapes, antlers, horns and glowing parts.
import * as THREE from 'three';
import { ClayBuf, PAL, mix } from './claymesh.js';
import { halo } from './assets.js';

const TAU = Math.PI * 2;
// the colour of the seat a focus point is meant for (the station colours: Launch pink for the inside crew, the Bird's
// lilac for the air, the Beast's warm orange for the ground)
export const SEAT_COLOR = { air: 0xc49bff, ground: 0xffb36b, inside: 0xff6f91 };
const lerp = (a, b, t) => a + (b - a) * t;

export function makeKitBoss(def, KIT, opts = {}) {
  const body = KIT.bodies[def.body] || KIT.bodies.stag, S = body.slots, tint = def.color ?? 0xffd98a;
  const root = new THREE.Group(); root.name = 'kit-boss';
  const cb = new ClayBuf(4000); root.add(cb.mesh);
  const C = {
    hide: mix(PAL.shellDeep, 0x2a2140, 0.4), hideTop: mix(PAL.shell, tint, 0.18), belly: PAL.belly, moss: PAL.moss, mossTop: PAL.mossLight,
    antler: PAL.cork, antlerLow: PAL.barkTop, wax: PAL.cream, creamTop: 0xfff8e8, flame: tint, leg: PAL.leg, hoof: PAL.stoneDark,
    burr: 0xff5a8a, burrLow: 0x8a2f52, pod: 0x7f8cff, podTop: 0xc9ceff, root: PAL.bark, rootTop: PAL.barkTop, dead: 0x5d5870,
  };
  const halos = [];
  for (let i = 0; i < 6; i++) { const h = halo(0xffffff, 1.6, 0); root.add(h); halos.push(h); }
  const glow = halo(tint, 4, 0.12); root.add(glow);
  const P = (a, k = 1) => [a[0] * k, a[1] * k, a[2] * k];
  const slot = (name, i, sink) => { const a = (S[name] || [])[i] || [0, 2, 0]; return name === 'hooves' ? [a[0], a[1], a[2]] : [a[0], a[1] - sink, a[2]]; };

  // ---------------------------------------------------------------- the stag
  function stag(o, sink) {
    const g = o.walk, lift = k => Math.max(0, Math.sin(g + k)) * 0.35 * (1 - o.kneel), sw = k => Math.sin(g + k) * 0.45 * (1 - o.kneel);
    const ty = 2.7 - sink, heave = Math.sin(g * 2) * 0.05;
    // legs: front pair to the hoof slots, back pair behind; a kneel folds the front knees forward
    const leg = (x, z, hx, hz, ph, front) => {
      const hip = [x, ty - 0.3 + heave, z], foot = [hx, 0.15 + lift(ph), hz + (front ? 0 : sw(ph))];
      const kneeOut = front ? 0.35 + o.kneel * 0.9 : -0.25;
      const knee = [lerp(hip[0], foot[0], 0.5), lerp(hip[1], foot[1], 0.48), lerp(hip[2], foot[2], 0.5) + kneeOut];
      cb.grad(0, C.leg, ty, C.hide); cb.capsule(...hip, 0.3, ...knee, 0.17, 5); cb.capsule(...knee, 0.17, ...foot, 0.13, 5);
      cb.flat(C.hoof); cb.ball(foot[0], foot[1] - 0.05, foot[2] + 0.05, 0.2, 5, 0.14, 0.24, 2);
    };
    const hv = S.hooves || [[-0.8, 0.3, 2], [0.8, 0.3, 2]];
    leg(-0.75, 1.5, hv[0][0], hv[0][2], 0, true); leg(0.75, 1.5, hv[1][0], hv[1][2], Math.PI, true);
    leg(-0.75, -1.6, -0.8, -1.9, Math.PI, false); leg(0.75, -1.6, 0.8, -1.9, 0, false);
    // the body, a mossy shawl over its back, a little puff of tail
    cb.grad(ty - 1.3, C.belly, ty + 1.2, C.hideTop); cb.ball(0, ty + heave, 0, 1.3, 9, 1.2, 2.4, 5);
    cb.grad(ty + 0.4, C.moss, ty + 1.4, C.mossTop); cb.ball(0, ty + 0.75 + heave, -0.5, 1.05, 8, 0.6, 1.9, 3);
    cb.flat(C.wax); cb.ball(0, ty + 0.5, -2.35, 0.32, 5, 0.3, 0.26, 2);
    // neck and head (the maw slot sits just under the muzzle); a kneel bows the head a little
    const m = S.maw?.[0] || [0, 3.7, 3.2], bob = Math.sin(g * 2 + 0.6) * 0.06, hy = m[1] + 0.55 - sink + bob, hz = m[2] - 0.35;
    cb.grad(ty, C.hide, hy, C.hideTop); cb.capsule(0, ty + 0.3, 1.4, 0.7, 0, hy - 0.25, hz - 0.35, 0.5, 7);
    cb.grad(ty - 0.6, C.wax, ty + 0.6, C.creamTop); cb.ball(0, ty + 0.15, 1.75, 0.62, 7, 0.75, 0.5, 3);   // a pale ruff on its chest
    cb.grad(hy - 0.6, C.hide, hy + 0.6, C.hideTop); cb.ball(0, hy, hz, 0.7, 8, 0.62, 0.85, 3);
    cb.capsule(0, hy - 0.1, hz + 0.45, 0.42, 0, hy - 0.45, hz + 0.95, 0.26, 6);
    cb.flat(C.wax); cb.ball(0, hy - 0.42, hz + 1.0, 0.13, 5, 0.1, 0.1, 2);   // a pale nose
    cb.flat(C.hide); for (const s of [-1, 1]) cb.capsule(s * 0.45, hy + 0.35, hz - 0.25, 0.16, s * 1.0, hy + 0.5, hz - 0.5, 0.03, 4);   // ears
    // antlers: a beam from each side of the head up to the crown slots (tips 0/2 on the left, 1/3 on the right)
    const cr = S.crown || [];
    for (const s of [-1, 1]) {
      const a = s < 0 ? 0 : 1, b = s < 0 ? 2 : 3, base = [s * 0.3, hy + 0.4, hz - 0.15];
      const t1 = slot('crown', a, sink), t2 = slot('crown', b, sink), mid = [lerp(base[0], t1[0], 0.45) + s * 0.15, lerp(base[1], t1[1], 0.5), lerp(base[2], t1[2], 0.4)];
      cb.grad(base[1], C.antlerLow, t1[1], C.antler);
      if (cr[a]) cb.tube([base, mid, [t1[0], t1[1] - 0.35, t1[2]]], [0.17, 0.08], 5, 'cap');
      if (cr[b]) cb.tube([mid, [lerp(mid[0], t2[0], 0.6), lerp(mid[1], t2[1], 0.5) + 0.2, lerp(mid[2], t2[2], 0.6)], [t2[0], t2[1] - 0.3, t2[2]]], [0.12, 0.06], 5, 'cap');
    }
  }
  // ---------------------------------------------------------------- the toad
  function toad(o, sink) {
    const g = o.walk, hop = Math.max(0, Math.sin(g)) * 0.25 * (1 - o.kneel), ty = 2.0 - sink * 0.6 + hop;
    const hv = S.hooves || [[-2, 0.3, 1.6], [2, 0.3, 1.6]];
    for (const [i, s] of [[0, -1], [1, 1]]) {   // front legs to the hoof slots, fat back legs folded at the sides
      const f = hv[i]; cb.grad(0, C.leg, ty, C.hide);
      cb.capsule(s * 1.3, ty - 0.2, 1.0, 0.42, f[0], 0.25, f[2], 0.3, 6);
      cb.flat(C.hoof); cb.ball(f[0], 0.12, f[2] + 0.15, 0.36, 6, 0.12, 0.42, 2);
      cb.grad(0, C.leg, ty, C.hide); cb.ball(s * 1.9, 0.9 + hop * 0.5, -1.0, 0.95, 7, 0.75, 1.3, 3);
      cb.flat(C.hoof); cb.ball(s * 2.2, 0.12, -0.2, 0.42, 6, 0.12, 0.6, 2);
    }
    cb.grad(ty - 1.8, C.belly, ty + 1.6, C.hideTop); cb.ball(0, ty, -0.2, 2.2, 10, 1.65, 2.5, 5);
    cb.grad(ty + 0.8, C.moss, ty + 1.9, C.mossTop); cb.ball(0, ty + 1.2, -0.6, 1.6, 8, 0.6, 1.8, 3);
    const m = S.maw?.[0] || [0, 2.5, 2.8];   // the wide mouth line, a lip of lighter hide
    cb.grad(m[1] - 0.3, C.belly, m[1] + 0.3, C.wax); cb.tube([[-1.3, m[1] + 0.15 - sink * 0.6, m[2] - 0.6], [0, m[1] - 0.05 - sink * 0.6, m[2] + 0.05], [1.3, m[1] + 0.15 - sink * 0.6, m[2] - 0.6]], 0.09, 4, 'cap');
    for (const s of [-1, 1]) { cb.grad(ty + 1, C.antlerLow, ty + 2.2, C.antler); cb.capsule(s * 0.9, ty + 1.3, 0.8, 0.3, s * 1.2, ty + 2.0, 0.6, 0.12, 5); }   // brow horns
  }

  // ---------------------------------------------------------------- focus points
  function focus(f, o, sink, k) {
    const p = slot(f.slot, f.i, sink), closed = f.state === 'closed', hidden = f.state === 'hidden', t = o.t, pulse = 0.5 + 0.5 * Math.sin(t * 3 + k);
    switch (f.look) {
      case 'candle': {
        cb.grad(p[1] - 0.5, C.antlerLow, p[1], C.wax); cb.capsule(p[0], p[1] - 0.5, p[2], 0.17, p[0], p[1] - 0.05, p[2], 0.15, 5);
        if (closed) { cb.flat(C.flame, 1).sway(1, k * 0.3); cb.capsule(p[0], p[1] + 0.05, p[2], 0.2, p[0], p[1] + 0.65 + pulse * 0.12, p[2], 0.02, 5); cb.sway(0); }
        else { cb.flat(C.dead, 0.1); cb.ball(p[0], p[1] + 0.25 + Math.sin(t + k) * 0.05, p[2], 0.08, 4); }
        break;
      }
      case 'pod': {
        const s = closed ? 0.36 + pulse * 0.04 : 0.26;
        cb.grad(p[1] - s, closed ? C.pod : C.dead, p[1] + s, closed ? C.podTop : C.dead, closed ? 0.35 : 0, closed ? 0.6 : 0);
        cb.ball(p[0], p[1] + (closed ? 0 : -0.15), p[2], s, 6, s * 0.85, s, 3);
        if (closed) { cb.flat(C.podTop, 0.5); cb.capsule(p[0], p[1] + s * 0.7, p[2], 0.1, p[0], p[1] + s + 0.12, p[2], 0.02, 4); }
        break;
      }
      case 'burr': {
        if (!closed) { cb.flat(C.moss); cb.ball(p[0], p[1] - 0.1, p[2], 0.25, 5, 0.12, 0.25, 2); break; }
        cb.grad(p[1] - 0.35, C.burrLow, p[1] + 0.35, C.burr, 0.1, 0.3); cb.ball(p[0], p[1], p[2], 0.36, 6, 0.32, 0.36, 3);
        for (let j = 0; j < 7; j++) { const a = j / 7 * TAU + k, e = (j % 2 ? 0.5 : -0.1); const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e) + 0.3, dz = Math.sin(a) * Math.cos(e);
          cb.capsule(p[0] + dx * 0.25, p[1] + dy * 0.25, p[2] + dz * 0.25, 0.07, p[0] + dx * 0.62, p[1] + dy * 0.6, p[2] + dz * 0.62, 0.01, 3); }
        break;
      }
      case 'root': {
        const grip = closed ? 1 : 0.25;
        cb.grad(0, C.root, 0.6, C.rootTop, closed ? 0.15 : 0);
        for (let j = 0; j < 3; j++) { const a = (j - 1) * 0.9 + (p[0] < 0 ? -0.4 : 0.4); cb.tube([[p[0], 0.25, p[2]], [p[0] + Math.sin(a) * 0.6 * grip, 0.12, p[2] + Math.cos(a) * 0.6 * grip], [p[0] + Math.sin(a) * 1.2 * grip, 0.04, p[2] + Math.cos(a) * 1.25 * grip]], [0.14, 0.04], 4, 'point'); }
        if (closed && o.roots) {   // tendrils snaking along the ground to the cafe
          const tx = o.roots.x, tz = o.roots.z, n = 7;
          for (const w of [-1, 1]) {
            const pts = []; for (let j = 0; j <= n; j++) { const u = j / n, sx = Math.sin(u * Math.PI * 2 + k + t * 0.6) * 0.35 * w; pts.push([lerp(p[0], tx, u) + sx, 0.05 + Math.sin(u * Math.PI) * 0.12, lerp(p[2], tz, u)]); }
            cb.tube(pts, [0.12, 0.05], 4, 'point');
          }
        }
        break;
      }
      case 'lantern': {
        const s = 0.45, col = hidden ? 0x2a2440 : closed ? (o.drink ?? tint) : tint, gl = hidden ? 0 : closed ? 0.6 + pulse * 0.3 : 0.8;
        cb.grad(p[1] - s, mix(col, 0x000000, 0.35), p[1] + s, col, gl * 0.6, gl); cb.ball(p[0], p[1], p[2] + 0.3, s, 7, s * 1.1, s * 0.8, 3);
        break;
      }
      case 'maw': {
        if (!closed) break;
        const s = 0.32 + pulse * 0.04;   // a bubble of what it wants, ringed with its topping
        cb.grad(p[1] - s, mix(o.drink ?? 0x5cc8ff, 0xffffff, 0.2), p[1] + s, o.drink ?? 0x5cc8ff, 0.6, 0.9); cb.ball(p[0], p[1] - 0.1, p[2] + 0.5, s, 6, s, s, 3);
        cb.flat(o.top ?? 0xffffff, 0.8); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + t; cb.ball(p[0] + Math.cos(a) * (s + 0.12), p[1] - 0.1 + Math.sin(a) * (s + 0.12), p[2] + 0.5, 0.06, 4, 0.06, 0.06, 2); }
        break;
      }
    }
    return p;
  }

  const A = { kneel: 0 };
  function update(o) {
    A.kneel += ((o.kneel ? 1 : 0) - A.kneel) * Math.min(1, (o.dt || 0.016) * 2.5);
    const q = { ...o, kneel: A.kneel }, sink = A.kneel * body.kneel;
    cb.begin();
    if (def.body === 'toad') toad(q, sink); else stag(q, sink);
    (o.foci || []).forEach((f, k) => {
      const p = focus(f, q, sink, k), h = halos[k]; if (!h) return;
      const on = f.state === 'closed';
      h.position.set(p[0], p[1] + (f.look === 'candle' ? 0.35 : 0), p[2] + (f.look === 'lantern' || f.look === 'maw' ? 0.5 : 0));
      h.material.color.setHex(SEAT_COLOR[f.seat] || 0xffffff);
      h.material.opacity = on ? 0.34 + 0.12 * Math.sin(o.t * 4 + k) : 0;
      const sz = 1.7 * (1 - 0.55 * (f.k || 0)); h.scale.set(sz, sz, 1);
    });
    for (let k = (o.foci || []).length; k < halos.length; k++) halos[k].material.opacity = 0;
    glow.position.set(0, 3 - sink, 0.5); glow.material.opacity = 0.1 + (o.stag > 0 ? 0.12 : 0);
    cb.end();
  }
  update({ t: 0, walk: 0, foci: [] });
  return { root, update, mesh: cb.mesh, body };
}
