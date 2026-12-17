// The practice yard (Moss, 2026-12-17: "renewing foraging and treasure" in the practice lobby): a few ingredient plants,
// energy shrubs and hives round the Lantern Glade, and sky puffs over it, from balance.lobby.yard (content/lobby.js).
// They join the world's own lists (world.plants, world.caches, sim/sky.js skyOf), after everything the route places,
// so every machine builds them the same and nothing already placed moves. Each is marked yard: true.
// They are in every world (a room's world is the same for its lobby and its runs) but only there in the practice lobby:
// yardOff(S, item) is true for a yard item outside it, and every system that picks, hits, catches or draws one skips
// it then. In the lobby they renew within seconds and every plant is ripe (sim/lobby.js).
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';

// a yard item outside the practice lobby: not there
export const yardOff = (S, item) => !!item?.yard && !S?.lobby;

const yardOf = content => content.balance.lobby?.yard || null;
const fix = v => +v.toFixed(2);

// ingredient plants: { g, x, z, y, ph, rot, yard } like placePlants' (T: terrain functions)
export function yardPlants(content, T) {
  const Y = yardOf(content); if (!Y?.plants) return [];
  const ids = (content.ingredients || []).map(g => g.id), rnd = makeRandom(9091);
  return Y.plants.filter(([id]) => ids.includes(id)).map(([id, x, z]) => ({ g: ids.indexOf(id), x, z, y: T.hgt(x, z), ph: rnd(), rot: rnd() * Math.PI * 2, yard: true }));
}
// energy caches: shrubs and hives like placeCaches' (no cracks: they need a big stone)
export function yardCaches(content, T) {
  const Y = yardOf(content); if (!Y?.caches || !content.balance.caches) return [];
  const rnd = makeRandom(9137), out = [];
  for (const [kind, x, z, bx, bz] of Y.caches) {
    if (kind === 'shrub') out.push({ kind, x, z, y: T.hgt(x, z), rot: fix(rnd() * Math.PI * 2), yard: true });
    else if (kind === 'hive') out.push({ kind, x, z, y: T.hgt(x, z), bx, bz, by: T.hgt(bx, bz), rot: fix(rnd() * Math.PI * 2), yard: true });
  }
  return out;
}
// sky puffs (Glow only) for sim/sky.js skyOf: { kind: 'puff', x, z, y, ph, yard }
export function yardSky(content) {
  const Y = yardOf(content); if (!Y?.sky) return [];
  return Y.sky.map(([x, z, y], i) => ({ kind: 'puff', x, z, y, ph: fix(1.3 + i * 1.7), yard: true }));
}
