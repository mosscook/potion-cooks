// The static world of a route: terrain functions plus the rocks, generated from route.worldSeed.
// Nothing here changes during a run, so it is rebuilt from content on every machine instead of being sent around.
// genWorld keeps the original prototype's random order, so the client can continue the same generator
// (world.decorRandom) for grass and decor and the forest looks exactly as before.
import { makeTerrain } from './terrain.js';
import { makeRandom } from './rng.js';
import { placePlants } from './forage.js';
import { placeCaches } from './caches.js';
import { makePerches, standAt } from './perches.js';
import { addVines } from './climb.js';
import { makeBrambles, inPatch } from './brambles.js';
import { placeTraps } from './traps.js';
import { yardPlants, yardCaches } from './yard.js';

export function makeWorld(content) {
  const route = content.route, T = makeTerrain(route), perches = addVines(makePerches(route, T, content.balance.forage?.high), content.balance.climb);   // vines up the Beast-only ones (sim/climb.js)
  const rnd = makeRandom(route.worldSeed), R = (a, b) => a + (b - a) * rnd();
  const rocks = [];   // every rock, for drawing: { x, z, r, rot, collide }
  const add = (x, z, r, collide = true) => rocks.push({ x, z, r, rot: R(0, 6.28), collide });
  const solid = () => rocks.filter(o => o.collide);
  for (const [x, z, r] of route.rocks.fixed) add(x, z, r);
  const cz = route.creek.z, F = T.FLOOR, ZT = route.town.z, ZE = route.length;   // valley floor half-width, the town, the end
  const RK = route.rocks, SP = RK.spread || { x: F + 3, z: [30, ZT - 10] };
  // big rocks until there are `total`, clear of the path, the creek, each other, perches (and fern beds, with ferns)
  const scatter = (total, tries, at, ferns = false) => {
    for (let i = 0; i < tries && solid().length < total; i++) {
      const [x, z] = at(), r = R(2.2, 4.2);
      if (T.pathDist(x, z) < r + 5.5 || Math.abs(z - cz) < 12 || solid().some(o => Math.hypot(o.x - x, o.z - z) < o.r * 0.92 + r + 3)
        || perches.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 3) || (ferns && T.fernAt(x, z) > 0)) continue;
      add(x, z, r);
    }
  };
  scatter(RK.random, 140, () => [R(-SP.x, SP.x), R(SP.z[0], SP.z[1])]);   // (the first valley: the same draws as before it grew)
  for (let z = 0; z < ZE + 5; z += R(7, 11)) for (const s of [-1, 1]) add(s * R(F + 7, F + 13), z, R(4, 7));
  if (RK.more) {   // the widened sides and the Fernwood: anywhere on the floor the first valley's scatter didn't reach
    for (const [x, z, r] of RK.more.fixed || []) add(x, z, r);
    scatter(solid().length + (RK.more.random || 0), 160, () => { for (;;) { const x = R(-(F + 3), F + 3), z = R(30, ZT - 10); if (Math.abs(x) > SP.x || z > SP.z[1]) return [x, z]; } }, true);
  }
  for (let i = 0; i < 110; i++) { const x = R(-(F + 4), F + 4), z = R(5, ZE - 5); if (T.pathDist(x, z) > 2.5 && Math.abs(z - cz) > 9 && !perches.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1)) add(x, z, R(0.3, 0.8), false); }
  // the bramble mazes (sim/brambles.js) clear the rocks where they grow (after the draws, so the generator's order holds)
  const brambles = makeBrambles(route, T, route.worldSeed);
  for (let i = rocks.length - 1; i >= 0; i--) { const o = rocks[i]; if (brambles.some(b => inPatch(b, o.x, o.z, o.r * 0.92 + 1))) rocks.splice(i, 1); }
  // collision circles are a touch smaller than the drawn rock. Avatars climb onto perches, so they collide with the
  // rocks only (rockColliders) and with perch walls by height (sim/perches.js); the beetle walks round both.
  const rockColliders = rocks.filter(o => o.collide).map(o => ({ x: o.x, z: o.z, r: o.r * 0.92 }));
  const colliders = [...rockColliders, ...perches.map(o => ({ x: o.x, z: o.z, r: o.r }))];
  const bot = Object.fromEntries(content.bots.map(b => [b.id, b]));
  const patrons = Object.fromEntries((content.patrons || []).map(p => [p.id, p]));   // patron kinds by id
  const plants = placePlants(content, T, rocks, perches, brambles);   // ingredient plants (sim/forage.js), from their own generator
  const caches = placeCaches(content, T, rocks, perches, plants, brambles);   // the Waiter's energy: shrubs, hives, cracks (sim/caches.js)
  const traps = placeTraps(content, T, rocks, perches, plants, brambles, caches);   // boobytraps, one kind per avatar (sim/traps.js)
  plants.push(...yardPlants(content, T)); caches.push(...yardCaches(content, T));   // the practice yard round the glade, last so nothing above moves (sim/yard.js)
  const P = content.balance.perch || { stepUp: 0.3, edge: 0.15, pad: 0.35 };
  // the surface something at height y stands on at (x, z): the ground, or a perch top it is up on
  const surfaceAt = (x, z, y) => standAt(perches, T, P, x, z, y);
  return { content, route, ...T, rocks, colliders, rockColliders, perches, brambles, surfaceAt, bot, patrons, plants, caches, traps, decorRandom: rnd, cafe: cafeGeometry(content) };
}

// numbers the sim needs from the cafe's body shape (no three.js): where sipping spirits stand on the shell,
// and where drinks leave the launcher, both in the beetle's local frame
export function cafeGeometry(content) {
  const st = content.beetles[content.looks.cafe.beetle] || content.beetles.sleek;
  if (st.sim) return { shellTop: st.sim.shellTop, launcher: { ...st.sim.launcher } };   // bodies that state their own numbers (cozy)
  const { E, y } = st, gun = st.gun ?? 1, zE = -0.8 * E[2] / 1.7;
  return {
    shellTop: y + E[1] * Math.sqrt(Math.max(0, 1 - (0.9 / E[0]) ** 2)),
    // turret sits on the wing covers; the barrel tip is 2.2 out along a pivot tipped up 0.7 rad
    launcher: { y: y + E[1] * 0.98 + gun * (0.22 + 2.2 * Math.sin(0.7)), z: zE, reach: gun * 2.2 * Math.cos(0.7) },
  };
}
