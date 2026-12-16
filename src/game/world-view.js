// The outside world, drawn from the sim state: terrain, creek, rocks, grass, decor, the beetle cafe and its
// cafe-mode dressing, patron spirits, thrown drinks and splashes. It never changes game rules; it only reads
// state (interpolated between ticks) and reacts to sim events with effects.
import * as THREE from 'three';
import { U, GL_NOISE, halo, wire, polyline, circlePts, label, makeRock, makeMushroom, makeLog, makeLantern,
  pushBlade, makeGrass, iconEdges, makeProjectile } from '../art/assets.js';
import { makeCafeBody } from '../art/cafe-beetle.js';
import { makeInkSpirit, INK_DEFAULTS } from '../art/ink.js';
import { makeBeast, BEAST_DEFAULTS } from '../art/beast.js';
import { makeWaiter, WAITER_DEFAULTS } from '../art/waiter.js';
import { makeShots } from './waiter-play.js';
import { makeGolem } from '../art/golems.js';
import { makePatron } from '../art/patrons.js';
import { addPlantBody, makeFruit } from '../art/plants.js';
import { addPerchBody } from '../art/perches.js';
import { addCacheBody, makeCacheBit } from '../art/caches.js';
import { addBrambleBody, makeBrambleHeart, makeShadowSpirit } from '../art/brambles.js';
import { makeCargoPack } from '../art/cargo-pack.js';
import { makeOverseer, OVERSEER_DEFAULTS } from '../art/overseer.js';
import { makeTower, makeMists } from '../art/towers.js';
import { makeBatch } from '../art/batch.js';
import { lerp, clamp, ease, fwd, right, topSpeed, ripe, grown, beamOn, inPatch, rayToWall, shadowAwake } from '../sim/index.js';
import { decodeStyle, styleInk, STYLE_DEFAULT } from '../content/spirit-style.js';

// an ink spirit in a holder: g = world position (ground point), flame = scaled holder, e = the ink spirit
export function inkSpirit(color, scale, seed, over = {}) {
  const e = makeInkSpirit({ ...INK_DEFAULTS, ...over, color: color ?? INK_DEFAULTS.color, seed }), g = new THREE.Group(), flame = new THREE.Group();
  flame.scale.setScalar(scale); flame.add(e.root); g.add(flame);
  const mats = []; let eye = null;
  e.root.traverse(o => { if (o.material) mats.push(o.material); if (o.isMesh && o.geometry.type === 'IcosahedronGeometry') eye = o; });
  return { g, flame, e, mats, eye, scale };
}
// a player's own spirit (their spirit-maker style code, or the starter look) over the game's player look tweaks
export function playerInk(looks, code) { return { ...looks.player.ink, ...styleInk(decodeStyle(code) || STYLE_DEFAULT) }; }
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

export function makeWorldView(world, { drinks, white, feral, looks }) {
  const shotColor = i => (drinks[i] || white).color;   // coloured drinks, or the launcher's white brew
  const { hgt, sandW, creekBand, route } = world;
  const TOWN_Z = route.town.z, WATER_Y = world.WATER_Y, CZ = route.creek.z;
  const rnd = world.decorRandom, R = (a, b) => a + (b - a) * rnd();
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x000000, 38, 125);

  // ---------------------------------------------------------------- terrain
  let terrainFill;
  {
    const gx = 56, gz = 240;
    const geo = new THREE.PlaneGeometry(112, 480, gx, gz); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 205);
    const p = geo.attributes.position, n = p.count, sand = new Float32Array(n), wet = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, hgt(x, z)); sand[i] = sandW(x, z); wet[i] = creekBand(z); }
    geo.setAttribute('sand', new THREE.BufferAttribute(sand, 1)); geo.setAttribute('wet', new THREE.BufferAttribute(wet, 1));
    const V = `attribute float sand; attribute float wet; varying vec3 vW; varying float vS, vWet, vD;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vS = sand; vWet = wet; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
    const fillF = `uniform float time, fogNear, fogFar; varying vec3 vW; varying float vS, vWet, vD; ${GL_NOISE}
      void main(){ float m = moon(vW.xz, time);
        vec3 c = vec3(0.012,0.016,0.022) + m * vec3(0.03,0.045,0.06);
        c = mix(c, vec3(0.05,0.04,0.024) * (0.7 + m), vS * 0.85);
        gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear + 2.0, fogFar, vD)), 1.0); }`;
    const lineF = `uniform float time, fogNear, fogFar; varying vec3 vW; varying float vS, vWet, vD; ${GL_NOISE}
      void main(){ float m = moon(vW.xz, time);
        vec3 c = mix(vec3(0.05,0.075,0.1), vec3(0.5,0.62,0.7), m);
        c = mix(c, vec3(0.42,0.34,0.2) * (0.55 + m), vS);
        c = mix(c, vec3(0.1,0.22,0.35) * (0.6 + m), vWet * 0.8);
        gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear, fogFar, vD)), 1.0); }`;
    terrainFill = new THREE.Mesh(geo, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: fillF, uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar }, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    scene.add(terrainFill);
    const idx = [];
    for (let iz = 0; iz <= gz; iz++) for (let ix = 0; ix <= gx; ix++) { const a = iz * (gx + 1) + ix; if (ix < gx) idx.push(a, a + 1); if (iz < gz) idx.push(a, a + gx + 1); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', p); lg.setAttribute('sand', geo.attributes.sand); lg.setAttribute('wet', geo.attributes.wet); lg.setIndex(idx);
    scene.add(new THREE.LineSegments(lg, new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: lineF, uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar } })));
  }
  // creek water + log bridge
  {
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(112, 16), new THREE.MeshBasicMaterial({ color: 0x03101b, transparent: true, opacity: 0.88, depthWrite: false }));
    fill.rotation.x = -Math.PI / 2; fill.position.set(0, WATER_Y - 0.05, CZ); scene.add(fill);
    const pos = [], ph = [];
    for (let k = 0; k < 11; k++) { const z = CZ - 7.5 + k * 1.5; for (let i = 0; i < 56; i++) { const x0 = -56 + i * 2; pos.push(x0, WATER_Y, z, x0 + 2, WATER_Y, z); ph.push(k, k); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ph', new THREE.Float32BufferAttribute(ph, 1));
    scene.add(new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { time: U.time, fogNear: U.fogNear, fogFar: U.fogFar },
      vertexShader: `attribute float ph; uniform float time; varying float vD; varying vec3 vW;
        void main(){ vec3 p = position; p.y += sin(p.x*0.35 + time*1.8 + ph*1.7) * 0.09; p.x += sin(time*0.6+ph)*0.6;
          vec4 w = modelMatrix * vec4(p,1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float time, fogNear, fogFar; varying float vD; varying vec3 vW; ${GL_NOISE}
        void main(){ float m = moon(vW.xz, time); vec3 c = mix(vec3(0.08,0.2,0.32), vec3(0.45,0.75,0.95), m);
          gl_FragColor = vec4(c * (1.0 - smoothstep(fogNear,fogFar,vD)), 1.0); }` })));
    const log = makeLog(); log.position.set(route.log.x, -0.6, route.log.z); scene.add(log);
  }
  // rocks (placed by the sim's world generator, so collisions match what you see)
  for (const o of world.rocks) { const m = makeRock(o.r, o.x * 0.37 + o.z); m.position.set(o.x, hgt(o.x, o.z) + o.r * 0.2, o.z); m.rotation.y = o.rot; scene.add(m); }
  // grass
  {
    const A = { pos: [], aT: [], aP: [], aH: [] }, solid = world.colliders;
    const junk = { pos: [], aT: [], aP: [], aH: [] }, thicket = (x, z) => (world.brambles || []).some(b => inPatch(b, x, z, 1));
    const blade = (x, z, height, w) => pushBlade(thicket(x, z) ? junk : A, x, hgt(x, z), z, height, w, rnd);   // none in the thickets (same draws either way)
    for (let c = 0; c < 110; c++) {
      let cx, cz, tries = 0;
      do { cx = rnd() < 0.62 ? (rnd() < 0.5 ? -1 : 1) * R(15, 33) : R(-26, 26); cz = R(-20, 440); tries++; }
      while (tries < 20 && (world.pathDist(cx, cz) < 6 || Math.abs(cz - CZ) < 8 || solid.some(o => Math.hypot(o.x - cx, o.z - cz) < o.r + 1)));
      const n = 4 + Math.floor(R(0, 9));
      for (let i = 0; i < n; i++) blade(cx + R(-2.6, 2.6), cz + R(-2.6, 2.6), R(4, 13), R(0.35, 0.7));
    }
    scene.add(makeGrass(A));
  }
  // mushrooms, town
  {
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1, x = side * R(18, 28), z = R(20, 390);
      if (Math.abs(z - CZ) < 10) continue;
      const m = makeMushroom(R(0.8, 1.6), [0x6fa8ff, 0x9ff5e6, 0xc49bff][i % 3]); m.position.set(x, hgt(x, z), z);
      if ((world.brambles || []).some(b => inPatch(b, x, z, 1))) { R(0, 6); continue; }   // not in a thicket (the same draws either way) m.rotation.y = R(0, 6); scene.add(m);
    }
    for (const [x, z] of route.town.houses) { const m = makeMushroom(R(2.4, 3.2), [0xff9f6b, 0xc49bff, 0x6fa8ff][Math.floor(R(0, 3))], true); m.position.set(x, hgt(x, z), z); m.lookAt(0, m.position.y, TOWN_Z + 18); scene.add(m); }
    for (let x = -24; x <= 24; x += 4) { const lan = makeLantern(); lan.position.set(x, hgt(x, TOWN_Z), TOWN_Z); scene.add(lan); }
    const string = []; for (let x = -24; x <= 24; x += 1) string.push([x, hgt(x, TOWN_Z) + 2.4 + Math.cos(x / 4 * Math.PI) * 0.25, TOWN_Z]);
    scene.add(polyline(string, 0x6a5a48));
    const sign = label(route.town.name, 0xffcf6b); sign.material.depthTest = true; sign.scale.multiplyScalar(2.6); sign.position.set(0, hgt(0, TOWN_Z) + 6, TOWN_Z + 2); scene.add(sign);
  }
  // ---------------------------------------------------------------- high places (sim/perches.js): one batch
  if (world.perches?.length) { const PB = makeBatch(); for (const o of world.perches) addPerchBody(PB, o); const g = PB.build(); g.name = 'perches'; scene.add(g); }
  // ---------------------------------------------------------------- bramble mazes (sim/brambles.js): one batch, a heart each
  const hearts = [], thickets = new THREE.Group(); thickets.name = 'brambles'; scene.add(thickets);
  if (world.brambles?.length) {
    // one batch per thicket (two draw calls each), shown only while the beetle is near it
    for (const b of world.brambles) { const BB = makeBatch(); addBrambleBody(BB, b, hgt); thickets.add(BB.build()); }
    for (const b of world.brambles) { const h = makeBrambleHeart(); h.root.position.set(b.heart.x, b.heart.y, b.heart.z); scene.add(h.root); hearts.push(h); }
  }
  // shadow spirits: made when they first rise, drawn only while up (and near the beetle)
  const shadowViews = new Map(), BK = world.content.balance.bramble;
  function bramblesSync(S, I, B, dt, time, cam) {
    if (!world.brambles?.length) return;
    if (!S.brambles) { world.brambles.forEach((b, i) => { hearts[i].root.visible = thickets.children[i].visible = Math.abs(b.z - B.z) < 95; }); return; }
    const seen = new Set();
    world.brambles.forEach((b, i) => {
      const P = S.brambles[i], near = Math.abs(b.z - B.z) < 95;
      hearts[i].root.visible = thickets.children[i].visible = near; if (near) hearts[i].set(P.heart <= 0, time, dt);
      for (const sh of P.shadows) {
        if (sh.st === 'hidden' || !near) continue;
        let v = shadowViews.get(sh.id);
        if (!v) { v = makeShadowSpirit(1 + ((-sh.id * 37) % 97), looks.patrons.scale * 1.2); scene.add(v.g, v.fan); v.k = 0; shadowViews.set(sh.id, v); }   // a touch bigger than a patron
        seen.add(sh.id);
        const q = I.pos('h', sh), K = sh.st === 'rise' ? clamp(sh.t / BK.rise, 0, 1) : sh.st === 'sink' ? 1 - clamp(sh.t / BK.sink, 0, 1) : 1;
        v.rise(K); v.set(sh.st); v.g.position.set(q.x, q.y, q.z);
        // its body faces where it looks (the sim's heading), smoothly
        v.e.body.heading += Math.atan2(Math.sin(sh.h - v.e.body.heading), Math.cos(sh.h - v.e.body.heading)) * Math.min(1, dt * 10);
        inkStep(v, q.x, q.z, dt, time + sh.id, undefined, cam);
        const up = shadowAwake(sh) && sh.st !== 'stun';
        v.fanAt(q.x, q.z, sh.h, BK.sight.half, a => rayToWall(b, q.x, q.z, Math.sin(a), Math.cos(a), BK.sight.range), hgt, up);
        if (sh.st === 'stun') v.flame.rotation.y += dt * 6; else v.flame.rotation.y = 0;
      }
    });
    for (const [id, v] of shadowViews) if (!seen.has(id)) { scene.remove(v.g, v.fan); v.dispose(); shadowViews.delete(id); }
  }

  // ---------------------------------------------------------------- ingredient plants (sim/forage.js)
  // stems and blades never change: one batch for the whole route. The fruit ripens, is picked and grows back: one
  // small object per plant, drawn only near the beetle.
  const ING = world.content.ingredients || [], fruits = [];
  {
    const PB = makeBatch();
    world.plants.forEach(p => addPlantBody(PB, ING[p.g].id, { p: [p.x, p.y, p.z], r: [0, p.rot, 0] }));
    const bodies = PB.build(); bodies.name = 'plantBodies'; scene.add(bodies);
    for (const p of world.plants) { const f = makeFruit(ING[p.g].id, ING[p.g].color); f.root.position.set(p.x, p.y, p.z); f.root.rotation.y = p.rot; f.root.visible = false; scene.add(f.root); fruits.push(f); }
  }
  // ---------------------------------------------------------------- the Waiter's energy (sim/caches.js)
  // shrub stems and leaves and the hive stalks never change: one batch. The glowing part of each is a small object,
  // drawn only near the beetle.
  const CB = world.content.balance.caches || {}, HANG = CB.hive?.hang ?? 2.5, cacheBits = [];
  if (world.caches?.length) {
    const PB = makeBatch(); for (const c of world.caches) addCacheBody(PB, c, HANG);
    const g = PB.build(); g.name = 'cacheBodies'; scene.add(g);
    for (const c of world.caches) { const b = makeCacheBit(c, HANG); b.root.position.set(c.x, c.y, c.z); b.root.visible = false; scene.add(b.root); cacheBits.push(b); }
  }
  function cachesSync(S, B, time, dt) {
    const T = S.caches;
    world.caches?.forEach((c, k) => {
      const b = cacheBits[k], near = Math.abs(c.z - B.z) < PLANT_NEAR && Math.abs(c.x - B.x) < PLANT_NEAR;
      b.root.visible = near; if (!near) return;
      const t = T ? T[k] ?? 0 : 0, full = CB[c.kind]?.regrow || 1;
      b.set({ ready: t === 0, growth: t > 0 ? 1 - t / full : 0 }, time, dt);
    });
  }
  // energy won: warm motes stream from the cache into the Waiter's tank
  const EN_CAP = 160, enP = new Float32Array(EN_CAP * 3), enGeo = new THREE.BufferGeometry(), enList = [];
  enGeo.setAttribute('position', new THREE.BufferAttribute(enP, 3).setUsage(THREE.DynamicDrawUsage));
  const enPts = new THREE.Points(enGeo, new THREE.PointsMaterial({ color: 0xffe9a8, size: 4, sizeAttenuation: false, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }));
  enPts.frustumCulled = false; scene.add(enPts);
  const enTo = new THREE.Vector3();
  function energyBurst(e) {
    const n = { shrub: 7, hive: 12, crack: 18 }[e.kind] || 8;
    for (let i = 0; i < n && enList.length < EN_CAP; i++) {
      const a = Math.random() * Math.PI * 2, up = 1 + Math.random() * 2.5;
      enList.push({ x: e.x, y: e.y, z: e.z, vx: Math.cos(a) * 2.2, vy: up, vz: Math.sin(a) * 2.2, t: -i * 0.03, pid: e.pid });
    }
  }
  function energySync(dt) {
    let n = 0;
    for (let i = enList.length - 1; i >= 0; i--) {
      const m = enList[i]; m.t += dt; if (m.t < 0) continue;
      const v = avViews.get(m.pid)?.view;
      if (v) enTo.set(v.x, v.y + 0.45, v.z); else enTo.set(m.x, m.y + 3, m.z);
      // flung out, then pulled home harder and harder
      const k = Math.min(1, m.t * 1.6), dx = enTo.x - m.x, dy = enTo.y - m.y, dz = enTo.z - m.z, d = Math.hypot(dx, dy, dz) || 1;
      m.vx += (dx / d * 30 * k - m.vx * 3 * k) * dt; m.vy += (dy / d * 30 * k - m.vy * 3 * k) * dt; m.vz += (dz / d * 30 * k - m.vz * 3 * k) * dt;
      m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
      if (d < 0.2 || m.t > 2) { enList.splice(i, 1); continue; }
    }
    for (const m of enList) { if (m.t < 0 || n >= EN_CAP) continue; enP[n * 3] = m.x; enP[n * 3 + 1] = m.y; enP[n * 3 + 2] = m.z; n++; }
    enGeo.attributes.position.needsUpdate = true; enGeo.setDrawRange(0, n); enPts.visible = n > 0;
  }
  const PLANT_NEAR = 48;
  function plantsSync(S, B, time) {
    const left = S.forage?.plants;
    world.plants.forEach((p, k) => {
      const f = fruits[k], near = Math.abs(p.z - B.z) < PLANT_NEAR && Math.abs(p.x - B.x) < PLANT_NEAR;
      f.root.visible = near; if (!near) return;
      const g = ING[p.g], t = left ? left[k] : 0;
      f.set({ grown: grown(S, k), ripe: ripe(S, world, k), growth: g.regrow ? 1 - t / g.regrow : 1, beam: g.moonlit && beamOn(S, world, k) }, time);
    });
  }
  const pops = [];   // a little flash where a plant was picked
  function plantPop(e) {
    const g = ING[e.ing] || (e.color != null && { color: e.color }); if (!g) return;
    const h = halo(g.color, 0.6, 0.9); h.position.set(e.x, e.y + 0.4, e.z); scene.add(h); pops.push({ h, t: 0 });
  }

  // drifting motes
  const motes = (() => {
    const n = 260, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = R(-30, 30); p[i * 3 + 1] = R(0.5, 9); p[i * 3 + 2] = R(-30, 60); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9fc8c8, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.55 }));
    pts.frustumCulled = false; scene.add(pts); return pts;
  })();

  // ---------------------------------------------------------------- the beetle + cafe mode dressing
  const beetle = makeCafeBody(looks.cafe.beetle); scene.add(beetle.g);
  // riders: a player working Steer becomes the beetle's head, one working Launch sits on top of the launcher
  // each rider wears the look of the player at that station (rebuilt when someone else takes it)
  const riders = { pilot: null, gunner: null };
  function riderFor(slot, code) {
    if (!beetle.seats) return null;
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
  const servor = beetle.seats ? (() => { const g = makeGolem('serv'), h = new THREE.Group(); h.add(g); h.visible = false; h.position.y = -0.38; beetle.seats.counter.add(h); return { h, g, k: 0 }; })() : null;
  function stepServor(on, dt, t) {
    if (!servor) return 0;
    servor.k = lerp(servor.k, on ? 1 : 0, ease(on ? 4 : 8, dt)); servor.h.visible = servor.k > 0.03;
    if (servor.h.visible) { servor.h.scale.setScalar(Math.max(0.01, servor.k) * looks.cafe.servorScale); servor.g.userData.act(t, true); }
    return servor.k;
  }
  const openG = new THREE.Group(); openG.visible = false; scene.add(openG);
  const awning = new THREE.Group(); openG.add(awning);   // local +x points out of the window, z runs along the flank
  for (let k = 0; k < 6; k++) {
    const sl = wire(new THREE.PlaneGeometry(1.9, 0.55), k % 2 ? 0xffc070 : 0xfff1cc, k % 2 ? 0x3a2410 : 0x0a0805); sl.rotation.x = -Math.PI / 2; sl.position.x = 0.95;
    const w = new THREE.Group(); w.add(sl); w.rotation.z = -0.38; w.position.z = (k - 2.5) * 0.55; awning.add(w);
  }
  awning.add(polyline([[1.75, -0.68, -1.65], [1.75, -0.68, 1.65]], 0xffc070));
  for (const z of [-1.65, 1.65]) awning.add(polyline([[1.75, -0.68, z], [1.75, -2.6, z]], 0x8a7a60));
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
    const r = right(B), f = fwd(B), w = beetle.win.getWorldPosition(new THREE.Vector3());
    const at = (along, out) => { const x = B.x + r.x * out + f.x * along, z = B.z + r.z * out + f.z * along; return [x, hgt(x, z), z]; };
    awning.position.set(w.x + r.x * 0.1, w.y + 0.75, w.z + r.z * 0.1); awning.rotation.y = Math.atan2(-r.z, r.x);
    openLamps.forEach((lp, k) => { const [x, y, z] = at(k ? -3.2 : 3.2, 6.5); lp.position.set(x, y, z); lp.rotation.y = Math.atan2(r.z, -r.x); });
    const up = new THREE.Vector3(0, 2, 0), p0 = new THREE.Vector3(...at(3.2, 6.5)).add(up), p1 = new THREE.Vector3(...at(-3.2, 6.5)).add(up);
    const lp = lightLine.geometry.attributes.position;
    for (let k = 0; k <= 10; k++) { const u = k / 10, q = p0.clone().lerp(p1, u); q.y -= Math.sin(u * Math.PI) * 0.6; lp.setXYZ(k, q.x, q.y, q.z); if (k && k < 10) { bulbs[k - 1].position.copy(q); bulbs[k - 1].position.y -= 0.12; } }
    lp.needsUpdate = true;
    { const [x, y, z] = at(4.6, 4.2); sign.position.set(x, y, z); sign.rotation.y = B.h + 0.5; }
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
    awning.scale.set(Math.max(0.01, k), 1, 1);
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
    if (v.eye) v.eye.material.color.setHex(look === 'feral' ? 0xff3355 : 0xffffff);
  }

  // ---------------------------------------------------------------- avatars: players out through the Exit hatch
  // drawn between the last two sim ticks; the player's own spirit rides as the Beast's head, or as the Waiter's
  const avViews = new Map(), AVK = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'yawRate', 'accel'];
  const AVB = world.content.balance.avatar;
  // the player's own spirit rides as the avatar's head (its legs, eye and mounting stay the avatar's)
  const headInk = (code, base) => { const { legs, ...o } = playerInk(looks, code); return { ...base, ...o }; };
  function makeAvatarArt(kind, code) {
    const cfg = world.content.avatars[kind];
    if (kind === 'overseer') {   // the floating seed spirit (art/overseer.js); its ring marks the ground under it
      const ink = headInk(code, OVERSEER_DEFAULTS.spirit), art = makeOverseer({ spirit: ink }, cfg); art.setRing(ink.color);
      scene.add(art.root);
      return { kind, art, remove() { scene.remove(art.root); art.dispose(); } };
    }
    if (kind === 'waiter') {   // the Waiter at the viewer's size: about a head taller than a patron
      const art = makeWaiter({ ...WAITER_DEFAULTS, ...looks.waiter, spirit: headInk(code, WAITER_DEFAULTS.spirit) }, cfg), shots = makeShots();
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
    if (id != null && id < 0) {   // a shadow spirit in the brambles
      for (const P of S.brambles || []) for (const sh of P.shadows) if (sh.id === id) { const q = I ? I.pos('h', sh) : sh; return out.set(q.x, q.y + AVB.targetH, q.z); }
      return null;
    }
    const s = id == null ? null : S.spirits.find(o => o.id === id); if (!s) return null;
    const p = I ? I.pos('s', s) : s, up = s.kind === 'duskwing' ? (s.alt || 0) * (world.patrons.duskwing?.move?.altitude ?? 0) : 0;
    return out.set(p.x, p.y + AVB.targetH + up, p.z);
  };
  const softV = new THREE.Vector3(), lockV = new THREE.Vector3(), arrowsView = [], bombsView = [];
  function avatarViews(S, I, dt, t, cam) {
    const alpha = I?.alpha ?? 1;
    for (const p of Object.values(S.players)) {
      let v = avViews.get(p.id);
      if (v && (p.mode !== 'exit' || !p.av || p.av.kind !== v.kind || v.look !== (p.look ?? null))) { v.remove(); avViews.delete(p.id); v = null; }
      if (p.mode !== 'exit' || !p.av) continue;
      if (!v) { v = { ...makeAvatarArt(p.av.kind, p.look), look: p.look ?? null, prev: structuredClone(p.av), cur: structuredClone(p.av), tick: p._tick ?? S.tick, view: {}, events: [] }; avViews.set(p.id, v); }
      const tk = p._tick ?? S.tick;   // online, our own predicted player steps on its own clock (predict.js)
      if (v.tick !== tk) { v.prev = v.cur; v.cur = structuredClone(p.av); v.tick = tk;
        if (v.kind === 'beast') { if (!v.prev.ground && v.cur.ground) v.events.push({ type: 'land', impact: -v.prev.vy }); if (v.prev.ground && !v.cur.ground && v.cur.vy > 0) v.events.push({ type: 'jump', power: Math.min(1, v.cur.speed / topSpeed(world.content.avatars[v.cur.kind])) }); } }
      const a = clamp(p._alpha ?? alpha, 0, 1), P = v.prev, C = v.cur, w = v.view;
      if (v.kind === 'waiter') Object.assign(w, C);
      for (const k of AVK) w[k] = P[k] + (C[k] - P[k]) * a;
      w.heading = P.heading + Math.atan2(Math.sin(C.heading - P.heading), Math.cos(C.heading - P.heading)) * a; w.ground = C.ground; w.gait = C.gait;
      if (v.kind === 'waiter') {
        const soft = C.lock == null ? spiritAt(S, I, C.soft, softV) : null, lock = spiritAt(S, I, C.lock, lockV);
        v.art.setPack?.((p.pack || []).map(g => ING[g]?.color ?? 0xffffff)); v.art.update(w, dt, t, cam, v.events, { soft, lock, groundAt: world.hgt });
        // arrows between ticks too
        const before = new Map(P.arrows.map(r => [r.id, r])); arrowsView.length = 0;
        for (const r of C.arrows) { const q = before.get(r.id); arrowsView.push(q && !r.stuck ? { ...r, x: q.x + (r.x - q.x) * a, y: q.y + (r.y - q.y) * a, z: q.z + (r.z - q.z) * a } : r); }
        const beforeB = new Map((P.bombs || []).map(r => [r.id, r])); bombsView.length = 0;
        for (const r of C.bombs || []) { const q = beforeB.get(r.id); bombsView.push(q ? { ...r, x: q.x + (r.x - q.x) * a, y: q.y + (r.y - q.y) * a, z: q.z + (r.z - q.z) * a } : r); }
        v.shots.sync(arrowsView, dt, bombsView);
      } else if (v.kind === 'overseer') v.art.update(w, dt, t, cam, hgt(w.x, w.z));
      else { v.at.y = C.climb ? Math.min(w.y, C.climb.y0) : w.y; v.art.update(w, dt, t, cam, v.events); if (v.pack) { v.pack.set((p.pack || []).map(g => ING[g]?.color ?? 0xffffff)); v.pack.follow(v.art.anim); } }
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
  function patronStep(v, s, p, B, dt, time, cam, live) {
    const K = world.patrons[s.kind].sim, near = Math.abs(p.z - B.z) < 95;
    v.g.visible = v.h.visible = near; v.g.position.set(0, p.y, 0); v.h.position.set(p.x, p.y, p.z);
    setLook(v, s);
    if (near) {
      const vx = dt > 0 && v.px !== undefined ? (p.x - v.px) / dt : 0, vz = dt > 0 && v.pz !== undefined ? (p.z - v.pz) / dt : 0; v.px = p.x; v.pz = p.z;
      const o = { face: Math.atan2(B.x - p.x, B.z - p.z) };
      if (s.kind === 'hopper') {   // keep our own hop clock, nudged back to the sim's when it drifts
        const cyc = K.crouch + K.air; v.hop = (v.hop + dt) % cyc; const d = ((s.hop - v.hop) % cyc + cyc * 1.5) % cyc - cyc / 2; if (Math.abs(d) > 0.12) v.hop = s.hop;
        const moving = Math.hypot(s.wvx, s.wvz) > 0.05 || Math.hypot(vx, vz) > 0.2;
        o.hop = moving ? (v.hop < K.crouch ? -1 : (v.hop - K.crouch) / K.air) : undefined;
      }
      if (s.kind === 'pillbug') o.curl = s.curl > 0 || s.state === 'feral';
      if (s.kind === 'duskwing') { o.alt = s.alt; o.altitude = K.altitude / v.k; }
      v.patron.place(p.x / v.k, p.z / v.k, vx / v.k, vz / v.k, o);
      v.patron.tick(s.t, dt, cam);
    }
    if (s.state === 'content' || s.state === 'leave') for (const mt of v.mats) { mt.transparent = true; mt.opacity = 1 - s.fade; }
    v.icon.rotation.y += dt * 2;
    if (s.kind === 'duskwing') v.icon.position.y = (ICON_Y.duskwing ?? 1.5) + s.alt * K.altitude;
    const blink = (s.state === 'wait' && s.patience < 7) || s.state === 'impatient';
    v.icon.visible = near && ['crave', 'wait', 'impatient'].includes(s.state) && (!blink || Math.sin(time * 14) > -0.2);
    v.sip.visible = s.state === 'impatient' && live;
    if (v.sip.visible) { const a = v.sip.geometry.attributes.position; a.setXYZ(0, p.x, p.y + 0.3, p.z); a.setXYZ(1, B.x, B.y + 2.2, B.z); a.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- towers (sim/towers.js) and the wave beacon
  const TW = world.content.balance.towers, towerViews = new Map(), mists = makeMists(scene), dropping = new Map();
  const towerStats = t => { const K = TW?.kinds[t.kind] || {}; const at = a => Array.isArray(a) ? a[t.lvl - 1] : a; return { range: at(K.range), radius: at(K.radius), tank: at(K.tank) }; };
  function towersSync(S, dt, time) {
    const seen = new Set();
    for (const t of S.towers || []) {
      let v = towerViews.get(t.id);
      if (!v) { v = makeTower(t.kind); scene.add(v.root); towerViews.set(t.id, v); }
      const gy = hgt(t.x, t.z), d = dropping.get(t.id);
      let y = gy; if (d) { d.t += dt; const k = Math.min(1, d.t / 0.5); y = gy + (1 - k * k * (3 - 2 * k)) * d.h; if (k >= 1) dropping.delete(t.id); }
      v.root.position.set(t.x, y, t.z); v.update(t, dt, time, towerStats(t)); seen.add(t.id);
    }
    for (const [id, v] of towerViews) if (!seen.has(id)) { scene.remove(v.root); v.dispose(); towerViews.delete(id); }
    mists.step(dt);
  }
  const spiritPoint = (sid, out) => { const v = views.get(sid); if (!v) return null; const g = v.h || v.g; return out.set(g.position.x, g.position.y + 0.4, g.position.z); };
  const mistTo = new THREE.Vector3(), mistFrom = new THREE.Vector3();
  function towerEvent(e) {
    const v = towerViews.get(e.id);
    if (e.pid && (e.type === 'towerBuilt' || e.type === 'towerPour' || e.type === 'towerSalvaged')) avViews.get(e.pid)?.art.reach?.();   // the balloon's claw reaches down
    if (e.type === 'towerBuilt') { dropping.set(e.id, { t: 0, h: 2.5 }); return; }   // set down by the claw
    if (e.type === 'towerHit') { v?.hit(); return; }
    if (e.type === 'towerMist' && v) {
      const tos = []; for (const sid of e.sids) { const p = spiritPoint(sid, mistTo); if (p) tos.push({ x: p.x, y: p.y, z: p.z }); }
      if (tos.length) { v.aim(tos[0].x, tos[0].z); mistFrom.set(e.x, hgt(e.x, e.z) + 1.7, e.z); mists.add(mistFrom, tos); }
      return;
    }
    if (e.type === 'towerSalvaged' || e.type === 'towerPacked' || e.type === 'towerPour') {   // a little flash where it happened
      const h = halo(e.type === 'towerPour' ? 0xffffff : 0xffcf6b, 1.4, 0.8); h.position.set(e.x, hgt(e.x, e.z) + 0.6, e.z); scene.add(h); pops.push({ h, t: 0 });
    }
  }
  // a wave on its way: a pillar of light where it gathers, from the warning until the last of it has arrived
  const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
  {
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = polyline([[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * 0.4, 26, Math.sin(a) * 0.4]], 0xffd36b, { o: 0.55 }); beacon.add(l); }
    const ring = polyline(circlePts(4.5, 36), 0xffd36b, { loop: true, o: 0.7 }); ring.position.y = 0.3; beacon.add(ring); beacon.userData.ring = ring;
    const h = halo(0xffd36b, 9, 0.35); h.position.y = 6; beacon.add(h);
  }
  function wavesSync(S, B, time) {
    const X = S.waves, Wb = world.content.balance.waves, a = X?.warn ? X.warn.a : X?.active && X.active.made < X.active.queue.length ? X.active.a : null;
    beacon.visible = a != null;
    if (a == null) return;
    const half = route.halfWidth, x = clamp(B.x + Math.sin(a) * Wb.dist, -half + 4, half - 4), z = clamp(B.z + Math.cos(a) * Wb.dist, 4, route.length - 4);
    beacon.position.set(x, hgt(x, z), z); beacon.rotation.y = time * 0.3;
    beacon.userData.ring.scale.setScalar(1 + (time * 0.8) % 1 * 0.6);
  }

  // ---------------------------------------------------------------- per-frame sync
  // S = state, I = interpolation helper ({ beetle, pos(kind, obj) }), cam = outside camera
  function sync(S, I, dt, cam, { turretYaw, turretPitch, ammoColor, launching }) {
    const B = I.beetle, time = S.time, live = S.phase === 'play';
    cafeVisuals(S.cafe.open, B, dt, time);
    beetle.g.position.set(B.x, B.y - 0.12 * openK, B.z); beetle.g.rotation.y = B.h; beetle.body.rotation.x = B.pitch;
    const cozy = beetle.kind === 'cozy', players = Object.values(S.players);
    beetle.updateLegs(B.phase, clamp(Math.abs(S.beetle.speed) / 2, 0, 1), 0, cozy ? openK : openK * 0.5);
    if (cozy) {
      // the launcher's swivel base follows the aim heading, the nozzle tips up for distance (Moss: synced to the player)
      beetle.aim(turretYaw ?? Math.sin(time * 0.4) * 0.4, turretPitch ?? 0.55 + Math.sin(time * 0.7) * 0.05);
      beetle.setEnergy(S.cafe.glow, S.cafe.max, world.content.balance.glow.max);
      beetle.setPilot(stepRider('pilot', players.find(p => p.mode === 'steer'), dt, time, cam));
      beetle.setGunner(stepRider('gunner', players.find(p => p.mode === 'launch'), dt, time, cam));
      const atCounter = players.find(p => p.mode === 'counter');   // the counter worker shows in the window (Moss 2026-12-15)
      beetle.setCounter(Math.max(stepRider('counter', atCounter, dt, time, cam), stepServor(!atCounter && S.cafe.bots.serv, dt, time)));
      beetle.openHatch(players.some(p => p.mode === 'exit'));
      if (ammoColor !== undefined) beetle.setAmmo(ammoColor);
      beetle.tick(time, dt);
    } else beetle.turret.rotation.y = turretYaw ?? Math.sin(time * 0.4) * 0.4;
    rangeRing.visible = launching; if (launching) rangeRing.position.set(B.x, B.y + 0.3, B.z);
    avatarViews(S, I, dt, time, cam);
    towersSync(S, dt, time);
    wavesSync(S, B, time);
    plantsSync(S, B, time);
    cachesSync(S, B, time, dt); energySync(dt);
    bramblesSync(S, I, B, dt, time, cam);
    for (const q of [...pops]) { q.t += dt; q.h.scale.setScalar(0.6 + q.t * 2.5); q.h.position.y += dt * 0.8; q.h.material.opacity = 0.9 * (1 - q.t / 0.5); if (q.t > 0.5) { scene.remove(q.h); q.h.material.dispose(); pops.splice(pops.indexOf(q), 1); } }
    if (!launching) reticle.visible = arc.visible = false;
    // spirits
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
  // effects for sim events
  function onEvent(e) {
    if (e.type === 'av') {   // a Waiter's own moments (swings, shots, hits, jumps), for its art and the white bursts
      const a = avViews.get(e.pid); if (!a || a.kind !== 'waiter') return;
      a.events.push({ ...e, type: e.act }); if (e.act === 'hit') a.shots.burst(e.x, e.y, e.z, e.power);
      if (e.act === 'boom') a.shots.boom(e.x, e.y, e.z, world.content.avatars.waiter.bomb?.splash ?? 1.6);
      return;
    }
    if (e.type === 'harvested') { plantPop(e); return; }
    if (e.type === 'cache') { cacheBits[e.k]?.hit(e.act); if (e.act === 'energy') energyBurst(e); return; }
    if (e.type.startsWith('tower') || e.type === 'towerMist') { towerEvent(e); return; }
    if (e.type === 'shadowStun' || e.type === 'sapped') { shadowViews.get(e.sid)?.e.act('flare'); return; }
    if (e.type === 'bramHeart') { const b = world.brambles[e.patch]; if (b) plantPop({ ing: -1, x: b.heart.x, y: b.heart.y + 0.4, z: b.heart.z, color: 0xffcf6b }); return; }
    const v = e.sid !== undefined ? views.get(e.sid) : null;
    if (e.type === 'whiteHit' && v) (v.patron || v.e).act('flare');
    if (e.type === 'splash') { const r = polyline(circlePts(1, 40), shotColor(e.i), { loop: true, o: 1 }); r.position.set(e.x, e.y + 0.2, e.z); scene.add(r); splashes.push({ m: r, t: 0 }); }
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
  return { scene, beetle, awning, terrainFill, setFog, sync, onEvent, aimAt, avatarView, avatarArt, spiritPos, nameSpots, get openK() { return openK; } };
}
