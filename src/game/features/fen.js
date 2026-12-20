// The Mistfen's scenery (content/route-fen.js): reed beds with cattails, and lily pads on the water. Decor only, one
// batch a few beds along the road, hidden past the fog like the rest of the scenery. Roads without them draw nothing.
import { makeBatch } from '../../art/batch.js';
import { addReeds, addLily } from '../../art/fen.js';
import { makeRandom } from '../../sim/index.js';

export const client = {
  id: 'fen',
  view({ scene, world, hgt, farCull }) {
    const R = world.route, reeds = [...(R.reeds || [])].sort((a, b) => a[1] - b[1]), lilies = R.lilies || [];   // (batched along the road: sorted by z)
    if (!reeds.length && !lilies.length) return {};
    const rnd = makeRandom((R.worldSeed | 0) * 211 + 5);
    for (let i = 0; i < reeds.length; i += 6) {
      const B = makeBatch(), part = reeds.slice(i, i + 6);
      for (const [x, z, r] of part) addReeds(B, x, z, r, rnd, hgt);
      const g = B.build(); g.name = 'reeds'; scene.add(g);
      farCull?.(g, Math.min(...part.map(p => p[1] - p[2])) - 4, Math.max(...part.map(p => p[1] + p[2])) + 4);
    }
    if (lilies.length) {
      const B = makeBatch(), y = world.WATER_Y + 0.02;
      for (const [x, z] of lilies) addLily(B, x, y, z, 0.7 + rnd() * 0.6, rnd() * 6.28, rnd());
      const g = B.build(); g.name = 'lilies'; scene.add(g);
      farCull?.(g, Math.min(...lilies.map(p => p[1])) - 3, Math.max(...lilies.map(p => p[1])) + 3);
    }
    return {};
  },
};
