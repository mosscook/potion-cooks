// Spirit Cafe: the mobile cafe as a modular creature.
// makeCafe(cfg) composes a base form (beetle, grub, pill bug, snail) at a life stage, then bolts on a
// launcher nozzle, upgrades, a locomotion system, a mode (walk, cafe, battle, camp, cocoon) and the little
// ecosystem of creatures that live with it. Every option is plain data in CAFE_OPTIONS, so the viewer,
// the game and later save files can all share one config object.
import * as THREE from 'three';
import { DRINKS, wire, polyline, halo, circlePts, makeBeetle, shellGeo, rimLine, limb, span, HULL } from './assets.js';

const TAU = Math.PI * 2, UPV = new THREE.Vector3(0, 1, 0);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const orient = (o, n) => { o.quaternion.setFromUnitVectors(UPV, n.clone().normalize()); return o; };
const glow = (r, color) => new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), new THREE.MeshBasicMaterial({ color }));
const sock = (o, p, n = UPV) => ({ o, p: p.clone(), n: n.clone().normalize() });
// put a module on a socket: parent it to the socket's object, at its point, standing along its normal
function mount(s, m, stand = true) { m.position.copy(s.p); if (stand) orient(m, s.n); s.o.add(m); return m; }

// ---------------------------------------------------------------- options (names + one line each)
export const CAFE_OPTIONS = {
  form: {
    beetle: { name: 'Beetle', desc: 'A dung beetle: shovel head, lantern horn, grooved wing covers. The all-rounder.' },
    grub:   { name: 'Grub', desc: 'A plump segmented grub that ripples along. Roomy and soft; curls into a C to rest.' },
    pill:   { name: 'Pill bug', desc: 'Overlapping armour bands on many little legs. Rolls into a ball to defend.' },
    snail:  { name: 'Snail', desc: 'A spiral shell on a gliding foot with two lantern feelers. Slow, sturdy, pulls into its shell.' },
  },
  stage: {
    grub:  { name: 'Grub', desc: 'Just hatched: small, soft and round, a pale shell and stubby legs.' },
    nymph: { name: 'Nymph', desc: 'Half grown: a see-through shell with moult seams, still chibi.' },
    adult: { name: 'Adult', desc: 'Full grown: hard shell, full colour, every socket ready.' },
    elder: { name: 'Elder', desc: 'Old and grand: bigger, gold rims, a crown of spikes, lichen and hanging charms.' },
  },
  mode: {
    walk:   { name: 'Walking', desc: 'On the move between towns.' },
    cafe:   { name: 'Cafe', desc: 'Parked and open: awning out, string lights, sign and stools.' },
    battle: { name: 'Battle', desc: 'Braced low, launcher raised, war lamps lit, window shuttered, target ring ahead.' },
    camp:   { name: 'Camp', desc: 'Hunkered down to recover and defend: palisade, lantern posts and a healing dome.' },
    cocoon: { name: 'Cocoon', desc: 'Wrapped in silk and hung from a twig while it changes stage.' },
  },
  nozzle: {
    squirt: { name: 'Squirt', desc: 'Short barrel and a rubber bulb. Quick, close range.' },
    lob:    { name: 'Lob', desc: 'A wide mortar cup that arcs drinks over obstacles.' },
    long:   { name: 'Long shot', desc: 'A long ringed barrel with a sight. Slow, far.' },
    spray:  { name: 'Spray', desc: 'A flat fan head that mists a crowd.' },
    swing:  { name: 'Swing', desc: 'A crane boom with a hanging ladle that swings drinks around.' },
  },
  loco: {
    native: { name: 'Native', desc: 'The form\'s own legs, foot or ripple.' },
    legs:   { name: 'Legs', desc: 'Long spindly walking legs for the forest floor.' },
    stilts: { name: 'Stilts', desc: 'Tall stilt legs for marsh and creek water.' },
    treads: { name: 'Treads', desc: 'Tread loops for mud and loose ground.' },
    runners:{ name: 'Runners', desc: 'Sled runners for frost and ice.' },
  },
  palette: {
    bone:  { name: 'Bone', shell: 0xd9c9a6, rim: 0xfff1cc, limb: 0xc4b490 },
    jade:  { name: 'Jade', shell: 0x8fdcb8, rim: 0xd8fff0, limb: 0x6fae94 },
    amber: { name: 'Amber', shell: 0xf0a868, rim: 0xffe0b0, limb: 0xc08458 },
    dusk:  { name: 'Dusk', shell: 0xaa98f0, rim: 0xe6dcff, limb: 0x8a7cc0 },
    moon:  { name: 'Moon', shell: 0x9fd0ff, rim: 0xe8f6ff, limb: 0x7aa0c8 },
  },
  critters: {
    moss:      { name: 'Brewing moss', desc: 'Moonlight moss on the shell that slowly brews into the tank.' },
    moth:      { name: 'Lantern moth', desc: 'Circles the lamp with a glowing abdomen; lights the way.' },
    canary:    { name: 'Canary fly', desc: 'Perches up front and flashes when danger is near.' },
    kite:      { name: 'Kite spider', desc: 'Flies on a silk kite above the cafe and scouts ahead.' },
    barricade: { name: 'Barricade snail', desc: 'Flat shield-shelled snails that wall off the cafe.' },
    spittle:   { name: 'Spittlebug', desc: 'Sits in a foam nest at the back and ensnares chasers.' },
  },
  // 0..3 tiers (mags 0..2)
  upgrades: { speed: 'Speed', shell: 'Shell', tank: 'Tanks', stations: 'Stations', mags: 'Spare mags' },
};
export const CAFE_DEFAULTS = { form: 'beetle', stage: 'adult', mode: 'walk', nozzle: 'squirt', loco: 'native', palette: 'bone',
  speed: 0, shell: 1, tank: 1, stations: 1, mags: 0, critters: [] };
const STAGES = {
  grub:  { scale: 0.62, round: 1, tint: [0xfff4dc, 0.45], beetle: 'bun' },
  nymph: { scale: 0.8, round: 0.6, tint: [0xbff3ea, 0.4], ghost: true, beetle: 'chibi' },
  adult: { scale: 1, round: 0.2, beetle: 'sleek' },
  elder: { scale: 1.22, round: 0, tint: [0xffe2a0, 0.18], elder: true, beetle: 'knight' },
};
function stageColors(cfg) {
  const P = CAFE_OPTIONS.palette[cfg.palette] || CAFE_OPTIONS.palette.bone, S = STAGES[cfg.stage] || STAGES.adult;
  const C = { shell: P.shell, rim: P.rim, limb: P.limb, hull: HULL, groove: mix(P.shell, 0x000000, 0.35), wo: {} };
  if (S.tint) { C.shell = mix(C.shell, S.tint[0], S.tint[1]); C.limb = mix(C.limb, S.tint[0], S.tint[1] * 0.6); C.rim = mix(C.rim, S.tint[0], S.tint[1]); }
  if (S.ghost) { C.wo = { fo: 0.5, lo: 0.75 }; C.hull = 0x0a1416; }
  if (S.elder) C.rim = 0xffd27a;
  return C;
}
const TURRET = 0xff6f91, TFILL = 0x0a0508, WARM = 0xffc070, TEAL = 0x7fe0d0, GLASS = 0xbfefff;

// ---------------------------------------------------------------- base forms
// Each form returns a chassis: { g, hips[{p,s}], ride, sockets{...}, native{update(phase,moving,ground,spread)}, update?(t,phase,moving), curl?(k) }
// sockets: back (launcher), lamp, flank {p,len} (counter on the right, -x), rear, front, tanks[], roof[], ridge[], rim[]
function beetleForm(cfg, S, C) {
  const b = makeBeetle(S.beetle, { colors: C });
  b.turret.visible = false;
  const { E, y, zE, wz } = b.dims, body = b.body;
  const top = (x, z) => y + E[1] * Math.sqrt(Math.max(0, 1 - (x / E[0]) ** 2 - ((z - zE) / E[2]) ** 2));
  const surf = (x, z) => sock(body, V3(x, top(x, z), z), V3(x / E[0] ** 2, (top(x, z) - y) / E[1] ** 2, (z - zE) / E[2] ** 2));
  const ridge = [], rim = [];
  for (let u = 0.55; u >= -0.75; u -= 0.26) ridge.push(surf(0, zE + u * E[2]));
  for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * TAU, x = Math.sin(a) * E[0] * 0.97, z = zE + Math.cos(a) * E[2] * 0.95; if (x < -0.5 && Math.abs(z - wz) < 1.1) continue; rim.push(sock(body, V3(x, y + 0.12, z), V3(x, 0.25, (z - zE) * 0.6))); }
  return {
    g: b.g, hips: b.hips, ride: y,
    sockets: {
      back: sock(body, b.turret.position, UPV), lamp: sock(body, b.sockets.horn, UPV),
      flank: { o: body, p: b.win.position.clone(), len: b.dims.wl, n: V3(-1, 0, 0) },
      rear: sock(body, V3(0, y + 0.1, zE - E[2] * 0.98), V3(0, 0.2, -1)), front: sock(body, b.sockets.head, V3(0, 0, 1)),
      tanks: [surf(E[0] * 0.62, zE + 0.1), surf(0, zE - E[2] * 0.62), surf(E[0] * 0.5, zE - E[2] * 0.55)],
      roof: [surf(-E[0] * 0.45, zE - E[2] * 0.35), surf(E[0] * 0.42, zE + E[2] * 0.3), surf(-E[0] * 0.4, zE + E[2] * 0.42), surf(E[0] * 0.2, zE - E[2] * 0.75)],
      ridge, rim,
    },
    native: { g: b.legs, update: (ph, mv, ground, spread) => b.updateLegs(ph, mv, ground, spread) },
    update() {},
  };
}

function grubForm(cfg, S, C) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const n = 7, rk = 1 + S.round * 0.14, R = [0.62, 0.86, 1.02, 1.1, 1.06, 0.92, 0.72].map(r => r * rk), sp = 0.74 * (1 - S.round * 0.1);
  const segs = [], segGeo = R.map(r => { const geo = new THREE.SphereGeometry(1, 9, 6); geo.scale(r * 1.04, r * 0.92, sp * 0.78); return geo; });
  const z0 = sp * 3;
  for (let i = 0; i < n; i++) {
    const pv = new THREE.Group(); const m = wire(segGeo[i], C.shell, C.hull, C.wo); pv.add(m); body.add(pv);
    const ring = polyline(circlePts(1, 18).map(([x, , z]) => [x * R[i] * 1.045, z * R[i] * 0.93, sp * 0.1]), C.rim, { loop: true }); pv.add(ring);
    segs.push({ pv, r: R[i], z: z0 - i * sp, y: R[i] * 0.86 + Math.max(0, i - 4) * 0.22 });
  }
  // the head capsule: amber-brown, mandibles, stubby antennae, and the cafe lamp on a little stalk
  const headC = mix(C.shell, 0xa06a32, 0.55), head = new THREE.Group(); body.add(head);
  head.add(wire(new THREE.SphereGeometry(0.55 * rk, 8, 6).scale(1, 0.85, 0.85), headC, C.hull, C.wo));
  for (const s of [-1, 1]) {
    const md = wire(new THREE.ConeGeometry(0.1, 0.4, 3).rotateX(Math.PI / 2).translate(0, 0, 0.2), headC, C.hull); md.position.set(s * 0.2, -0.22, 0.38); md.rotation.y = -s * 0.35; head.add(md);
    head.add(polyline([[s * 0.32, 0.2, 0.3], [s * 0.55, 0.42, 0.55]], C.limb));
  }
  head.add(polyline([[0, 0.42, 0], [0, 0.85, 0.12]], C.limb));
  const lampP = V3(0, 0.9, 0.14);
  // dorsal glow line
  const stripe = polyline(segs.map(s => [0, 0, 0]), C.rim, { o: 0.7 }); body.add(stripe);
  // counter window on the right flank of segment 3
  const win = wire(new THREE.PlaneGeometry(1.1, 0.55), WARM, 0xffa040, { fo: 0.55, add: true }); win.rotation.y = -Math.PI / 2;
  // stubby thoracic legs (native)
  const legs = new THREE.Group(); body.add(legs); const lp = [];
  for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const a = limb(0.09, 0.06, 4, C.limb, C.hull, C.wo), b2 = limb(0.06, 0.03, 3, C.limb, C.hull, C.wo); legs.add(a, b2); lp.push({ s, i, a, b: b2 }); }
  let curlK = 0;
  const place = (phase = 0, moving = 0) => {
    // straight line of segments, or a resting C curl
    segs.forEach((sg, i) => {
      const bob = Math.sin(phase - i * 0.9) * 0.07 * moving;
      const ca = (i - 2) * 0.62 * curlK, cr = 1.9;
      const zs = sg.z, ys = sg.y + bob;
      const zc = Math.sin(ca) * cr + (1 - curlK) * 0, yc = sg.r * 0.9 + (1 - Math.cos(ca)) * cr * 0.8;
      sg.pv.position.set(0, ys + (yc - ys) * curlK, zs + (zc - zs) * curlK);
      sg.pv.rotation.x = -ca * 0.9 * curlK + (i > 4 ? -(i - 4) * 0.25 : 0) * (1 - curlK);
      sg.pv.scale.z = 1 + Math.sin(phase - i * 0.9) * 0.08 * moving;
    });
    const h0 = segs[0];
    head.position.set(0, h0.pv.position.y + 0.05, h0.pv.position.z + sp * 0.55 + 0.25 * rk); head.rotation.x = h0.pv.rotation.x + 0.15 * curlK;
    const pts = segs.map(s => [0, s.pv.position.y + s.r * 0.92, s.pv.position.z]); stripe.geometry.setFromPoints(pts.map(p => V3(...p)));
    const s3 = segs[3].pv.position; win.position.set(-segs[3].r * 1.03, s3.y, s3.z);
  };
  body.add(win);
  const update = (t, phase, moving, ground = 0) => {
    place(phase, moving);
    lp.forEach(({ s, i, a, b: b2 }) => {
      const sg = segs[i].pv.position, r = segs[i].r, sw = Math.sin(phase * 2 + i * 1.3 + (s > 0 ? 0 : Math.PI)) * 0.18 * moving;
      const hip = [s * r * 0.55, sg.y - r * 0.55, sg.z], knee = [s * r * 0.95, Math.max(ground + 0.25, sg.y - r * 0.75), sg.z + 0.12 + sw * 0.5], foot = [s * r * 1.05, ground, sg.z + 0.22 + sw];
      span(a, hip, knee); span(b2, knee, foot); a.visible = b2.visible = curlK < 0.5;
    });
  };
  place();
  const mid = segs[4];
  const top = (i, x = 0) => { const s = segs[i]; return sock(s.pv, V3(x * s.r, s.r * 0.92 * Math.sqrt(1 - x * x), 0), V3(x, Math.sqrt(1 - x * x), 0)); };
  return {
    g, hips: [1, 3, 5].flatMap(i => [1, -1].map(s => ({ s, p: V3(s * segs[i].r * 0.7, segs[i].y - segs[i].r * 0.4, segs[i].z) }))), ride: mid.y,
    sockets: {
      back: top(4), lamp: sock(head, lampP), flank: { o: body, p: win.position, len: 1.1, n: V3(-1, 0, 0), win },
      rear: sock(segs[6].pv, V3(0, 0.1, -sp * 0.6), V3(0, 0.3, -1)), front: sock(head, V3(0, 0, 0.5), V3(0, 0, 1)),
      tanks: [top(2, 0.45), top(5), top(1, 0.4)], roof: [top(1, -0.35), top(2, -0.3), top(5, 0.4), top(6, -0.2)],
      ridge: [0, 1, 2, 3, 5, 6].map(i => top(i)), rim: [0, 1, 2, 4, 5, 6].flatMap(i => [0.98, -0.98].filter(x => !(x < 0 && i >= 2 && i <= 4)).map(x => top(i, x))),
    },
    native: { g: legs, update: (ph, mv, ground) => update(0, ph, mv, ground) },
    update: (t, phase, moving) => place(phase, moving),
    curl(k) { curlK = k; place(); },
  };
}

function pillForm(cfg, S, C) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const n = 9, L = 4.6, Wm = 1.55 * (1 + S.round * 0.1), Hm = 1.25 * (1 + S.round * 0.28), cy = 0.3, dep = L / n * 1.32;
  const plates = [];
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1) * 2 - 1, W = Wm * Math.sqrt(1 - 0.72 * u * u), H = Hm * Math.sqrt(1 - 0.62 * u * u);
    const geo = new THREE.CylinderGeometry(1.08, 1, dep, 10, 1, true, -Math.PI / 2, Math.PI); geo.rotateX(-Math.PI / 2); geo.scale(W, H, 1);
    const pv = new THREE.Group(); pv.add(wire(geo, C.shell, C.hull, C.wo)); body.add(pv);
    plates.push({ pv, W, H, z: -u * L / 2 });
  }
  // head plate, long bent antennae, and the lamp on a stalk; tail prongs (uropods)
  const head = new THREE.Group(); plates[0].pv.add(head); head.position.set(0, 0.05, dep * 0.55);
  head.add(wire(new THREE.SphereGeometry(1, 8, 4, 0, TAU, 0, Math.PI / 2).scale(plates[0].W * 0.62, 0.42, 0.45), C.shell, C.hull, C.wo));
  for (const s of [-1, 1]) head.add(polyline([[s * 0.32, 0.25, 0.3], [s * 0.95, 0.75, 1.1], [s * 1.55, 0.4, 1.75], [s * 1.75, 0.15, 2.05]], C.limb));
  head.add(polyline([[0, 0.38, 0.15], [0, 0.85, 0.35]], C.limb));
  for (const s of [-1, 1]) { const up = wire(new THREE.ConeGeometry(0.08, 0.55, 3).rotateX(-Math.PI / 2).translate(0, 0, -0.27), C.limb, C.hull); up.position.set(s * 0.35, 0.12, -dep * 0.5); up.rotation.y = s * 0.3; plates[n - 1].pv.add(up); }
  const win = wire(new THREE.PlaneGeometry(1.0, 0.5), WARM, 0xffa040, { fo: 0.55, add: true }); win.rotation.set(0, -Math.PI / 2, 0); win.rotateX(-0.5);
  win.position.set(-plates[4].W * 0.86, plates[4].H * 0.5, 0); plates[4].pv.add(win);
  // seven pairs of small legs in a ripple
  const legs = new THREE.Group(); body.add(legs); const lp = [];
  for (const s of [1, -1]) for (let i = 1; i < 8; i++) { const a = limb(0.07, 0.05, 3, C.limb, C.hull, C.wo), b2 = limb(0.05, 0.02, 3, C.limb, C.hull, C.wo); legs.add(a, b2); lp.push({ s, i, a, b: b2 }); }
  let curlK = 0;
  const place = () => {
    const step = TAU * 0.86 / n, Rb = 0.72, cyb = Rb + Hm * 0.8;
    plates.forEach((p, i) => {
      const phi = ((n - 1) / 2 - i) * step, bx = cyb + Rb * Math.cos(phi), bz = Rb * Math.sin(phi);
      p.pv.position.set(0, cy + (bx - cy) * curlK, p.z + (bz - p.z) * curlK); p.pv.rotation.x = -phi * curlK;
    });
    legs.visible = curlK < 0.3; head.children.forEach((c, j) => { if (j > 0) c.visible = curlK < 0.6; });
  };
  place();
  const update = (ph, mv, ground = 0) => lp.forEach(({ s, i, a, b: b2 }) => {
    const p = plates[i], w = Math.sin(ph * 2 - i * 0.75) * mv, lift = Math.max(0, w) * 0.15;
    const hip = [s * p.W * 0.72, cy + 0.04, p.z], knee = [s * p.W * 1.02, ground + 0.42 + lift, p.z + w * 0.1], foot = [s * p.W * 1.12, ground + lift * 0.5, p.z + w * 0.22];
    span(a, hip, knee); span(b2, knee, foot);
  });
  update(0, 0);
  const top = (i, x = 0) => { const p = plates[i]; const y = p.H * Math.sqrt(1 - x * x); return sock(p.pv, V3(x * p.W, y, 0), V3(x / p.W, Math.sqrt(1 - x * x) / p.H, 0)); };
  return {
    g, hips: [1, 4, 7].flatMap(i => [1, -1].map(s => ({ s, p: V3(s * plates[i].W * 0.7, cy + 0.05, plates[i].z) }))), ride: cy,
    sockets: {
      back: top(5), lamp: sock(head, V3(0, 0.9, 0.36)), flank: { o: plates[4].pv, p: win.position, len: 1.0, n: V3(-1, 0.5, 0), win },
      rear: sock(plates[n - 1].pv, V3(0, plates[n - 1].H * 0.5, -dep * 0.4), V3(0, 0.3, -1)), front: sock(head, V3(0, 0.1, 0.5), V3(0, 0, 1)),
      tanks: [top(3, 0.5), top(7), top(6, 0.5)], roof: [top(2, -0.35), top(3, 0.15), top(6, -0.4), top(7, 0.3)],
      ridge: [1, 2, 3, 4, 6, 7].map(i => top(i)), rim: [1, 2, 3, 5, 6, 7].flatMap(i => [0.9, -0.9].filter(x => !(x < 0 && i === 4)).map(x => top(i, x))),
    },
    native: { g: legs, update: (ph, mv, ground) => update(ph, mv, ground) },
    update() {},
    curl(k) { curlK = k; place(); },
  };
}

// a log spiral tube (snail shell) as a custom low-poly geometry
function spiralGeo(turns, rMax, tube, sides = 7, steps = 40, spire = 0.5) {
  const th1 = turns * TAU, b = Math.log(rMax / (rMax * 0.08)) / th1, pts = [];
  const P = th => { const r = rMax * 0.08 * Math.exp(b * th); return [spire * (1 - r / rMax), r * Math.sin(th - th1 - 0.6), r * Math.cos(th - th1 - 0.6), r]; };
  const pos = [], idx = [];
  for (let k = 0; k <= steps; k++) {
    const th = k / steps * th1, [x, y, z, r] = P(th), [x2, y2, z2] = P(th + 0.01);
    const T = V3(x2 - x, y2 - y, z2 - z).normalize(), Nn = V3(0, -y, -z).normalize(), Bn = V3().crossVectors(T, Nn).normalize(), N2 = V3().crossVectors(Bn, T);
    const tr = r * tube;
    for (let j = 0; j < sides; j++) { const a = j / sides * TAU; pos.push(x + (N2.x * Math.cos(a) + Bn.x * Math.sin(a)) * tr, y + (N2.y * Math.cos(a) + Bn.y * Math.sin(a)) * tr, z + (N2.z * Math.cos(a) + Bn.z * Math.sin(a)) * tr); }
    pts.push([x, y, z, r]);
  }
  for (let k = 0; k < steps; k++) for (let j = 0; j < sides; j++) { const a = k * sides + j, b2 = k * sides + (j + 1) % sides; idx.push(a, a + sides, b2 + sides, a, b2 + sides, b2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // outer surface point of the last whorl in direction a (angle in the y-z plane, 0 = +z, pi/2 = up)
  const last = pts.slice(Math.floor(steps * (1 - 1 / turns)));
  const at = a => { let best = last[0], bd = 9; for (const q of last) { let d = Math.abs(((Math.atan2(q[1], q[2]) - a) % TAU + TAU + Math.PI) % TAU - Math.PI); if (d < bd) { bd = d; best = q; } } return { x: best[0], r: best[3] * (1 + tube), tr: best[3] * tube }; };
  return { geo, pts, at };
}
function snailForm(cfg, S, C) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const fT = uz => 1 - Math.max(0, uz) * 0.3 - Math.max(0, -uz) * 0.55;
  const foot = wire(shellGeo(1.02, 0.6, 2.7, 12, 6, fT, 'z'), mix(C.shell, C.limb, 0.6), C.hull, C.wo); foot.position.set(0, 0.32, 0.15); body.add(foot);
  const fr = polyline(rimLine(1.02, 0.6, 2.7, fT), C.rim, { loop: true }); fr.position.copy(foot.position); body.add(fr);
  // neck + head with two lantern feelers (no eyes) and two short lower feelers
  const head = new THREE.Group(); head.position.set(0, 0.62, 2.45); body.add(head);
  head.add(wire(shellGeo(0.5, 0.62, 0.55, 8, 5, () => 1, 'z'), mix(C.shell, C.limb, 0.6), C.hull, C.wo));
  const feel = new THREE.Group(); head.add(feel);
  for (const s of [-1, 1]) { feel.add(polyline([[s * 0.2, 0.45, 0.2], [s * 0.42, 1.05, 0.5], [s * 0.55, 1.45, 0.62]], C.limb)); feel.add(polyline([[s * 0.25, -0.05, 0.45], [s * 0.4, -0.12, 0.8]], C.limb)); }
  const knobR = glow(0.09, 0xfff1cc); knobR.position.set(0.55, 1.47, 0.62); feel.add(knobR);
  // spiral shell on the back
  const rk = 1 + S.round * 0.18, sh = spiralGeo(2.4, 1.35 * rk, 0.6, 7, 34, 0.55);
  const shell = new THREE.Group(); shell.position.set(-0.1, 0.55 + 1.35 * rk * 1.08, -0.45); body.add(shell);
  shell.add(wire(sh.geo, C.shell, C.hull, C.wo));
  // round counter porthole on the right face of the shell
  const wa = sh.at(0.9), wr = wa.r - wa.tr, win = new THREE.Group(); win.position.set(wa.x - wa.tr * 0.98, Math.sin(0.9) * wr, Math.cos(0.9) * wr); win.rotation.y = -Math.PI / 2; shell.add(win);
  const pr = Math.min(0.48, wa.tr * 0.8);
  win.add(new THREE.Mesh(new THREE.CircleGeometry(pr, 10), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })));
  win.add(polyline(circlePts(pr * 1.05, 10).map(([x, , z]) => [x, z, 0.01]), WARM, { loop: true }));
  // foot ripple marks that travel backward when gliding
  const rip = []; for (let k = 0; k < 5; k++) { const r = polyline([[1, 0, 0], [0, 0, 0]], C.rim, { o: 0.6 }); body.add(r); rip.push(r); }
  const native = { g: new THREE.Group(), update: (ph, mv, ground = 0) => {
    rip.forEach((r, k) => {
      const u = ((k / rip.length - ph * 0.08 * (mv > 0 ? 1 : 0)) % 1 + 1) % 1, z = 2.2 - u * 4.6, w = 1.02 * Math.sqrt(Math.max(0, 1 - ((z - 0.15) / 2.7) ** 2)) * fT((z - 0.15) / 2.7);
      r.geometry.setFromPoints([V3(w * 0.98, 0.3, z), V3(w * 0.9, 0.08 + ground, z - 0.18), V3(-w * 0.9, 0.08 + ground, z - 0.18), V3(-w * 0.98, 0.3, z)]);
      r.visible = mv > 0 || k % 2 === 0;
    });
  } };
  native.update(0, 0);
  let curlK = 0;
  const top = shell.position.y + 1.35 * rk * 0.92;
  // a is measured from straight up, positive toward the front
  const shellS = (a, up = 0.96) => { const q = sh.at(Math.PI / 2 - a); return sock(shell, V3(q.x, Math.cos(a) * q.r * up, Math.sin(a) * q.r * up), V3(0, Math.cos(a), Math.sin(a))); };
  return {
    g, hips: [1.5, 0.1, -1.4].flatMap(z => [1, -1].map(s => ({ s, p: V3(s * 0.85, 0.42, z) }))), ride: 0.32,
    sockets: {
      back: shellS(-0.15, 1), lamp: sock(feel, V3(-0.55, 1.47, 0.62)), flank: { o: shell, p: win.position, len: 1.0, n: V3(-1, 0, 0), round: true, win },
      rear: sock(body, V3(0, 0.45, -2.35), V3(0, 0.3, -1)), front: sock(head, V3(0, 0.1, 0.5), V3(0, 0, 1)),
      tanks: [sock(body, V3(0.55, 0.82, 1.35), V3(0.3, 1, 0)), sock(body, V3(0, 0.7, -1.85), V3(0, 1, -0.2)), sock(body, V3(-0.5, 0.82, 1.4), V3(-0.3, 1, 0))],
      roof: [shellS(0.6), shellS(-0.9), shellS(1.2), shellS(-1.6)],
      ridge: [-1.2, -0.6, 0.3, 0.8, 1.3].map(a => shellS(a, 1)),
      rim: [2.0, 1.0, 0, -1.0, -1.9].flatMap(z => [1, -1].map(s => sock(body, V3(s * 1.0 * fT((z - 0.15) / 2.7) * Math.sqrt(Math.max(0.05, 1 - ((z - 0.15) / 2.7) ** 2)), 0.36, z), V3(s, 0.4, 0)))),
    },
    native, update() {},
    curl(k) { curlK = k; head.scale.setScalar(1 - k * 0.85); head.position.z = 2.45 - k * 1.2; foot.scale.z = 1 - k * 0.35; fr.scale.z = 1 - k * 0.35; },
  };
}
const FORMS = { beetle: beetleForm, grub: grubForm, pill: pillForm, snail: snailForm };

// ---------------------------------------------------------------- launcher + nozzles
export function makeLauncher(nozzle = 'squirt', mags = 0) {
  const t = new THREE.Group(), ticks = [];
  t.add(wire(new THREE.CylinderGeometry(0.5, 0.62, 0.32, 7), TURRET, TFILL));
  const pivot = new THREE.Group(); pivot.position.y = 0.22; pivot.rotation.x = nozzle === 'lob' ? -1.15 : nozzle === 'swing' ? -0.25 : -0.7; t.add(pivot);
  const W = (geo, c = TURRET, f = TFILL) => wire(geo, c, f);
  const barrel = (r0, r1, len) => { const g = new THREE.CylinderGeometry(r1, r0, len, 6); g.rotateX(Math.PI / 2); g.translate(0, 0, len / 2); return W(g); };
  if (nozzle !== 'swing') { const hop = W(new THREE.BoxGeometry(0.55, 0.42, 0.55)); hop.position.set(0, 0.45, -0.5); t.add(hop); }
  if (nozzle === 'squirt') {
    pivot.add(barrel(0.2, 0.13, 1.05));
    const tip = W(new THREE.ConeGeometry(0.1, 0.3, 5).rotateX(Math.PI / 2)); tip.position.z = 1.2; pivot.add(tip);
    const bulb = W(new THREE.SphereGeometry(0.3, 7, 5), 0xffb0c0); bulb.position.set(0, 0.05, -0.2); pivot.add(bulb);
    ticks.push(tt => bulb.scale.setScalar(1 + Math.max(0, Math.sin(tt * 4)) * 0.12));
  } else if (nozzle === 'lob') {
    const g = new THREE.CylinderGeometry(0.42, 0.3, 0.85, 8, 1, true); g.rotateX(Math.PI / 2); g.translate(0, 0, 0.42); pivot.add(W(g));
    const rim = polyline(circlePts(0.44, 12).map(([x, , z]) => [x, z, 0.86]), TURRET, { loop: true }); pivot.add(rim);
    const ball = W(new THREE.IcosahedronGeometry(0.22, 0), WARM); ball.position.z = 0.55; pivot.add(ball);
  } else if (nozzle === 'long') {
    pivot.add(barrel(0.15, 0.09, 2.7));
    for (const z of [0.7, 1.5, 2.3]) pivot.add(polyline(circlePts(0.17, 8).map(([x, , y]) => [x, y, z]), TURRET, { loop: true }));
    const sc = barrel(0.07, 0.07, 0.6); sc.position.set(0, 0.24, 0.5); pivot.add(sc);
    pivot.add(polyline([[0, 0.12, 0.6], [0, 0.24, 0.6]], TURRET), polyline([[0, 0.12, 1.0], [0, 0.24, 1.0]], TURRET));
  } else if (nozzle === 'spray') {
    pivot.add(barrel(0.2, 0.15, 0.9));
    const fan = W(new THREE.ConeGeometry(0.42, 0.45, 6).rotateX(-Math.PI / 2).scale(1.5, 0.35, 1)); fan.position.z = 1.05; pivot.add(fan);
    const mist = []; for (let k = -2; k <= 2; k++) { const l = polyline([[k * 0.12, 0, 1.3], [k * 0.55, 0, 2.3]], 0x9ff5e6, { o: 0.5 }); pivot.add(l); mist.push(l); }
    ticks.push(tt => mist.forEach((l, k) => l.material.opacity = 0.25 + 0.25 * Math.sin(tt * 9 + k)));
  } else if (nozzle === 'swing') {
    const L = 2.3, boom = new THREE.Group(); pivot.add(boom);
    for (const x of [-0.1, 0.1]) boom.add(polyline([[x, 0.12, 0], [x * 0.5, 0.05, L]], TURRET), polyline([[x, -0.12, 0], [x * 0.5, -0.05, L]], TURRET));
    for (let k = 0; k < 6; k++) { const z = k / 6 * L, w = 0.1 - z / L * 0.05; boom.add(polyline([[-w, 0.12 - z / L * 0.07, z], [w, -0.12 + z / L * 0.07, z + L / 6]], TURRET)); }
    const hang = new THREE.Group(); hang.position.z = L; boom.add(hang);
    hang.add(polyline([[0, 0, 0], [0, -0.9, 0]], 0xd9c9a6));
    const g = new THREE.CylinderGeometry(0.28, 0.2, 0.3, 7, 1, true); g.translate(0, -1.05, 0); hang.add(W(g, WARM, 0x0a0805));
    ticks.push(tt => { hang.rotation.z = Math.sin(tt * 1.8) * 0.45; hang.rotation.x = 0.25 + Math.sin(tt * 1.3) * 0.2; boom.rotation.y = Math.sin(tt * 0.6) * 0.5; });
  }
  // spare drum magazines clipped to the turret sides
  for (let k = 0; k < mags; k++) {
    const s = k === 0 ? 1 : -1, d = new THREE.Group(); d.position.set(s * 0.72, 0.18, -0.15); t.add(d);
    d.add(wire(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 8).rotateZ(Math.PI / 2), WARM, 0x0a0805));
    for (const x of [-0.15, 0.15]) d.add(polyline(circlePts(0.27, 8).map(([y, , z]) => [x, y, z]), WARM, { loop: true }));
  }
  t.userData.pivot = pivot; t.userData.tick = tt => ticks.forEach(f => f(tt));
  return t;
}

// ---------------------------------------------------------------- upgrades
function tankModule(i) {
  const g = new THREE.Group(), c = DRINKS[i % 3].color;
  const glass = new THREE.CapsuleGeometry(0.3, 0.75, 2, 8); glass.rotateX(Math.PI / 2);
  g.add(wire(glass, GLASS, 0x0a1a20, { fo: 0.35, lo: 0.8 }));
  const lv = 0.45 + 0.2 * i, liq = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.85, 8, 1).rotateX(Math.PI / 2).scale(1, lv, 1).translate(0, -0.26 * (1 - lv), 0),
    new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }));
  g.add(liq);
  for (const z of [-0.3, 0.3]) g.add(polyline(circlePts(0.33, 8).map(([x, , y]) => [x, y, z]), 0x8a7a60, { loop: true }));
  const h = halo(c, 1.3, 0.3); g.add(h);
  g.position.y = 0.3; const w = new THREE.Group(); w.add(g); return w;
}
function stationModule(k) {
  const g = new THREE.Group(), ticks = [];
  if (k === 0) { // brew chimney with rising steam
    g.add(wire(new THREE.CylinderGeometry(0.22, 0.28, 0.6, 6).translate(0, 0.3, 0), 0xc49bff, 0x07050a));
    g.add(wire(new THREE.CylinderGeometry(0.32, 0.22, 0.14, 6).translate(0, 0.66, 0), 0xc49bff, 0x07050a));
    const puffs = [0, 1, 2].map(i => { const p = halo(0xe6dcff, 0.6, 0.35); g.add(p); return p; });
    ticks.push(t => puffs.forEach((p, i) => { const u = (t * 0.35 + i / 3) % 1; p.position.set(Math.sin(u * 6 + i) * 0.12, 0.8 + u * 1.3, 0); p.material.opacity = 0.35 * (1 - u); p.scale.setScalar(0.4 + u * 0.8); }));
  } else if (k === 1) { // bean grinder with a turning hand wheel
    g.add(wire(new THREE.BoxGeometry(0.5, 0.45, 0.5).translate(0, 0.22, 0), WARM, 0x0a0805));
    g.add(wire(new THREE.ConeGeometry(0.3, 0.3, 6).rotateX(Math.PI).translate(0, 0.62, 0), WARM, 0x0a0805));
    const wh = new THREE.Group(); wh.position.set(0.3, 0.3, 0); g.add(wh);
    wh.add(polyline(circlePts(0.22, 8).map(([y, , z]) => [0, y, z]), WARM, { loop: true }), polyline([[0, -0.22, 0], [0, 0.22, 0]], WARM), polyline([[0, 0, -0.22], [0, 0, 0.22]], WARM));
    ticks.push(t => wh.rotation.x = t * 2);
  } else { // dew still: round pot and a coiled pipe
    g.add(wire(new THREE.SphereGeometry(0.3, 7, 5).translate(0, 0.3, 0), TEAL, 0x05080a));
    const coil = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * TAU * 2.5; coil.push([0.32 + Math.cos(a) * 0.1, 0.55 + i * 0.012, Math.sin(a) * 0.1]); }
    g.add(polyline([[0, 0.6, 0], [0.32, 0.55, 0]], TEAL), polyline(coil, TEAL));
    const d = halo(TEAL, 0.7, 0.4); d.position.y = 0.3; g.add(d);
  }
  g.userData.tick = t => ticks.forEach(f => f(t)); return g;
}
function thruster() {
  const g = new THREE.Group();
  g.add(wire(new THREE.CylinderGeometry(0.14, 0.22, 0.4, 6).rotateX(-Math.PI / 2), TEAL, 0x05080a));
  const fl = halo(0x9ff5e6, 1.1, 0.55); fl.position.z = -0.35; g.add(fl);
  g.userData.tick = (t, mv) => { fl.material.opacity = 0.25 + 0.35 * mv + Math.sin(t * 30) * 0.05; fl.scale.setScalar(0.7 + 0.6 * mv); };
  return g;
}
function fin(s) {
  const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.15, 0.7); sh.lineTo(-0.9, 0.45); sh.lineTo(-0.55, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }); g.rotateY(-Math.PI / 2);
  return wire(g, TEAL, 0x05080a);
}

// ---------------------------------------------------------------- locomotion modules
// each: { g, lift, update(phase, moving, ground, spread) }; hips are in rig space
function legsLoco(hips, C, tall = false) {
  const g = new THREE.Group(), parts = hips.map(h => { const a = limb(0.1, 0.07, 4, C.limb, C.hull), b = limb(0.07, 0.03, 3, C.limb, C.hull); g.add(a, b); return { h, a, b }; });
  const zs = hips.map(h => h.p.z), zMid = (Math.max(...zs) + Math.min(...zs)) / 2;
  const lift = tall ? 1.7 : 0;
  return { g, lift, update(ph, mv, ground, spread = 0) {
    parts.forEach(({ h, a, b }, i) => {
      const odd = (Math.round((h.p.z - zMid) * 3) + (h.s > 0 ? 0 : 1)) % 2, p = ph * (tall ? 0.7 : 1) + (odd ? Math.PI : 0);
      const sw = Math.sin(p) * (tall ? 0.5 : 0.4) * mv, lift2 = Math.max(0, Math.cos(p)) * 0.35 * mv;
      const out = (tall ? 0.9 : 1.2) + spread * 0.5, fz = h.p.z + (h.p.z - zMid) * 0.25;
      const knee = [h.p.x + h.s * out * 0.7, tall ? h.p.y + 0.5 : h.p.y + 0.45 + lift2 * 0.4, fz + sw * 0.4];
      const foot = [h.p.x + h.s * out * (tall ? 1.1 : 1.4), ground + lift2 * 0.6, fz + sw];
      span(a, h.p.toArray(), knee); span(b, knee, foot);
    });
  } };
}
function treadsLoco(hips, C) {
  const g = new THREE.Group(), xs = Math.max(...hips.map(h => Math.abs(h.p.x))) + 0.25, zs = hips.map(h => h.p.z);
  const z0 = Math.min(...zs) - 0.5, z1 = Math.max(...zs) + 0.5, r = 0.42, lift = 0.7;
  const loop = []; // stadium in y-z, from rear bottom
  for (let k = 0; k <= 8; k++) loop.push([z1 + Math.sin(k / 8 * Math.PI) * r, r - Math.cos(k / 8 * Math.PI) * r]);
  for (let k = 0; k <= 8; k++) loop.push([z0 - Math.sin(k / 8 * Math.PI) * r, r + Math.cos(k / 8 * Math.PI) * r]);
  const per = 2 * (z1 - z0) + TAU * r, cleats = [];
  const tg = new THREE.Group(); g.add(tg);
  for (const s of [1, -1]) {
    for (const dx of [-0.18, 0.18]) tg.add(polyline(loop.map(([z, y]) => [s * xs + dx, y, z]), C.limb, { loop: true }));
    for (const z of [z0, (z0 + z1) / 2, z1]) { const w = polyline(circlePts(r * 0.8, 8).map(([y, , zz]) => [s * xs, r + y, z + zz]), C.shell, { loop: true }); tg.add(w); }
    for (let k = 0; k < 14; k++) { const c = polyline([[s * xs - 0.2, 0, 0], [s * xs + 0.2, 0, 0]], C.rim); tg.add(c); cleats.push({ c, k }); }
  }
  const strutPairs = hips.map(h => { const l = polyline([[0, 0, 0], [1, 1, 1]], C.limb); g.add(l); return { h, l }; });
  const at = u => { // point along the stadium loop, 0..1
    let d = ((u % 1) + 1) % 1 * per; const top = z1 - z0;
    if (d < top) return [z0 + d, 0]; d -= top;
    if (d < Math.PI * r) { const a = d / r; return [z1 + Math.sin(a) * r, r - Math.cos(a) * r]; } d -= Math.PI * r;
    if (d < top) return [z1 - d, 2 * r]; d -= top; const a = d / r; return [z0 - Math.sin(a) * r, r + Math.cos(a) * r];
  };
  return { g, lift, update(ph, mv, ground) {
    tg.position.y = ground;
    cleats.forEach(({ c, k }) => { const [z, y] = at(k / 14 - ph * 0.06); c.position.set(0, y, z); });
    strutPairs.forEach(({ h, l }) => l.geometry.setFromPoints([h.p, V3(Math.sign(h.p.x) * xs, ground + 2 * r, h.p.z)]));
  } };
}
function runnersLoco(hips, C) {
  const g = new THREE.Group(), xs = Math.max(...hips.map(h => Math.abs(h.p.x))) * 0.95 + 0.2, zs = hips.map(h => h.p.z);
  const z0 = Math.min(...zs) - 0.8, z1 = Math.max(...zs) + 0.9, lift = 0.5, rg = new THREE.Group(); g.add(rg);
  for (const s of [1, -1]) {
    const pts = [[z0, 0.05], [z1, 0], [z1 + 0.35, 0.08], [z1 + 0.6, 0.3], [z1 + 0.62, 0.55], [z1 + 0.45, 0.62]];
    for (const dx of [-0.08, 0.08]) rg.add(polyline(pts.map(([z, y]) => [s * xs + dx, y, z]), C.rim));
    for (let k = 0; k < 6; k++) { const z = z0 + k / 5 * (z1 - z0); rg.add(polyline([[s * xs - 0.08, 0.03, z], [s * xs + 0.08, 0.03, z]], C.rim)); }
  }
  const struts = hips.map(h => { const l = polyline([[0, 0, 0], [1, 1, 1]], C.limb); g.add(l); return { h, l }; });
  return { g, lift, update(ph, mv, ground) {
    rg.position.y = ground; rg.rotation.z = Math.sin(ph * 0.5) * 0.02 * mv;
    struts.forEach(({ h, l }) => l.geometry.setFromPoints([h.p, V3(Math.sign(h.p.x) * xs, ground + 0.05, h.p.z), V3(Math.sign(h.p.x) * xs, ground + 0.05, h.p.z - 0.6)]));
  } };
}

// ---------------------------------------------------------------- ecosystem creatures (eyeless, like everyone here)
export function makeKiteSpider() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  // spiny orb-weaver: a flat kite-shaped abdomen with six red spines
  const sh = new THREE.Shape(); sh.moveTo(0, 0.55); sh.lineTo(0.5, 0.05); sh.lineTo(0, -0.35); sh.lineTo(-0.5, 0.05); sh.closePath();
  const ab = wire(new THREE.ExtrudeGeometry(sh, { depth: 0.16, bevelEnabled: false }).translate(0, 0, -0.08), 0xffe08a, 0x0a0805); ab.rotation.x = -Math.PI / 2; body.add(ab);
  for (const [x, z, a] of [[0.5, -0.05, -0.4], [-0.5, -0.05, 0.4], [0.3, -0.35, -0.9], [-0.3, -0.35, 0.9], [0.22, 0.3, -2.2], [-0.22, 0.3, 2.2]]) {
    const sp = wire(new THREE.ConeGeometry(0.05, 0.28, 3).translate(0, 0.14, 0), 0xff6f91, 0x0a0508); sp.position.set(x, 0, z); sp.rotation.set(0.6, 0, a); body.add(sp);
  }
  const ceph = wire(new THREE.SphereGeometry(0.16, 6, 4), 0xc4b490, 0x0a0805); ceph.position.set(0, 0, 0.45); body.add(ceph);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 0.38 + k * 0.06, a = (k - 1.5) * 0.5; body.add(polyline([[s * 0.1, 0, z], [s * 0.45, 0.2, z + Math.cos(a) * 0.1 + 0.1 * (1.5 - k)], [s * 0.6, -0.15, z + (1.5 - k) * 0.3]], 0xc4b490)); }
  // the silk kite: a triangle web sail above, and a tether line
  const kite = new THREE.Group(); kite.position.y = 1.4; g.add(kite);
  const tri = [[0, 0.9, 0], [-0.75, -0.2, 0], [0.75, -0.2, 0]];
  kite.add(polyline(tri, 0xe8f6ff, { loop: true, o: 0.85 }));
  for (let k = 1; k <= 3; k++) kite.add(polyline(tri.map(([x, y]) => [x * k / 4, 0.9 - (0.9 - y) * k / 4 + (k / 4 - 1) * 0 , 0]), 0xe8f6ff, { loop: true, o: 0.4 }));
  for (const p of tri) kite.add(polyline([[0, 0.25, 0], p], 0xe8f6ff, { o: 0.4 }));
  g.add(polyline([[0, 0, 0.45], [0, 1.2, 0]], 0xe8f6ff, { o: 0.6 }));
  g.userData.tick = t => { kite.rotation.z = Math.sin(t * 1.3) * 0.2; kite.rotation.y = Math.sin(t * 0.7) * 0.3; body.rotation.y = Math.sin(t * 0.9) * 0.4; };
  return g;
}
export function makeLanternMoth() {
  const g = new THREE.Group();
  g.add(wire(new THREE.CapsuleGeometry(0.12, 0.35, 2, 6).rotateX(Math.PI / 2), 0xd9c9a6, 0x0a0805));
  const lamp = wire(new THREE.SphereGeometry(0.16, 6, 4).scale(1, 1, 1.4), 0xffd27a, 0xffa040, { fo: 0.6, add: true }); lamp.position.z = -0.32; g.add(lamp);
  const lh = halo(0xffd27a, 1.6, 0.6); lh.position.z = -0.32; g.add(lh);
  for (const s of [-1, 1]) g.add(polyline([[s * 0.05, 0.08, 0.22], [s * 0.25, 0.32, 0.45], [s * 0.4, 0.3, 0.5]], 0xc4b490));
  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.x = s * 0.08; g.add(w); wings.push({ w, s });
    const fw = new THREE.Shape(); fw.moveTo(0, 0.15); fw.lineTo(0.9, 0.35); fw.lineTo(1.0, 0.0); fw.lineTo(0.4, -0.15); fw.lineTo(0, -0.05);
    const hw = new THREE.Shape(); hw.moveTo(0, -0.05); hw.lineTo(0.55, -0.2); hw.lineTo(0.5, -0.55); hw.lineTo(0, -0.3);
    for (const sh of [fw, hw]) { const geo = new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2); if (s < 0) geo.scale(-1, 1, 1); w.add(wire(geo, 0xe6dcff, 0x9fd8ff, { fo: 0.18, add: true })); }
  }
  g.userData.tick = t => wings.forEach(({ w, s }) => w.rotation.z = s * Math.sin(t * 14) * 0.6);
  return g;
}
export function makeCanaryFly() {
  const g = new THREE.Group(), Y = 0xffe14d;
  g.add(wire(new THREE.SphereGeometry(0.16, 6, 4).scale(1, 0.9, 1.1).translate(0, 0, 0.12), Y, 0x0a0803));
  g.add(wire(new THREE.SphereGeometry(0.2, 7, 4).scale(1, 0.9, 1.4).translate(0, 0, -0.22), Y, 0x0a0803));
  for (let k = 0; k < 3; k++) g.add(polyline(circlePts(0.205, 8).map(([x, , y]) => [x, y * 0.9, -0.12 - k * 0.1]), 0x9a8a30, { loop: true }));
  for (const s of [-1, 1]) {
    const w = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.18, 0.12), new THREE.Vector2(0.55, 0.05), new THREE.Vector2(0.5, -0.12), new THREE.Vector2(0.1, -0.1)])).rotateX(-Math.PI / 2);
    if (s < 0) w.scale(-1, 1, 1); const wm = wire(w, 0xe8f6ff, 0x9fd8ff, { fo: 0.15, add: true }); wm.position.set(s * 0.08, 0.15, 0.05); wm.rotation.y = -s * 0.5; g.add(wm); wm.userData.s = s;
    g.userData['w' + s] = wm;
    for (const z of [0.15, 0.0, -0.15]) g.add(polyline([[s * 0.1, -0.08, z], [s * 0.28, 0.02, z + 0.05], [s * 0.35, -0.25, z + 0.1]], 0x8a7a40));
  }
  const ring = polyline(circlePts(0.5, 16), Y, { loop: true, o: 0.6 }); g.add(ring);
  g.userData.tick = (t, alarm = 0) => {
    for (const s of [-1, 1]) g.userData['w' + s].rotation.z = s * Math.sin(t * 40) * 0.35;
    const u = (t * (alarm ? 1.4 : 0.5)) % 1; ring.scale.setScalar(0.4 + u * (alarm ? 4 : 1.5)); ring.material.opacity = (alarm ? 0.9 : 0.3) * (1 - u);
  };
  return g;
}
export function makeBarricadeSnail() {
  const g = new THREE.Group(), c = 0xa8a2c8;
  const ft = uz => 1 - Math.max(0, -uz) * 0.5;
  g.add(wire(shellGeo(0.32, 0.25, 0.85, 8, 5, ft, 'z').translate(0, 0.16, 0), mix(c, 0xc4b490, 0.5), 0x07060a));
  for (const s of [-1, 1]) g.add(polyline([[s * 0.08, 0.3, 0.75], [s * 0.18, 0.7, 0.95]], 0xc4b490));
  // the shield shell: a tall flat disc with rings and studs, standing like a little wall
  const sh = new THREE.Group(); sh.position.set(0, 0.95, -0.05); g.add(sh);
  sh.add(wire(new THREE.CylinderGeometry(0.85, 0.85, 0.22, 10).rotateZ(Math.PI / 2), c, 0x07060a));
  for (const r of [0.6, 0.35]) sh.add(polyline(circlePts(r, 10).map(([y, , z]) => [0.12, y, z]), mix(c, 0xffffff, 0.3), { loop: true }));
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, st = wire(new THREE.OctahedronGeometry(0.07, 0), 0xe6dcff, 0x07060a); st.position.set(0.13, Math.cos(a) * 0.72, Math.sin(a) * 0.72); sh.add(st); }
  return g;
}
export function makeSpittlebug() {
  const g = new THREE.Group(), ticks = [];
  // foam nest of bubbles
  const foam = new THREE.Group(); g.add(foam);
  let s = 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let k = 0; k < 16; k++) {
    const r = 0.12 + rnd() * 0.16, b = wire(new THREE.IcosahedronGeometry(r, 0), 0xe8f6ff, 0x9fd8ff, { fo: 0.12, add: true, lo: 0.7 });
    const a = rnd() * TAU, d = rnd() * 0.55; b.position.set(Math.cos(a) * d, 0.1 + rnd() * 0.5, Math.sin(a) * d); foam.add(b); b.userData.ph = rnd() * 6;
  }
  ticks.push(t => foam.children.forEach(b => b.scale.setScalar(1 + Math.sin(t * 2 + b.userData.ph) * 0.12)));
  // the froghopper: a green wedge on top, back legs cocked to spring
  const bug = new THREE.Group(); bug.position.set(0, 0.62, 0); g.add(bug);
  const wg = new THREE.ConeGeometry(0.22, 0.7, 4).rotateX(-Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.75, 1);
  bug.add(wire(wg, 0x8be36b, 0x050a05));
  for (const sd of [-1, 1]) bug.add(polyline([[sd * 0.12, 0, -0.1], [sd * 0.3, 0.2, -0.25], [sd * 0.35, -0.12, -0.05]], 0x8be36b));
  // sticky strands hanging down
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.4; g.add(polyline([[Math.cos(a) * 0.5, 0.25, Math.sin(a) * 0.5], [Math.cos(a) * 0.62, -0.25, Math.sin(a) * 0.62]], 0xe8f6ff, { o: 0.5 })); }
  ticks.push(t => { bug.position.y = 0.62 + Math.max(0, Math.sin(t * 1.5)) ** 8 * 0.4; });
  g.userData.tick = t => ticks.forEach(f => f(t));
  return g;
}
export function makeBrewMoss(seed = 3) {
  const g = new THREE.Group(); let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const motes = [];
  for (let k = 0; k < 9; k++) {
    const a = rnd() * TAU, d = rnd() * 0.42, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.12 + rnd() * 0.18;
    g.add(polyline([[x, 0, z], [x + (rnd() - 0.5) * 0.08, h, z + (rnd() - 0.5) * 0.08]], 0x8be36b));
    if (k % 3 === 0) { const b = glow(0.04, 0x9fd8ff); b.position.set(x, h + 0.03, z); g.add(b); }
  }
  g.add(polyline(circlePts(0.45, 9), 0x5a9a50, { loop: true, o: 0.7 }));
  for (let k = 0; k < 3; k++) { const m = halo(0x9fd8ff, 0.35, 0.6); g.add(m); motes.push(m); }
  const hh = halo(0x8be36b, 1.2, 0.18); hh.position.y = 0.1; g.add(hh);
  g.userData.tick = t => motes.forEach((m, i) => { const u = (t * 0.25 + i / 3) % 1; m.position.set(Math.sin(u * 5 + i * 2) * 0.2, u * 1.1, Math.cos(u * 4 + i) * 0.2); m.material.opacity = 0.6 * Math.sin(u * Math.PI); });
  return g;
}
export const CRITTER_BUILDERS = { moss: makeBrewMoss, moth: makeLanternMoth, canary: makeCanaryFly, kite: makeKiteSpider, barricade: makeBarricadeSnail, spittle: makeSpittlebug };

// ---------------------------------------------------------------- mode dressing
function awning(len, C) {
  const g = new THREE.Group(), n = 6, out = 1.3, drop = 0.45, w = len + 0.5;
  for (let k = 0; k <= n; k++) { const z = -w / 2 + k / n * w; g.add(polyline([[0, 0.55, z], [-out, 0.55 - drop, z]], k % 2 ? 0xff6f91 : 0xfff1cc)); }
  g.add(polyline([[0, 0.55, -w / 2], [0, 0.55, w / 2]], 0xfff1cc));
  const hem = []; for (let k = 0; k <= n * 2; k++) { const z = -w / 2 + k / (n * 2) * w; hem.push([-out, 0.55 - drop - (k % 2 ? 0.16 : 0), z]); } g.add(polyline(hem, 0xfff1cc));
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(out, drop), w), new THREE.MeshBasicMaterial({ color: 0xff6f91, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  cloth.rotation.set(0, Math.PI / 2, 0); cloth.rotateX(-Math.PI / 2 + Math.atan2(drop, out)); cloth.position.set(-out / 2, 0.55 - drop / 2, 0); g.add(cloth);
  return g;
}
function stringLights(a, b, sag = 0.7) {
  const g = new THREE.Group(), pts = [], bulbs = [];
  for (let k = 0; k <= 16; k++) { const u = k / 16; pts.push(V3().lerpVectors(a, b, u).add(V3(0, -Math.sin(u * Math.PI) * sag, 0))); }
  g.add(polyline(pts.map(p => p.toArray()), 0x6f6656));
  pts.forEach((p, k) => { if (k % 2 || k === 0 || k === 16) return; const c = [0xffd27a, 0xff8a3d, 0x9ff5e6, 0x8be36b][k / 2 % 4]; const bb = glow(0.06, c); bb.position.copy(p); g.add(bb); const h = halo(c, 0.7, 0.5); h.position.copy(p); g.add(h); bulbs.push(h); });
  g.userData.tick = t => bulbs.forEach((h, i) => h.material.opacity = 0.35 + 0.2 * Math.sin(t * 3 + i));
  return g;
}
function stool(h = 0.55, cap = 0xff9f6b) {
  const g = new THREE.Group();
  g.add(wire(new THREE.CylinderGeometry(0.12, 0.16, h, 5).translate(0, h / 2, 0), 0xd9c9a6, 0x07060a));
  g.add(wire(new THREE.SphereGeometry(0.42, 7, 3, 0, TAU, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, h, 0), cap, 0x0a0605));
  return g;
}
function signBoard() {
  const g = new THREE.Group();
  g.add(polyline([[0, 0, 0], [0, 1.5, 0]], 0x8a7a60));
  g.add(wire(new THREE.BoxGeometry(0.9, 0.6, 0.06).translate(0, 1.6, 0), 0xffc070, 0x0a0805));
  g.add(polyline([[-0.2, 1.72, 0.05], [-0.16, 1.45, 0.05], [0.12, 1.45, 0.05], [0.16, 1.72, 0.05]], 0x9ff5e6), polyline([[0.16, 1.66, 0.05], [0.28, 1.6, 0.05], [0.15, 1.52, 0.05]], 0x9ff5e6));
  for (let k = 0; k < 2; k++) g.add(polyline([[-0.08 + k * 0.12, 1.78, 0.05], [-0.04 + k * 0.12, 1.9, 0.05]], 0xe6dcff, { o: 0.7 }));
  return g;
}
function palisade(R, n = 14) {
  const g = new THREE.Group(), tops = [];
  for (let k = 0; k < n; k++) {
    const a = k / n * TAU; if (Math.abs(((a + Math.PI / 2) % TAU) - Math.PI) < 0.3) continue; // gap toward the back
    const st = wire(new THREE.ConeGeometry(0.12, 1.3, 4).translate(0, 0.65, 0), 0xc4b490, 0x07060a); st.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); st.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25); g.add(st);
    tops.push([Math.cos(a) * R, 0.75, Math.sin(a) * R]);
  }
  g.add(polyline(tops, 0x8a7a60));
  return g;
}
function lanternPost() {
  const g = new THREE.Group(); g.add(polyline([[0, 0, 0], [0, 1.4, 0], [0.3, 1.5, 0]], 0x8a7a60));
  const l = wire(new THREE.OctahedronGeometry(0.16, 0).translate(0.3, 1.32, 0), 0xffd27a, 0xffa040, { fo: 0.5, add: true }); g.add(l);
  const h = halo(0xffd27a, 2, 0.5); h.position.set(0.3, 1.32, 0); g.add(h); return g;
}

// ---------------------------------------------------------------- the composer
export function makeCafe(cfg0 = {}) {
  const cfg = { ...CAFE_DEFAULTS, ...cfg0, critters: [...(cfg0.critters || CAFE_DEFAULTS.critters)] };
  const S = STAGES[cfg.stage] || STAGES.adult, C = stageColors(cfg), mode = cfg.mode;
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const ch = (FORMS[cfg.form] || beetleForm)(cfg, S, C); rig.add(ch.g);
  const so = ch.sockets, ticks = [];
  const tick = (o, f) => { ticks.push(f || ((t, ctx) => o.userData.tick && o.userData.tick(t, ctx))); return o; };
  const curl = mode === 'cocoon' ? 1 : mode === 'camp' ? (cfg.form === 'beetle' ? 0 : cfg.form === 'grub' ? 0.85 : 1) : 0;
  if (ch.curl && curl) ch.curl(curl);
  const curled = curl > 0.5 && (cfg.form === 'pill' || cfg.form === 'grub');
  // locomotion
  let loco = ch.native, lift = 0;
  if (cfg.loco !== 'native') {
    ch.native.g.visible = false;
    loco = cfg.loco === 'treads' ? treadsLoco(ch.hips, C) : cfg.loco === 'runners' ? runnersLoco(ch.hips, C) : legsLoco(ch.hips, C, cfg.loco === 'stilts');
    lift = loco.lift; rig.add(loco.g);
    if (curled) loco.g.visible = false;
  }
  const drop = mode === 'camp' && cfg.form === 'beetle' ? ch.ride * 0.62 : mode === 'cafe' ? 0.06 : mode === 'battle' ? 0.18 : 0;
  rig.position.y = lift - drop; const ground = -(lift - drop);
  const spread = mode === 'battle' ? 1 : 0;
  // launcher
  const launcher = makeLauncher(cfg.nozzle, cfg.mags); mount(so.back, launcher, false); tick(launcher);
  if (mode === 'battle') { launcher.position.y += 0.35; const riser = wire(new THREE.CylinderGeometry(0.3, 0.42, 0.4, 7).translate(0, -0.2, 0), TURRET, TFILL); launcher.add(riser); }
  if (curled) launcher.visible = cfg.form === 'grub';
  // upgrades: tanks, stations, speed, shell durability
  for (let i = 0; i < cfg.tank; i++) mount(so.tanks[i], tankModule(i));
  for (let i = 0; i < cfg.stations; i++) mount(so.roof[i], tick(stationModule(i)));
  if (cfg.speed > 0) {
    for (let i = 0; i < cfg.speed; i++) { const th = thruster(); const x = (i - (cfg.speed - 1) / 2) * 0.55; th.position.set(x, 0, 0); const w = new THREE.Group(); w.add(th); mount(so.rear, w, false); w.lookAt(w.position.clone().add(so.rear.n)); w.rotateY(Math.PI); tick(th, (t, ctx) => th.userData.tick(t, ctx.moving)); }
    if (cfg.speed >= 2) for (const r of so.rim) { if (r.p.x === 0) continue; const s = Math.sign(r.p.x); if (Math.abs(r.n.z) > 0.6) continue; const f = fin(s); const w = new THREE.Group(); w.add(f); w.position.copy(r.p); w.scale.setScalar(0.7); r.o.add(w); w.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2; w.rotation.y += Math.PI / 2; break; }
    if (cfg.speed >= 3) { const st = []; for (const s of [-1, 1]) { const l = polyline([[0, 0, 0], [0, 0, -2]], 0x9ff5e6, { o: 0.7 }); const w = new THREE.Group(); w.add(l); mount(so.rear, w, false); w.position.x += s * 0.7; st.push(l); }
      ticks.push((t, ctx) => st.forEach((l, i) => { const p = []; for (let k = 0; k <= 8; k++) p.push(V3(Math.sin(t * 6 - k * 0.8 + i) * 0.12 * k / 8, Math.cos(t * 5 - k * 0.7) * 0.08 * k / 8, -k * 0.28 * (0.4 + ctx.moving * 0.6))); l.geometry.setFromPoints(p); })); }
  }
  if (cfg.shell >= 1) for (const r of so.rim) { const rv = wire(new THREE.OctahedronGeometry(0.07, 0), C.rim, C.hull); mount(r, rv); }
  if (cfg.shell >= 2) for (const r of so.rim) { const pl = wire(new THREE.BoxGeometry(0.55, 0.06, 0.4).translate(0, 0.03, 0), mix(C.shell, 0x8a8aa0, 0.45), C.hull, C.wo); mount(r, pl); }
  if (cfg.shell >= 3) for (const r of so.ridge) { const sp = wire(new THREE.ConeGeometry(0.1, 0.45, 4).translate(0, 0.22, 0), C.rim, C.hull); mount(r, sp); }
  // elder ornaments: gold crown on the front of the ridge, lichen on the shell, charms hanging from the rim
  if (S.elder) {
    so.ridge.slice(0, 3).forEach((r, i) => { const sp = wire(new THREE.ConeGeometry(0.07, 0.35 + (i === 1 ? 0.2 : 0), 4).translate(0, 0.17, 0), 0xffd27a, C.hull); mount(r, sp); });
    so.roof.forEach((r, i) => { const l = polyline(circlePts(0.22 + i * 0.03, 7), 0x8be36b, { loop: true, o: 0.6 }); const w = new THREE.Group(); w.add(l); mount(r, w); w.position.add(r.n.clone().multiplyScalar(0.02)); });
    so.rim.filter((_, i) => i % 3 === 0).forEach(r => { const w = new THREE.Group(); w.add(polyline([[0, 0, 0], [0, -0.45, 0]], 0xffd27a)); const b = glow(0.06, 0xffd27a); b.position.y = -0.5; w.add(b); const h = halo(0xffd27a, 0.6, 0.5); h.position.y = -0.5; w.add(h); w.position.copy(r.p); r.o.add(w); });
  }
  if (S.ghost) { // moult seams: dashed lines along the ridge
    const pts = so.ridge.map(r => r.p); for (let i = 0; i < pts.length - 1; i += 1) { const a = pts[i], b = pts[i + 1], w = polyline([a.toArray(), V3().lerpVectors(a, b, 0.55).toArray()], 0xe8f6ff, { o: 0.8 }); w.position.y = 0.04; so.ridge[i].o === so.ridge[i + 1].o ? so.ridge[i].o.add(w) : null; }
  }
  // lamp glow at the lamp socket (forms other than the beetle bring their own lamp here)
  if (cfg.form !== 'beetle') { const lb = glow(0.1, 0x9ff5e6); lb.position.copy(so.lamp.p); so.lamp.o.add(lb); const lh = halo(0x9ff5e6, 1.8, 0.6); lh.position.copy(so.lamp.p); so.lamp.o.add(lh); }
  // counter glow
  { const wh = halo(0xffa040, 2.6, 0.45); wh.position.copy(so.flank.p).add(V3(-0.15, 0, 0)); so.flank.o.add(wh); }
  // the cafe's world-space anchor points (rig space), used by mode dressing and critters
  root.updateMatrixWorld(true);
  const inRig = s => rig.worldToLocal(s.o.localToWorld(s.p.clone()));
  const box = new THREE.Box3().setFromObject(ch.g), size = box.getSize(V3()), ctr = box.getCenter(V3());
  const lampW = inRig(so.lamp), rearW = inRig(so.rear), flankW = inRig(so.flank);
  // modes
  if (mode === 'cafe') {
    const aw = awning(so.flank.len, C); aw.position.copy(so.flank.p); if (so.flank.round) aw.position.y -= 0.2; aw.rotation.copy(so.flank.win ? new THREE.Euler() : aw.rotation);
    const awW = new THREE.Group(); awW.add(aw); awW.position.copy(flankW); rig.add(awW); aw.position.set(0, 0, 0);
    rig.add(tick(stringLights(lampW.clone().add(V3(0, 0.1, 0)), rearW.clone().add(V3(0, 0.9, 0)))));
    const sg = signBoard(); sg.position.set(flankW.x - 1.8, ground, box.max.z - 0.2); sg.rotation.y = -0.6; rig.add(sg);
    [[-2.6, 0.6], [-2.9, -0.9], [-2.3, -2.0]].forEach(([x, z], i) => { const s2 = stool(0.5 + i * 0.05, [0xff9f6b, 0x6fa8ff, 0x8be36b][i]); s2.position.set(flankW.x + x + 1.2, ground, flankW.z + z); rig.add(s2); });
  }
  if (mode === 'battle') {
    const war = [flankW.clone().add(V3(-0.3, 0.6, 0)), lampW.clone(), rearW.clone().add(V3(0, 0.6, 0))].map(p => { const h = halo(0xff3355, 2.2, 0.5); h.position.copy(p); rig.add(h); return h; });
    ticks.push(t => war.forEach((h, i) => h.material.opacity = 0.25 + 0.35 * Math.max(0, Math.sin(t * 6 + i * 2))));
    const sh = new THREE.Group(); sh.position.copy(so.flank.p); so.flank.o.add(sh);
    for (let k = 0; k < 4; k++) sh.add(polyline([[-0.06, -0.25 + k * 0.17, -so.flank.len / 2], [-0.06, -0.25 + k * 0.17, so.flank.len / 2]], 0xff6f91));
    if (so.flank.win) so.flank.win.visible = false;
    const ring = new THREE.Group(); ring.position.set(0, ground + 0.03, box.max.z + 5); rig.add(ring);
    ring.add(polyline(circlePts(1.2, 24), 0xff3355, { loop: true }), polyline(circlePts(0.5, 12), 0xff3355, { loop: true }));
    for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; ring.add(polyline([[Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], [Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5]], 0xff3355)); }
    ticks.push(t => { ring.rotation.y = t * 0.8; ring.scale.setScalar(1 + Math.sin(t * 4) * 0.06); });
    rig.rotation.x = 0.05;
  }
  if (mode === 'camp') {
    const R = Math.max(size.x, size.z) * 0.5 + 1.6;
    const pal = palisade(R); pal.position.set(ctr.x, ground, ctr.z); rig.add(pal);
    [0.3, 2.4, 4.4].forEach(a => { const lp = lanternPost(); lp.position.set(ctr.x + Math.cos(a) * (R + 0.6), ground, ctr.z + Math.sin(a) * (R + 0.6)); lp.rotation.y = -a; rig.add(lp); });
    const dome = wire(new THREE.IcosahedronGeometry(R - 0.3, 1), 0x8be36b, null, { lo: 0.22 }); dome.position.set(ctr.x, ground, ctr.z); dome.scale.y = 0.75; rig.add(dome);
    const dh = halo(0x8be36b, R * 1.6, 0.12); dh.position.set(ctr.x, ground + 1, ctr.z); rig.add(dh);
    ticks.push(t => { dome.userData.lines.material.opacity = 0.14 + 0.1 * Math.sin(t * 1.5); dh.material.opacity = 0.08 + 0.06 * Math.sin(t * 1.5); });
  }
  if (mode === 'cocoon') {
    const cc = new THREE.Group(); cc.position.copy(ctr); rig.add(cc);
    const rx = size.x * 0.62 + 0.3, ry = size.y * 0.62 + 0.3, rz = size.z * 0.6 + 0.3;
    const shell = wire(new THREE.SphereGeometry(1, 10, 7).scale(rx, ry, rz), 0xe8f6ff, 0x0a1418, { fo: 0.55, lo: 0.55 }); cc.add(shell);
    const sp = []; for (let k = 0; k <= 90; k++) { const u = k / 90, a = u * TAU * 7, z = (u * 2 - 1) * rz * 0.95, f = Math.sqrt(1 - (z / rz) ** 2); sp.push([Math.cos(a) * rx * f * 1.03, Math.sin(a) * ry * f * 1.03, z]); }
    cc.add(polyline(sp, 0xe8f6ff, { o: 0.6 }));
    cc.add(polyline([[0, ry, 0], [0, ry + 2.2, 0.3]], 0xe8f6ff, { o: 0.8 }), polyline([[-2.5, ry + 2.4, 0.6], [2.8, ry + 2.1, 0]], 0x8a7a60));
    const core = halo(0xffd27a, Math.max(rx, ry) * 2.2, 0.35); cc.add(core);
    ticks.push(t => { core.material.opacity = 0.2 + 0.18 * Math.sin(t * 1.2); cc.rotation.z = Math.sin(t * 0.7) * 0.04; });
    rig.position.y = ground * 0 + 1.2; // hangs off the ground
  }
  // critters
  const has = k => cfg.critters.includes(k);
  if (has('moss')) so.roof.slice(cfg.stations).concat(so.roof.length <= cfg.stations ? [so.roof[so.roof.length - 1]] : []).forEach((r, i) => mount(r, tick(makeBrewMoss(3 + i * 5))));
  if (has('moth')) { const m = makeLanternMoth(); m.scale.setScalar(0.8); rig.add(m); tick(m, t => { m.userData.tick(t); const a = t * 1.1; m.position.set(lampW.x + Math.cos(a) * 1.3, lampW.y + 0.4 + Math.sin(t * 2.3) * 0.25, lampW.z + Math.sin(a) * 1.3); m.rotation.y = -a; }); }
  if (has('canary')) { const c = makeCanaryFly(); c.scale.setScalar(0.9); const p = inRig(so.front); c.position.set(p.x + 0.35, lampW.y - 0.1, (p.z + lampW.z) / 2); rig.add(c); tick(c, t => c.userData.tick(t, mode === 'battle' ? 1 : 0)); }
  if (has('kite')) { const k = makeKiteSpider(); const top = V3(rearW.x + 0.4, box.max.y + 3.2, rearW.z - 1.6); k.position.copy(top); rig.add(k); rig.add(polyline([rearW.toArray(), top.toArray()], 0xe8f6ff, { o: 0.45 })); tick(k, t => { k.userData.tick(t); k.position.x = top.x + Math.sin(t * 0.6) * 0.5; }); }
  if (has('barricade')) {
    const spots = mode === 'camp' ? [0.5, 1.6, 2.7, 3.8, 4.9].map(a => { const R = Math.max(size.x, size.z) * 0.5 + 0.7; return [ctr.x + Math.cos(a) * R, ctr.z + Math.sin(a) * R, -a + Math.PI / 2]; })
      : [[box.max.x + 0.9, ctr.z + 1.2, 0], [box.max.x + 0.9, ctr.z - 1.2, 0]];
    spots.forEach(([x, z, a]) => { const b = makeBarricadeSnail(); b.position.set(x, ground, z); b.rotation.y = a; rig.add(b); });
  }
  if (has('spittle')) { const sb = makeSpittlebug(); sb.scale.setScalar(0.75); const w = new THREE.Group(); w.add(sb); mount(so.rear, w, false); w.position.y += 0.1; w.position.add(so.rear.n.clone().multiplyScalar(0.35)); tick(sb); }
  // rig scale = life stage
  root.scale.setScalar(S.scale);
  let lastPh = 0;
  const update = (t, dt = 0, { walk = true } = {}) => {
    const moving = walk && mode === 'walk' ? 1 : 0; lastPh += dt * 3 * moving;
    if (!curled || cfg.loco === 'native') loco.update(lastPh, moving, ground, spread);
    ch.update(t, lastPh, moving);
    const ctx = { moving };
    for (const f of ticks) f(t, ctx);
  };
  update(0, 0);
  return { g: root, rig, cfg, update, chassis: ch, launcher, sockets: so, colors: C };
}
