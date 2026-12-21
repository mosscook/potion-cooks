// The Bar's tells (sim/bar.js; Moss 2026-12-20: "preferences to infer from observation"). A patron never says how it
// likes its drink; it shows it, and anyone who looks can read it: the brewer at the Bar, or the family outside
// (the forager can see what the locals are craving). Each mood and each serve has its own little effect round the
// patron, drawn as a few instanced meshes so a crowd costs a handful of draw calls:
//
//   sleepy    drowsy rings drift slowly up off its head          (wants something bright, fizzy or spicy)
//   jittery   quick yellow sparks crackle round it               (wants something calm or sleepy)
//   gloomy    a little grey cloud hangs over it, dripping        (wants something warm or thick)
//   peckish   crumbs fall round its feet                         (wants something hearty, crunchy or fresh)
//   warm      chilly: pale frost puffs off it, drifting down     (garnish it with something warm)
//   cool      toasty: orange heat flecks waver up off it         (garnish it with something cool)
//   (a patron with no temperature, spirit.temp null, shows only its mood)
//
// Toasts for what happened at the Bar go out here too. How a patron's flame takes its bottle (a sigh, a nod, a
// sway or a hop, by the stars) is world-view.js's, with the other served effects. Client only: it reads spirit.mood
// and spirit.temp.
import * as THREE from 'three';

const ICON_Y = { strider: 2.6, hollow: 3.4, duskwing: 1.6, drifter: 1.7 };   // as world-view.js: over each kind's head
const SEE = 34;   // tells show for patrons this close to the camera
const MAX = 64;   // particles of each kind at once
// each particle kind: its shape, colour, life (s), how often a patron sheds one (s), and how it moves
const KINDS = {
  sleepy: { geo: () => new THREE.TorusGeometry(0.16, 0.025, 3, 10), color: 0xc8b8ff, life: 2.4, every: 0.8 },
  jittery: { geo: () => new THREE.TetrahedronGeometry(0.07, 0), color: 0xffe066, life: 0.35, every: 0.09 },
  gloomy: { geo: () => new THREE.OctahedronGeometry(0.045, 0), color: 0x7fb4ff, life: 0.7, every: 0.3 },
  peckish: { geo: () => new THREE.BoxGeometry(0.06, 0.06, 0.06), color: 0xc89a5a, life: 0.8, every: 0.28 },
  warm: { geo: () => new THREE.IcosahedronGeometry(0.11, 0), color: 0xd8f4ff, life: 1.6, every: 0.55 },
  cool: { geo: () => new THREE.PlaneGeometry(0.035, 0.26), color: 0xff9a4a, life: 1.1, every: 0.32 },
};
const CLOUD = 0x8a8f9a;

export const client = {
  id: 'bar',
  toasts: {
    barSmash(e, me, ui) { if (e.pid === me?.id) ui.toast('Off the end!', '#8ea3a6'); },
    barWrong(e, me, ui) { if (e.pid === me?.id) ui.toast('Not for them', '#8ea3a6'); },
    barRetarget(e, me, ui) { if (e.pid === me?.id) ui.toast('For the next one who wants it', '#8ea3a6'); },
    barDropped(e, me, ui) { if (e.pid === me?.id) ui.toast('Order dropped', '#8ea3a6'); },
    barNeeds(e, me, ui) { if (e.pid === me?.id && e.ing >= 0) ui.toast(`Needs ${ui.ING[e.ing].name}`, ui.ING[e.ing].css); },
    barSpecialsFull(e, me, ui) { if (e.pid === me?.id) ui.toast('Launcher full of specials', ui.GREY); },
  },
  view({ scene, spiritPoint }) {
    const mats = {}, meshes = {}, parts = {}, dummy = new THREE.Object3D(), p = new THREE.Vector3();
    for (const [k, K] of Object.entries(KINDS)) {
      mats[k] = new THREE.MeshBasicMaterial({ color: K.color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, fog: true });
      const m = new THREE.InstancedMesh(K.geo(), mats[k], MAX); m.count = 0; m.frustumCulled = false; m.name = 'tell-' + k; scene.add(m);
      meshes[k] = m; parts[k] = [];
    }
    // the gloomy ones' clouds: three flat puffs each, one instanced mesh for all of them
    const cloud = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.2, 0), new THREE.MeshBasicMaterial({ color: CLOUD, transparent: true, opacity: 0.85, depthWrite: false, fog: true }), MAX);
    cloud.count = 0; cloud.frustumCulled = false; cloud.name = 'tell-cloud'; scene.add(cloud);
    const clocks = new Map();   // sid -> { mood: seconds to its next particle, temp: ... }
    const rnd = () => Math.random() - 0.5;
    function shed(kind, x, y, z, s) {
      const list = parts[kind]; if (list.length >= MAX) return;
      const o = { x, y, z, vx: 0, vy: 0, vz: 0, t: 0, s, a: Math.random() * 6.28 };
      if (kind === 'sleepy') { o.x += rnd() * 0.3; o.vy = 0.35; o.vx = 0.12; }
      else if (kind === 'jittery') { const a = Math.random() * 6.28; o.vx = Math.cos(a) * 2.2; o.vz = Math.sin(a) * 2.2; o.vy = rnd() * 2; }
      else if (kind === 'gloomy') { o.y += 0.42 * s; o.x += rnd() * 0.35 * s; o.z += rnd() * 0.35 * s; o.vy = -1.4; }
      else if (kind === 'peckish') { o.y -= 0.35 * s; o.x += rnd() * 0.25; o.z += rnd() * 0.25; o.vx = rnd() * 0.8; o.vz = rnd() * 0.8; o.vy = 0.6; }
      else if (kind === 'warm') { const a = Math.random() * 6.28; o.vx = Math.cos(a) * 0.45; o.vz = Math.sin(a) * 0.45; o.vy = -0.15; }
      else if (kind === 'cool') { o.x += rnd() * 0.45 * s; o.z += rnd() * 0.45 * s; o.y -= 0.2 * s; o.vy = 0.8; }
      list.push(o);
    }
    return {
      sync(S, I, dt, time, cam) {
        // shed new particles off the patrons in view
        const seen = new Set(); let nc = 0;
        if (S.phase === 'play' && cam) for (const s of S.spirits) {
          if (!s.mood || s.decor || !(s.state === 'crave' || s.state === 'wait' || s.state === 'impatient')) continue;
          if (!spiritPoint(s.id, p)) continue;
          if (Math.abs(p.x - cam.position.x) > SEE || Math.abs(p.z - cam.position.z) > SEE) continue;
          seen.add(s.id);
          const k = 0.75, head = p.y - 0.4 + (ICON_Y[s.kind] ?? 1.5) * 0.72;
          let c = clocks.get(s.id); if (!c) { c = { m: Math.random() * KINDS[s.mood].every, t: Math.random() * (KINDS[s.temp]?.every ?? 1) }; clocks.set(s.id, c); }
          if ((c.m -= dt) <= 0) { c.m += KINDS[s.mood].every; shed(s.mood, p.x, head, p.z, k); }
          if (KINDS[s.temp] && (c.t -= dt) <= 0) { c.t += KINDS[s.temp].every; shed(s.temp, p.x, head, p.z, k); }
          if (s.mood === 'gloomy' && nc + 3 <= MAX) for (let j = 0; j < 3; j++) {   // its little cloud, bobbing
            dummy.position.set(p.x + (j - 1) * 0.2, head + 0.55 + Math.sin(time * 1.5 + j + s.id) * 0.04, p.z + (j === 1 ? 0.06 : 0));
            dummy.scale.set(j === 1 ? 1.2 : 0.9, 0.55, 0.9); dummy.rotation.set(0, j, 0); dummy.updateMatrix(); cloud.setMatrixAt(nc++, dummy.matrix);
          }
        }
        cloud.count = nc; cloud.instanceMatrix.needsUpdate = true;
        for (const id of [...clocks.keys()]) if (!seen.has(id)) clocks.delete(id);
        // move them along and draw them
        for (const [kind, list] of Object.entries(parts)) {
          const K = KINDS[kind], m = meshes[kind]; let n = 0;
          for (let i = list.length - 1; i >= 0; i--) {
            const o = list[i]; o.t += dt; if (o.t >= K.life) { list.splice(i, 1); continue; }
            const u = o.t / K.life;
            if (kind === 'peckish') o.vy -= 6 * dt;
            if (kind === 'cool') o.x += Math.sin(o.t * 9 + o.a) * 0.4 * dt;
            o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
            const sc = kind === 'sleepy' ? 0.6 + u * 1.2 : kind === 'warm' ? 0.5 + u * 1.3 : kind === 'jittery' ? 1 - u : 1 - u * 0.6;
            dummy.position.set(o.x, o.y, o.z); dummy.scale.setScalar(sc * o.s);
            if (kind === 'sleepy' || kind === 'cool') dummy.quaternion.copy(cam.quaternion);   // rings and heat flecks face you
            else dummy.rotation.set(o.a + o.t * 5, o.a, 0);
            dummy.updateMatrix(); m.setMatrixAt(n++, dummy.matrix);
          }
          m.count = n; m.instanceMatrix.needsUpdate = true;
        }
      },
    };
  },
};
