// Will-o'-wisps over the Mistfen (sim/wisps.js), in the client: the drifting lights near the cafe, gone while caught,
// a flash and a toast when one is caught. The glowing seeds are one instanced mesh (one draw for them all; the halos
// are drawn together anyway), so the wisps cost a single draw call however many are near.
import { wispsOf, wispPos } from '../../sim/wisps.js';
import * as THREE from 'three';
import { makeWisp, FEN } from '../../art/fen.js';

export const client = {
  id: 'wisps',
  toasts: { wisp: (e, me, ui) => ui.toast(`+${Math.round(e.glow || 0)}`, '#bff7ea') },
  view({ scene, world, near: NEAR, pop }) {
    const list = wispsOf(world); if (!list.length) return {};
    const views = new Map(), at = {}, o = new THREE.Object3D();
    const seeds = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: FEN.wisp }), list.length);
    seeds.name = 'wisps'; seeds.frustumCulled = false; seeds.count = 0; scene.add(seeds);
    function sync(S, I, dt, time) {
      const B = I.beetle, L = S.wisps; let n = 0;
      for (let k = 0; k < list.length; k++) {
        const it = list[k], near = !!L && Math.abs(it.z - B.z) < NEAR + 20 && !(L[k] > 0); let v = views.get(k);
        if (!near) { if (v) v.g.visible = false; continue; }
        if (!v) { v = makeWisp(); v.g.remove(v.core); scene.add(v.g); views.set(k, v); }
        wispPos(world, it, S.time || 0, at); v.g.position.set(at.x, at.y, at.z); v.g.visible = true; v.tick(time + k);
        o.position.copy(v.g.position); o.rotation.copy(v.core.rotation); o.updateMatrix(); seeds.setMatrixAt(n++, o.matrix);
      }
      seeds.count = n; seeds.visible = n > 0; seeds.instanceMatrix.needsUpdate = true;
    }
    function onEvent(e) {
      if (e.type !== 'wisp') return false;
      pop(FEN.wisp, e.x, e.y, e.z, 2.6, 0.9); return true;
    }
    return { sync, onEvent };
  },
};
