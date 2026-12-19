// The cloud lab's test scene: one "set" is a cloud bank to stand on, a little cloud-folk patron, two drifting
// wisps and a looping puff of potion smoke, with a few plastic toy props (potion, nightcap, face) to show how cloud
// meets solid. buildScene(method, sets) makes it with any technique from methods.js.
import * as THREE from 'three';
import { SKY, puffBall, cloudBank, cloudSea, wisp, rng, blobMesh } from '../art/cloud-kit.js';
import { CloudFloor, STIRS, cloudRing, facetMaterial } from '../art/cloud-floor.js';
import { dreamSky } from '../art/dream-sky.js';

const PASTEL = [0xffd3e6, 0xd6f5e6, 0xfff0c2, 0xd9dcff, 0xffe0cc, 0xcdefff];
const toy = (color, extra = {}) => new THREE.MeshPhongMaterial({ color, shininess: 70, specular: 0x555577, flatShading: true, ...extra });
const MAT = { eye: new THREE.MeshPhongMaterial({ color: 0x15122b, shininess: 120, specular: 0xaaaacc }), blush: new THREE.MeshBasicMaterial({ color: 0xff8fb4 }),
  cap: toy(0x6d7cf0), band: toy(0xfff6dc), glass: toy(0x7fe9d8, { emissive: 0x1f8f86, shininess: 110 }), cork: toy(0xc99664), gold: toy(0xffd27a, { emissive: 0x6b4a10 }) };
const G = { ball: new THREE.IcosahedronGeometry(1, 1), smooth: new THREE.SphereGeometry(1, 12, 8), cone: new THREE.ConeGeometry(1, 1, 7), cyl: new THREE.CylinderGeometry(1, 1, 1, 7), disc: new THREE.CircleGeometry(1, 10) };
const part = (geo, mat, x, y, z, sx, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };

// the cloud folk's body, in blobs. Feet on y = 0, facing +z.
export function folkBlobs(seed = 1) {
  const R = rng(seed), b = [[0, 1.02, 0, 0.92]];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.5 + R() * 0.3; b.push([Math.cos(a) * 0.62, 0.62 + R() * 0.25, Math.sin(a) * 0.55 - 0.08, 0.5 + R() * 0.12]); }
  b.push([-0.92, 0.95, 0.12, 0.3], [0.92, 0.95, 0.12, 0.3]);            // stubby arms
  b.push([-0.36, 0.2, 0.2, 0.3], [0.36, 0.2, 0.2, 0.3]);                // feet
  b.push([0.08, 1.86, -0.05, 0.42], [0.3, 2.16, -0.12, 0.27], [0.42, 2.36, -0.2, 0.16]);   // the curl on top
  return b;
}
// the plastic bits that sit on the cloud: face and nightcap. `out` pushes them outward for the fluffier techniques.
function folkToys(out = 0) {
  const g = new THREE.Group(), z = 0.93 + out;
  g.add(part(G.smooth, MAT.eye, -0.3, 1.14, z - 0.06, 0.1, 0.135, 0.07), part(G.smooth, MAT.eye, 0.3, 1.14, z - 0.06, 0.1, 0.135, 0.07));
  const b1 = part(G.disc, MAT.blush, -0.5, 0.93, z - 0.1, 0.11, 0.075, 1), b2 = part(G.disc, MAT.blush, 0.5, 0.93, z - 0.1, 0.11, 0.075, 1);
  b1.rotation.y = -0.5; b2.rotation.y = 0.5; g.add(b1, b2, part(G.smooth, MAT.eye, 0, 0.96, z - 0.02, 0.05, 0.035, 0.03));
  const cap = new THREE.Group(); cap.position.set(-0.42, 1.74 + out * 0.6, -0.1); cap.rotation.z = 0.62; cap.rotation.x = -0.15;
  cap.add(part(G.cone, MAT.cap, 0, 0.36, 0, 0.36, 0.78, 0.36), part(G.cyl, MAT.band, 0, 0.0, 0, 0.4, 0.13, 0.4), part(G.ball, MAT.gold, 0, 0.8, 0, 0.11));
  g.add(cap);
  return g;
}
function potion() {
  const g = new THREE.Group();
  g.add(part(G.ball, MAT.glass, 0, 0.3, 0, 0.3, 0.27, 0.3), part(G.cyl, MAT.glass, 0, 0.62, 0, 0.1, 0.24, 0.1), part(G.cyl, MAT.cork, 0, 0.79, 0, 0.12, 0.12, 0.12));
  return g;
}

// sky: a night gradient behind everything, a moon and stars
function sky() {
  const g = new THREE.Group();
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const grad = new THREE.Mesh(tri, new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uOff: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uOff; void main(){ float y = vUv.y; vec3 c = mix(vec3(0.20, 0.13, 0.36), vec3(0.075, 0.07, 0.22), smoothstep(0.0, 0.55, y)); c = mix(c, vec3(0.025, 0.03, 0.11), smoothstep(0.45, 1.0, y)); gl_FragColor = vec4(c * (1.0 - uOff), 1.0); }' }));
  grad.frustumCulled = false; grad.renderOrder = -10; g.add(grad); g.userData.grad = grad.material;
  const R = rng(5), n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = R() * Math.PI * 2, y = R() * 0.9 + 0.02, r = Math.sqrt(1 - y * y); pos[i * 3] = Math.cos(a) * r * 150; pos[i * 3 + 1] = y * 150 - 20; pos[i * 3 + 2] = Math.sin(a) * r * 150; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xcfd8ff, size: 2, sizeAttenuation: false, depthWrite: false })));
  const md = SKY.uMoonDir.value, moon = new THREE.Group(); moon.position.set(-md.x * -150, md.y * 95, -120);
  moon.add(part(G.disc, new THREE.MeshBasicMaterial({ color: 0xfff6d8, depthWrite: false }), 0, 0, 0, 11));
  const halo = part(G.disc, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vP; void main(){ float r = length(vP); gl_FragColor = vec4(vec3(0.55, 0.6, 1.0) * pow(max(1.0 - r, 0.0), 2.2) * 0.55, 1.0); }' }), 0, 0, -1, 42);
  moon.add(halo); moon.userData.face = true; g.add(moon); g.userData.moon = moon;
  return g;
}

export const SET_BLOBS = 22 + 14 + 15 + 13 + 8;
// where set k stands: the first in the middle, the rest in a widening spiral around it
export function setPlace(k) { const a = k * 2.399963, r = k ? 6.4 * Math.sqrt(k) : 0; return [Math.cos(a) * r, (k % 3 - 1) * (k ? 0.7 : 0), Math.sin(a) * r * 0.8]; }

// the moon and the air of each scene (shared uniforms, so every scene sets its own each frame). lit: how bright the
// moonlit tops are (the floor's world is dim from above: its light comes from below)
const LIT = SKY.uLit.value.clone(), HAZE = SKY.uFog.value.clone();
const MOODS = { lab: { moon: new THREE.Vector3(-0.5, 0.62, 0.6).normalize(), fog: [1e5, 1e6], under: 0, lit: 1 }, floor: { moon: new THREE.Vector3(-0.6, 0.25, -0.76).normalize(), fog: [45, 270], under: 1, y: [-3.2, 0.9], haze: 0x4b4193, lit: 0.7 } };
function mood(name, k = 1) { const m = MOODS[name]; SKY.uMoonDir.value.copy(m.moon); if (m.haze) SKY.uFog.value.set(m.haze); else SKY.uFog.value.copy(HAZE); SKY.uLit.value.copy(LIT).multiplyScalar(m.lit); SKY.uFogNear.value = m.fog[0] * k; SKY.uFogFar.value = m.fog[1] * k; SKY.uUnder.value.x = m.under * FLOOR.under.value; if (m.y) { SKY.uUnder.value.y = m.y[0]; SKY.uUnder.value.z = m.y[1]; } }

export function buildScene(method, sets = 1, kind = 'set') {
  if (kind === 'sea') return buildSea(method, sets);
  if (kind === 'floor') return buildFloor(method, sets);
  const scene = new THREE.Scene(), solids = new THREE.Group(), clouds = [], anim = [];
  scene.add(new THREE.HemisphereLight(0x8f9cff, 0x4a2f6a, 1.5));
  const moonLight = new THREE.DirectionalLight(0xfff4e0, 2.2); moonLight.position.copy(SKY.uMoonDir.value).multiplyScalar(30); scene.add(moonLight);
  const sk = sky(); scene.add(sk, solids); if (method.cl) scene.add(method.cl.quad);
  const add = (blobs, o, parent) => {
    const h = method.make(method, blobs, o); (parent || scene).add(h.group); clouds.push(h);
    if (method.layer) h.group.traverse(n => n.layers.set(2)); else h.group.traverse(n => n.layers.set(1));
    return h;
  };
  const out = method.faceOut || 0;
  for (let k = 0; k < sets; k++) {
    const [sx, sy, sz] = setPlace(k), root = new THREE.Group(); root.position.set(sx, sy, sz); root.rotation.y = k * 1.1; scene.add(root);
    add(cloudBank(11 + k, { count: 22 }), { tint: 0xffffff, seed: 1 + k }, root);
    // the patron
    const folk = new THREE.Group(); folk.position.set(-1.0, 0.62, 0.55); folk.rotation.y = 0.25; root.add(folk);
    add(folkBlobs(3 + k), { tint: PASTEL[k % PASTEL.length], seed: 20 + k, clear: [[0, 1.05, 0.95, 0.62]] }, folk); folk.add(folkToys(out));
    anim.push((t) => { const b = Math.sin(t * 2.1 + k); folk.position.y = 0.62 + 0.07 * b; folk.scale.set(1 - 0.03 * b, 1 + 0.05 * b, 1 - 0.03 * b); folk.rotation.z = Math.sin(t * 1.05 + k) * 0.06; });
    // a potion on the bank, and its looping puff of smoke
    const pot = potion(); pot.position.set(1.45, 0.72, 0.75); root.add(pot);
    const R = rng(40 + k), dirs = Array.from({ length: 8 }, () => [R() * 2 - 1, R() * 0.9 + 0.35, R() * 2 - 1, 0.6 + R() * 0.5]);
    const smoke = dirs.map(() => [0, 0, 0, 0]), puff = new THREE.Group(); puff.position.set(1.45, 1.6, 0.75); root.add(puff);
    const ph = add(smoke, { tint: 0xa8ffe8, seed: 60 + k, dynamic: true }, puff);
    anim.push((t) => {
      const u = ((t * 0.42 + k * 0.37) % 1), grow = 1 - Math.pow(1 - u, 3), fade = u < 0.12 ? u / 0.12 : Math.pow(1 - (u - 0.12) / 0.88, 0.8);
      for (let i = 0; i < 8; i++) { const d = dirs[i], s = smoke[i]; s[0] = d[0] * grow * 0.75; s[1] = d[1] * grow * 1.25; s[2] = d[2] * grow * 0.75; s[3] = 0.34 * d[3] * fade * (0.5 + grow * 0.7); }
      ph.setBlobs(smoke);
    });
    // two wisps drifting past
    for (let j = 0; j < 2; j++) {
      const w = new THREE.Group(), base = j ? [3.1, 1.75, -1.9] : [-2.7, 2.9, -2.2]; w.rotation.y = j ? -0.35 : 0.3; root.add(w);
      add(wisp(7 + k * 2 + j, j ? { len: 4.4, r: 0.36, count: 13 } : { len: 5.2, r: 0.42, count: 15 }), { tint: 0xeef0ff, seed: 80 + k * 2 + j }, w);
      anim.push((t) => { w.position.set(base[0] + Math.sin(t * 0.21 + j * 2 + k) * 0.7, base[1] + Math.sin(t * 0.5 + j) * 0.12, base[2]); });
    }
  }
  for (let i = 0; i < 6; i++) SKY.uPushK.value[i] = 0;
  return { scene, clouds, sky: sk, update(t, camera) { mood('lab'); for (const f of anim) f(t); scene.updateMatrixWorld(); for (const c of clouds) c.update?.(camera); },
    dispose() { for (const c of clouds) c.group.traverse(n => { if (n.isMesh) n.geometry.dispose(); }); } };
}

// a stand-in airship (the diorama thread is building the real one): plastic hull, balloon, fin
function airship() {
  const g = new THREE.Group(), wood = toy(0xb9774a), sail = toy(0xffd3e6), trim = toy(0x6d7cf0);
  g.add(part(G.ball, wood, 0, 0.2, 0, 2.3, 0.85, 1.05), part(G.cyl, trim, 0, 0.78, 0, 1.75, 0.16, 0.85), part(G.ball, sail, 0, 3.0, 0, 2.6, 1.35, 1.45));
  for (const x of [-1.2, 1.2]) for (const z of [-0.55, 0.55]) g.add(part(G.cyl, MAT.band, x, 1.6, z, 0.04, 1.6, 0.04));
  const fin = part(G.cone, trim, -2.75, 3.0, 0, 0.5, 1.1, 0.12); fin.rotation.z = Math.PI / 2; g.add(fin, part(G.ball, MAT.gold, 2.3, 0.75, 0, 0.2));
  return g;
}
// the cloud sea: a field of blobs with the airship ploughing a figure of eight through it. Its hull and five fading
// points of wake behind it are the "pushers" every cloud technique parts round (SKY.uPush).
// The wake is the points where the hull was `every`, 2 x `every` ... seconds ago. They slide along behind the ship and each
// keeps its own strength (fade) and size, so nothing steps and nothing twitches.
export const SEA_PUSH = { r: 3.6, every: 0.6, fade: [1, 0.85, 0.68, 0.5, 0.33, 0.16] };
function buildSea(method, sets) {
  const scene = new THREE.Scene(), clouds = [], k = Math.sqrt(sets), W = 30 * k, D = 22 * k;
  scene.add(new THREE.HemisphereLight(0x8f9cff, 0x4a2f6a, 1.5));
  const moonLight = new THREE.DirectionalLight(0xfff4e0, 2.2); moonLight.position.copy(SKY.uMoonDir.value).multiplyScalar(30); scene.add(moonLight);
  const sk = sky(); scene.add(sk); if (method.cl) scene.add(method.cl.quad);
  const add = (blobs, o, parent) => { const h = method.make(method, blobs, o); (parent || scene).add(h.group); clouds.push(h); h.group.traverse(n => n.layers.set(method.layer ? 2 : 1)); return h; };
  const sea = cloudSea(3, { w: W, d: D });
  // one mesh for the whole sea where the technique allows it; the volume bakes it in tiles
  if (method.id === 'volume') { const T = 10; const tiles = {}; for (const b of sea) (tiles[Math.floor(b[0] / T) + ',' + Math.floor(b[2] / T)] ||= []).push(b); let i = 0; for (const key in tiles) add(tiles[key], { tint: 0xf4f2ff, seed: 5 + i++, flat: true }); }
  else add(sea, { tint: 0xf4f2ff, seed: 5, flat: true });
  for (let i = 0; i < 3; i++) {   // a few heaps standing up out of the sea, for scale
    const heap = new THREE.Group(); heap.position.set([-9, 10, 2][i] * k, 0.9, [-6, -4, -9][i] * k); heap.scale.setScalar([1.9, 1.5, 2.3][i]); scene.add(heap);
    add(puffBall(21 + i, { r: 1.3, buds: 7 }), { tint: PASTEL[(i * 2 + 3) % PASTEL.length], seed: 30 + i }, heap);
  }
  const ship = airship(); scene.add(ship);
  const pos = new THREE.Vector3(), was = new THREE.Vector3();
  const at = (t, v) => { const a = t * 0.34; return v.set(Math.sin(a) * W * 0.3, -0.35 + Math.sin(t * 0.9) * 0.12, Math.sin(a * 2) * D * 0.22); };
  const ahead = new THREE.Vector3();
  return { scene, clouds, sky: sk, ship, sea,
    update(t, camera) {
      mood('lab'); at(t, pos); at(t + 0.05, ahead); ship.position.copy(pos); ship.rotation.y = Math.atan2(-(ahead.z - pos.z), ahead.x - pos.x); ship.rotation.z = Math.sin(t * 0.9) * 0.04;
      const P = SKY.uPush.value, K = SKY.uPushK.value;
      P[0].set(pos.x, pos.y, pos.z, SEA_PUSH.r); K[0] = 1;
      // the wake (worked out from the path here; a game would keep the hull's last few seconds and read them back)
      for (let i = 1; i < 6; i++) { at(t - i * SEA_PUSH.every, was); P[i].set(was.x, was.y, was.z, SEA_PUSH.r * (1 - i * 0.07)); K[i] = SEA_PUSH.fade[i]; }
      scene.updateMatrixWorld(); for (const c of clouds) c.update?.(camera);
    },
    dispose() { for (const c of clouds) c.group.traverse(n => { if (n.isMesh) n.geometry.dispose(); }); } };
}

// ---- the cloud floor: one faceted sheet to the horizon (art/cloud-floor.js) that opens into gaps, with puffs of the
// chosen technique only in the open parts and in the comet-shaped hole the airship drags behind it. Round it, rings
// of far formations; over it, the deep sky (art/dream-sky.js). FLOOR holds the settings every built floor shares.
const V = (v) => ({ value: v });
export const FLOOR = { u: { uGap: V(0.45), uGapSize: V(0.02), uAmp: V(2.2), uSwell: V(0.45), uCrumble: V(0), uEdge: V(1), uSink: V(1.7), uDim: V(0.5), uIrid: V(0.45), uMoonK: V(0.85), uShadow: V(0.9), uLeak: V(0.55) },
  under: V(1.2), puffs: true, far: true };
export const FLOOR_STIR = { r: 4.4, every: 0.55 };
function buildFloor(method, sets) {
  const scene = new THREE.Scene(), clouds = [], k = 1 + 0.42 * Math.sqrt(sets - 1);   // the camera pulls back by k: so does everything here
  scene.add(new THREE.HemisphereLight(0x6f78d8, 0xff9a8a, 1.25));
  const moonLight = new THREE.DirectionalLight(0xdfe6ff, 2.0); moonLight.position.copy(MOODS.floor.moon).multiplyScalar(30); scene.add(moonLight);
  const sk = dreamSky(); scene.add(sk); if (method.cl) scene.add(method.cl.quad);
  const solid = (o) => o.traverse(n => { n.layers.set(0); n.layers.enable(3); });     // layer 3: counted in the overdraw view
  const floor = new CloudFloor({ radius: 170 * k, even: 46 * k, uniforms: FLOOR.u });
  const ground = new THREE.Group(); ground.add(floor.mesh, floor.under); solid(ground); scene.add(ground);
  clouds.push({ group: ground, mats: floor.mats, setBlobs() {}, tris: () => floor.tris + 24 });
  // far formations: three rings of faceted towers, each ring one draw, fading into the haze
  let farBalls = 0;
  if (FLOOR.far) {
    const mat = facetMaterial({ uDim: floor.u.uDim, uIrid: floor.u.uIrid, uMoonK: floor.u.uMoonK });
    const rings = [[cloudRing(11, { count: 5, near: 64 * k, far: 84 * k, size: [3.2 * k, 5 * k], storeys: [2, 3] }), 1, 0xe6e8ff],
      [cloudRing(12, { count: 7, near: 120 * k, far: 150 * k, size: [7 * k, 11 * k], storeys: [2, 4] }), 1, 0xdcdcff],
      [cloudRing(13, { count: 10, near: 190 * k, far: 240 * k, size: [10 * k, 17 * k], storeys: [2, 4], wide: 1.5 }), 1, 0xd4d2ff]];
    for (const [ring, , tint] of rings) for (const [balls, detail] of [[ring.big, 1], [ring.small, 0]]) {   // big balls 80 triangles, bumps 20
      const m = blobMesh(balls, mat, { detail, flat: true, tint, seed: 40 + detail }); m.frustumCulled = false; solid(m); scene.add(m); farBalls += balls.length;
      clouds.push({ group: m, mats: [mat], setBlobs() {}, tris: () => m.userData.tris });
    }
  }
  const add = (blobs, o, parent) => { const h = method.make(method, blobs, o); (parent || scene).add(h.group); clouds.push(h); h.group.traverse(n => { n.layers.set(method.layer ? 2 : 1); n.frustumCulled = false; }); return h; };
  // puffs: sites close together near the middle, bigger and further apart (and with fewer skins) beyond it. Further
  // out still there are none: a far gap is just the glow showing through.
  const near = !FLOOR.puffs ? [] : floor.sites(46 * k, 46 * k), mid = !FLOOR.puffs ? [] : floor.sites(110 * k, 110 * k, { spacing: 3.5, r: 2.8, seed: 4 }).filter(s => Math.max(Math.abs(s.x), Math.abs(s.z)) > 23 * k);
  const still = method.id === 'volume';     // a volume is baked: its puffs stay as they first came up
  // the puffs' tint: for the ramp-shaded techniques it lifts their shaded blue to a pale periwinkle (as dim as the floor, not
  // darker); faceted puffs are lit like the floor already, so they are only dimmed to match it
  const TINT = method.id === 'facet' ? new THREE.Color().setRGB(0.62, 0.62, 0.68) : new THREE.Color().setRGB(1.3, 1.18, 1.0);
  const EDGE = method.id === 'facet' ? new THREE.Color().setRGB(0.9, 0.9, 0.96) : null;
  const fields = [[near, {}], [mid, method.id === 'lean' ? { skins: 2 } : {}]].filter(([sites]) => sites.length).map(([sites, o]) => {
    const list = [], h = add(still ? floor.puffs(sites, list).map(b => b.slice()) : sites.map(() => [0, -50, 0, 0]), { tint: TINT, seed: 5, flat: true, dynamic: !still, ...o });
    return { sites, list, h };
  });
  const heaps = [];
  for (let i = 0; i < 3; i++) {   // a few heaps standing up out of the floor, for scale
    const heap = new THREE.Group(), s = [1.9, 1.5, 2.3][i]; heap.position.set([-9, 10, 2][i], 0.7, [-6, -4, -9][i]); heap.scale.setScalar(s); scene.add(heap);
    add(puffBall(21 + i, { r: 1.3, buds: 7 }), { tint: new THREE.Color().setRGB(...[[1.5, 1.25, 1.1], [1.25, 1.35, 1.15], [1.55, 1.2, 1.05]][i]).multiplyScalar(method.id === 'facet' ? 0.5 : 1), seed: 30 + i }, heap); heaps.push([heap.position, s * 1.75]);
  }
  const ship = airship(); scene.add(ship);
  const pos = new THREE.Vector3(), ahead = new THREE.Vector3(), was = new THREE.Vector3();
  const at = (t, v) => { const a = t * 0.34; return v.set(Math.sin(a) * 9, -0.2 + Math.sin(t * 0.9) * 0.12, Math.sin(a * 2) * 4.8); };
  return { scene, clouds, sky: sk, ship, floor, fields, sites: near.length + mid.length, puffs: () => fields.reduce((n, f) => n + f.list.length, 0), count: () => fields.reduce((n, f) => n + f.list.length, 0) + farBalls + 27,
    update(t, camera) {
      mood('floor', k);
      at(t, pos); at(t + 0.05, ahead); ship.position.copy(pos); ship.rotation.y = Math.atan2(-(ahead.z - pos.z), ahead.x - pos.x); ship.rotation.z = Math.sin(t * 0.9) * 0.04;
      const P = SKY.uPush.value, K = SKY.uPushK.value;
      // the hull opens the floor, and the hole trails off behind it like a comet: the points where the hull was a moment
      // ago, the older the wider and weaker. They slide along behind it (nothing steps, so nothing twitches)
      floor.stir(0, pos.x, pos.z, FLOOR_STIR.r, 1);
      for (let i = 1; i < STIRS; i++) { const age = i / STIRS; at(t - i * FLOOR_STIR.every, was); floor.stir(i, was.x, was.z, FLOOR_STIR.r * (1 + 0.3 * age), Math.pow(1 - age, 0.6)); }
      // and the puffs that come up in it part round the hull, as in the cloud sea
      P[0].set(pos.x, pos.y, pos.z, SEA_PUSH.r); K[0] = 1;
      for (let i = 1; i < 6; i++) { at(t - i * FLOOR_STIR.every, was); P[i].set(was.x, was.y, was.z, SEA_PUSH.r * (1 - i * 0.09)); K[i] = SEA_PUSH.fade[i]; }
      // two slow swirls wind the gaps into spirals
      floor.swirl(0, -17, 9, 15, 3.6 + Math.sin(t * 0.06) * 1.6); floor.swirl(1, 21, -15, 12, -3.2 + Math.sin(t * 0.05 + 2) * 1.4);
      floor.cast(0, pos.x, pos.y + 0.2, pos.z, 2.0); floor.cast(1, pos.x, pos.y + 3.0, pos.z, 2.5);
      heaps.forEach(([p, r], i) => floor.cast(2 + i, p.x, p.y + r * 0.3, p.z, r));
      if (!still) for (const f of fields) {
        floor.puffs(f.sites, f.list);
        // faceted puffs are the sheet's own stuff: the buns at a hole's edge are lit like the sheet, the small ones deep in it dimmer
        if (EDGE) for (const b of f.list) { const s = f.sites[b[6]]; b[4] = (s.c || (s.c = new THREE.Color())).copy(EDGE).lerp(TINT, s.deep); }
        f.h.setBlobs(f.list);
      }
      scene.updateMatrixWorld(); for (const c of clouds) c.update?.(camera);
    },
    dispose() { for (const c of clouds) c.group.traverse(n => { if (n.isMesh) n.geometry.dispose(); }); floor.mat.dispose(); floor.underMat.dispose(); } };
}
