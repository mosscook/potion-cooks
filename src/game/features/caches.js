// The Waiter's energy caches (sim/caches.js), in the client: shrubs, hives and cracks, and the motes that stream into
// the Waiter's tank when one pays out.
import * as THREE from 'three';
import { addCacheBody, makeCacheBit } from '../../art/caches.js';
import { makeBatch } from '../../art/batch.js';

export const client = {
  id: 'caches',
  view({ scene, world, near: NEAR, avatarView }) {
    // shrub stems and leaves and the hive stalks never change: one batch. The glowing part of each is a small object,
    // drawn only near the beetle.
    const CB = world.content.balance.caches || {}, HANG = CB.hive?.hang ?? 2.5, cacheBits = []; let yard = null;
    if (world.caches?.length) {
      // the practice yard's shrubs and hives (sim/yard.js) in a batch of their own, drawn only in the lobby
      const PB = makeBatch(), YB = makeBatch(); for (const c of world.caches) addCacheBody(c.yard ? YB : PB, c, HANG);
      const g = PB.build(); g.name = 'cacheBodies'; scene.add(g);
      if (world.caches.some(c => c.yard)) { yard = YB.build(); yard.name = 'yardCaches'; yard.visible = false; scene.add(yard); }
      for (const c of world.caches) { const b = makeCacheBit(c, HANG); b.root.position.set(c.x, c.y, c.z); b.root.visible = false; scene.add(b.root); cacheBits.push(b); }
    }
    function cachesSync(S, B, time, dt) {
      const T = S.caches;
      if (yard) yard.visible = !!S.lobby;
      world.caches?.forEach((c, k) => {
        const b = cacheBits[k], near = Math.abs(c.z - B.z) < NEAR && Math.abs(c.x - B.x) < NEAR && !(c.yard && !S.lobby);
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
        const v = avatarView(m.pid);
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
    return {
      sync(S, I, dt, time) { cachesSync(S, I.beetle, time, dt); energySync(dt); },
      onEvent(e) { if (e.type !== 'cache') return false; cacheBits[e.k]?.hit(e.act); if (e.act === 'energy') energyBurst(e); return true; },
    };
  },
};
