// The Map station's view (Moss, 2026-12-16): the route drawn as a chart, fogged where nobody has been, with the
// beetle, any players out as avatars, and the navigation markers the Steer player follows one at a time.
// Rules (fog grid, markers) live in src/sim/map.js; this only draws S.map and reads taps.
//
// The route runs left to right (the town at the right end), so the long corridor fits a landscape iPad. Screen up is
// world +x (the beetle's left when it heads for town), screen right is world +z: an ordinary top-down view, turned.
//
//   const mv = makeMapView(world, opts);
//   each frame: mv.sync(S, I, dt, aspect, me)  then render mv.scene with mv.cam
//   mv.pick(ndcX, ndcY) -> { x, z } world point under a tap;  mv.panBy(px, widthPx);  mv.recenter();  mv.panned
//
// The same chart is the local minimap while you are out as an avatar (Moss, 2026-12-16: "replace the interior mini
// map with a local outside minimap"): mv.aimLocal(x, z, fx, fz, halfH, aspect) centres mv.localCam on you, turned so
// screen up is the way you are looking (fx, fz), and opens the fog round you, as far as you can see.
import * as THREE from 'three';
import { U, GL_NOISE, halo, label, polyline } from '../art/assets.js';
import { makeBatch } from '../art/batch.js';
import { clamp, ease, mapGrid, mapCfg, isSeen } from '../sim/index.js';
import { CHART_VIEW } from './symbols.js';
import { playerInk } from './world-view.js';
import * as CLIENT_FEATURES from './features/index.js';

const TAU = Math.PI * 2;
const CONTOUR = 0x1d3a37, CONTOUR_HI = 0x2d5a55, ROCK = 0x6f8090, ROCK_EDGE = 0x3a4652, CREEK = 0x5cc8ff, WOOD = 0x8a7a60,
  SAND = 0xe8d8b0, FERN = 0x4fb88a, STUMP = 0xbfa07a, CRAG = 0x8b9cab, BEAST_ONLY = 0xfff1cc, TOWN = 0xffcf6b, BEETLE = 0x7fe0d0, PIN = 0xffd27a;
export const MAP_COLORS = { PIN, BEETLE };

export function makeMapView(world, { looks }) {
  const R = world.route, G = mapGrid(world), M = mapCfg(world), ING = world.content.ingredients || [];
  const scene = new THREE.Scene();
  // the chart fills the screen's height with the corridor and a margin; the HUD row sits over the top margin
  const SPAN_X = 2 * (R.halfWidth + 2) / 0.74, UP = SPAN_X * 0.07;
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400); cam.up.set(1, 0, 0);

  // ---------------------------------------------------------------- the chart (static, one batch)
  const B = makeBatch(), y0 = 0;
  // height contours (marching squares on a 1.5-unit grid): the lay of the land, faint, brighter every other level
  { const step = 1.5, xs = [], levels = [-1.6, -0.6, 0.4, 1.4, 2.4, 3.4, 4.6];
    for (let x = -(R.halfWidth + 2); x <= R.halfWidth + 2 + 1e-6; x += step) xs.push(x);
    const zs = []; for (let z = -4; z <= R.length + 2; z += step) zs.push(z);
    const H = zs.map(z => xs.map(x => world.hgt(x, z)));
    levels.forEach((lv, li) => {
      const col = li % 2 ? CONTOUR_HI : CONTOUR, segs = [];
      for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < xs.length - 1; i++) {
        const a = H[j][i], b = H[j][i + 1], c = H[j + 1][i + 1], d = H[j + 1][i];
        const k = (a > lv ? 1 : 0) | (b > lv ? 2 : 0) | (c > lv ? 4 : 0) | (d > lv ? 8 : 0); if (k === 0 || k === 15) continue;
        const e = (p, q, va, vb) => { const t = (lv - va) / (vb - va); return [p[0] + (q[0] - p[0]) * t, y0, p[1] + (q[1] - p[1]) * t]; };
        const P = [[xs[i], zs[j]], [xs[i + 1], zs[j]], [xs[i + 1], zs[j + 1]], [xs[i], zs[j + 1]]];
        const ab = () => e(P[0], P[1], a, b), bc = () => e(P[1], P[2], b, c), cd = () => e(P[2], P[3], c, d), da = () => e(P[3], P[0], d, a);
        const CASES = { 1: [[da, ab]], 2: [[ab, bc]], 3: [[da, bc]], 4: [[bc, cd]], 5: [[da, ab], [bc, cd]], 6: [[ab, cd]], 7: [[da, cd]],
          8: [[cd, da]], 9: [[ab, cd]], 10: [[ab, bc], [cd, da]], 11: [[bc, cd]], 12: [[bc, da]], 13: [[ab, bc]], 14: [[ab, da]] };
        for (const [f, g] of CASES[k]) segs.push([f(), g()]);
      }
      B.segs(segs, col);
    });
  }
  // rocks: low-poly outlines (the forest wall along both sides is the same rocks, bigger and darker)
  for (const o of world.rocks) {
    if (!o.collide) continue;
    const n = o.r > 3 ? 7 : 5, wall = Math.abs(o.x) > R.halfWidth - 1, pts = [];
    for (let k = 0; k < n; k++) { const a = o.rot + k / n * TAU, rr = o.r * (0.82 + 0.18 * Math.abs(Math.sin(k * 2.3 + o.rot))); pts.push([o.x + Math.sin(a) * rr, y0, o.z + Math.cos(a) * rr]); }
    B.line(pts, wall ? ROCK_EDGE : ROCK, { loop: true });
    if (!wall) B.line([pts[0], [o.x, y0, o.z], pts[Math.floor(n / 2)]], ROCK_EDGE);
  }
  // the creek: wavy banks and ripples, with the log bridge across it
  { const C = R.creek, L = R.log;
    for (const s of [-1, 1]) { const pts = []; for (let x = -(R.halfWidth + 2); x <= R.halfWidth + 2; x += 1.5) pts.push([x, y0, C.z + s * C.half + Math.sin(x * 0.5 + s) * 0.5]); B.line(pts, CREEK); }
    for (let x = -R.halfWidth + 2; x < R.halfWidth - 2; x += 5) { const z = C.z + Math.sin(x * 1.7) * C.half * 0.5; B.line([[x, y0, z], [x + 1.2, y0, z + 0.4], [x + 2.4, y0, z]], 0x2f6a8a); }
    B.line([[L.x - L.halfW, y0, L.z - L.halfL], [L.x + L.halfW, y0, L.z - L.halfL], [L.x + L.halfW, y0, L.z + L.halfL], [L.x - L.halfW, y0, L.z + L.halfL]], WOOD, { loop: true });
    for (let z = -L.halfL + 2; z < L.halfL; z += 2.5) B.line([[L.x - L.halfW * 0.6, y0, L.z + z], [L.x + L.halfW * 0.6, y0, L.z + z + 0.3]], 0x5a4c3a);
  }
  // the sand patch: a dotted rim
  { const Sd = R.sand; for (let k = 0; k < 40; k += 2) { const a = k / 40 * TAU, b = (k + 1) / 40 * TAU; B.line([[Sd.x + Math.sin(a) * Sd.rx, y0, Sd.z + Math.cos(a) * Sd.rz], [Sd.x + Math.sin(b) * Sd.rx, y0, Sd.z + Math.cos(b) * Sd.rz]], SAND); } }
  // fern beds (route.ferns): a few short fronds fanning out from each bed's middle
  for (const f of R.ferns || []) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.3, r0 = f.r * 0.25, r1 = f.r * 0.85; B.line([[f.x + Math.sin(a) * r0, y0, f.z + Math.cos(a) * r0], [f.x + Math.sin(a + 0.25) * r1, y0, f.z + Math.cos(a + 0.25) * r1]], FERN); }
  // high places: rings (a second, pale ring round the tops only the Beast can reach)
  for (const o of world.perches || []) {
    const ring = (r, c, n = 9) => B.line(Array.from({ length: n }, (_, k) => { const a = k / n * TAU; return [o.x + Math.sin(a) * r, y0, o.z + Math.cos(a) * r]; }), c, { loop: true });
    ring(o.r, o.kind === 'stump' ? STUMP : CRAG); ring(o.r * 0.5, o.kind === 'stump' ? STUMP : CRAG, 6);
    if (o.beastOnly) ring(o.r + 0.6, BEAST_ONLY, 12);
  }
  // ingredient plants: a small diamond each, in the ingredient's colour (where to forage). Their own batch: on the
  // chart they are behind the bag's Forage lens (game/symbols.js); the minimap round an avatar always shows them
  const PB = makeBatch(), PLANTS = (world.plants || []).filter(p => !p.yard);   // the practice yard (sim/yard.js) is only there in the lobby
  for (const p of PLANTS) {
    const c = ING[p.g]?.color ?? 0xffffff, r = 0.7;
    PB.line([[p.x + r, y0, p.z], [p.x, y0, p.z + r], [p.x - r, y0, p.z], [p.x, y0, p.z - r]], c, { loop: true });
  }
  // the town at the far end: little mushroom houses round a square
  for (const [x, z] of R.town.houses) {
    B.line([[x - 2, y0, z - 1.6], [x + 2, y0, z - 1.6], [x + 2.6, y0, z], [x, y0, z + 2.2], [x - 2.6, y0, z], [x - 2, y0, z - 1.6]].map(([a, b, c]) => [a, b, c]), TOWN);
  }
  const chart = B.build(); scene.add(chart);
  const plants = PB.build(); scene.add(plants);
  // the town's sign stays over the fog: everyone knows where the trip is going
  const townMark = new THREE.Group(); townMark.renderOrder = 6;
  { const g = new THREE.Group();
    const cap = [[0, 0, -3.2], [2.6, 0, -2], [3.4, 0, 0], [2.6, 0, 2], [0, 0, 3.2]]; // a mushroom cap seen from above, pointing up-screen (+x)
    const l1 = polyline([...cap, [0, 0, -3.2]], TOWN); l1.material.depthTest = false; l1.renderOrder = 6; g.add(l1);
    const l2 = polyline([[0, 0, -1.1], [-2.6, 0, -0.9], [-2.6, 0, 0.9], [0, 0, 1.1]], TOWN); l2.material.depthTest = false; l2.renderOrder = 6; g.add(l2);
    const h = halo(TOWN, 9, 0.35); h.material.depthTest = false; h.renderOrder = 5; g.add(h);
    g.position.set(0, 1, R.town.z); townMark.add(g); scene.add(townMark);
  }

  // ---------------------------------------------------------------- fog of visitation
  const fogData = new Uint8Array(G.cols * G.rows * 4), fogTex = new THREE.DataTexture(fogData, G.cols, G.rows, THREE.RGBAFormat);
  fogTex.magFilter = fogTex.minFilter = THREE.LinearFilter; fogTex.wrapS = fogTex.wrapT = THREE.ClampToEdgeWrapping; fogTex.needsUpdate = true;
  const fogMat = new THREE.ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false,
    uniforms: { seen: { value: fogTex }, under: { value: 0 }, hole: { value: new THREE.Vector3(0, 0, 0) }, time: U.time, o: { value: new THREE.Vector2(G.x0, G.z0) }, sz: { value: new THREE.Vector2(G.cols * G.cell, G.rows * G.cell) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${GL_NOISE}
      uniform sampler2D seen; uniform float time, under; uniform vec2 o, sz; uniform vec3 hole; varying vec3 vW;
      void main(){
        vec2 uv = (vW.xz - o) / sz;
        float s = (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) ? 0.0 : texture2D(seen, uv).r;
        // the minimap: the ground round you is never fogged (hole = x, z, radius; radius 0 on the chart)
        if (hole.z > 0.0) s = max(s, 1.0 - smoothstep(hole.z * 0.55, hole.z, distance(vW.xz, hole.xy)));
        float n = vnoise(vW.xz * 0.22 + vec2(time * 0.08, -time * 0.05)) * 0.3 + vnoise(vW.xz * 0.06 - time * 0.02) * 0.2;
        float f = 1.0 - smoothstep(0.35, 0.75, s + (n - 0.25) * 0.6);
        // faint drifting hatch inside the fog, so it reads as cloud, not as nothing
        float h = step(0.93, fract((vW.x * 0.7 + vW.z * 0.5) * 0.45 + n * 0.8));
        // under the chart: visited ground gets a faint moss-dark tint, so what is known reads at a glance
        if (under > 0.5) { gl_FragColor = vec4(vec3(0.03, 0.075, 0.065) * (1.0 - f), 1.0); return; }   // opaque, over the black background
        vec3 col = mix(vec3(0.0), vec3(0.04, 0.08, 0.075), h * smoothstep(0.6, 1.0, f));
        gl_FragColor = vec4(col, f);
      }` });
  const fog = new THREE.Mesh(new THREE.PlaneGeometry(R.halfWidth * 2 + 160, R.length + 200).rotateX(-Math.PI / 2), fogMat);
  fog.position.set(0, 0.5, R.length / 2); fog.renderOrder = 4; scene.add(fog);
  const known = new THREE.Mesh(fog.geometry, fogMat.clone()); known.material.uniforms.seen.value = fogTex; known.material.uniforms.time = U.time; known.material.uniforms.under.value = 1; known.material.transparent = false;
  known.material.uniforms.hole = fogMat.uniforms.hole;   // one hole for both
  known.position.set(0, -0.5, R.length / 2); known.renderOrder = -1; scene.add(known);
  let fogKey = '';
  function syncFog(seen) {
    const key = seen.join(','); if (key === fogKey) return; fogKey = key;
    for (let r = 0; r < G.rows; r++) { const row = seen[r] || 0; for (let c = 0; c < G.cols; c++) fogData[(r * G.cols + c) * 4] = (row >>> c) & 1 ? 255 : 0; }
    fogTex.needsUpdate = true;
  }

  // ---------------------------------------------------------------- live marks: beetle, avatars, markers, the plan line
  const over = o => { o.traverse(c => { if (c.material) { c.material.depthTest = false; c.material.transparent = true; } c.renderOrder = 8; }); return o; };
  const beetle = new THREE.Group();
  { const s = 1.5, pts = [[0, 2.5], [1.6, 1.4], [1.8, -0.6], [1.1, -2.2], [0, -2.6], [-1.1, -2.2], [-1.8, -0.6], [-1.6, 1.4]].map(([x, z]) => [x * s, 0, z * s]);
    beetle.add(polyline(pts, BEETLE, { loop: true }));
    beetle.add(polyline([[0, 0, 1.4 * s], [0, 0, -2.6 * s]], BEETLE));
    for (const sd of [-1, 1]) for (const z of [0.9, -0.2, -1.3]) beetle.add(polyline([[sd * 1.7 * s, 0, z * s], [sd * 2.6 * s, 0, (z - 0.4) * s]], BEETLE));
    beetle.add(halo(BEETLE, 9, 0.35)); beetle.position.y = 2; scene.add(over(beetle)); }
  // players out as avatars: a diamond (Beast, with its scouting circle) or a small triangle (Waiter), in their colour
  const avs = new Map();
  function avatarMark(p) {
    let a = avs.get(p.id); const kind = p.av.kind, color = playerInk(looks, p.look).color, key = kind + color;
    if (a && a.key === key) return a;
    if (a) scene.remove(a.g);
    const g = new THREE.Group(), r = kind === 'beast' ? 1.6 : 1.2;
    g.add(polyline(kind === 'beast' ? [[r, 0, 0], [0, 0, r * 1.4], [-r, 0, 0], [0, 0, -r]] : [[0, 0, r * 1.5], [r, 0, -r], [-r, 0, -r]], color, { loop: true }));
    g.add(halo(color, 6, 0.4));
    if (kind === 'beast') { const n = 40, pts = []; for (let k = 0; k < n; k++) { const t = k / n * TAU; pts.push([Math.sin(t) * M.beastSight, 0, Math.cos(t) * M.beastSight]); }
      const ring = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts.map(q => new THREE.Vector3(...q))), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.45 })); g.add(ring); }
    g.position.y = 2; scene.add(over(g)); a = { g, key }; avs.set(p.id, a); return a;
  }
  // markers: a pin ring with its number; the next one (the one the steerer sees) pulses
  const pins = [];
  function pin(i) {
    if (pins[i]) return pins[i];
    const g = new THREE.Group(), r = 1.8, pts = []; for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; pts.push([Math.sin(a) * r, 0, Math.cos(a) * r]); }
    g.add(polyline(pts, PIN, { loop: true })); g.add(polyline([[r * 1.6, 0, 0], [r, 0, 0]], PIN)); g.add(polyline([[-r * 1.6, 0, 0], [-r, 0, 0]], PIN));
    g.add(polyline([[0, 0, r * 1.6], [0, 0, r]], PIN)); g.add(polyline([[0, 0, -r * 1.6], [0, 0, -r]], PIN));
    const num = label(String(i + 1), PIN); num.scale.multiplyScalar(3.6); num.position.set(r * 2.9, 0, 0); g.add(num);
    const glow = halo(PIN, 10, 0.45); g.add(glow); g.userData.glow = glow;
    g.position.y = 3; scene.add(over(g)); pins[i] = g; return g;
  }
  // each feature's own marks (game/features/: a feature's chart({ scene, world, over }) -> { lens, sync(S, time, view),
  // count(S) }): view says whether this is the minimap and which of the bag's lenses are on (game/symbols.js)
  const featureMarks = Object.values(CLIENT_FEATURES).filter(f => f.chart).map(f => f.chart({ scene, world, over }));
  const planGeo = new THREE.BufferGeometry(), planPos = new Float32Array((M.marks + 1) * 3);
  planGeo.setAttribute('position', new THREE.BufferAttribute(planPos, 3));
  const plan = new THREE.Line(planGeo, new THREE.LineDashedMaterial({ color: PIN, dashSize: 1.6, gapSize: 1.4, transparent: true, opacity: 0.8 }));
  plan.frustumCulled = false; scene.add(over(plan));

  // ---------------------------------------------------------------- camera: follows the beetle until dragged
  let cz = R.start.z, follow = true, aspect = 1;
  const spanZ = () => SPAN_X * aspect;
  const clampZ = z => { const h = spanZ() / 2; return clamp(z, Math.min(h - 12, R.length / 2), Math.max(R.length - h + 12, R.length / 2)); };
  function aim() {
    const h = SPAN_X / 2, w = spanZ() / 2;
    cam.left = -w; cam.right = w; cam.top = h; cam.bottom = -h; cam.updateProjectionMatrix();
    cam.position.set(UP, 100, cz); cam.lookAt(UP, 0, cz);
  }

  // view: { local } for the minimap round an avatar, else the Map station's chart with the bag's lenses
  function sync(S, I, dt, asp, me, view = CHART_VIEW) {
    aspect = asp;
    if (!S.map) return;
    syncFog(S.map.seen);
    plants.visible = !!view.local || !!view.lens?.('forage');
    const Bt = I.beetle;
    beetle.position.set(Bt.x, 2, Bt.z); beetle.rotation.y = Bt.h;
    // avatars out in the forest
    const out = new Set();
    for (const p of Object.values(S.players)) {
      if (p.mode !== 'exit' || !p.av) continue;
      const a = avatarMark(p); a.g.position.set(p.av.x, 2, p.av.z); a.g.rotation.y = p.av.heading || 0; out.add(p.id);
    }
    for (const [id, a] of avs) if (!out.has(id)) { scene.remove(a.g); avs.delete(id); }
    // markers and the dotted plan from the beetle through them in order
    const marks = S.map.marks, t = U.time.value;
    pins.forEach((g, i) => { g.visible = i < marks.length; });
    marks.forEach((m, i) => { const g = pin(i); g.visible = true; g.position.set(m.x, 3, m.z); const k = i === 0 ? 1 + Math.sin(t * 5) * 0.18 : 0.8; g.scale.setScalar(k); g.userData.glow.material.opacity = i === 0 ? 0.55 : 0.2; });
    planPos[0] = Bt.x; planPos[1] = 3; planPos[2] = Bt.z;
    marks.forEach((m, i) => { planPos[(i + 1) * 3] = m.x; planPos[(i + 1) * 3 + 1] = 3; planPos[(i + 1) * 3 + 2] = m.z; });
    planGeo.setDrawRange(0, marks.length ? marks.length + 1 : 0); planGeo.attributes.position.needsUpdate = true; plan.computeLineDistances();
    for (const f of featureMarks) f.sync(S, t, view);
    // the camera eases after the beetle (looking a little ahead) unless someone dragged the chart
    if (follow) cz += (clampZ(Bt.z + spanZ() * 0.18) - cz) * ease(4, dt);
    cz = clampZ(cz); aim();
  }
  // the world point under normalised screen coords (-1..1, y up)
  function pick(nx, ny) { return { x: UP + ny * SPAN_X / 2, z: cz + nx * spanZ() / 2 }; }
  // drag the chart by px screen pixels (of a view widthPx wide): dragging right shows what lies behind
  function panBy(px, widthPx) { follow = false; cz = clampZ(cz - px / widthPx * spanZ()); aim(); }
  function recenter() { follow = true; }
  // a world point on screen, as normalised coords (tests and the HUD)
  function toScreen(x, z) { return { x: (z - cz) / (spanZ() / 2), y: (x - UP) / (SPAN_X / 2) }; }
  // ---------------------------------------------------------------- the local minimap (out as an avatar)
  const localCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400), lf = new THREE.Vector2(0, 1);
  const local = { x: 0, z: 0, halfH: 1, aspect: 1 };
  function aimLocal(x, z, fx, fz, halfH, asp, see = 0) {
    const n = Math.hypot(fx, fz); if (n > 1e-4) lf.set(fx / n, fz / n);
    Object.assign(local, { x, z, halfH, aspect: asp });
    localCam.left = -halfH * asp; localCam.right = halfH * asp; localCam.top = halfH; localCam.bottom = -halfH; localCam.updateProjectionMatrix();
    localCam.up.set(lf.x, 0, lf.y); localCam.position.set(x, 100, z); localCam.lookAt(x, 0, z);
    fogMat.uniforms.hole.value.set(x, z, see);
  }
  // after drawing the minimap: the chart has no hole
  function endLocal() { fogMat.uniforms.hole.value.z = 0; }
  // a world point on the minimap: normalised coords (-1..1, y up = the way you look)
  function toLocal(x, z) {
    const dx = x - local.x, dz = z - local.z, up = dx * lf.x + dz * lf.y, rt = -dx * lf.y + dz * lf.x;   // the camera's right is up x world-up = (-fz, fx)
    return { x: rt / (local.halfH * local.aspect), y: up / local.halfH };
  }
  // how many things each of the bag's lenses would show (its count on the bag's card): plants on uncovered ground,
  // and each feature's own count
  let plantKey = null, plantN = 0;
  function counts(S) {
    const out = {}; if (!S.map) return out;
    if (plantKey !== fogKey) { plantKey = fogKey; plantN = PLANTS.filter(p => isSeen(S, world, p.x, p.z)).length; }
    out.forage = plantN;
    for (const f of featureMarks) if (f.lens && f.count) out[f.lens] = (out[f.lens] || 0) + f.count(S);
    return out;
  }
  aim();
  return { scene, cam, sync, counts, get plantsShown() { return plants.visible; }, pick, panBy, recenter, toScreen, get panned() { return !follow; }, get centerZ() { return cz; }, fogTex,
    localCam, aimLocal, endLocal, toLocal };
}
