// The outside world, drawn from the sim state: terrain, creek, rocks, grass, decor, the beetle cafe and its
// cafe-mode dressing, patron spirits, thrown drinks and splashes. It never changes game rules; it only reads
// state (interpolated between ticks) and reacts to sim events with effects.
import * as THREE from 'three';
import { PAPER, HAZE, GL_PAPER, paperUniforms, PALETTE, glv } from '../art/paper.js';
import { U, GL_NOISE, halo, wire, polyline, circlePts, label, addRock, makeMushroom, makeLog, makeLantern,
  pushBlade, makeGrass, iconEdges, makeProjectile } from '../art/assets.js';
import { makeCafeBody } from '../art/cafe-beetle.js';
import { makeLarvaCafe } from '../art/larva.js';
import { makeInkSpirit, INK_DEFAULTS, EYE_DARK } from '../art/ink.js';
import { makeBeast, BEAST_DEFAULTS } from '../art/beast.js';
import { makeWaiter, WAITER_DEFAULTS } from '../art/waiter.js';
import { makeShots } from './waiter-play.js';
import { makeGolem } from '../art/golems.js';
import { makePatron } from '../art/patrons.js';
import { addPerchBody } from '../art/perches.js';
import { makeCargoPack } from '../art/cargo-pack.js';
import { makeBird, BIRD_DEFAULTS } from '../art/bird.js';
import { perchSpot } from '../sim/bird.js';
import { carryPoint } from '../sim/claw.js';
import { makeBatch } from '../art/batch.js';
import { addFern } from '../art/ferns.js';
import { lerp, clamp, ease, fwd, right, topSpeed, inPatch, makeRandom } from '../sim/index.js';
import * as CLIENT_FEATURES from './features/index.js';
import { decodeStyle, styleInk, STYLE_DEFAULT } from '../content/spirit-style.js';

// an ink spirit in a holder: g = world position (ground point), flame = scaled holder, e = the ink spirit
export function inkSpirit(color, scale, seed, over = {}) {
  const e = makeInkSpirit({ ...INK_DEFAULTS, ...over, color: color ?? INK_DEFAULTS.color, seed }), g = new THREE.Group(), flame = new THREE.Group();
  flame.scale.setScalar(scale); flame.add(e.root); g.add(flame);
  const mats = []; let eye = null;
  e.root.traverse(o => { if (o.material) mats.push(o.material); if (o.isMesh && o.geometry.type === 'IcosahedronGeometry') eye = o; });
  eye = e.eye ?? eye;   // paper: the eye is a dark spot in the spirit's own mesh, recoloured through e.eye
  return { g, flame, e, mats, eye, scale };
}
// a player's own spirit (their spirit-maker style code, or the starter look) over the game's player look tweaks
export function playerInk(looks, code) { return { ...looks.player.ink, ...styleInk(decodeStyle(code) || STYLE_DEFAULT), lod: 'hero' }; }   // hero: the family's spirits keep more detail when busy (art/ink-lod.js)
// the world point just over an ink spirit's flame (where a name tag goes); e: an ink spirit (makeInkSpirit)
export function overSpirit(e, out) { const B = e.body; out.set(0, (B.lift || 0) + B.bounds[3] * (B.s || 1) + 0.12, 0); return e.root.localToWorld(out); }
export function playerSpirit(looks, code, scale, over = {}) { const o = { ...playerInk(looks, code), ...over }; const m = inkSpirit(o.color, scale, o.seed, o); m.look = code ?? null; return m; }
// drive the ink body from the game's own movement: hand it this frame's velocity, keep its position at the holder
export function inkStep(m, x, z, dt, t, face, cam) {
  const B = m.e.body;
  const vx = dt > 0 && m.px !== undefined ? (x - m.px) / dt : 0, vz = dt > 0 && m.pz !== undefined ? (z - m.pz) / dt : 0; m.px = x; m.pz = z;
  const ks = 1 / m.flame.scale.x; B.pos.set(0, 0, 0); m.e.drive(vx * ks, vz * ks);
  if (Math.hypot(vx, vz) < 0.3 && face !== undefined) { const a = Math.atan2(Math.sin(face - B.heading), Math.cos(face - B.heading)); B.heading += a * Math.min(1, dt * 3); }
  m.e.tick(t, dt, cam);
}
function inkFade(m, op) { for (const mt of m.mats) { mt.transparent = true; mt.opacity = op; } }

// how far the cafe settles down while it is open, its legs tucked under it (Moss 2026-12-20: at the Bar "I still can't
// see the patrons, only the tip of their heads. We could have the whole beetle settle lower down"): the Bar's counter
// and its view from the window settle with it (game/bar-ui.js, main.js), so the patrons stand taller over the bar
export const SETTLE = 0.5;
export function makeWorldView(world, { drinks, white, feral, looks }) {
  const shotColor = i => (drinks[i] || white).color;   // coloured drinks, or the launcher's white brew
  const { hgt, sandW, creekBand, route } = world;
  const TOWN_Z = route.town.z, WATER_Y = world.WATER_Y, CZ = route.creek.z;
  const rnd = world.decorRandom, R = (a, b) => a + (b - a) * rnd();
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE.getHex(), 38, 125);

  // ---------------------------------------------------------------- terrain
  let terrainFill;
  // the ground can be cut away on one side of a line (x, z: its normal, w: where; the ground with dot(xz, n) < w is
  // not drawn): from the Bar's window, the ground under the settled counter, which would poke up through it on a slope
  const groundCut = { value: new THREE.Vector4(0, 0, -1e9, 0) }, grassGap = { value: new THREE.Vector4() };
  // the ground: 2-unit cells from z -35 to the end of the route, in strips CHUNK long so the ones out of view are
  // skipped (the route grew to 535 with the Fernwood, Moss 2026-12-19). Strips share their edge rows, so no seams.
  const Z0 = -35, CHUNK = 80, gx = 56, chunks = [];
  // strips of scenery past the fog (from the camera and from the cafe) are hidden each frame: the view reaches 400
  // but nothing shows past the fog's far end, and the longer route would draw everything along it
  const farParts = [], farCull = (o, z0, z1) => { farParts.push({ o, z0, z1 }); return o; };
  for (let za = Z0; za < route.length; za += CHUNK) {
    const zb = Math.min(route.length, za + CHUNK), gz = Math.round((zb - za) / 2);
    const geo = new THREE.PlaneGeometry(112, zb - za, gx, gz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, (za + zb) / 2);
    const p = geo.attributes.position, n = p.count, sand = new Float32Array(n), wet = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hgt(x, z)); sand[i] = sandW(x, z); wet[i] = creekBand(z); }
    geo.setAttribute('sand', new THREE.BufferAttribute(sand, 1)); geo.setAttribute('wet', new THREE.BufferAttribute(wet, 1));
    geo.computeBoundingSphere(); geo.boundingSphere.radius += 6;   // (a little slack: the rolling world bends the far ground down)
    chunks.push({ geo, gz });
  }
  {
    const V = `uniform float uBend; uniform vec4 uCut; attribute float sand; attribute float wet; varying vec3 vW; varying float vS, vWet, vD, vCut;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vCut = dot(w.xz, uCut.xy) - uCut.z; vS = sand; vWet = wet; vec4 mv = viewMatrix * w; vD = -mv.z; mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv; }`;
    const fillF = `uniform float time, fogNear, fogFar; varying vec3 vW; varying float vS, vWet, vD, vCut; ${GL_NOISE}
      void main(){ if (vCut < 0.0) discard; float m = moon(vW.xz, time);
        vec3 c = vec3(0.012,0.016,0.022) + m * vec3(0.03,0.045,0.06);
        c = mix(c, vec3(0.05,0.04,0.024) * (0.7 + m), vS * 0.85);
        gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear + 2.0, fogFar, vD)), 1.0); }`;
    const lineF = `uniform float time, fogNear, fogFar; varying vec3 vW; varying float vS, vWet, vD, vCut; ${GL_NOISE}
      void main(){ if (vCut < 0.0) discard; float m = moon(vW.xz, time);
        vec3 c = mix(vec3(0.05,0.075,0.1), vec3(0.5,0.62,0.7), m);
        c = mix(c, vec3(0.42,0.34,0.2) * (0.55 + m), vS);
        c = mix(c, vec3(0.1,0.22,0.35) * (0.6 + m), vWet * 0.8);
        gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear, fogFar, vD)), 1.0); }`;
    // paper: the floor is flat sheets (moss, sand, the creek's wet band), with moonlit patches as lighter paper and no grid
    const paperF = `uniform float time; varying vec3 vW; varying float vS, vWet, vD, vCut; ${GL_NOISE} ${GL_PAPER}
      void main(){ if (vCut < 0.0) discard; float m = step(0.5, moon(vW.xz, time));
        float pat = step(0.55, vnoise(vW.xz * 0.11)) * 0.5 + step(0.6, vnoise(vW.xz * 0.37 + 9.0)) * 0.5;
        vec3 c = mix(${glv(PALETTE.moss[0])}, ${glv(PALETTE.moss[1])}, pat);
        c = mix(c, ${glv(PALETTE.sand)}, step(0.5, vS));
        c = mix(c, ${glv(PALETTE.wet)}, step(0.5, vWet) * 0.8);
        c *= 0.86 + 0.24 * m;
        gl_FragColor = vec4(paperHaze(c * mix(uShade, vec3(1.0), 0.8), vD), 1.0); }`;
    const fillMat = PAPER.on ? new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: paperF, uniforms: { ...paperUniforms(), uCut: groundCut } })
      : new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: fillF, uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar, uCut: groundCut }, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    const lineMat = PAPER.on ? null : new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: lineF, uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar, uCut: groundCut } });
    terrainFill = new THREE.Group(); terrainFill.name = 'terrain'; scene.add(terrainFill);
    for (const { geo, gz } of chunks) {
      geo.computeBoundingBox(); const zr = [geo.boundingBox.min.z, geo.boundingBox.max.z];
      farCull(terrainFill.add(new THREE.Mesh(geo, fillMat)).children.at(-1), zr[0], zr[1]);
      if (!lineMat) continue;
      const idx = [];
      for (let iz = 0; iz <= gz; iz++) for (let ix = 0; ix <= gx; ix++) { const a = iz * (gx + 1) + ix; if (ix < gx) idx.push(a, a + 1); if (iz < gz) idx.push(a, a + gx + 1); }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', geo.attributes.position); lg.setAttribute('sand', geo.attributes.sand); lg.setAttribute('wet', geo.attributes.wet); lg.setIndex(idx);
      lg.boundingSphere = geo.boundingSphere; const ls = new THREE.LineSegments(lg, lineMat); scene.add(ls); farCull(ls, zr[0], zr[1]);
    }
  }
  // creek water + log bridge
  {
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(112, 16), new THREE.MeshBasicMaterial({ color: PAPER.on ? PALETTE.water : 0x03101b, transparent: true, opacity: 0.88, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(0, WATER_Y - 0.05, CZ); scene.add(fill);
    const pos = [], ph = [];
    for (let k = 0; k < 11; k++) { const z = CZ - 7.5 + k * 1.5; for (let i = 0; i < 56; i++) { const x0 = -56 + i * 2; pos.push(x0, WATER_Y, z, x0 + 2, WATER_Y, z); ph.push(k, k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
    scene.add(new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar },
      vertexShader: `attribute float ph; uniform float time, uBend; varying float vD; varying vec3 vW;
        void main(){ vec3 p = position; p.y += sin(p.x*0.35 + time*1.8 + ph*1.7) * 0.09; p.x += sin(time*0.6+ph)*0.6;
          vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; mv.y -= uBend * mv.z * mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float time, fogNear, fogFar; varying float vD; varying vec3 vW; ${GL_NOISE}
        void main(){ float m = moon(vW.xz, time); vec3 c = mix(vec3(0.08,0.2,0.32), vec3(0.45,0.75,0.95), m);
          gl_FragColor = vec4(mix(${PAPER.on ? 'vec3(0.106,0.165,0.333)' : 'vec3(0.0)'}, c, 1.0 - smoothstep(fogNear,fogFar,vD)), 1.0); }` })));
    const log = makeLog(); log.position.set(route.log.x, -0.6, route.log.z); scene.add(log);
  }
  // rocks (placed by the sim's world generator, so collisions match what you see), batched by stretches of the route:
  // one draw call per stretch instead of one per rock (they were ~40% of a frame's draw calls; perf 2026-12-19)
  {
    const chunks = new Map(), CHUNK = 40;
    for (const o of world.rocks) {
      const key = Math.floor(o.z / CHUNK) * 2 + (o.x < 0 ? 0 : 1);   // a stretch of the route, each side of the path on its own
      let c = chunks.get(key); if (!c) chunks.set(key, c = { B: makeBatch(), z0: Infinity, z1: -Infinity });
      addRock(c.B, o.r, o.x * 0.37 + o.z, { p: [o.x, hgt(o.x, o.z) + o.r * 0.2, o.z], r: [0, o.rot, 0] });
      c.z0 = Math.min(c.z0, o.z - o.r); c.z1 = Math.max(c.z1, o.z + o.r);
    }
    for (const c of chunks.values()) { const g = c.B.build(); g.name = 'rocks'; scene.add(g); farCull(g, c.z0, c.z1); }   // hidden past the fog, like the ground strips
  }
  // grass
  // (clumps by the same density as before the valley grew: 110 over the first 460 x 66; one mesh per CHUNK of route,
  // so the strips out of view are skipped)
  const F = world.FLOOR ?? 24;
  {
    const parts = new Map(), part = z => { const k = Math.floor((z - Z0) / CHUNK); if (!parts.has(k)) parts.set(k, { pos: [], aT: [], aP: [], aH: [], aB: [] }); return parts.get(k); };
    const solid = world.colliders, junk = { pos: [], aT: [], aP: [], aH: [], aB: [] }, thicket = (x, z) => (world.brambles || []).some(b => inPatch(b, x, z, 1));
    const blade = (A, x, z, height, w) => pushBlade(thicket(x, z) ? junk : A, x, hgt(x, z), z, height, w, rnd);   // none in the thickets (same draws either way)
    const clumps = Math.round(110 * (route.length + 20) / 460 * (F + 9) / 33);
    for (let c = 0; c < clumps; c++) {
      let cx, cz, tries = 0;
      do { cx = rnd() < 0.62 ? (rnd() < 0.5 ? -1 : 1) * R(F - 9, F + 9) : R(-(F + 2), F + 2); cz = R(-20, route.length - 5); tries++; }
      while (tries < 20 && (world.pathDist(cx, cz) < 6 || Math.abs(cz - CZ) < 8 || solid.some(o => Math.hypot(o.x - cx, o.z - cz) < o.r + 1)));
      const n = 4 + Math.floor(R(0, 9)), A = part(cz);
      for (let i = 0; i < n; i++) blade(A, cx + R(-2.6, 2.6), cz + R(-2.6, 2.6), R(4, 13), R(0.35, 0.7));
    }
    for (const [k, A] of parts) if (A.pos.length) { const m = makeGrass(A, grassGap); m.name = 'grass'; scene.add(m); farCull(m, Z0 + k * CHUNK - 4, Z0 + (k + 1) * CHUNK + 4); }
  }
  // fern beds (route.ferns, habitat 'fern'): a ring of tall arching ferns round each bed's middle, one batch a bed
  for (const [i, f] of (route.ferns || []).entries()) {
    const fr = makeRandom((route.worldSeed | 0) * 613 + i * 37 + 3), FR = (a, b) => a + (b - a) * fr(), FB = makeBatch();
    const n = Math.round(3 + f.r * 0.8);
    for (let k = 0; k < n; k++) {
      const a = k / n * Math.PI * 2 + FR(-0.3, 0.3), d = f.r * FR(0.35, 0.95), x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d;
      if (world.colliders.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 0.3)) continue;
      addFern(FB, { p: [x, hgt(x, z), z], r: [0, FR(0, 6.28), 0], s: FR(2, 3.2) }, FR(0, 1));   // (2 to 4 tall: ferns loom over a ladybug-sized cafe)
    }
    const g = FB.build(); g.name = 'ferns'; scene.add(g); farCull(g, f.z - f.r - 2, f.z + f.r + 2);
  }
  // mushrooms, town
  {
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, x = side * R(F - 6, F + 4), z = R(20, TOWN_Z - 12);
      if (Math.abs(z - CZ) < 10) continue;
      const m = makeMushroom(R(0.8, 1.6), [0x6fa8ff, 0x9ff5e6, 0xc49bff][i % 3]); m.position.set(x, hgt(x, z), z);
      if ((world.brambles || []).some(b => inPatch(b, x, z, 1))) { R(0, 6); continue; }   // not in a thicket (the same draws either way)
      m.rotation.y = R(0, 6); scene.add(m); farCull(m, z - 4, z + 4);
    }
    for (const [x, z] of route.town.houses) { const m = makeMushroom(R(2.4, 3.2), [0xff9f6b, 0xc49bff, 0x6fa8ff][Math.floor(R(0, 3))], true); m.position.set(x, hgt(x, z), z); m.lookAt(0, m.position.y, TOWN_Z + 18); scene.add(m); }
    for (let x = -24; x <= 24; x += 4) { const lan = makeLantern(); lan.position.set(x, hgt(x, TOWN_Z), TOWN_Z); scene.add(lan); }
    const string = []; for (let x = -24; x <= 24; x += 1) string.push([x, hgt(x, TOWN_Z) + 2.4 + Math.cos(x / 4 * Math.PI) * 0.25, TOWN_Z]);
    scene.add(polyline(string, 0x6a5a48));
    const sign = label(route.town.name, 0xffcf6b); sign.material.depthTest = true; sign.scale.multiplyScalar(2.6); sign.position.set(0, hgt(0, TOWN_Z) + 6, TOWN_Z + 2); scene.add(sign);
    // the town the road sets off from (route.home, Moss 2026-12-20: "Make the lobby into the first town"): its mushroom
    // houses round the start facing the cafe, lanterns by their doors and the town's name over the glade (its own
    // generator, so the rest of the forest is drawn as before)
    const HM = route.home, SZ = route.start.z;
    if (HM) {
      const hr = makeRandom((route.worldSeed | 0) * 389 + 11), HR = (a, b) => a + (b - a) * hr(), near = [];
      for (const [x, z] of HM.houses || []) {
        const m = makeMushroom(HR(2.4, 3.2), [0xff9f6b, 0xc49bff, 0x6fa8ff, 0x7fe0d0][Math.floor(HR(0, 4))], true); m.position.set(x, hgt(x, z), z); m.lookAt(route.start.x, m.position.y, SZ); scene.add(m); near.push(m);
        const a = Math.atan2(route.start.x - x, SZ - z), lx = x + Math.sin(a) * 3.6 + Math.cos(a) * 1.6, lz = z + Math.cos(a) * 3.6 - Math.sin(a) * 1.6;
        const lan = makeLantern(); lan.position.set(lx, hgt(lx, lz), lz); scene.add(lan); near.push(lan);
      }
      const hs = label(HM.name, 0xffcf6b); hs.material.depthTest = true; hs.scale.multiplyScalar(2.2); hs.position.set(route.start.x, hgt(route.start.x, SZ - 16) + 6.5, SZ - 16); scene.add(hs); near.push(hs);
      for (const o of near) farCull(o, -40, SZ + 30);
    }
  }
  // ---------------------------------------------------------------- high places (sim/perches.js): one batch
  if (world.perches?.length) { const PB = makeBatch(); for (const o of world.perches) addPerchBody(PB, o); const g = PB.build(); g.name = 'perches'; scene.add(g); }
  // ---------------------------------------------------------------- each feature's part of the view (game/features/)
  // Made here, once: features draw their own things and react to their own events (see game/features/index.js).
  const pops = [];   // a little flash where something happened (a plant picked, a seed back)
  const pop = (color, x, y, z, size = 0.6, op = 0.9) => { const h = halo(color, size, op); h.position.set(x, y, z); scene.add(h); pops.push({ h, t: 0 }); };
  const ING = world.content.ingredients || [];   // ingredient colours (a pack's load)
  const layers = [];   // filled once the avatar views below exist (features reach them through the ctx)

  // drifting motes
  const motes = (() => {
    const n = 260, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = R(-30, 30); p[i * 3 + 1] = R(0.5, 9); p[i * 3 + 2] = R(-30, 60); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fc8c8, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.55 }));
    pts.frustumCulled = false; scene.add(pts); return pts;
  })();

  // ---------------------------------------------------------------- the beetle + cafe mode dressing
  // the cafe's body for its life stage (content/evolutions.js STAGES body): the larva, or the Cozy beetle. A new body
  // (a new family, or a metamorphosis) swaps in at the next frame, with fresh riders.
  const BODIES = { larva: () => makeLarvaCafe(), beetle: () => makeCafeBody(looks.cafe.beetle) };
  let bodyKind = 'beetle', beetle = BODIES.beetle(); scene.add(beetle.g);
  function useBody(kind) {
    if (kind === bodyKind || !BODIES[kind]) return;
    const vis = beetle.g.visible; scene.remove(beetle.g);
    bodyKind = kind; beetle = BODIES[kind](); beetle.g.visible = vis; scene.add(beetle.g);
    riders.pilot = riders.gunner = riders.counter = null; servor = makeServor(); wasOpen = false;
  }
  // riders: a player working Steer becomes the beetle's head, one working Launch sits on top of the launcher
  // each rider wears the look of the player at that station (rebuilt when someone else takes it)
  const riders = { pilot: null, gunner: null };
  function riderFor(slot, code) {
    if (!beetle.seats?.[slot]) return null;
    const old = riders[slot]; if (old && (code === undefined || old.look === code)) return old;   // undefined: nobody there, keep the last look
    if (old) beetle.seats[slot].remove(old.g);
    const m = playerSpirit(looks, code, looks.cafe[slot + 'Scale'] ?? 0.45, { legs: false });
    m.g.visible = !!old?.g.visible; beetle.seats[slot].add(m.g); riders[slot] = { ...m, k: old?.k ?? 0 }; return riders[slot];
  }
  function stepRider(slot, on, dt, t, cam) {
    const r = riderFor(slot, on ? on.look ?? null : undefined); if (!r) return 0;
    r.k = lerp(r.k, on ? 1 : 0, ease(on ? 5 : 8, dt)); r.g.visible = r.k > 0.03;
    if (r.g.visible) { r.g.scale.setScalar(Math.max(0.01, r.k)); r.e.drive(0, 0); r.e.body.heading = 0; r.e.tick(t, dt, cam); }
    return r.k;
  }
  // the Servor golem minds the serving window when no player works the counter
  const makeServor = () => beetle.seats?.counter ? (() => { const g = makeGolem('serv'), h = new THREE.Group(); h.add(g); h.visible = false; h.position.y = -0.38; beetle.seats.counter.add(h); return { h, g, k: 0 }; })() : null;
  let servor = makeServor();
  function stepServor(on, dt, t) {
    if (!servor) return 0;
    servor.k = lerp(servor.k, on ? 1 : 0, ease(on ? 4 : 8, dt)); servor.h.visible = servor.k > 0.03;
    if (servor.h.visible) { servor.h.scale.setScalar(Math.max(0.01, servor.k) * looks.cafe.servorScale); servor.g.userData.act(t, true); }
    return servor.k;
  }
  const openG = new THREE.Group(); openG.visible = false; scene.add(openG);
  // (no awning of its own: the cafe's window bay has its own small striped one, art/cafe-beetle.js; Moss 2026-12-21: "just the small set")
  const openLamps = [0, 1].map(() => { const lp = new THREE.Group(); lp.add(polyline([[0, 0, 0], [0, 1.9, 0], [0.4, 2.05, 0]], 0x8a7a60));
    lp.add(wire(new THREE.OctahedronGeometry(0.2, 0).translate(0.4, 1.8, 0), 0xffd27a, 0xffa040, { fo: 0.5, add: true }));
    const h = halo(0xffd27a, 2.6, 0.5); h.position.set(0.4, 1.8, 0); lp.add(h); openG.add(lp); return lp; });
  const bulbs = Array.from({ length: 9 }, (_, k) => { const h = halo([0xff9f6b, 0x6fc8ff, 0x8be36b][k % 3], 0.9, 0.7); openG.add(h); return h; });
  const lightLine = polyline(Array.from({ length: 11 }, () => [0, 0, 0]), 0x6a5a48, { o: 1 }); openG.add(lightLine);
  const sign = new THREE.Group(); openG.add(sign);
  sign.add(polyline([[-0.5, 0, -0.3], [0, 1.4, 0], [0.5, 0, -0.3]], 0x8a7a60), polyline([[-0.5, 0, 0.3], [0, 1.4, 0], [0.5, 0, 0.3]], 0x8a7a60));
  const signLbl = label('Open', 0xffc070); signLbl.scale.multiplyScalar(0.55); signLbl.position.y = 1.05; sign.add(signLbl);
  const stools = drinks.map(d => { const st = wire(new THREE.CylinderGeometry(0.42, 0.3, 0.7, 6).translate(0, 0.35, 0), d.color, 0x07060a); openG.add(st); return st; });
  const openLane = polyline([[0, 0, 0], [0, 0, 0]], 0xffc070, { o: 0.5 }); openG.add(openLane);
  let openK = 0, wasOpen = false;
  function placeCafeDressing(B) {
    const r = right(B), f = fwd(B);
    const at = (along, out) => { const x = B.x + r.x * out + f.x * along, z = B.z + r.z * out + f.z * along; return [x, hgt(x, z), z]; };
    openLamps.forEach((lp, k) => { const [x, y, z] = at(k ? -3.2 : 3.2, 6.5); lp.position.set(x, y, z); lp.rotation.y = Math.atan2(r.z, -r.x); });
    const up = new THREE.Vector3(0, 2, 0), p0 = new THREE.Vector3(...at(3.2, 6.5)).add(up), p1 = new THREE.Vector3(...at(-3.2, 6.5)).add(up);
    const lp = lightLine.geometry.attributes.position;
    for (let k = 0; k <= 10; k++) { const u = k / 10, q = p0.clone().lerp(p1, u); q.y -= Math.sin(u * Math.PI) * 0.6; lp.setXYZ(k, q.x, q.y, q.z); if (k && k < 10) { bulbs[k - 1].position.copy(q); bulbs[k - 1].position.y -= 0.12; } }
    lp.needsUpdate = true;
    { const [x, y, z] = at(5.6, 5.4); sign.position.set(x, y, z); sign.rotation.y = B.h + 0.5; }   // (back from the bar, clear of the line: sim/line.js)
    stools.forEach((st, k) => { const [x, y, z] = at(-4.4 + k * 0.3, 3.8 + k * 1.3); st.position.set(x, y, z); });
    const a0 = at(0, 3.2), a1 = at(0, 12), pa = openLane.geometry.attributes.position;
    pa.setXYZ(0, a0[0], a0[1] + 0.15, a0[2]); pa.setXYZ(1, a1[0], a1[1] + 0.15, a1[2]); pa.needsUpdate = true;
  }
  function cafeVisuals(open, B, dt, time) {
    if (open && !wasOpen) { beetle.g.updateMatrixWorld(true); placeCafeDressing(B); }
    wasOpen = open;
    openK = lerp(openK, open ? 1 : 0, ease(open ? 3 : 6, dt));
    const k = openK; openG.visible = k > 0.02;
    if (!openG.visible) return;
    openLamps.forEach(lp => lp.scale.setScalar(Math.max(0.01, k)));
    bulbs.forEach((b, i) => { b.material.opacity = k * (0.45 + 0.3 * Math.sin(time * 3 + i * 1.7)); });
    lightLine.material.opacity = k;
    sign.scale.setScalar(Math.max(0.01, k)); stools.forEach(st => st.scale.setScalar(Math.max(0.01, k)));
    openLane.material.opacity = 0.5 * k;
  }

  // ---------------------------------------------------------------- spirits
  const P = looks.patrons, calm = Object.fromEntries(Object.keys(P.wild).map(k => [k, INK_DEFAULTS[k]]));
  const views = new Map();
  // patron kinds (content/patrons.js): the art rig walks inside a holder scaled to the patron size, placed each
  // frame where the sim says; the icon and sip line hang on their own holder at the spirit
  const ICON_Y = { strider: 2.6, hollow: 3.4, duskwing: 1.6, drifter: 1.7 };
  function patronView(s) {
    const k = (s.decor ? P.decorScale : 1) * P.scale, p = makePatron(s.kind, { seed: s.seed, color: drinks[s.want].color, ink: P.ink, heading: (s.seed * 2.39996) % 6.28 });
    const g = new THREE.Group(); g.scale.setScalar(k); g.add(p.root); scene.add(g);
    const h = new THREE.Group(); scene.add(h);
    const icon = new THREE.LineSegments(iconEdges, new THREE.LineBasicMaterial({ color: drinks[s.want].color })); icon.position.y = ICON_Y[s.kind] ?? 1.5; icon.scale.setScalar(0.7); icon.visible = false; h.add(icon);
    const sip = polyline([[0, 0, 0], [0, 1, 0]], drinks[s.want].color, { o: 0.8 }); sip.visible = false; sip.frustumCulled = false; scene.add(sip);
    const mats = new Set(); p.root.traverse(o => { if (o.material) mats.add(o.material); });
    return { patron: p, kind: s.kind, g, h, k, icon, sip, mats: [...mats], look: 'calm', want: s.want, hop: 0, scale: 1 };
  }
  function dropView(id, v) { scene.remove(v.g); scene.remove(v.sip); if (v.h) scene.remove(v.h); views.delete(id); }
  function spiritView(s) {
    let v = views.get(s.id);
    if (v && v.kind === s.kind) return v;
    if (v) dropView(s.id, v);   // a new run reuses ids for other kinds
    if (world.patrons[s.kind]) { v = patronView(s); views.set(s.id, v); return v; }
    const m = inkSpirit(drinks[s.want].color, (s.decor ? P.decorScale : 1) * P.scale, s.seed, P.ink);
    m.e.body.heading = (s.seed * 2.39996) % 6.28;
    const icon = new THREE.LineSegments(iconEdges, new THREE.LineBasicMaterial({ color: drinks[s.want].color })); icon.position.y = 1.5; icon.scale.setScalar(0.7); icon.visible = false; m.g.add(icon);
    const sip = polyline([[0, 0, 0], [0, 1, 0]], drinks[s.want].color, { o: 0.8 }); sip.visible = false; sip.frustumCulled = false; scene.add(sip);
    v = { ...m, kind: s.kind, icon, sip, look: 'calm' }; m.g.position.set(s.x, s.y, s.z); scene.add(m.g); views.set(s.id, v); return v;
  }
  function setLook(v, s) {
    if (v.patron) {   // patrons: mood from the state, colour from the drink it wants now (it changes between servings)
      if (v.want !== s.want) { v.want = s.want; v.patron.setColor(drinks[s.want].color); v.icon.material.color.setHex(drinks[s.want].color); v.sip.material.color.setHex(drinks[s.want].color); }
      const mood = s.state === 'feral' ? 'feral' : s.state === 'content' || s.state === 'decor' ? 'content' : 'crave';
      if (mood !== v.look) { v.look = mood; v.patron.setMood(mood); }
      return;
    }
    const look = s.state === 'feral' ? 'feral' : 'calm'; if (look === v.look) return; v.look = look;
    v.e.set({ color: look === 'feral' ? feral : drinks[s.want].color, ...(look === 'feral' ? P.wild : calm) });
    if (v.eye) v.eye.material.color.setHex(look === 'feral' ? 0xff3355 : PAPER.on ? EYE_DARK : 0xffffff);
  }

  // ---------------------------------------------------------------- avatars: players out through the Exit hatch
  // drawn between the last two sim ticks; the player's own spirit rides as the Beast's head, or as the Waiter's
  let mine = null;   // whose screen this is (a player's id)
  const avViews = new Map(), AVK = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'yawRate', 'accel'];
  const AVB = world.content.balance.avatar;
  // the player's own spirit rides as the avatar's head (its legs, eye and mounting stay the avatar's)
  const headInk = (code, base) => { const { legs, ...o } = playerInk(looks, code); return { ...base, ...o }; };
  function makeAvatarArt(kind, code, own = false) {
    const cfg = world.content.avatars[kind];
    if (kind === 'overseer') {   // the Bird (art/bird.js): your own in full, everyone else's the light one
      const art = makeBird({ spirit: headInk(code, BIRD_DEFAULTS.spirit) }, cfg, { lite: !own }); scene.add(art.root);
      return { kind, art, remove() { scene.remove(art.root); art.dispose(); } };
    }
    if (kind === 'waiter') {   // the Waiter at the viewer's size: about a head taller than a patron
      // the Waiter walks on the spirit's own legs (or floats with it): only its head is the avatar's to mount
      const art = makeWaiter({ ...WAITER_DEFAULTS, ...looks.waiter, spirit: { ...headInk(code, WAITER_DEFAULTS.spirit), legs: playerInk(looks, code).legs } }, cfg), shots = makeShots();
      scene.add(art.root, art.fairy, shots.root);
      return { kind, art, shots, remove() { scene.remove(art.root, art.fairy, shots.root); art.dispose?.(); shots.dispose(); } };
    }
    // its legs reach for the surface it is on: the ground, or the top of a perch it has scrambled up (sim/perches.js)
    const at = { y: 0 }, groundAt = world.surfaceAt ? (x, z) => world.surfaceAt(x, z, at.y + 0.05) : world.hgt;
    const art = makeBeast({ ...BEAST_DEFAULTS, ...looks.beast, spirit: headInk(code, BEAST_DEFAULTS.spirit) }, cfg, { groundAt }); scene.add(art.root);   // Moss's Beast defaults, at the game's size (LOOKS.beast)
    const pack = makeCargoPack(BEAST_DEFAULTS.height * (looks.beast?.scale ?? 1), world.content.balance.forage?.pack ?? 4); art.root.add(pack.root);   // its cargo pack (sim/forage.js)
    return { kind, art, pack, at, remove() { scene.remove(art.root); art.dispose?.(); pack.dispose(); } };
  }
  // where a spirit the Waiter watches or holds is drawn: its middle, up in the air for a flying duskwing
  const spiritAt = (S, I, id, out) => {
    for (const l of layers) { const r = l.spiritAt?.(S, I, id, out); if (r !== undefined) return r; }   // a feature's own target (e.g. a shadow spirit)
    const s = id == null ? null : S.spirits.find(o => o.id === id); if (!s) return null;
    const p = I ? I.pos('s', s) : s, up = s.kind === 'duskwing' ? (s.alt || 0) * (world.patrons.duskwing?.move?.altitude ?? 0) : 0;
    return out.set(p.x, p.y + AVB.targetH + up, p.z);
  };
  const softV = new THREE.Vector3(), lockV = new THREE.Vector3(), arrowsView = [], bombsView = [], dropsView = [];
  function avatarViews(S, I, dt, t, cam) {
    const alpha = I?.alpha ?? 1;
    for (const p of Object.values(S.players)) {
      let v = avViews.get(p.id);
      if (v && (p.mode !== 'exit' || !p.av || p.av.kind !== v.kind || v.look !== (p.look ?? null))) { v.remove(); avViews.delete(p.id); v = null; }
      if (p.mode !== 'exit' || !p.av) continue;
      if (!v) { v = { ...makeAvatarArt(p.av.kind, p.look, p.id === mine), look: p.look ?? null, prev: structuredClone(p.av), cur: structuredClone(p.av), tick: p._tick ?? S.tick, view: {}, events: [] }; avViews.set(p.id, v); }
      const tk = p._tick ?? S.tick;   // online, our own predicted player steps on its own clock (predict.js)
      if (v.tick !== tk) { v.prev = v.cur; v.cur = structuredClone(p.av); v.tick = tk;
        if (v.kind === 'beast') { if (!v.prev.ground && v.cur.ground) v.events.push({ type: 'land', impact: -v.prev.vy }); if (v.prev.ground && !v.cur.ground && v.cur.vy > 0) v.events.push({ type: 'jump', power: Math.min(1, v.cur.speed / topSpeed(world.content.avatars[v.cur.kind])) });
          else if ((v.cur.airJumps || 0) > (v.prev.airJumps || 0)) v.events.push({ type: 'jump', n: v.cur.airJumps, power: Math.min(1, v.cur.speed / topSpeed(world.content.avatars[v.cur.kind])) }); } }   // (an air jump: Spring paws)
      const a = clamp(p._alpha ?? alpha, 0, 1), P = v.prev, C = v.cur, w = v.view;
      if (v.kind === 'waiter') Object.assign(w, C);
      for (const k of AVK) w[k] = P[k] + (C[k] - P[k]) * a;
      if (C.lift) { const b = avViews.get(C.lift.by); if (b?.kind === 'overseer') carryPoint(world, b.view, world.content.balance.claw, w); }   // in the Bird's claws (sim/claw.js): where the Bird is drawn, not a tick behind it
      w.heading = P.heading + Math.atan2(Math.sin(C.heading - P.heading), Math.cos(C.heading - P.heading)) * a; w.ground = C.ground; w.gait = C.gait;
      if (v.kind === 'waiter') {
        const soft = C.lock == null ? spiritAt(S, I, C.soft, softV) : null, lock = spiritAt(S, I, C.lock, lockV);
        v.art.setPack?.((p.pack || []).map(g => ING[g]?.color ?? 0xffffff)); v.art.update(w, dt, t, cam, v.events, { soft, lock, groundAt: world.hgt });
        // arrows between ticks too
        const before = new Map(P.arrows.map(r => [r.id, r])); arrowsView.length = 0;
        for (const r of C.arrows) { const q = before.get(r.id); arrowsView.push(q && !r.stuck ? { ...r, x: q.x + (r.x - q.x) * a, y: q.y + (r.y - q.y) * a, z: q.z + (r.z - q.z) * a } : r); }
        const beforeB = new Map((P.bombs || []).map(r => [r.id, r])); bombsView.length = 0;
        for (const r of C.bombs || []) { const q = beforeB.get(r.id); bombsView.push(q ? { ...r, x: q.x + (r.x - q.x) * a, y: q.y + (r.y - q.y) * a, z: q.z + (r.z - q.z) * a } : r); }
        const beforeD = new Map((P.drops || []).map(r => [r.id, r])); dropsView.length = 0;
        for (const r of C.drops || []) { const q = beforeD.get(r.id); dropsView.push(q ? { ...r, x: q.x + (r.x - q.x) * a, y: q.y + (r.y - q.y) * a, z: q.z + (r.z - q.z) * a } : r); }
        v.shots.sync(arrowsView, dt, bombsView, dropsView);
      } else if (v.kind === 'overseer') {
        for (const k of ['twirl', 'perch', 'claw', 'carry', 'daze', 'trap']) w[k] = C[k];
        if (C.perch > 1) { const at = perchSpot({ beetle: { ...I.beetle, y: I.beetle.y - SETTLE * openK }, prog: S.prog }, world); w.x = at.x; w.y = at.y; w.z = at.z; w.heading = at.h; w.speed = w.vx = w.vy = w.vz = w.yawRate = 0; }   // sitting on its post, it moves with the cafe as drawn
        v.art.update(w, dt, t, cam, hgt(w.x, w.z));
      }
      else {
        // the Beast's tail swing and camouflage (sim/beast.js): the ball's angle and growth between ticks too
        const pt = P.tail, ct = C.tail; w.camo = C.camo || 0; w.ride = C.ride || null; w.pounce = C.pounce || null;   // (curled up in its rolling orb: sim/orb.js; crouched or leaping in its pounce: sim/pounce.js)
        w.tail = ct ? { on: ct.on, g: (pt?.g ?? 0) + (ct.g - (pt?.g ?? 0)) * a, a: pt ? pt.a + Math.atan2(Math.sin(ct.a - pt.a), Math.cos(ct.a - pt.a)) * a : ct.a } : null;
        v.at.y = C.climb ? Math.min(w.y, C.climb.y0) : w.y; v.art.update(w, dt, t, cam, v.events); if (v.pack) { v.pack.set((p.pack || []).map(g => ING[g]?.color ?? 0xffffff)); v.pack.follow(v.art.anim); } }
      v.events.length = 0;
    }
  }
  const avatarView = pid => avViews.get(pid)?.view || null;
  // name tags: each player's spirit that shows out here (riding the beetle, or as an avatar's head) -> [{ pid, e }]
  const RIDES = { pilot: 'steer', gunner: 'launch', counter: 'counter' };
  function nameSpots(S, out = []) {
    for (const [slot, mode] of Object.entries(RIDES)) { const r = riders[slot], p = r?.g.visible && Object.values(S.players).find(q => q.mode === mode); if (p && r.k > 0.6) out.push({ pid: p.id, e: r.e }); }
    for (const [pid, v] of avViews) if (v.art.head) out.push({ pid, e: v.art.head });
    return out;
  }
  const avatarArt = pid => avViews.get(pid)?.art || null;
  const spiritPos = (S, I, id, out = new THREE.Vector3()) => spiritAt(S, I, id, out);

  // ---------------------------------------------------------------- drinks in flight, splashes, launcher aim
  const shots = new Map(), splashes = [];
  const reticle = new THREE.Group();
  reticle.add(polyline(circlePts(1.3, 32), 0xff6f91, { loop: true }), polyline([[-1.8, 0, 0], [-0.7, 0, 0]], 0xff6f91), polyline([[0.7, 0, 0], [1.8, 0, 0]], 0xff6f91),
    polyline([[0, 0, -1.8], [0, 0, -0.7]], 0xff6f91), polyline([[0, 0, 0.7], [0, 0, 1.8]], 0xff6f91));
  reticle.visible = false; scene.add(reticle);
  const rangeRing = polyline(circlePts(world.content.balance.launch.range, 96), 0xff6f91, { loop: true, o: 0.35 }); rangeRing.visible = false; scene.add(rangeRing);
  // the throw's path from the nozzle to the reticle: a dotted arc in the loaded drink's colour
  const ARC_N = 14, arcGeo = new THREE.BufferGeometry(); arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_N * 2 * 3), 3));
  const arc = new THREE.LineSegments(arcGeo, new THREE.LineBasicMaterial({ color: 0xff6f91, transparent: true, opacity: 0.8 })); arc.frustumCulled = false; arc.visible = false; scene.add(arc);
  const muzzleAt = new THREE.Vector3();

  // one patron's frame: place the rig where the sim has it, hand it the kind's extras, fade it out when it leaves
  // Patron detail (perf 2026-12-19): a patron's body is rebuilt on the CPU each time it ticks, which was ~1.3 ms a frame
  // for a dozen patrons. Near ones rebuild 30 times a second ("on twos", like the spirits' own stop-motion), farther
  // ones less often and off-screen ones a few times a second. Between rebuilds the built body slides along to where the
  // sim has it, so it never lags behind. ?nolod rebuilds every patron every frame. Numbers: looks.patrons.lod overrides.
  const PL = { near: 20, mid: 45, hz: [30, 15, 8], off: 4, ...looks.patrons.lod };
  const PLOD_ON = typeof location === 'undefined' || !/[?&]nolod\b/.test(location.search);
  const PSTAT = { drawn: 0, rebuilt: 0, off: 0 }, _frus = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere(), _cp = new THREE.Vector3();
  function patronViewSetup(cam) {
    PSTAT.drawn = PSTAT.rebuilt = PSTAT.off = 0;
    if (!cam) return;
    cam.updateMatrixWorld(); _pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); _frus.setFromProjectionMatrix(_pm); _cp.setFromMatrixPosition(cam.matrixWorld);
  }
  function patronHz(p, cam) {
    if (!PLOD_ON || !cam) return 0;
    _sph.center.set(p.x, p.y + 1, p.z); _sph.radius = 4;   // roomy: the rolling world bends far things down into view
    if (!_frus.intersectsSphere(_sph)) return PL.off;
    const d = _cp.distanceTo(_sph.center); return d < PL.near ? PL.hz[0] : d < PL.mid ? PL.hz[1] : PL.hz[2];
  }
  function patronStep(v, s, p, B, dt, time, cam, live) {
    const K = world.patrons[s.kind].sim, near = Math.abs(p.z - B.z) < 95, fdt = dt;
    v.g.visible = v.h.visible = near; v.h.position.set(p.x, p.y, p.z);
    setLook(v, s);
    if (near) {
      v.acc = (v.acc || 0) + dt;
      if (s.kind === 'hopper') { const cyc = K.crouch + K.air; v.hop = (v.hop + dt) % cyc; const d = ((s.hop - v.hop) % cyc + cyc * 1.5) % cyc - cyc / 2; if (Math.abs(d) > 0.12) v.hop = s.hop; }   // our own hop clock, nudged back to the sim's when it drifts
      const hz = patronHz(p, cam); PSTAT.drawn++; if (hz === PL.off) PSTAT.off++;
      if (v.bx !== undefined && hz && v.acc < 1 / hz - 1e-4) { v.g.position.set(p.x - v.bx, p.y, p.z - v.bz); return finishPatron(v, s, p, B, fdt, time, live, near, K); }   // not its turn: slide the last body along
      const at = v.acc; v.acc = 0; PSTAT.rebuilt++;
      const vx = at > 0 && v.px !== undefined ? (p.x - v.px) / at : 0, vz = at > 0 && v.pz !== undefined ? (p.z - v.pz) / at : 0; v.px = p.x; v.pz = p.z;
      v.bx = p.x; v.bz = p.z; v.g.position.set(0, p.y, 0);
      dt = at;
      const o = { face: Math.atan2(B.x - p.x, B.z - p.z) };
      if (s.kind === 'hopper') {
        const moving = Math.hypot(s.wvx, s.wvz) > 0.05 || Math.hypot(vx, vz) > 0.2;
        o.hop = moving ? (v.hop < K.crouch ? -1 : (v.hop - K.crouch) / K.air) : undefined;
      }
      if (s.kind === 'pillbug') o.curl = s.curl > 0 || s.state === 'feral';
      if (s.kind === 'duskwing') { o.alt = s.alt; o.altitude = K.altitude / v.k; }
      v.patron.place(p.x / v.k, p.z / v.k, vx / v.k, vz / v.k, o);
      v.patron.tick(s.t, dt, cam);
    } else { v.g.position.set(0, p.y, 0); v.bx = undefined; v.acc = 0; }
    finishPatron(v, s, p, B, fdt, time, live, near, K);
  }
  function finishPatron(v, s, p, B, dt, time, live, near, K) {
    if (s.state === 'content' || s.state === 'leave') for (const mt of v.mats) { mt.transparent = true; mt.opacity = 1 - s.fade; }
    v.icon.rotation.y += dt * 2;
    if (s.kind === 'duskwing') v.icon.position.y = (ICON_Y.duskwing ?? 1.5) + s.alt * K.altitude;
    const blink = (s.state === 'wait' && s.patience < 7) || s.state === 'impatient';
    v.icon.visible = near && ['crave', 'wait', 'impatient'].includes(s.state) && (!blink || Math.sin(time * 14) > -0.2);
    v.sip.visible = s.state === 'impatient' && live;
    if (v.sip.visible) { const a = v.sip.geometry.attributes.position; a.setXYZ(0, p.x, p.y + 0.3, p.z); a.setXYZ(1, B.x, B.y + 2.2, B.z); a.needsUpdate = true; }
  }

  // where a patron spirit is drawn (a tower mists at it)
  const spiritPoint = (sid, out) => { const v = views.get(sid); if (!v) return null; const g = v.h || v.g; return out.set(g.position.x, g.position.y + 0.4, g.position.z); };
  const ctx = { scene, world, hgt, looks, near: 48, inkStep, pop, avatarView, avatarArt, spiritPoint, farCull, mine: () => mine, inkOf: code => playerInk(looks, code).color };
  for (const f of Object.values(CLIENT_FEATURES)) if (f.view) layers.push(f.view(ctx));

  // ---------------------------------------------------------------- per-frame sync
  // S = state, I = interpolation helper ({ beetle, pos(kind, obj) }), cam = outside camera
  function sync(S, I, dt, cam, { turretYaw, turretPitch, ammoColor, launching, me = null }) {
    mine = me;
    const B = I.beetle, time = S.time, live = S.phase === 'play';
    { const far = Math.max(scene.fog.far, 125) + 20, cz = cam ? cam.position.z : B.z;   // (125: the map inset's fog)
      for (const P of farParts) P.o.visible = Math.min(Math.abs(cz - clamp(cz, P.z0, P.z1)), Math.abs(B.z - clamp(B.z, P.z0, P.z1))) < far; }
    useBody(world.content.stages?.[S.prog?.stage]?.body || 'beetle');
    cafeVisuals(S.cafe.open, B, dt, time);
    beetle.g.position.set(B.x, B.y - SETTLE * openK, B.z); beetle.g.rotation.y = B.h; beetle.body.rotation.x = B.pitch;
    const cozy = !!beetle.setPilot, players = Object.values(S.players);
    beetle.updateLegs(B.phase, clamp(Math.abs(S.beetle.speed) / 2, 0, 1), 0, cozy ? openK : openK * 0.5);
    if (cozy) {
      // the launcher's swivel base follows the aim heading, the nozzle tips up for distance (Moss: synced to the player)
      beetle.aim(turretYaw ?? Math.sin(time * 0.4) * 0.4, turretPitch ?? 0.55 + Math.sin(time * 0.7) * 0.05);
      beetle.setEnergy(S.cafe.glow, S.cafe.max, world.content.balance.glow.max);
      beetle.setPilot(stepRider('pilot', players.find(p => p.mode === 'steer'), dt, time, cam));
      beetle.setGunner(stepRider('gunner', players.find(p => p.mode === 'launch'), dt, time, cam));
      const atCounter = players.find(p => p.mode === 'counter' || p.mode === 'bar');   // the counter worker shows in the window (Moss 2026-12-15)
      beetle.setCounter(Math.max(stepRider('counter', atCounter, dt, time, cam), stepServor(!atCounter && S.cafe.bots.serv, dt, time)));
      beetle.openHatch(players.some(p => p.mode === 'exit'));
      if (ammoColor !== undefined) beetle.setAmmo(ammoColor);
      beetle.tick(time, dt);
    } else beetle.turret.rotation.y = turretYaw ?? Math.sin(time * 0.4) * 0.4;
    rangeRing.visible = launching; if (launching) rangeRing.position.set(B.x, B.y + 0.3, B.z);
    avatarViews(S, I, dt, time, cam);
    for (const l of layers) l.sync?.(S, I, dt, time, cam);
    for (const q of [...pops]) { q.t += dt; q.h.scale.setScalar(0.6 + q.t * 2.5); q.h.position.y += dt * 0.8; q.h.material.opacity = 0.9 * (1 - q.t / 0.5); if (q.t > 0.5) { scene.remove(q.h); q.h.material.dispose(); pops.splice(pops.indexOf(q), 1); } }
    if (!launching) reticle.visible = arc.visible = false;
    // spirits
    patronViewSetup(cam);
    const seen = new Set();
    for (const s of S.spirits) {
      const v = spiritView(s), p = I.pos('s', s); seen.add(s.id);
      if (v.patron) { patronStep(v, s, p, B, dt, time, cam, live); continue; }
      v.g.position.set(p.x, p.y, p.z);
      setLook(v, s);
      const lifeK = s.state === 'feral' ? 1.1 : 0.8 + 0.2 * clamp(s.need / 100, 0, 1);  // shrink a little as they go hungry; ferals swell
      v.flame.scale.setScalar(v.scale * lifeK);
      if (Math.abs(p.z - B.z) < 90) inkStep(v, p.x, p.z, dt, s.t, Math.atan2(B.x - p.x, B.z - p.z), cam);
      if (s.state === 'content') inkFade(v, 1 - s.fade);
      v.icon.rotation.y += dt * 2;
      const blink = (s.state === 'wait' && s.patience < 7) || s.state === 'impatient';
      v.icon.visible = ['crave', 'wait', 'impatient'].includes(s.state) && (!blink || Math.sin(time * 14) > -0.2);
      v.sip.visible = s.state === 'impatient' && live;
      if (v.sip.visible) { const a = v.sip.geometry.attributes.position; a.setXYZ(0, p.x, p.y + 0.3, p.z); a.setXYZ(1, B.x, B.y + 2.2, B.z); a.needsUpdate = true; }
    }
    for (const [id, v] of views) if (!seen.has(id)) dropView(id, v);
    // drinks in flight
    const live2 = new Set();
    for (const p of S.projectiles) {
      let m = shots.get(p.id); if (!m) { m = makeProjectile(shotColor(p.i), (drinks[p.i] || white).id); scene.add(m); shots.set(p.id, m); }
      const q = I.pos('p', p); m.position.set(q.x, q.y, q.z); m.rotation.x += dt * 6; live2.add(p.id);
    }
    for (const [id, m] of shots) if (!live2.has(id)) { scene.remove(m); shots.delete(id); }
    for (const sp of [...splashes]) { sp.t += dt; sp.m.scale.setScalar(1 + sp.t * 7); sp.m.material.opacity = 1 - sp.t / 0.6; if (sp.t > 0.6) { scene.remove(sp.m); splashes.splice(splashes.indexOf(sp), 1); } }
    // motes follow the beetle
    const mp = motes.geometry.attributes.position;
    for (let i = 0; i < mp.count; i++) {
      let x = mp.getX(i) + Math.sin(time * 0.3 + i) * 0.01, y = mp.getY(i) + Math.sin(time * 0.5 + i * 1.7) * 0.005, z = mp.getZ(i);
      if (z < B.z - 30) z += 90; if (z > B.z + 60) z -= 90; mp.setXYZ(i, x, y, z);
    }
    mp.needsUpdate = true;
  }
  // how a patron's flame takes a bottle served to order at the Bar, by its stars (the unified design: four reactions a
  // child can read): a little sigh, a polite nod, a happy sway, a delighted hop
  const BAR_REACT = ['sigh', 'nod', 'sway', 'hop'];
  function react(v, r) {
    if (r === 'hop') { if (v.patron) v.patron.act('hop'); else { v.e.act('flare'); v.e.jump(1.1); } return; }
    (v.patron || v.e).act(r === 'nod' ? 'bow' : r);
  }
  // effects for sim events
  function onEvent(e) {
    if (e.type === 'av') {   // a Waiter's own moments (swings, shots, hits, jumps), for its art and the white bursts
      const a = avViews.get(e.pid);
      if (a?.kind === 'beast') { for (const l of layers) if (l.onEvent?.(e)) return; return; }   // the Beast's (its pounce: features/pounce.js)
      if (!a || a.kind !== 'waiter') return;
      a.events.push({ ...e, type: e.act }); if (e.act === 'hit') a.shots.burst(e.x, e.y, e.z, e.power, e.potion);
      if (e.act === 'boom') a.shots.boom(e.x, e.y, e.z, world.content.avatars.waiter.bomb?.splash ?? 1.6, e.potion);
      return;
    }
    for (const l of layers) if (l.onEvent?.(e)) return;
    const v = e.sid !== undefined ? views.get(e.sid) : null;
    if (e.type === 'whiteHit' && v) (v.patron || v.e).act('flare');
    if (e.type === 'splash') { const r = polyline(circlePts(1, 40), shotColor(e.i), { loop: true, o: 1 }); r.position.set(e.x, e.y + 0.2, e.z); scene.add(r); splashes.push({ m: r, t: 0 }); }
    else if (e.type === 'served' && v && e.how === 'bar' && !e.plain) react(v, BAR_REACT[e.stars] || 'nod');
    else if (e.type === 'served' && v) { if (v.patron) v.patron.act('flare'); else { v.e.act('flare'); v.e.jump(0.8); } }
    else if (e.type === 'feral' && v) (v.patron || v.e).act('startle');
    else if ((e.type === 'snatched' || e.type === 'refused') && v?.patron) v.patron.act('flare');
    else if (e.type === 'stomp' && v?.patron) v.patron.act('move');   // Old Hollow's stomp, with its shock rings
    else if (e.type === 'driftedOff' && v?.patron) v.patron.act('move');
  }
  // place the reticle at ground point p (clamped to the launcher's range) and draw the throw's arc to it;
  // opts.locked: p is a spirit the aim has snapped to (the reticle tightens), opts.color: the loaded drink
  function aimAt(p, B, range, { locked = false, color } = {}) {
    const dx = p.x - B.x, dz = p.z - B.z, d = Math.hypot(dx, dz);
    if (d > range) { p.x = B.x + dx / d * range; p.z = B.z + dz / d * range; }
    const gy = hgt(p.x, p.z);
    reticle.position.set(p.x, gy + 0.25, p.z); reticle.visible = true; reticle.scale.setScalar(locked ? 0.7 : 1);
    const m = beetle.launcher?.muzzle;
    if (m) {
      m.getWorldPosition(muzzleAt);
      const a = arcGeo.attributes.position.array, L = Math.hypot(p.x - muzzleAt.x, p.z - muzzleAt.z), up = Math.max(0.8, L * 0.16);
      const at = t => [muzzleAt.x + (p.x - muzzleAt.x) * t, muzzleAt.y + (gy + 0.3 - muzzleAt.y) * t + up * 4 * t * (1 - t), muzzleAt.z + (p.z - muzzleAt.z) * t];
      for (let i = 0; i < ARC_N; i++) { a.set(at(i / ARC_N), i * 6); a.set(at((i + 0.45) / ARC_N), i * 6 + 3); }
      arcGeo.attributes.position.needsUpdate = true; arc.visible = true;
      if (color !== undefined) arc.material.color.setHex(color);
    }
    return p;
  }
  // how far you see before everything fades into black: the scene fog plus the custom line shaders (U.fogNear/Far)
  const setFog = (near, far) => { scene.fog.near = near; scene.fog.far = far; U.fogNear.value = near; U.fogFar.value = far; };
  // cut the ground away on the cafe's side of a line `out` from its middle, toward the window (beetle-local: the ground
  // nearer than `out` is not drawn), or put it all back (out null). The tall grass between the window and the patrons goes
  // with it (makeGrass, gap): one clump there could hide half the line, and in the practice lobby it always did
  function cutGround(B, out) {
    const c = groundCut.value; if (out == null) { c.set(0, 0, -1e9, 0); grassGap.value.set(0, 0, 0, 0); return; }
    const rx = -Math.cos(B.h), rz = Math.sin(B.h); c.set(rx, rz, B.x * rx + B.z * rz + out, 1); grassGap.value.set(B.x, B.z, rx, rz);
  }
  return { scene, get beetle() { return beetle; }, terrainFill, cutGround, setFog, sync, onEvent, aimAt, avatarView, avatarArt, spiritPos, nameSpots, get openK() { return openK; }, patronStats: PSTAT };
}
