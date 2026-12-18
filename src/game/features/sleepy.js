// Sleepy brew drops (sim/sleepy.js) in the client: the bottles tumbling down from the Overseer, the white splash
// spreading where one bursts, a few drifting z's over every dozing patron, and the toasts.
import * as THREE from 'three';
import { makeSleepyBottle, makeSplashRing, zTexture, MINE_LOOK } from '../../art/mines.js';

export const client = {
  id: 'sleepy',
  toasts: {
    sleepySplash: (e, me, ui) => { if (e.by === me?.id && e.n) ui.toast(`Zz ${e.n}`, '#eaf6ff'); },
  },
  positions(S, put) { for (const d of S.sleepy?.drops || []) put('Z', d); },
  view({ scene, world, pop, spiritPoint }) {
    const R = world.content.balance.sleepy?.radius ?? 3;
    const bottles = new Map(), spare = [], rings = [], zs = [], v3 = new THREE.Vector3();
    const zMat = new THREE.SpriteMaterial({ map: zTexture(), transparent: true, depthWrite: false });
    function sync(S, I, dt, time) {
      // bottles falling: one per drop, tumbling, eased between ticks
      const live = new Set();
      for (const d of S.sleepy?.drops || []) {
        live.add(d.id); let b = bottles.get(d.id);
        if (!b) { b = spare.pop() || makeSleepyBottle(); b.visible = true; b.rotation.set(0, 0, 0); scene.add(b); bottles.set(d.id, b); }
        const q = I.pos('Z', d); b.position.set(q.x, q.y, q.z); b.rotation.x += dt * 5; b.rotation.z += dt * 3;
      }
      for (const [id, b] of bottles) if (!live.has(id)) { scene.remove(b); bottles.delete(id); spare.push(b); }
      // splashes spreading
      for (const r of rings) if (r.root.visible && !r.update(dt)) r.root.visible = false;
      // z's over dozing patrons: two each, drifting up and fading in turn
      let n = 0;
      for (const s of S.spirits) {
        if (!(s.sleep > 0) || !spiritPoint(s.id, v3)) continue;
        for (let j = 0; j < 2; j++) {
          let z = zs[n]; if (!z) { z = new THREE.Sprite(zMat.clone()); z.renderOrder = 3; scene.add(z); zs[n] = z; }
          const u = (time * 0.6 + j * 0.5 + (s.id % 7) * 0.13) % 1;
          z.visible = true; z.position.set(v3.x + 0.15 + u * 0.25, v3.y + 0.35 + u * 0.7, v3.z);
          z.scale.setScalar(0.18 + u * 0.16); z.material.opacity = Math.sin(u * Math.PI) * 0.95; n++;
        }
      }
      for (let i = n; i < zs.length; i++) zs[i].visible = false;
    }
    function onEvent(e) {
      if (e.type === 'sleepySplash') {
        let r = rings.find(o => !o.root.visible); if (!r) { r = makeSplashRing(R); scene.add(r.root); rings.push(r); }
        r.restart(); r.root.visible = true; r.root.position.set(e.x, e.y, e.z);
        pop(MINE_LOOK.sleepy, e.x, e.y + 0.4, e.z, 2.4, 0.9);
        return true;
      }
      return e.type === 'sleepyDrop' || e.type === 'sleepyWake';
    }
    return { sync, onEvent };
  },
};
