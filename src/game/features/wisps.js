// Will-o'-wisps over the Mistfen (sim/wisps.js), in the client: the drifting lights near the cafe, gone while caught,
// a flash and a toast when one is caught.
import { wispsOf, wispPos } from '../../sim/wisps.js';
import { makeWisp, FEN } from '../../art/fen.js';

export const client = {
  id: 'wisps',
  toasts: { wisp: (e, me, ui) => ui.toast(`+${Math.round(e.glow || 0)}`, '#bff7ea') },
  view({ scene, world, near: NEAR, pop }) {
    const list = wispsOf(world); if (!list.length) return {};
    const views = new Map(), at = {};
    function sync(S, I, dt, time) {
      const B = I.beetle, L = S.wisps; if (!L) { for (const v of views.values()) v.g.visible = false; return; }
      for (let k = 0; k < list.length; k++) {
        const it = list[k], near = Math.abs(it.z - B.z) < NEAR + 20 && !(L[k] > 0); let v = views.get(k);
        if (!near) { if (v) v.g.visible = false; continue; }
        if (!v) { v = makeWisp(); scene.add(v.g); views.set(k, v); }
        wispPos(world, it, S.time || 0, at); v.g.position.set(at.x, at.y, at.z); v.g.visible = true; v.tick(time + k);
      }
    }
    function onEvent(e) {
      if (e.type !== 'wisp') return false;
      pop(FEN.wisp, e.x, e.y, e.z, 2.6, 0.9); return true;
    }
    return { sync, onEvent };
  },
};
