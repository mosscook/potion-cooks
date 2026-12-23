// The larva cafe (Moss, 2026-12-16: "starting from a larva stage"): the cafe's first life stage, a soft, chibi grub
// that crawls on three pairs of tiny legs, before it grows into the Cozy beetle (art/cafe-beetle.js).
//
//   const b = makeLarvaCafe();   scene.add(b.g);
//   each frame: b.updateLegs(phase, moving, 0, tuck)   b.setEnergy(glow, max)   b.tick(t, dt)
//   It answers the same calls as the Cozy beetle, so the world view drives either: aim / setGunner / setAmmo do
//   nothing (a larva has no launcher yet), seats.pilot is in its head, seats.counter behind its little window.
//
// Look: a row of round, soft segments, fattest in the middle, the last one lifted and swollen into the Glow sac (the
// same sac as the beetle's, art/glow-sac.js); an ellipsoid head with no eyes that the pilot's spirit replaces;
// single-line stub legs with no feet under the three front segments; a small arched serving window on the right
// flank (-x) and a round hatch on the left. It crawls with a wave that runs from tail to head.
import * as THREE from 'three';
import { wire, polyline, halo, SHELL, RIM, LIMB, HULL } from './assets.js';
import { makeBatch } from './batch.js';
import { makeGlowSac } from './glow-sac.js';
import { addPerchPost } from './perch-post.js';

const TAU = Math.PI * 2;
const WARM = 0xffc070, AMBER = 0xffa040, GLOW = 0x9ff5e6, WOOD = 0x8a7a60, MOSS = 0x8be36b;
const SOFT = 0xf3e6c4;   // a grub's soft pale skin, a little lighter than the beetle's shell
const ellipsoid = (rx, ry, rz, w = 10, h = 7) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz);

export const LARVA_DEFAULTS = {
  size: 1,         // whole model scale
  girth: 1,        // how fat the segments are
  y: 0.78,         // belly-line height of the middle segments
  crawl: 1,        // how much the crawl wave swells the segments
  sac: 0.72,       // the Glow sac (the lifted last segment) at full capacity
};
// the body's segments, head first: z along the body (+z forward), y of the centre, r radius (before girth)
const SEGS = [
  { z: 1.0, y: 0.84, r: 0.6 },
  { z: 0.42, y: 0.8, r: 0.7 },
  { z: -0.2, y: 0.8, r: 0.78 },
  { z: -0.82, y: 0.84, r: 0.8 },
  { z: -1.38, y: 0.98, r: 0.72 },
];

export function makeLarvaCafe(S0 = {}, over = {}) {
  const S = { ...LARVA_DEFAULTS, ...S0, ...over };
  const C = { shell: SOFT, rim: RIM, limb: LIMB, hull: HULL, groove: 0xb8a882 };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.rotation.order = 'YXZ'; body.scale.setScalar(S.size);
  const lift = S.y - 0.8;

  // ---------------------------------------------------------------- segments: one soft ring each, so the crawl can swell them
  const segs = SEGS.map((o, i) => {
    const r = o.r * S.girth, grp = new THREE.Group(); grp.position.set(0, o.y + lift, o.z); body.add(grp);
    const skin = wire(ellipsoid(r, r * 0.86, 0.42 + r * 0.22, 10, 7), C.shell, C.hull); grp.add(skin);
    // the fold between this segment and the next: a darker ring
    const fold = []; for (let k = 0; k <= 16; k++) { const a = k / 16 * TAU; fold.push([Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.78, -(0.36 + r * 0.18)]); }
    grp.add(polyline(fold, C.groove));
    return { grp, r, base: grp.position.clone(), i };
  });

  // ---------------------------------------------------------------- head: an ellipsoid the pilot's spirit replaces
  const hR = [0.5, 0.44, 0.46], head = new THREE.Group(); head.position.set(0, 0.96 + lift, 1.55); body.add(head);
  const headShell = wire(ellipsoid(...hR, 10, 7), C.shell, C.hull); head.add(headShell);
  const headMats = [headShell.userData.lines.material, headShell.userData.fill.material]; headMats.forEach(m => { m.transparent = true; });
  // little mouthparts and two short feelers (no eyes: the pilot's orb is its mind)
  head.add(polyline([[-0.16, -0.3, 0.38], [0, -0.38, 0.44], [0.16, -0.3, 0.38]], C.rim));
  for (const s of [-1, 1]) head.add(polyline([[s * 0.22, 0.3, 0.3], [s * 0.36, 0.52, 0.5], [s * 0.44, 0.56, 0.62]], C.limb));
  const pilotSeat = new THREE.Group(); pilotSeat.position.set(0, -0.12, 0); head.add(pilotSeat);
  const pilotGlow = halo(GLOW, 1.8, 0); head.add(pilotGlow);

  // ---------------------------------------------------------------- the Glow sac: the last segment, lifted and swollen
  const abd = new THREE.Group(); abd.position.set(0, 1.12 + lift, -1.86); abd.rotation.x = -0.55; body.add(abd);
  const glowSac = makeGlowSac({ size: S.sac }); abd.add(glowSac.root);

  // ---------------------------------------------------------------- serving window on the right flank (-x), on segment 2
  const W = segs[2], wx = -W.r * 0.96, WL = 0.82, WH = 0.42;
  const win = new THREE.Group(); win.position.set(wx, 0.08, 0); W.grp.add(win);
  const B = makeBatch();
  const arch = []; for (let k = 0; k <= 10; k++) { const a = Math.PI * k / 10; arch.push([0, WH * 0.15 + Math.sin(a) * WH * 0.35, Math.cos(a) * WL / 2]); }
  const winPts = [[0, -WH / 2, WL / 2], ...arch, [0, -WH / 2, -WL / 2]];
  B.glass(new THREE.ShapeGeometry(new THREE.Shape(winPts.map(([, b, c]) => new THREE.Vector2(c, b)))), AMBER, { p: [-0.01, 0, 0], r: [0, -Math.PI / 2, 0] });
  B.line(winPts, WARM, { loop: true, t: { p: [-0.03, 0, 0] } });
  B.line([[0, -WH / 2, 0], [0, WH * 0.5, 0]], WOOD, { t: { p: [-0.03, 0, 0] } });
  // a little ledge with a cup, and moss sprouting under it
  B.wire(new THREE.BoxGeometry(0.28, 0.05, WL + 0.16), WARM, 0x0a0805, { p: [-0.14, -WH / 2 - 0.03, 0] });
  B.wire(new THREE.CylinderGeometry(0.05, 0.038, 0.08, 6), 0xfff1cc, 0x0a0805, { p: [-0.2, -WH / 2 + 0.03, -0.24] });
  for (let k = 0; k < 5; k++) { const z = -0.3 + k * 0.15; B.line([[-0.06, -WH / 2 - 0.06, z], [-0.12 - (k % 2) * 0.04, -WH / 2 - 0.06 + 0.1 + (k % 3) * 0.04, z + 0.02]], MOSS); }
  win.add(B.build({ glassOpacity: 0.4 }));
  const counterSeat = new THREE.Group(); counterSeat.position.set(0.32, -0.12, 0); win.add(counterSeat);
  const winGlow = halo(WARM, 1.6, 0.4); winGlow.position.set(-0.05, 0, 0); win.add(winGlow);

  // ---------------------------------------------------------------- the Bird's perch, on the last segment's back
  const perch = [0, 2.2, -1.2], PB = makeBatch(); addPerchPost(PB, [0, segs[3].base.y + segs[3].r * 0.8, -0.95], perch); body.add(PB.build());

  // ---------------------------------------------------------------- the hatch on the left flank (+x), on segment 3
  const Hs = segs[3], hatch = new THREE.Group(); hatch.position.set(Hs.r * 0.95, -0.05, 0); hatch.rotation.y = Math.PI / 2; Hs.grp.add(hatch);
  const rim = []; for (let k = 0; k <= 14; k++) { const a = k / 14 * TAU; rim.push([Math.cos(a) * 0.28, Math.sin(a) * 0.3, 0]); }
  hatch.add(polyline(rim, C.rim));
  const door = new THREE.Group(); door.position.set(-0.28, 0, 0.01); hatch.add(door);
  const doorMesh = wire(new THREE.CircleGeometry(0.27, 10).translate(0.28, 0, 0), WOOD, 0x0a0805); door.add(doorMesh);
  const hatchGlow = halo(WARM, 1.2, 0); hatch.add(hatchGlow);

  // ---------------------------------------------------------------- stub legs: three pairs, two thin bones each, no feet
  const LEGS = 6, legPos = new Float32Array(LEGS * 2 * 6);
  const legGeo = new THREE.BufferGeometry(); legGeo.setAttribute('position', new THREE.BufferAttribute(legPos, 3));
  const legs = new THREE.LineSegments(legGeo, new THREE.LineBasicMaterial({ color: C.limb })); legs.frustumCulled = false; body.add(legs);
  let walking = 0, wave = 0;
  const updateLegs = (phase, moving, ground = 0, tuck = 0) => {
    walking = moving; wave = phase;
    // the crawl: a swelling wave runs from the tail to the head, each segment rising and stretching as it passes
    for (const s of segs) {
      const k = Math.max(0, Math.sin(phase * 1.6 + s.i * 0.95)) * moving * S.crawl;
      s.grp.position.set(s.base.x, s.base.y + k * 0.07, s.base.z + k * 0.05);
      s.grp.scale.set(1 - k * 0.05, 1 + k * 0.08, 1 + k * 0.1);
    }
    head.position.y = 0.96 + lift + Math.max(0, Math.sin(phase * 1.6 - 0.95)) * 0.05 * moving;
    abd.rotation.x = -0.55 + Math.sin(phase * 1.6 + 4.5) * 0.06 * moving;
    let o = 0; const put = (a, b) => { legPos.set(a, o); legPos.set(b, o + 3); o += 6; };
    for (const s of [1, -1]) for (let k = 0; k < 3; k++) {
      const seg = segs[k], z = seg.base.z, r = seg.r * 0.62, belly = seg.base.y - seg.r * 0.62;
      const ph = phase * 1.6 + k * 0.95 + (s > 0 ? 0 : Math.PI), swing = Math.sin(ph) * 0.16 * moving, up = Math.max(0, Math.cos(ph)) * 0.12 * moving;
      const tk = Math.min(1, tuck);
      const hip = [s * r, belly + 0.06, z], knee = [s * (r + 0.22 - tk * 0.08), belly - 0.1 + up * 0.5, z + 0.06 + swing * 0.5], tip = [s * (r + 0.28 - tk * 0.12), Math.max(0, belly - 0.36 + tk * 0.12) + up + ground, z + 0.12 + swing];
      put(hip, knee); put(knee, tip);
    }
    legGeo.attributes.position.needsUpdate = true;
  };
  updateLegs(0, 0);

  // ---------------------------------------------------------------- live state
  let pilotK = 0, cntK = 0, hatchK = 0, hatchTo = 0;
  const turret = new THREE.Group();   // no launcher yet: callers that turn it see nothing happen
  const api = {
    g, body, turret, pivot: null, legs, win, ball: null, head, abdomen: abd, hatch, style: 'larva', kind: 'larva', colors: C,
    launcher: null,
    seats: { pilot: pilotSeat, gunner: null, counter: counterSeat },
    updateLegs,
    aim() {},
    setEnergy(glow, max = 70, ref = 150) { glowSac.setEnergy(glow, max, ref); },
    get energy() { return glowSac.energy; },
    setPilot(k) { pilotK = k; },
    setGunner() {},
    setCounter(k) { cntK = k; },
    setAmmo() {},
    openHatch(on) { hatchTo = on ? 1 : 0; },
    tick(t, dt) {
      const k = 1 - Math.exp(-dt * 4);
      glowSac.tick(t, dt, { nod: 0, roll: 0, frameX: abd.rotation.x, frameZ: 0 });
      for (const m of headMats) m.opacity = 1 - pilotK * (m === headMats[0] ? 0.82 : 1);
      pilotGlow.material.opacity = pilotK * 0.35;
      winGlow.material.opacity = 0.4 + cntK * 0.25;
      hatchK += ((walking > 0.08 ? 0 : hatchTo) - hatchK) * k; door.rotation.y = -hatchK * 1.6; hatchGlow.material.opacity = hatchK * 0.6;
      // a slow breath while it rests
      const br = 1 + Math.sin(t * 1.3) * 0.012 * (1 - walking);
      for (const s of segs) if (walking < 0.02) s.grp.scale.set(br, br, 1);
    },
  };
  api.sockets = { head: head.position.clone(), flank: new THREE.Vector3(wx, segs[2].base.y, segs[2].base.z), hatch: new THREE.Vector3(segs[3].r, segs[3].base.y, segs[3].base.z), abdomen: abd.position.clone(), perch: new THREE.Vector3(...perch) };
  api.dims = { y: S.y, size: S.size, top: Math.max(...segs.map(s => s.base.y + s.r * 0.86)) };
  api.tick(0, 0);
  return api;
}
