// Puddles on the Mistfen road (sim/puddles.js), in the client: the puddles themselves (one batch, hidden past the fog
// like the rest of the scenery) and a ring of ripples where an avatar splashes through.
import * as THREE from 'three';
import { makeBatch } from '../../art/batch.js';
import { addPuddle } from '../../art/fen.js';
import { polyline, circlePts } from '../../art/assets.js';

export const client = {
  id: 'puddles',
  view({ scene, world, hgt, farCull }) {
    const list = [...(world.route.puddles || [])].sort((a, b) => a[1] - b[1]); if (!list.length) return {};
    for (let i = 0; i < list.length; i += 6) {   // a batch per few puddles along the road
      const B = makeBatch(), part = list.slice(i, i + 6);
      for (const [x, z, r] of part) addPuddle(B, x, hgt(x, z), z, r, x + z);
      const g = B.build(); g.name = 'puddles'; scene.add(g);
      farCull?.(g, Math.min(...part.map(p => p[1] - p[2])), Math.max(...part.map(p => p[1] + p[2])));
    }
    const rings = [];
    return {
      sync(S, I, dt) {
        for (const q of [...rings]) { q.t += dt; q.m.scale.setScalar(0.4 + q.t * 2.4); q.m.material.opacity = 0.8 * (1 - q.t / 0.7); if (q.t > 0.7) { scene.remove(q.m); q.m.geometry.dispose(); rings.splice(rings.indexOf(q), 1); } }
      },
      onEvent(e) {
        if (e.type !== 'wade') return false;
        const m = polyline(circlePts(1, 20), 0xbfe6f2, { loop: true, o: 0.8 }); m.position.set(e.x, hgt(e.x, e.z) + 0.1, e.z); scene.add(m); rings.push({ m, t: 0 });
        return true;
      },
    };
  },
};
