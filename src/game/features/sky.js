// Sky treasures (sim/sky.js), in the client: dandelion puffs, maple seeds and tower seeds drifting high over the
// route, built when the cafe comes near, and the flash and toast when the Overseer sweeps one up.
import { skyOf, skyPos } from '../../sim/sky.js';
import { makeSkyTreasure, SEED_TINT } from '../../art/sky.js';

const TOWER_NAME = { sprinkler: 'Sprinkler', snare: 'Snare', lure: 'Lure', glowcap: 'Glowcap' };
const css = c => '#' + c.toString(16).padStart(6, '0');
export const client = {
  id: 'sky',
  toasts: {
    skyTreasure(e, me, ui) {
      if (e.kind === 'puff') ui.toast(`+${Math.round(e.glow || 0)}`, '#ffcf6b');
      else if (e.kind === 'pebble') { if (e.pebbles) ui.toast(`+${e.pebbles} pebbles`, '#d9c9a8'); }
      else if (e.kind === 'seed') ui.toast(`${TOWER_NAME[e.tower] || 'Tower'} ◆`, css(SEED_TINT[e.tower] ?? 0xffffff));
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
        if (!v) { v = makeSkyTreasure(it.kind, it.tower); scene.add(v.root); views.set(k, v); }
        skyPos(world, it, S.time || 0, at); v.root.position.set(at.x, at.y, at.z); v.update(time, dt);
      }
    }
    function onEvent(e) {
      if (e.type !== 'skyTreasure') return false;
      views.get(e.k)?.caught();
      pop(e.kind === 'seed' ? SEED_TINT[e.tower] ?? 0xffffff : e.kind === 'pebble' ? 0xd9c9a8 : 0xffcf6b, e.x, e.y, e.z, 2.2, 0.9);
      return true;
    }
    return { sync, onEvent };
  },
};
