// The Beast's stealth potion pounce (sim/pounce.js) in the client. The Beast's crouch, leap and the bottle in its mouth
// are its art's (art/beast.js). Here: a ring on the ground where the pounce will land, drawn while a Beast crouches
// and kept through the leap, and the white splash where the bottle bursts.
import * as THREE from 'three';
import { polyline, circlePts } from '../../art/assets.js';
import { makeSplashRing } from '../../art/mines.js';
import { pounceSpot } from '../../sim/index.js';

const WHITE = 0xeaf6ff, SPLAT = 1.1;   // (seconds a splat takes to spread and fade)

export const client = {
  id: 'pounce',
  view({ scene, world, hgt, pop }) {
    const cfg = world.content.avatars.beast, P = cfg?.pounce;
    const aims = new Map(), bursts = [], splats = [];
    // a splat of white brew on the ground under the ring: a flat disc that spreads out to the splash and fades
    const splatGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
    const makeSplat = () => { const m = new THREE.Mesh(splatGeo, new THREE.MeshBasicMaterial({ color: WHITE, transparent: true, depthWrite: false })); m.renderOrder = 2; scene.add(m); return { m, t: 9 }; };
    // an aim ring: the splash's size, with a small one in the middle
    const makeAim = () => {
      const g = polyline(circlePts(1, 36, 0), WHITE, { loop: true }); g.material.transparent = true; g.material.depthWrite = false;
      const dot = polyline(circlePts(0.22, 12, 0), WHITE, { loop: true }); dot.material.transparent = true; g.add(dot);
      g.renderOrder = 3; scene.add(g); return g;
    };
    function sync(S, I, dt, time) {
      const live = new Set();
      if (P) for (const p of Object.values(S.players)) {
        const av = p.av; if (p.mode !== 'exit' || av?.kind !== 'beast' || !av.pounce) continue;
        const spot = pounceSpot(av, cfg); if (!spot) continue;
        live.add(p.id); let g = aims.get(p.id); if (!g) { g = makeAim(); aims.set(p.id, g); }
        const leap = av.pounce.ph === 'leap', r = P.splash * (leap ? 1 : 0.85 + 0.06 * Math.sin(time * 9));
        g.position.set(spot.x, hgt(spot.x, spot.z) + 0.06, spot.z); g.scale.set(r, 1, r);
        g.material.opacity = leap ? 0.9 : 0.55 + 0.3 * (av.pounce.k || 0); g.children[0].material.opacity = g.material.opacity;
      }
      for (const [id, g] of aims) if (!live.has(id)) { scene.remove(g); g.geometry.dispose(); aims.delete(id); }
      for (const r of bursts) if (r.root.visible && !r.update(dt)) r.root.visible = false;
      for (const q of splats) if (q.t < SPLAT) { q.t += dt; const u = Math.min(1, q.t / SPLAT), k = (P?.splash ?? 1.7) * (0.35 + 0.65 * (1 - (1 - u) ** 3)); q.m.scale.set(k, 1, k); q.m.material.opacity = 0.75 * (1 - u) ** 1.5; q.m.visible = u < 1; }
    }
    function onEvent(e) {
      if (e.type !== 'av') return false;
      if (e.act === 'boom' && e.by === 'pounce') {
        let r = bursts.find(o => !o.root.visible); if (!r) { r = makeSplashRing(P?.splash ?? 1.7); scene.add(r.root); bursts.push(r); }
        r.restart(); r.root.visible = true; r.root.position.set(e.x, e.y - (P?.height ?? 0.25) + 0.18, e.z);   // (a little up: on a slope the drawn ground can sit above the sim's)
        let q = splats.find(o => o.t >= SPLAT); if (!q) { q = makeSplat(); splats.push(q); }
        q.t = 0; q.m.visible = true; q.m.position.set(e.x, e.y - (P?.height ?? 0.25) + 0.12, e.z);
        pop(WHITE, e.x, e.y + 0.2, e.z, 3.2, 1);
        return true;
      }
      if (e.act === 'hit' && e.by === 'pounce') { pop(WHITE, e.x, e.y, e.z, 1.2, 0.9); return true; }
      return false;
    }
    return { sync, onEvent };
  },
};
