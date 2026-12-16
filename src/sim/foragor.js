// The Foragor (Moss, 2026-12-16: "Add a foraging bot"): a little stone golem the cafe gets with the Foragor evolution
// (Crew, tier 1; content/evolutions.js). Like every bot it is switched on and off at the Automate station
// (S.cafe.bots.forage; content/bots.js). While on, when the cafe has stood still a moment, it climbs out of the hatch, walks to
// the nearest ripe plant the family has scouted (the Map station's fog is lifted there) within reach of the cafe,
// picks it, and carries it back to the pantry. It only picks what it can reach from the ground (never a perch top,
// never inside a bramble maze), and it hurries home as soon as the cafe walks on. Each trip costs a little Glow.
// So scouting (the Beast lifts the fog) and stopping in the right place (planned at the Map) feed the brewing.
// With the Navigator on, the cafe stops for it when the pantry runs low (sim/crew.js); it goes first for a topping a
// ticket is waiting for, and keeps away from ferals (it turns back if one comes near).
// Numbers: content/foragor.js.
//
//   S.foragor   { st: 'in' | 'out' | 'pick' | 'back', x, y, z, h (heading), k (plant) | -1, carry (ingredient) | -1,
//                 t (seconds in this state), still (seconds the cafe has stood still) }
//
// Events: forageOut { plant, ing }, foraged { ing, plant } (picked), forageIn { ing } (on the shelf),
//         foragePantryFull.
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { ripe, pantryCount, newPantry } from './forage.js';
import { isSeen } from './map.js';
import { inPatch } from './brambles.js';

const F = world => world.content.balance.foragor;
// on: the family owns it (or a tester forced the bots open) and someone switched it on at Automate
export const hasForagor = S => !!S.cafe?.bots?.forage;

// the plants it may go for from the cafe at (x, z): ripe, scouted, on the ground, outside the thickets, in reach,
// with no feral near; a topping a ticket on the rail is waiting for counts as nearer (team play: sim/crew.js)
export function foragorTarget(S, world, x, z) {
  const P = F(world), T = world.content.balance.crew?.forage || {}, wanted = toppingsWanted(S);
  let best = -1, bd = Infinity;
  world.plants.forEach((p, k) => {
    const d = Math.hypot(p.x - x, p.z - z), sc = d - (wanted.has(p.g) ? T.wanted || 0 : 0);
    if (d > P.reach || sc >= bd || p.y - world.hgt(p.x, p.z) > 0.8 || !ripe(S, world, k) || !isSeen(S, world, p.x, p.z)) return;
    if ((world.brambles || []).some(b => inPatch(b, p.x, p.z, 0.5)) || feralNear(S, p.x, p.z, T.danger)) return;
    best = k; bd = sc;
  });
  return best;
}
// ingredients a ticket on the rail wants as a topping that the pantry doesn't hold
const toppingsWanted = S => new Set((S.orders?.rail || []).filter(t => t.top >= 0 && !t.topped && !(S.cafe.pantry?.[t.top] > 0)).map(t => t.top));
const feralNear = (S, x, z, r) => !!r && S.spirits.some(s => s.state === 'feral' && Math.hypot(s.x - x, s.z - z) < r);
// where it climbs in and out: the hatch, beside the cafe (world point)
const hatch = (S, world, api) => api.beetleToWorld(S.beetle, ...world.content.balance.avatar.out);

function walk(fo, tx, tz, sp, dt) {
  const dx = tx - fo.x, dz = tz - fo.z, d = Math.hypot(dx, dz);
  if (d < 1e-6) return 0;
  const s = Math.min(d, sp * dt); fo.x += dx / d * s; fo.z += dz / d * s; fo.h = Math.atan2(dx, dz);
  return d - s;
}

export function stepForagor(S, world, dt, ev, api) {
  const fo = S.foragor; if (!fo) return;
  const live = api.isLive(S), P = F(world), B = S.beetle;
  if (!hasForagor(S) || !live) { if (fo.st !== 'in') Object.assign(fo, { st: 'in', k: -1, carry: -1, t: 0 }); return; }
  fo.still = Math.abs(B.speed) < P.stillSpeed ? fo.still + dt : 0;
  fo.t += dt;
  const moving = fo.still === 0, h = hatch(S, world, api);
  if (fo.st === 'in') {
    Object.assign(fo, { x: h.x, z: h.z });
    if (fo.still < P.after || fo.t < P.rest) return;
    const max = S.cafe.stats?.pantry ?? world.content.balance.forage.pantry;
    if (pantryCount(S) >= max) return;
    const k = foragorTarget(S, world, B.x, B.z); if (k < 0) return;
    api.addGlow(S, -P.tripGlow * (S.cafe.stats?.bots ?? 1), 'bots');
    Object.assign(fo, { st: 'out', k, t: 0 }); ev.push({ type: 'forageOut', plant: k, ing: world.plants[k].g });
  } else if (fo.st === 'out') {
    const p = world.plants[fo.k];
    if (moving || !ripe(S, world, fo.k) || feralNear(S, fo.x, fo.z, world.content.balance.crew?.forage?.danger)) { Object.assign(fo, { st: 'back', t: 0 }); }   // the cafe walks on, someone else picked it, or a feral comes
    else if (walk(fo, p.x, p.z, P.speed, dt) < P.pickReach) Object.assign(fo, { st: 'pick', t: 0 });
  } else if (fo.st === 'pick') {
    if (moving) Object.assign(fo, { st: 'back', t: 0 });
    else if (fo.t >= P.pickTime) {
      if (ripe(S, world, fo.k)) {
        const p = world.plants[fo.k], g = world.content.ingredients[p.g];
        S.forage.plants[fo.k] = g.regrow; fo.carry = p.g; ev.push({ type: 'foraged', ing: p.g, plant: fo.k, x: p.x, y: p.y, z: p.z });
      }
      Object.assign(fo, { st: 'back', t: 0 });
    }
  } else if (fo.st === 'back') {
    if (walk(fo, h.x, h.z, moving ? P.hurry : P.speed, dt) < P.boardReach) {
      if (fo.carry >= 0) {
        const max = S.cafe.stats?.pantry ?? world.content.balance.forage.pantry;
        S.cafe.pantry ??= newPantry(world);
        if (pantryCount(S) < max) { S.cafe.pantry[fo.carry]++; ev.push({ type: 'forageIn', ing: fo.carry }); }
        else ev.push({ type: 'foragePantryFull' });
      }
      Object.assign(fo, { st: 'in', k: -1, carry: -1, t: 0 });
    }
  }
  fo.y = world.hgt(fo.x, fo.z);
}

export const feature = {
  id: 'foragor', version: 1, order: 56,   // after the map (54) has lifted this tick's fog
  init: () => ({ id: 1, st: 'in', x: 0, y: 0, z: 0, h: 0, k: -1, carry: -1, t: 0, still: 0 }),
  step: stepForagor,
};
