// Sky treasures (sim/sky.js), in the client: dandelion puffs, maple seeds and bottles of white brew drifting high over the
// route, built when the cafe comes near, and the flash and toast when the Bird sweeps one up.
import { skyOf, skyPos } from '../../sim/sky.js';
import { makeSkyTreasure, SKY_TINT } from '../../art/sky.js';

export const client = {
  id: 'sky',
  toasts: {
    skyTreasure(e, me, ui) {
      if (e.kind === 'puff') ui.toast(`+${Math.round(e.glow || 0)}`, '#ffcf6b');
      else if (e.kind === 'pebble') { if (e.pebbles) ui.toast(`+${e.pebbles} pebbles`, '#d9c9a8'); }
      else if (e.kind === 'bottle') ui.toast('Bottles full', '#eaf6ff');
    },
  },
  view({ scene, world, near: NEAR, pop }) {
    const list = skyOf(world), views = new Map(), at = {};
    function sync(S, I, dt, time) {
      const B = I.beetle, T = S.sky; if (!T) return;
      for (let k = 0; k < list.length; k++) {
        const it = list[k], near = Math.abs(it.z - B.z) < NEAR && Math.abs(it.x - B.x) < NEAR && !(it.yard && !S.lobby); let v = views.get(k);
        if (T[k] && v && !v.done) { v.update(time, dt); continue; }   // just caught: let its flash play out
        if (T[k] || !near) { if (v) { scene.remove(v.root); v.dispose(); views.delete(k); } continue; }
        if (!v) { v = makeSkyTreasure(it.kind); scene.add(v.root); views.set(k, v); }
        skyPos(world, it, S.time || 0, at); v.root.position.set(at.x, at.y, at.z); v.update(time, dt);
      }
    }
    function onEvent(e) {
      if (e.type !== 'skyTreasure') return false;
      views.get(e.k)?.caught();
      pop(SKY_TINT[e.kind], e.x, e.y, e.z, 2.2, 0.9);
      return true;
    }
    return { sync, onEvent };
  },
};
