// Floating mines (sim/mines.js) in the client: the thistle mines drifting high over the route (their cores throb
// faster as one creeps toward an Overseer), the burst when one goes off or an arrow pops it, their marks on the Map and
// the minimap once spotted, and their toasts.
import * as THREE from 'three';
import { makeMine, MINE_LOOK } from '../../art/mines.js';
import { halo } from '../../art/assets.js';
import { badgeTexture } from './traps.js';
import { minesOf, minePos, TICK } from '../../sim/index.js';

const css = hex => '#' + hex.toString(16).padStart(6, '0');
export const client = {
  id: 'mines',
  toasts: {
    mineBoom: (e, me, ui) => ui.toast(e.who === me?.id ? `Mine! −${e.glow}` : `−${e.glow}`, css(MINE_LOOK.core)),
    mineShot: (e, me, ui) => { if (e.by === me?.id) ui.toast(`+${e.glow}`, '#ffcf6b'); },
  },
  view({ scene, world, near: NEAR, pop }) {
    const L = minesOf(world), MK = world.content.balance.mines; if (!L.length || !MK) return { sync() {}, onEvent: () => false };
    const views = L.map(() => { const m = makeMine(); m.root.visible = false; scene.add(m.root); return m; });
    const at = {};
    function sync(S, I, dt, time) {
      const B = I.beetle, T = S.mines; if (!T) return;
      const ovs = Object.values(S.players).filter(p => p.mode === 'exit' && p.av?.kind === 'overseer' && !p.av.daze);
      for (let k = 0; k < L.length; k++) {
        const m = L[k], v = views[k], st = T[k];
        if (!st.a) { if (v.root.visible && !v.done) v.set(time, dt); else v.root.visible = false; continue; }   // let a burst play out
        const near = Math.abs(m.z - B.z) < NEAR * 1.6 && Math.abs(m.x - B.x) < NEAR * 1.6;
        v.root.visible = near; if (!near) continue;
        const q = minePos(world, m, st, (S.time || 0) - (1 - (I.alpha ?? 1)) * TICK, at);   // eased between ticks
        v.root.position.set(q.x, q.y, q.z);
        let alert = 0; for (const p of ovs) alert = Math.max(alert, 1 - Math.hypot(p.av.x - q.x, p.av.z - q.z) / MK.sense);
        v.set(time, dt, { alert });
      }
    }
    function onEvent(e) {
      if (e.type !== 'mineBoom' && e.type !== 'mineShot' && e.type !== 'mineSpot') return false;
      const v = views[e.k]; if (!v) return true;
      if (e.type === 'mineBoom') { v.root.visible = true; v.burst(); pop(MINE_LOOK.core, e.x, e.y, e.z, 4.5, 1); pop(0xffd0a0, e.x, e.y, e.z, 2, 1); }
      if (e.type === 'mineShot') { v.root.visible = true; v.burst(); pop(0xffcf6b, e.x, e.y, e.z, 2.6, 0.9); }
      return true;
    }
    return { sync, onEvent };
  },
  // marks on the Map station's chart and the local minimap (map-view.js): each spotted mine still floating
  chart({ scene, world, over }) {
    const L = minesOf(world); if (!L.length) return { sync() {} };
    const marks = L.map(m => {
      const g = new THREE.Group();
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture('mine', MINE_LOOK.core), transparent: true, depthWrite: false }));
      s.scale.setScalar(3.6); g.add(s); g.add(halo(MINE_LOOK.core, 5.5, 0.3));
      g.position.set(m.x, 3, m.z); g.visible = false; scene.add(over(g)); return g;
    });
    return {
      sync(S) {
        const T = S.mines; if (!T) return;
        L.forEach((m, k) => { const g = marks[k]; g.visible = !!T[k].s && !!T[k].a; if (g.visible) g.position.set(m.x + T[k].dx, 3, m.z + T[k].dz); });
      },
    };
  },
};
