// The brew nook: brewing gets its own full view, a close-up of the cauldron with one small game per drink.
// The games' rules live in src/sim/brew.js; this draws them (extrapolated between ticks so the ladle and the
// dew level move smoothly) and turns taps on jars and moss bulbs into commands.
import * as THREE from 'three';
import { halo, wire, polyline, circlePts, makeBottle } from '../art/assets.js';
import { PAPER, paperMat } from '../art/paper.js';
import { makeGolem } from '../art/golems.js';
import { lerp, clamp, ease, TICK, gameOf } from '../sim/index.js';
import { inkStep, playerSpirit } from './world-view.js';

export const BREW_GAMES = [
  { verb: 'Stir', how: 'Tap Stir as the ladle passes the glowing arc. Three stirs.' },
  { verb: 'Pour', how: 'Hold to tip the dew leaf. Let go when the dew sits between the rings. Three pours.' },
  { verb: 'Pick', how: 'Tap each moss bulb on the rim while it glows brightest.' },
];
const NOOK_Y = 2.8, NOOK_R = 2.0, IDLE_C = 0xc49bff;
function levelAt(L) { const d = (1 - L) * NOOK_R * 0.86; return { y: NOOK_Y - d, r: Math.sqrt(NOOK_R ** 2 - d * d) * 0.96 }; }
function arcPts(r, y, a0, a1, n = 16) { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return p; }
function tint(o, c) { o.traverse(m => { if (m.isLine) m.material.color.setHex(c); }); }
// The games' targets (the stir arc, the pour rings, a ripe bulb) are drawn as glowing ribbons over
// everything (Moss, 2026-12-19: "make brewing game highlighted target elements brighter", then "reduce the highlights a bit"): thin wire lines in the
// drink's own colour vanished against a cauldron of that colour on the paper look, and the pot's walls hid them.
const HOT = 0xfff6d8;   // the white-hot core every target shares, so it reads on any brew colour
const glowMat = (color, op, over = true) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending,
  depthWrite: false, depthTest: !over, side: THREE.DoubleSide, fog: false });
// a flat ring (or a piece of one, from angle a0 for len) lying level, radius r, width w; drawn over the pot when `over`
function ribbon(r, w, color, op, { a0 = 0, len = Math.PI * 2, over = true } = {}) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - w / 2, r + w / 2, Math.max(6, Math.ceil(len / (Math.PI * 2) * 40)), 1, a0, len), glowMat(color, op, over));
  m.rotation.x = Math.PI / 2; m.renderOrder = 20; return m;   // RingGeometry's (cos a, sin a) -> (cos a, 0, sin a), the rim's own angles
}

export function makeNookView({ drinks, looks }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.3, 120);
  const g = new THREE.Group(); scene.add(g);
  // the room round the cauldron (the Bar's brew spot too, game/bar-ui.js)
  const room = new THREE.Group(); g.add(room);
  // floor planks and the curve of the shell behind
  const floor = new THREE.Mesh(new THREE.CircleGeometry(10, 24), PAPER.on ? paperMat({ color: 0x4b3f5c }) : new THREE.MeshBasicMaterial({ color: 0x07080b })); floor.rotation.x = -Math.PI / 2; floor.position.y = -0.02; room.add(floor);
  for (let x = -9; x <= 9; x += 1.3) { const zz = Math.sqrt(Math.max(0, 100 - x * x)); room.add(polyline([[x, 0, -zz], [x, 0, Math.min(zz, 5)]], 0x1b2026)); }
  for (const [y, k] of [[0, 1], [2.6, 0.93], [5.2, 0.75], [7.2, 0.5]]) room.add(polyline(arcPts(8.6 * k, y, Math.PI * 1.05, Math.PI * 1.95, 24), y ? 0x4a4438 : 0xd9c9a6));
  for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.05 + 0.9 * i / 8); room.add(polyline([[0, 0, 1], [0.93, 2.6, 1], [0.75, 5.2, 1], [0.5, 7.2, 1]].map(([k, y]) => [Math.cos(a) * 8.6 * k, y, Math.sin(a) * 8.6 * k]), 0x3a3530)); }
  // shelf with a big bottle of each drink (tap one to brew it)
  const shelf = wire(new THREE.BoxGeometry(6.4, 0.14, 0.9), 0x6f6656, 0x07060a); shelf.position.set(0, 3.4, -4.6); room.add(shelf);
  for (const x of [-2.9, 2.9]) room.add(polyline([[x, 3.33, -4.3], [x, 2.7, -4.9]], 0x6f6656));
  const jars = drinks.map((d, i) => {
    const j = new THREE.Group(); j.position.set(-1.9 + i * 1.9, 3.47, -4.6);
    const body = makeBottle(d.id); body.scale.setScalar(2.1); body.rotation.y = 0.5 - i * 0.5; j.add(body);
    const h = halo(d.color, 2.2, 0.35); h.position.y = 0.4; j.add(h);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.85, 6, 4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.5; hit.userData.jar = i; j.add(hit);
    room.add(j); return { g: j, h, hit };
  });
  // the cauldron on three legs over a little fire
  const pot = new THREE.Group(); g.add(pot);
  const bowl = wire(new THREE.SphereGeometry(NOOK_R, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), IDLE_C, 0x07050a); bowl.position.y = NOOK_Y; pot.add(bowl);
  const lip = wire(new THREE.TorusGeometry(NOOK_R + 0.06, 0.13, 3, 16), IDLE_C, 0x07050a); lip.rotation.x = Math.PI / 2; lip.position.y = NOOK_Y; pot.add(lip);
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + 0.5; pot.add(polyline([[Math.cos(a) * 1.55, 1.3, Math.sin(a) * 1.55], [Math.cos(a) * 1.95, 0, Math.sin(a) * 1.95], [Math.cos(a) * 2.25, 0, Math.sin(a) * 2.25]], IDLE_C)); }
  for (const a of [0.4, -0.5]) { const log = wire(new THREE.CylinderGeometry(0.16, 0.16, 1.9, 5), 0x8a6a48, 0x0a0705); log.rotation.set(0, a, Math.PI / 2); log.position.y = 0.16; g.add(log); }
  const flames = []; for (let k = 0; k < 5; k++) { const f = wire(new THREE.ConeGeometry(0.2, 0.62, 4), 0xff8a3d, 0xff6a1d, { fo: 0.5, add: true }); f.position.set((k - 2) * 0.26, 0.5, ((k * 37) % 5 - 2) * 0.12); g.add(f); flames.push(f); }
  const fireGlow = halo(0xff8a3d, 3.4, 0.5); fireGlow.position.y = 0.6; g.add(fireGlow);
  // the brew itself
  const liq = wire(new THREE.CircleGeometry(1, 14), IDLE_C, IDLE_C, { fo: 0.3, add: true }); liq.rotation.x = -Math.PI / 2; g.add(liq);
  const liqGlow = halo(IDLE_C, 5.5, 0.45); g.add(liqGlow);
  const bubbles = Array.from({ length: 10 }, () => { const b = polyline(circlePts(1, 10), IDLE_C, { loop: true, o: 1 }); b.visible = false; g.add(b); return { m: b, t: 9 }; });
  const steam = Array.from({ length: 6 }, (_, k) => { const s = halo(0xd9e6e6, 1.6, 0); g.add(s); return { m: s, t: k / 6 }; });
  // Ember: ladle + glowing arc
  const ladle = new THREE.Group(); g.add(ladle);
  ladle.add(polyline([[0, -0.1, 0], [0.28, 2.0, 0], [0.34, 2.5, 0]], 0xd9c9a6));
  const scoop = wire(new THREE.SphereGeometry(0.34, 6, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xd9c9a6, 0x07060a); scoop.position.y = -0.05; ladle.add(scoop);
  const arc = new THREE.Group(); g.add(arc); let arcKey = '';
  // Dew: leaf on a twig, drops, and the target band
  const leafPivot = new THREE.Group(); leafPivot.position.set(2.3, 5.0, 0.2); g.add(leafPivot);
  g.add(polyline([[4.8, 6.9, -0.6], [3.3, 5.6, 0], [2.3, 5.0, 0.2]], 0x8a6a48));
  const ls = new THREE.Shape(); ls.moveTo(0, 0); ls.quadraticCurveTo(-0.9, 0.75, -2.3, 0.05); ls.quadraticCurveTo(-0.9, -0.55, 0, 0);
  const leaf = wire(new THREE.ShapeGeometry(ls, 3), 0x5cc8ff, 0x061018); leaf.rotation.x = -Math.PI / 2 + 0.25; leafPivot.add(leaf);
  leafPivot.add(polyline([[0, 0, 0], [-2.2, 0.02, 0]], 0x5cc8ff));
  const leafTip = new THREE.Object3D(); leafTip.position.set(-2.25, 0, 0); leafPivot.add(leafTip);
  const drops = Array.from({ length: 18 }, () => { const d = wire(new THREE.OctahedronGeometry(0.09, 0), 0x9fe2ff, 0x5cc8ff, { fo: 0.6, add: true }); d.visible = false; g.add(d); return { m: d, v: 0, on: false }; });
  const band = new THREE.Group(); g.add(band);
  // the two rings the dew must settle between: white-hot cores in a blue glow, seen through the cauldron's wall
  const bandRing = () => { const r = new THREE.Group(), glow = ribbon(1, 0.18, 0x5cc8ff, 0.55); r.add(glow, ribbon(1, 0.06, HOT, 0.75)); r.userData.glow = glow; return r; };
  const bandLo = bandRing(), bandHi = bandRing();
  const bandFill = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), glowMat(0x5cc8ff, 0.16)); bandFill.renderOrder = 19;
  band.add(bandLo, bandHi, bandFill);
  // the dew's own surface, ringed over everything in a colour the blue can't swallow (Moss 2026-12-20: "I can't see the
  // liquid level well in the blue potion game"): gold while it's low, green between the rings, red once it's over
  const surf = new THREE.Group(), surfGlow = ribbon(1, 0.2, 0xffb040, 0.6), surfCore = ribbon(1, 0.07, 0xfff0c0, 0.95);
  for (const m of [surfGlow, surfCore]) { m.material.blending = THREE.NormalBlending; m.renderOrder = 22; }   // (added light would wash to white on the dew)
  surfCore.material.color.setHex(0x1a0f06); surfCore.material.opacity = 0.85;   // a dark line down its middle, so the edge reads sharp
  surf.add(surfGlow, surfCore); surf.visible = false; g.add(surf);
  const SURF = { lo: 0xffb040, in: 0x6dff8a, hi: 0xff5a5a };
  // Moss: bulbs that sprout on the rim
  const spores = Array.from({ length: 3 }, (_, k) => {
    const s = new THREE.Group(); s.visible = false; g.add(s);
    const stalk = polyline([[0, 0, 0], [0.05, 0.3, 0], [-0.04, 0.6, 0]], 0x8be36b); s.add(stalk);
    const bulb = wire(new THREE.IcosahedronGeometry(0.3, 0), 0x8be36b, 0x0a1a08); bulb.position.y = 0.75; s.add(bulb);
    const h = halo(0x8be36b, 1.8, 0.2); h.position.y = 0.75; s.add(h);
    // ripe: a white-hot heart in the bulb and a ring round its foot, over everything
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), glowMat(0xf2ffd8, 0)); core.renderOrder = 21; core.position.y = 0.75; s.add(core);
    const foot = ribbon(0.42, 0.12, 0xd8ffb8, 0); foot.position.y = 0.04; s.add(foot);
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.8, 6, 4), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.6; hit.userData.k = k; s.add(hit);
    return { g: s, bulb, h, hit, stalk, core, foot };
  });
  // the player spirit on a stool, and the Brewor at its kettle when it is brewing
  const stool = wire(new THREE.CylinderGeometry(0.55, 0.65, 1.0, 6), 0x6f6656, 0x07060a); stool.position.set(-3.3, 0.5, 0.9); room.add(stool);
  let ink = playerSpirit(looks, null, looks.player.nookScale); ink.g.position.set(-3.3, 1.0, 0.9); room.add(ink.g);
  // your own spirit's look (style code), swapped in when it changes
  function setLook(code) { if ((code ?? null) === ink.look) return; room.remove(ink.g); ink = playerSpirit(looks, code, looks.player.nookScale); ink.g.position.set(-3.3, 1.0, 0.9); room.add(ink.g); }
  const bot = makeGolem('brew'); bot.position.set(3.7, 0, 0.0); bot.scale.setScalar(1.3); room.add(bot);
  // the Brewor's own little pot on the hearth's edge (Moss, 2026-12-18: a person and the Brewor share the Brew station,
  // each with their own batch), so its batch bubbles beside yours instead of taking the cauldron
  const KET = { y: 0.95, r: 0.62 }, kettle = new THREE.Group(); kettle.position.set(3.35, 0, 1.45); room.add(kettle);
  const kBowl = wire(new THREE.SphereGeometry(KET.r, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), IDLE_C, 0x07050a); kBowl.position.y = KET.y; kettle.add(kBowl);
  const kLip = wire(new THREE.TorusGeometry(KET.r + 0.03, 0.06, 3, 12), IDLE_C, 0x07050a); kLip.rotation.x = Math.PI / 2; kLip.position.y = KET.y; kettle.add(kLip);
  for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3 + 0.3; kettle.add(polyline([[Math.cos(a) * 0.5, KET.y - 0.4, Math.sin(a) * 0.5], [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7]], IDLE_C)); }
  const kLiq = wire(new THREE.CircleGeometry(KET.r * 0.86, 10), IDLE_C, IDLE_C, { fo: 0.3, add: true }); kLiq.rotation.x = -Math.PI / 2; kLiq.position.y = KET.y - 0.12; kettle.add(kLiq);
  const kGlow = halo(IDLE_C, 2.2, 0); kGlow.position.y = KET.y + 0.2; kettle.add(kGlow);
  const kSpoon = polyline([[0, -0.12, 0], [0.12, 0.9, 0]], 0xd9c9a6); kettle.add(kSpoon);
  let kColor = -1;
  const fly = [];   // bottles flying to the rack when a batch is done
  const N = { color: IDLE_C, level: 0.55, flash: 0, bubT: 0, dropT: 0, camPos: new THREE.Vector3(0, 6.6, 10.2) };

  function nookColor(c) {
    if (N.color === c) return; N.color = c;
    for (const o of [liq.userData.lines, liq.userData.fill]) o.material.color.setHex(c);
    liqGlow.material.color.setHex(c); bubbles.forEach(b => b.m.material.color.setHex(c));
    tint(pot, c);
  }
  function setArc(b) {
    const key = b.zone + ':' + b.w; if (key === arcKey) return; arcKey = key; arc.clear();
    const [a0, a1] = [b.zone, b.zone + b.w], c = drinks[0].color, r = NOOK_R + 0.06;
    // a white-hot band on the rim inside a wide glow, with a bright cap at each end
    const glow = ribbon(r, 0.5, c, 0.45, { a0, len: b.w }), core = ribbon(r, 0.16, HOT, 0.8, { a0, len: b.w });
    glow.position.y = core.position.y = NOOK_Y + 0.18; arc.add(glow, core); arc.userData = { glow, core };
    for (const a of [a0, a1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), glowMat(HOT, 0.8)); cap.renderOrder = 21; cap.position.set(Math.cos(a) * r, NOOK_Y + 0.2, Math.sin(a) * r); arc.add(cap); }
    for (let k = 0; k <= 2; k++) { const a = a0 + (a1 - a0) * k / 2, h = halo(c, 1.6, 0.7); h.position.set(Math.cos(a) * r, NOOK_Y + 0.2, Math.sin(a) * r); arc.add(h); }
  }

  // b = player's brew game (S.cafe.brew, in the cauldron), bb = Brewor's batch (in its kettle); alpha = fraction of a tick since the last one
  function sync(S, picking, alpha, dt) {
    const b = S.cafe.brew, bb = S.cafe.botBrew, t = S.time + alpha * TICK, ahead = alpha * TICK;
    nookColor(b ? drinks[b.type].color : IDLE_C);   // the cauldron is yours; the Brewor's batch is in its kettle
    const dewLevel = b && gameOf(b) === 'pour' ? Math.min(1, b.level + (b.hold ? b.rate * ahead : 0)) : 0;
    const want = b && gameOf(b) === 'pour' ? dewLevel : b ? 0.62 : 0.5; N.level = lerp(N.level, want, ease(b && gameOf(b) === 'pour' ? 30 : 3, dt));
    const L = levelAt(N.level); liq.position.y = L.y; liq.scale.setScalar(L.r);
    N.flash = Math.max(0, N.flash - dt * 1.6);
    liqGlow.position.y = L.y + 0.3; liqGlow.material.opacity = 0.35 + 0.08 * Math.sin(t * 3) + N.flash * 0.5;
    // fire flicker, hotter while brewing
    const heat = b ? 1.25 : bb ? 1.05 : 0.9;
    flames.forEach((f, k) => { f.scale.set(1, heat * (0.75 + 0.35 * Math.sin(t * (9 + k) + k * 2)) + N.flash * 0.6, 1); });
    fireGlow.material.opacity = 0.35 + 0.15 * Math.sin(t * 11) + N.flash * 0.3;
    // bubbles + steam
    N.bubT -= dt; if (N.bubT <= 0) { N.bubT = b ? 0.09 : 0.25; const q = bubbles.find(o => o.t > 0.7); if (q) { q.t = 0; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * L.r * 0.8; q.m.position.set(Math.cos(a) * r, L.y + 0.02, Math.sin(a) * r); q.s = 0.12 + Math.random() * 0.22; } }
    for (const q of bubbles) { q.t += dt; q.m.visible = q.t < 0.7; if (q.m.visible) { q.m.scale.setScalar(q.s * (0.3 + q.t * 1.6)); q.m.position.y += dt * 0.25; q.m.material.opacity = 1 - q.t / 0.7; } }
    for (const s of steam) { s.t = (s.t + dt * 0.28) % 1; const k = s.t; s.m.position.set(Math.sin(k * 7 + s.t) * 0.4, L.y + 0.4 + k * 3.4, Math.cos(k * 5) * 0.3); s.m.scale.setScalar(1.2 + k * 2.4); s.m.material.opacity = 0.16 * Math.sin(k * Math.PI); }
    // jars glow when you can pick a drink
    jars.forEach((j, i) => { j.h.material.opacity = picking ? 0.45 + 0.2 * Math.sin(t * 4 + i * 2) : 0.15; j.g.position.y = 3.47 + (picking ? Math.abs(Math.sin(t * 3 + i * 1.3)) * 0.08 : 0); });
    // Ember: ladle circles the rim
    arc.visible = !!(b && gameOf(b) === 'stir');
    const la = b && gameOf(b) === 'stir' ? b.a + b.speed * ahead : 2.4, lr = b && gameOf(b) === 'stir' ? NOOK_R * 0.72 : NOOK_R * 0.62;
    if (b && gameOf(b) === 'stir') {   // the arc burns brighter and fatter while the ladle is in it: now!
      setArc(b); const off = ((la - b.zone) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2), now = off <= b.w, { glow, core } = arc.userData;
      glow.material.opacity = now ? 0.75 : 0.38 + 0.1 * Math.sin(t * 8); core.material.opacity = now ? 0.9 : 0.7;
      glow.position.y = core.position.y = NOOK_Y + (now ? 0.24 : 0.18);
      arc.children.forEach((c, k) => { if (c.isHalo || c.isSprite) c.material.opacity = now ? 0.85 : 0.55 + 0.15 * Math.sin(t * 8 + k); });
    }
    ladle.position.set(Math.cos(la) * lr, L.y, Math.sin(la) * lr); ladle.rotation.set(0, -la, b && gameOf(b) === 'stir' ? -0.35 : -0.55);
    // Dew: hold to pour
    band.visible = !!(b && gameOf(b) === 'pour');
    const pouring = b && gameOf(b) === 'pour' && b.hold;
    leafPivot.rotation.z = lerp(leafPivot.rotation.z, pouring ? -0.55 : 0.05 + Math.sin(t * 1.3) * 0.04, ease(10, dt));
    if (b && gameOf(b) === 'pour') {
      const lo = levelAt(b.band[0]), hi = levelAt(b.band[1]);
      bandLo.position.y = lo.y; bandLo.scale.set(lo.r, 1, lo.r); bandHi.position.y = hi.y; bandHi.scale.set(hi.r, 1, hi.r);
      bandFill.position.y = (lo.y + hi.y) / 2; bandFill.scale.set((lo.r + hi.r) / 2, hi.y - lo.y, (lo.r + hi.r) / 2);
      const inBand = dewLevel >= b.band[0] && dewLevel <= b.band[1];
      bandFill.material.opacity = inBand ? 0.3 + 0.1 * Math.sin(t * 16) : 0.15;
      for (const r of [bandLo, bandHi]) r.userData.glow.material.opacity = inBand ? 0.8 : 0.45 + 0.1 * Math.sin(t * 6);
      surf.position.y = L.y + 0.02; surf.scale.set(L.r, 1, L.r);
      surfGlow.material.color.setHex(inBand ? SURF.in : dewLevel > b.band[1] ? SURF.hi : SURF.lo);
      surfGlow.material.opacity = inBand ? 0.85 + 0.15 * Math.sin(t * 16) : 0.9;
    }
    surf.visible = band.visible;
    N.dropT -= dt;
    if (pouring && N.dropT <= 0) { N.dropT = 0.045; const d = drops.find(o => !o.on); if (d) { d.on = true; d.m.visible = true; leafTip.getWorldPosition(d.m.position); d.m.position.x += (Math.random() - 0.5) * 0.15; d.v = -1; } }
    for (const d of drops) if (d.on) { d.v -= 18 * dt; d.m.position.y += d.v * dt; if (d.m.position.y < L.y) { d.on = false; d.m.visible = false; } }
    // Moss: bulbs sprout, ripen, wilt
    spores.forEach((sp, k) => {
      const s = b && gameOf(b) === 'pick' ? b.spores[k] : null, bt = b ? b.t + ahead : 0;
      sp.g.visible = !!s && bt >= s.born && (s.res === null || s.rt < 0.5);
      if (!sp.g.visible) return;
      const age = bt - s.born, r = NOOK_R + 0.08;
      sp.g.position.set(Math.cos(s.a) * r, NOOK_Y + 0.12, Math.sin(s.a) * r);
      let sc = 1, col = 0x8be36b, glow = 0.2, droop = 0, hot = 0;
      if (s.res) { const rt = s.rt + ahead; sc = s.res === 'good' ? 1 + rt * 2 : 1 - rt * 1.6; glow = s.res === 'good' ? 0.9 * (1 - rt * 2) : 0; col = s.res === 'good' ? 0xeaffd8 : 0x3a4a30; sp.bulb.position.y = 0.75 + (s.res === 'good' ? rt * 3 : 0); }
      else if (age < s.grow) { sc = 0.25 + 0.6 * age / s.grow; col = 0x4f8a3c; glow = 0.12; sp.bulb.position.y = 0.75; }
      else if (age < s.grow + s.ripe) { const u = (age - s.grow) / s.ripe; sc = 1.05 + 0.12 * Math.sin(u * Math.PI * 4); col = 0xeaffd0; glow = 1; hot = 0.55 + 0.2 * Math.sin(t * 18); sp.bulb.position.y = 0.75; }
      else { const u = clamp((age - s.grow - s.ripe) / s.wilt, 0, 1); sc = 1 - u * 0.4; col = 0x4a5a38; glow = 0.08; droop = u * 1.1; }
      if (s.res === 'good') hot = glow;
      sp.bulb.scale.setScalar(Math.max(0.05, sc)); tint(sp.bulb, col); sp.h.material.opacity = glow; sp.g.rotation.set(0, -s.a, droop);
      sp.h.scale.setScalar(hot ? 2.2 + 0.3 * hot : 1.8); sp.h.position.y = sp.bulb.position.y;
      sp.core.material.opacity = hot; sp.core.position.y = sp.bulb.position.y; sp.core.scale.setScalar(Math.max(0.05, sc) * 0.8);
      sp.foot.material.opacity = s.res ? 0 : hot * 0.7; sp.foot.scale.setScalar(1 + 0.25 * hot);
    });
    // bottles fly to the shelf
    for (const f of [...fly]) {
      f.t += dt; if (f.t < 0) continue; const u = Math.min(1, f.t / 0.9), y0 = levelAt(0.6).y;
      f.m.position.set(lerp(0, f.to.x, u), lerp(y0, f.to.y, u) + Math.sin(u * Math.PI) * 3, lerp(0, f.to.z, u)); f.m.rotation.z = u * 6;
      if (u >= 1) { g.remove(f.m); fly.splice(fly.indexOf(f), 1); }
    }
    // the Brewor at its own pot: stirring while its batch is on, otherwise waiting by it
    const here = !!(bb || S.cafe.bots.brew); bot.visible = kettle.visible = here;
    if (here) { bot.rotation.y = bb ? 0.15 * Math.sin(t * 2.5) : -0.4; bot.userData.act(t, !!bb); }
    kLiq.visible = kSpoon.visible = !!bb; if (!bb) kGlow.material.opacity = 0;
    const kc = bb ? drinks[bb.type].color : IDLE_C;
    if (kc !== kColor) { kColor = kc; tint(kettle, kc); for (const o of [kLiq.userData.lines, kLiq.userData.fill]) o.material.color.setHex(kc); kGlow.material.color.setHex(kc); tint(kSpoon, 0xd9c9a6); }
    if (bb) {
      kGlow.material.opacity = 0.35 + 0.1 * Math.sin(t * 4);
      const ka = t * 2.2; kSpoon.position.set(Math.cos(ka) * 0.3, KET.y, Math.sin(ka) * 0.3); kSpoon.rotation.set(0, -ka, -0.35);
    }
    // the player spirit watches the pot
    ink.g.position.set(-3.3, 1.0, 0.9); inkStep(ink, -3.3, 0.9, dt, t, Math.atan2(3.3, -0.9), cam);
    // camera: a slow breathing drift, leaning toward the leaf while pouring
    const cx = b && gameOf(b) === 'pour' ? 0.6 : 0, cy = 6.6 + Math.sin(t * 0.4) * 0.15;
    N.camPos.lerp(new THREE.Vector3(cx + Math.sin(t * 0.25) * 0.4, cy, 10.2), ease(2, dt));
    cam.position.copy(N.camPos); cam.lookAt(cx * 0.5, 2.9, 0);
  }
  function onEvent(e, mine) {
    if (e.type === 'brewStep' && mine) { N.flash = e.good ? 1 : 0.35; if (e.good) { ink.e.act('flare'); ink.e.jump(0.5); } else ink.e.act('startle'); }
    if (e.type === 'brewed' && e.by !== 'brew') {
      for (let k = 0; k < e.kept; k++) {
        const m = makeBottle(drinks[e.i].id); m.scale.setScalar(1.2);
        m.add(halo(drinks[e.i].color, 1.2, 0.5)); m.position.set(0, levelAt(0.6).y, 0); g.add(m);
        fly.push({ m, t: -k * 0.18, to: new THREE.Vector3(-1.9 + e.i * 1.9 + (k - 1) * 0.45, 3.8, -4.4) });
      }
      ink.e.act('bow');
    }
  }
  // what a tap at normalised device coords hits: { jar: i } or { spore: k } or null
  const ray = new THREE.Raycaster();
  function pickAt(ndc, S) {
    ray.setFromCamera(ndc, cam);
    const b = S.cafe.brew;
    if (!b) { const h = ray.intersectObjects(jars.map(j => j.hit))[0]; return h ? { jar: h.object.userData.jar } : null; }
    if (b && gameOf(b) === 'pick') {
      const hits = ray.intersectObjects(spores.filter((s, k) => s.g.visible && b.spores[k].res === null).map(s => s.hit));
      if (hits[0]) return { spore: hits[0].object.userData.k };
    }
    return null;
  }
  return { scene, cam, sync, onEvent, pickAt, setLook };
}
