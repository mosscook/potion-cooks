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
const lerp = (a, b, k) => a + (b - a) * k;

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
  launcher: 0.82,          // launcher size
  decor: 1,                // 0 hides the creatures and cafe trim (for metamorphosis stages later)
  headLift: 0.16,          // head raised over the pronotum (Moss 2026-12-15)
  abdLift: 0.16,           // energy sac raised (Moss 2026-12-15)
  lumber: 1,               // how much the body plods, rolls and nods with the steps
  twist: 1,                // how far the roll and sway lag from head to abdomen (a twisting wave, Moss 2026-12-15)
};

// segments of an ellipse ring (rx, rz at height y) as polyline points
const ring = (rx, rz, y, n = 24, a0 = 0, a1 = TAU) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [Math.sin(a) * rx, y, Math.cos(a) * rz]; });
const ellipsoid = (rx, ry, rz, w = 10, h = 7) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz);

export function makeCafeBeetle(S0 = {}, over = {}) {
  const S = { ...COZY_DEFAULTS, ...S0, ...over };
  const C = { shell: SHELL, rim: RIM, limb: LIMB, hull: HULL, groove: 0x8f8468, ...(over.colors || {}) };
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.rotation.order = 'YXZ'; body.scale.setScalar(S.size);
  const [ex, ey, ez] = S.dome, [px, py, pz] = S.pro, [hx, hy, hz] = S.head, y = S.y;
  const zD = -0.35, zP = zD + ez * 0.98, zH = zP + pz * 0.72 + hz * 0.42, yH = y - 0.04 + S.headLift;
  const domeTop = y + ey;
  const B = makeBatch();
  const sw = (geo, t, line = C.shell, fill = C.hull) => B.wire(geo, line, fill, t);

  // ---------------------------------------------------------------- shell: dome, pronotum, seams
  const eT = uz => 1 - Math.max(0, -uz) * 0.06;
  sw(shellGeo(ex, ey, ez, 14, 9, eT, 'z'), { p: [0, y, zD] });
  B.line(shellLine(ex, ey, ez, eT, 0, -0.97, 0.92), C.shell, { t: { p: [0, y, zD] } });
  for (const s of [-1, 1]) B.line(shellLine(ex, ey, ez, eT, s * 0.45, -0.85, 0.85, 12), C.groove, { t: { p: [0, y, zD] } });
  B.line(rimLine(ex, ey, ez, eT, 40), C.rim, { loop: true, t: { p: [0, y, zD] } });
  const pT = uz => 1 - Math.max(0, uz) * 0.14;
  sw(shellGeo(px, py, pz, 10, 6, pT, 'x'), { p: [0, y + 0.08, zP] });
  B.line(rimLine(px, py, pz, pT, 28), C.rim, { loop: true, t: { p: [0, y + 0.08, zP] } });
  // panel seams and rivets on the pronotum: it's a machine someone keeps up
  for (const s of [-1, 1]) B.line(ring(px * 0.62, pz * 0.62, 0, 8, s * 0.35, s * 1.25).map(([a, , c]) => [a, y + 0.08 + py * 0.78, zP + c]), C.groove);
  // collar ring where the head sits
  { const col = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU; col.push([Math.cos(a) * hx * 0.88, yH + Math.sin(a) * hy * 0.85, zP + pz * 0.8]); } B.line(col, C.rim); }

  // ---------------------------------------------------------------- head: an ellipsoid shell that the pilot replaces
  const head = new THREE.Group(); head.position.set(0, yH, zH); body.add(head);
  const headShell = wire(ellipsoid(hx, hy, hz, 10, 7), C.shell, C.hull); head.add(headShell);
  const headMats = [headShell.userData.lines.material, headShell.userData.fill.material]; headMats.forEach(m => { m.transparent = true; });
  // the dung beetle's toothed shovel lip under the head, and clubbed antennae
  const lip = []; for (let i = 0; i <= 10; i++) { const a = -0.95 + 1.9 * i / 10, r = i % 2 ? 0.9 : 1.02; lip.push([Math.sin(a) * hx * r, -hy * 0.55, Math.cos(a) * hz * r + 0.05]); }
  B.line(lip.map(([a, b, c]) => [a, yH + b, zH + c]), C.rim);
  for (const s of [-1, 1]) {
    const a0 = [s * hx * 0.55, yH + hy * 0.55, zH + hz * 0.5], a1 = [s * hx * 1.15, yH + hy * 1.25, zH + hz * 0.95];
    B.line([a0, a1], C.limb);
    for (const [dy, dz] of [[0.2, 0.08], [0.1, 0.2], [-0.02, 0.24]]) B.line([a1, [a1[0] + s * 0.16, a1[1] + dy, a1[2] + dz]], C.shell);
  }
  const pilotSeat = new THREE.Group(); pilotSeat.position.set(0, -hy * 0.35, 0); head.add(pilotSeat);
  const pilotGlow = halo(GLOW, 2.2, 0); head.add(pilotGlow);

  // ---------------------------------------------------------------- abdomen: the energy sac (swells with Glow)
  // hinged at the back edge of the wing covers, so it grows backward and down
  const abd = new THREE.Group(); abd.position.set(0, y - 0.05 + S.abdLift, zD - ez * 0.72); body.add(abd);
  const sac = new THREE.Group(); abd.add(sac);
  const AR = [1.0, 0.78, 0.92].map(v => v * S.abdomen), AZ = -AR[2] * 0.62;
  const membrane = wire(ellipsoid(AR[0], AR[1], AR[2], 12, 8).translate(0, -0.05, AZ), 0x9fd8c8, 0x041210, { fo: 0.6 }); sac.add(membrane);
  membrane.userData.fill.material.depthWrite = false;   // see the Glow liquid through the skin
  // the stored Glow as a liquid you can read: a cap of the sac filled to the energy level, its surface tilting and
  // sloshing with the lumbering walk (Moss 2026-12-15). Built in a unit sphere (tilt inside it), then scaled to the sac.
  const liqS = new THREE.Group(); liqS.position.set(0, -0.05, AZ); liqS.scale.set(AR[0] * 0.95, AR[1] * 0.95, AR[2] * 0.95); sac.add(liqS);
  const liqT = new THREE.Group(); liqS.add(liqT);
  const liqFill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const liqTop = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe9fffb, transparent: true, opacity: 0.95 }));
  const liqRings = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0.5 }));
  for (const m of [liqFill, liqTop, liqRings]) { m.renderOrder = 3; m.frustumCulled = false; liqT.add(m); }
  let liqLevel = -1;
  const buildLiquid = (lvl) => {   // lvl 0..1 of the sac's height
    const ys = -0.98 + 1.96 * lvl, th0 = Math.acos(Math.max(-0.999, Math.min(0.999, ys)));
    liqFill.geometry.dispose(); liqFill.geometry = new THREE.SphereGeometry(1, 14, 7, 0, TAU, th0, Math.PI - th0);
    const r = Math.sin(th0), top = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; top.push(Math.cos(a) * r, ys, Math.sin(a) * r); }
    liqTop.geometry.dispose(); liqTop.geometry = new THREE.BufferGeometry(); liqTop.geometry.setAttribute('position', new THREE.Float32BufferAttribute(top, 3));
    const rs = []; for (let k = 1; k <= 3; k++) { const yy = ys - (ys + 1) * k / 4, rr = Math.sqrt(Math.max(0, 1 - yy * yy)); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU; rs.push(Math.cos(a) * rr, yy, Math.sin(a) * rr, Math.cos(b) * rr, yy, Math.sin(b) * rr); } }
    liqRings.geometry.dispose(); liqRings.geometry = new THREE.BufferGeometry(); liqRings.geometry.setAttribute('position', new THREE.Float32BufferAttribute(rs, 3));
  };
  const slosh = { x: 0, z: 0, vx: 0, vz: 0 };
  // segment bands: loops across the sac like a firefly's lantern belly
  const bands = new THREE.Group(); sac.add(bands);
  for (let k = 0; k < 4; k++) {
    const u = -0.1 - k * 0.24, rr = Math.sqrt(Math.max(0.04, 1 - u * u)), pts = [];
    for (let i = 0; i <= 22; i++) { const a = i / 22 * TAU; pts.push([Math.cos(a) * AR[0] * rr * 1.01, -0.05 + Math.sin(a) * AR[1] * rr * 1.01, AZ + u * AR[2]]); }
    bands.add(polyline(pts, 0x9fd8c8));
  }
  // the stored Glow: a bright core and drifting sparks, both scaled by how full the sac is
  const coreG = new THREE.Group(); coreG.position.set(0, -0.08, AZ); sac.add(coreG);
  const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(AR[1] * 0.62, 0)), new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0.9 })); coreG.add(core);
  const coreHalo = halo(GLOW, AR[0] * 3.2, 0.5); coreG.add(coreHalo);
  const SPARKS = 18, sparkPts = Array.from({ length: SPARKS }, (_, i) => { const a = i * 2.39996, r = 0.25 + (i % 5) * 0.12; return [Math.cos(a) * r * AR[0], Math.sin(a * 1.7) * r * AR[1] * 0.8, Math.sin(a) * r * AR[2]]; });
  const sparks = makeDots(sparkPts, [GLOW, 0xffffff, TEAL], 3, 0.9); coreG.add(sparks);
  // glow conduits: tubes from the sac over the dome to the launcher (they brighten with the charge)
  const conduitMat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0.8 });
  for (const s of [-1, 1]) {
    const pts = []; for (let i = 0; i <= 12; i++) { const u = -0.95 + i / 12 * 0.95, ux = s * 0.22, uy = Math.sqrt(Math.max(0, 1 - ux * ux - u * u)); pts.push(new THREE.Vector3(ux * ex * 1.03, y + uy * ey * 1.03 + 0.02, zD + u * ez * 1.02)); }
    body.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), conduitMat));
  }

  // ---------------------------------------------------------------- counter bay on the right flank (-x)
  const wy = y + 0.22, wz = zD + 0.05, wx = -(ex * Math.sqrt(1 - (0.22 / ey) ** 2)) + 0.04, WL = 1.35, WH = 0.62;
  const win = new THREE.Group(); win.position.set(wx - 0.02, wy, wz); body.add(win);
  // arched window frame and glowing pane
  const arch = []; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; arch.push([0, WH * 0.2 + Math.sin(a) * WH * 0.32, Math.cos(a) * WL / 2]); }
  const winPts = [[0, -WH / 2, WL / 2], ...arch, [0, -WH / 2, -WL / 2]];
  const paneShape = new THREE.Shape(winPts.map(([, b, c]) => new THREE.Vector2(c, b)));
  B.glass(new THREE.ShapeGeometry(paneShape), AMBER, { p: [wx - 0.03, wy, wz], r: [0, -Math.PI / 2, 0] });
  B.line(winPts, WARM, { loop: true, t: { p: [wx - 0.05, wy, wz] } });
  B.line(winPts.map(([a, b, c]) => [a, b * 1.12, c * 1.08]), 0x8a6a48, { loop: true, t: { p: [wx - 0.03, wy, wz] } });
  B.line([[0, -WH / 2, 0], [0, WH * 0.52, 0]], 0x8a6a48, { t: { p: [wx - 0.05, wy, wz] } });
  // the ledge spirits are served across, its brackets, and a flower box under it
  const ledgeY = wy - WH / 2 - 0.04;
  B.wire(new THREE.BoxGeometry(0.42, 0.06, WL + 0.3), WARM, 0x0a0805, { p: [wx - 0.2, ledgeY, wz] });
  for (const z of [-WL / 2, WL / 2]) B.line([[wx - 0.36, ledgeY - 0.03, wz + z], [wx - 0.02, ledgeY - 0.3, wz + z]], WOOD);
  B.wire(new THREE.BoxGeometry(0.22, 0.16, WL * 0.8), WOOD, 0x0a0805, { p: [wx - 0.12, ledgeY - 0.24, wz] });
  for (let i = 0; i < 7; i++) { const z = wz - WL * 0.36 + i * WL * 0.12, h = 0.12 + (i % 3) * 0.05; B.line([[wx - 0.14, ledgeY - 0.16, z], [wx - 0.2 - (i % 2) * 0.05, ledgeY - 0.16 + h, z + 0.03]], MOSS); }
  for (const [i, c] of [[1, 0xff9f6b], [4, 0xc49bff], [6, 0xffd27a]]) { const z = wz - WL * 0.36 + i * WL * 0.12; B.edges(new THREE.OctahedronGeometry(0.035, 0), c, { p: [wx - 0.22, ledgeY + 0.04, z] }); }
  // a cup and a little tip jar on the ledge
  B.wire(new THREE.CylinderGeometry(0.06, 0.045, 0.1, 6), 0xfff1cc, 0x0a0805, { p: [wx - 0.24, ledgeY + 0.08, wz - 0.4] });
  B.wire(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 6), 0x9ff5e6, null, { p: [wx - 0.22, ledgeY + 0.1, wz + 0.42] });
  // scalloped awning over the bay
  const awY = wy + WH * 0.62, aw = [];
  for (let i = 0; i <= 8; i++) { const z = wz - WL / 2 - 0.12 + (WL + 0.24) * i / 8; aw.push([wx - 0.42, awY - (i % 2 ? 0.1 : 0), z]); }
  B.line(aw, WARM).line([[wx - 0.04, awY + 0.22, wz - WL / 2 - 0.12], [wx - 0.42, awY, wz - WL / 2 - 0.12], [wx - 0.42, awY, wz + WL / 2 + 0.12], [wx - 0.04, awY + 0.22, wz + WL / 2 + 0.12]], WARM);
  for (let i = 0; i <= 8; i += 2) { const z = wz - WL / 2 - 0.12 + (WL + 0.24) * i / 8; B.line([[wx - 0.04, awY + 0.22, z], [wx - 0.42, awY, z]], 0xfff1cc); }
  // hanging cup sign beside the window
  const sgZ = wz + WL / 2 + 0.32;
  B.line([[wx - 0.02, awY + 0.05, sgZ], [wx - 0.36, awY + 0.05, sgZ], [wx - 0.36, awY - 0.08, sgZ]], WOOD);
  B.wire(new THREE.CircleGeometry(0.16, 8), WARM, 0x0a0805, { p: [wx - 0.36, awY - 0.25, sgZ], r: [0, Math.PI / 2, 0] });
  B.line([[0, -0.07, -0.06], [0, -0.07, 0.06], [0, 0.05, 0.07], [0, 0.05, -0.07], [0, -0.07, -0.06]], WARM, { t: { p: [wx - 0.38, awY - 0.25, sgZ] } });
  B.line([[0, 0.02, 0.07], [0, 0.0, 0.11], [0, -0.04, 0.07]], WARM, { t: { p: [wx - 0.38, awY - 0.25, sgZ] } });
  const winGlow = halo(AMBER, 2.6, 0.45); winGlow.position.set(wx - 0.15, wy, wz); body.add(winGlow);
  // whoever works the counter shows in the opening, leaning on the ledge and facing out (Moss 2026-12-15)
  const counterSeat = new THREE.Group(); counterSeat.position.set(wx - 0.12, ledgeY + 0.03, wz - 0.12); counterSeat.rotation.y = -Math.PI / 2; body.add(counterSeat);
  // a vine trailing off the awning, with a spider on a thread (it bobs: see tick)
  { const v = []; for (let i = 0; i <= 8; i++) v.push([wx - 0.42 - Math.sin(i * 0.6) * 0.04, awY - i * 0.07, wz - WL / 2 - 0.08 + Math.sin(i * 0.9) * 0.05]); B.line(v, MOSS_D);
    for (let i = 1; i < 8; i += 2) B.edges(new THREE.TetrahedronGeometry(0.04, 0), MOSS, { p: v[i] }); }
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
    B.line(ring(r, r, 0, 12).map(([a1, , c]) => [0, a1, c]), WARM, { t: { p: [xx + 0.01, yy, zz], r: [0, a, 0] } });
    B.line(ring(r * 1.25, r * 1.25, 0, 12).map(([a1, , c]) => [0, a1, c]), 0x8a6a48, { t: { p: [xx, yy, zz], r: [0, a, 0] } });
    B.line([[0, -r, 0], [0, r, 0]], 0x8a6a48, { t: { p: [xx + 0.012, yy, zz], r: [0, a, 0] } });
  }
  const portGlow = halo(AMBER, 1.8, 0.35); portGlow.position.set(ex * 0.95, y + 0.3, zD + 0.1); body.add(portGlow);
  // exit hatch on the left flank toward the back: the round door avatars leave by, with a little ramp
  const hu = -0.62, hv = -0.05, hzz = zD + hu * ez, hxx = ex * Math.sqrt(Math.max(0, 1 - hu * hu - hv * hv)) * 0.98, hyy = y + hv * ey;
  const hatch = new THREE.Group(); hatch.position.set(hxx + 0.02, hyy, hzz); hatch.rotation.y = Math.atan2(hu * ez, hxx) * 0.85; body.add(hatch);
  B.line(ring(0.36, 0.3, 0, 16).map(([a1, , c]) => [0, a1 * 1.15, c]), 0x9fb4ff, { loop: true, t: { p: [hxx + 0.02, hyy, hzz], r: [0, hatch.rotation.y, 0] } });
  const door = new THREE.Group(); door.position.z = -0.3; hatch.add(door);   // hinged on the back edge
  const doorW = wire(new THREE.CircleGeometry(0.32, 10).scale(1, 1.13, 1).rotateY(Math.PI / 2).translate(0, 0, 0.3), 0x9fb4ff, 0x05060a); door.add(doorW);
  door.add(polyline([[0.01, 0, 0.5], [0.01, 0, 0.56]], 0x9fb4ff));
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
  B.wire(new THREE.CylinderGeometry(0.1, 0.12, 0.6, 6), WOOD, 0x0a0805, { p: [chim[0], chim[1] + 0.25, chim[2]], r: [0, 0, -0.15] });
  B.wire(new THREE.CylinderGeometry(0.16, 0.12, 0.12, 6), WOOD, 0x0a0805, { p: [chim[0] + 0.08, chim[1] + 0.58, chim[2]], r: [0, 0, -0.15] });
  const smokeTop = new THREE.Vector3(chim[0] + 0.09, chim[1] + 0.66, chim[2]);
  const smoke = Array.from({ length: 4 }, () => { const r = polyline(ring(0.12, 0.12, 0, 9), 0x8a8f9a, { o: 0.6 }); r.position.copy(smokeTop); body.add(r); return r; });
  // crystal antenna on the pronotum: the cafe's lantern and beacon
  const antBase = [-px * 0.3, y + 0.08 + py * 0.85, zP - pz * 0.1];
  B.line([antBase, [antBase[0] - 0.05, antBase[1] + 0.55, antBase[2] - 0.08]], WOOD);
  const tip = new THREE.Vector3(antBase[0] - 0.05, antBase[1] + 0.68, antBase[2] - 0.08);
  B.wire(new THREE.OctahedronGeometry(0.13, 0).scale(0.7, 1.3, 0.7), GLOW, null, { p: tip.toArray() });
  B.glass(new THREE.OctahedronGeometry(0.11, 0).scale(0.7, 1.3, 0.7), GLOW, { p: tip.toArray() });
  const lamp = halo(GLOW, 1.6, 0.6); lamp.position.copy(tip); body.add(lamp);
  // a little radio dish on the back of the pronotum (sci-fi: the cafe listens for hungry spirits)
  B.wire(new THREE.ConeGeometry(0.2, 0.08, 8, 1, true).rotateX(-0.9), 0xc4b490, 0x07060a, { p: [px * 0.45, y + 0.08 + py * 0.8, zP - pz * 0.35] });
  B.line([[px * 0.45, y + 0.08 + py * 0.72, zP - pz * 0.35], [px * 0.45, y + 0.08 + py * 0.95, zP - pz * 0.3]], 0xc4b490);
  // fairy lights strung along the dome's rim
  const fairy = [];
  for (let i = 0; i <= 16; i++) { const a = Math.PI * (0.12 + 0.76 * i / 16) + Math.PI, sag = Math.abs(Math.sin(i * Math.PI / 2)) * 0.06; fairy.push([Math.sin(a) * -ex * 0.86 * (i % 2 ? 1 : 1), y + ey * 0.42 - sag, zD + Math.cos(a) * ez * 0.86]); }
  const fairyR = fairy.map(([a, b, c]) => [a, b, c]), fairyL = fairy.map(([a, b, c]) => [-a, b, c]);
  B.line(fairyR, 0x6a5a48).line(fairyL, 0x6a5a48);
  const lights = makeDots([...fairyR.filter((_, i) => i % 2), ...fairyL.filter((_, i) => i % 2)], [0xff9f6b, 0x6fc8ff, 0x8be36b, 0xffd27a], 4); body.add(lights);

  // ---------------------------------------------------------------- the forest riding along
  if (S.decor) {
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
  const turret = new THREE.Group(); turret.position.set(0, domeTop - 0.03, zD - 0.05); turret.scale.setScalar(S.launcher); body.add(turret);
  const LB = makeBatch();
  LB.wire(new THREE.CylinderGeometry(0.6, 0.72, 0.16, 8), ROSE, ROSE_D, { p: [0, 0.08, 0] });
  LB.line(ring(0.66, 0.66, 0.17, 16), 0x7a4050);
  for (const s of [-1, 1]) LB.wire(new THREE.BoxGeometry(0.1, 0.5, 0.26), ROSE, ROSE_D, { p: [s * 0.3, 0.38, 0.12] });
  // the gunner's seat: a little cup with a rail behind the nozzle
  LB.wire(new THREE.CylinderGeometry(0.26, 0.18, 0.18, 8, 1, true), ROSE, ROSE_D, { p: [0, 0.28, -0.32] });
  LB.line(ring(0.34, 0.3, 0.52, 10, Math.PI * 0.55, Math.PI * 1.45).map(([a, b, c]) => [a, b, c - 0.32]), 0x7a4050);
  for (const a of [Math.PI * 0.6, Math.PI, Math.PI * 1.4]) LB.line([[Math.sin(a) * 0.34, 0.2, Math.cos(a) * 0.3 - 0.32], [Math.sin(a) * 0.34, 0.52, Math.cos(a) * 0.3 - 0.32]], 0x7a4050);
  // a feed pipe from the base down into the dome: the launcher draws drinks from the rack below
  LB.line([[0.42, 0.12, -0.2], [0.55, 0.0, -0.4], [0.62, -0.18, -0.5]], TEAL);
  turret.add(LB.build());
  const gunSeat = new THREE.Group(); gunSeat.position.set(0, 0.3, -0.32); turret.add(gunSeat);
  const seatGlow = halo(ROSE, 1.2, 0); seatGlow.position.set(0, 0.4, -0.32); turret.add(seatGlow);
  const pivot = new THREE.Group(); pivot.position.set(0, 0.5, 0.12); pivot.rotation.x = -0.6; turret.add(pivot);
  const NB = makeBatch(), BL = 1.05;
  NB.wire(new THREE.CylinderGeometry(0.15, 0.2, BL, 7).rotateX(Math.PI / 2).translate(0, 0, BL / 2 - 0.15), ROSE, ROSE_D);
  NB.wire(new THREE.CylinderGeometry(0.26, 0.16, 0.24, 7, 1, true).rotateX(Math.PI / 2).translate(0, 0, BL - 0.05), ROSE, ROSE_D);
  NB.line(ring(0.27, 0.27, 0, 12).map(([a, , c]) => [a, c, BL + 0.07]), 0xffb0c0);
  NB.wire(new THREE.CylinderGeometry(0.2, 0.2, 0.2, 8).rotateZ(Math.PI / 2), ROSE, ROSE_D);   // trunnion
  // ammo bulb on the barrel: glass, tinted with the loaded drink (setAmmo)
  NB.line(ring(0.05, 0.05, 0, 6).map(([a, , c]) => [a, 0.2 + c * 0, 0.25 + c]), ROSE);
  pivot.add(NB.build());
  const ammo = wire(new THREE.IcosahedronGeometry(0.14, 0), 0xffffff, 0xffffff, { fo: 0.3, add: true }); ammo.position.set(0, 0.26, 0.28); pivot.add(ammo);
  const sight = polyline(ring(0.08, 0.08, 0, 8).map(([a, , c]) => [a, c + 0.28, 0.75]), 0xffb0c0); pivot.add(sight);
  const muzzle = new THREE.Object3D(); muzzle.position.set(0, 0, BL + 0.08); pivot.add(muzzle);

  // ---------------------------------------------------------------- legs: single thin lines, low and splayed
  const LEGS = 6, SEG = 3, legPos = new Float32Array(LEGS * SEG * 6);
  const legGeo = new THREE.BufferGeometry(); legGeo.setAttribute('position', new THREE.BufferAttribute(legPos, 3));
  const legs = new THREE.LineSegments(legGeo, new THREE.LineBasicMaterial({ color: C.limb })); legs.frustumCulled = false; body.add(legs);
  const HZ = [zP - 0.05, zD + 0.25, zD - 0.65], belly = y - ey * 0.38;
  const lr = S.legReach;
  // [hip, knee, ankle, foot] for leg k on side s, open (walking) and tucked (cafe open)
  const REST = (k, s) => { const z = HZ[k], dz = [0.45, 0.05, -0.45][k];
    return [[s * 0.82, belly + 0.08, z], [s * 1.5 * lr, belly + 0.18, z + dz * 0.5], [s * 1.95 * lr, 0.24, z + dz], [s * 2.08 * lr, 0, z + dz * 1.35]]; };
  const TUCK = (k, s) => { const z = HZ[k], dz = [0.3, 0.02, -0.3][k];
    return [[s * 0.82, belly + 0.08, z], [s * 1.3, belly - 0.08, z + dz * 0.5], [s * 1.55, 0.12, z + dz], [s * 1.62, 0, z + dz * 1.25]]; };
  const TRIPOD = [true, false, true, false, true, false];
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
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
    lum.dy = L * (0.075 * step * step - 0.05); lum.roll = rollAt(1, 0); lum.yaw = yawAt(1, 0); lum.nod = L * 0.07 * Math.sin(phase * 2 + 0.7); lum.sway = L * Math.sin(phase - 0.5);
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
      const R = REST(k, s), T = TUCK(k, s), P = R.map((q, j) => mix(q, T[j], Math.min(1, tuck)));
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
  let energy = 0.7, cap = 1, pilotK = 0, gunK = 0, cntK = 0, hatchK = 0, hatchTo = 0;
  const api = {
    g, body, turret, pivot, legs, win, ball: null, head, abdomen: abd, hatch, style: 'cozy', kind: 'cozy', colors: C,
    launcher: { base: turret, nozzle: pivot, seat: gunSeat, muzzle },
    seats: { pilot: pilotSeat, gunner: gunSeat, counter: counterSeat },
    updateLegs,
    // swivel base yaw (radians, 0 = forward) and nozzle pitch (radians up)
    aim(yaw, pitch) { if (yaw !== undefined && yaw !== null) turret.rotation.y = yaw; if (pitch !== undefined && pitch !== null) pivot.rotation.x = -pitch; },
    // stored Glow and capacity: the sac's size follows capacity, its swell and brightness follow how full it is
    setEnergy(glow, max = 150, ref = 150) { energy = Math.max(0, Math.min(1, glow / Math.max(1, max))); cap = Math.sqrt(max / ref); },
    get energy() { return energy; },
    setPilot(k) { pilotK = k; },
    setGunner(k) { gunK = k; },
    setCounter(k) { cntK = k; },
    setAmmo(color) { ammo.userData.lines.material.color.setHex(color); ammo.userData.fill.material.color.setHex(color); },
    openHatch(on) { hatchTo = on ? 1 : 0; },
    tick(t, dt) {
      const k = 1 - Math.exp(-dt * 4);
      // abdomen swell, breathing, glow
      const sw = cap * (0.7 + 0.42 * energy), br = 1 + Math.sin(t * 1.6) * 0.025 * (0.4 + energy);
      sac.scale.set(sw * br, sw * (0.92 + 0.12 * energy) * br, sw * (1 + 0.1 * energy) * br);
      coreG.scale.setScalar(0.35 + 0.75 * energy); core.rotation.y = t * 0.5; core.rotation.x = t * 0.3;
      core.material.opacity = 0.35 + 0.6 * energy; coreHalo.material.opacity = 0.12 + 0.5 * energy; sparks.material.opacity = 0.2 + 0.8 * energy;
      sparks.rotation.y = t * 0.4; conduitMat.opacity = 0.25 + 0.7 * energy * (0.8 + 0.2 * Math.sin(t * 3));
      // Glow liquid: level follows the meter, the surface sloshes against the lumber (a damped spring driven by the roll)
      const lv = Math.round(Math.max(0.03, energy) * 50) / 50; if (lv !== liqLevel) { liqLevel = lv; buildLiquid(lv); }
      const kd = Math.min(dt, 0.05);
      slosh.vx += (-(slosh.x) * 18 - slosh.vx * 2.2 + lum.nod * 30) * kd; slosh.vz += (-(slosh.z) * 14 - slosh.vz * 1.8 - lum.roll * 26) * kd;
      slosh.x += slosh.vx * kd; slosh.z += slosh.vz * kd;
      liqT.rotation.set(slosh.x * 0.6 - abd.rotation.x, 0, slosh.z * 0.6 - abd.rotation.z - body.rotation.z);   // stays roughly level, then sloshes
      liqFill.material.opacity = 0.12 + 0.22 * energy; liqTop.material.color.setHex(energy < 0.18 ? (Math.sin(t * 8) > 0 ? 0xff6f91 : 0xe9fffb) : 0xe9fffb);
      membrane.userData.lines.material.color.setHex(energy < 0.18 ? (Math.sin(t * 8) > 0 ? 0xff6f91 : 0x9fd8c8) : 0x9fd8c8);
      // the pilot's spirit replaces the head shell
      for (const m of headMats) m.opacity = 1 - pilotK * (m === headMats[0] ? 0.82 : 1);
      pilotGlow.material.opacity = pilotK * 0.35;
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
