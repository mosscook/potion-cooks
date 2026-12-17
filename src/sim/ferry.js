// The buddy ferry (Moss, 2026-12-17: "Add upgrade to let floating buddy transport forages back to cafe. Can be further
// upgraded for speed and capacity."). The buddy is the Waiter's mind eye, the little fairy that floats by its shoulder
// (art/waiter.js). Once the family owns the Buddy basket (a town upgrade, content/town.js), whatever the Waiter picks
// into its sling doesn't have to be walked home: the buddy takes it out of the sling, flies it to the hatch, drops it
// on the pantry shelves and flies back. Two more town upgrades make it better: Buddy wings (faster) and Bigger basket
// (more a trip). Numbers: content/ferry.js (balance.ferry).
//
// When it goes: as soon as the sling holds a full load (or is full), or when a part load has sat there balance.ferry.wait
// seconds. Not while the pantry is full, and not when the Waiter is at the hatch anyway (the sling empties there).
// Lock-on keeps working while it is away (it is the sim's lock that counts; the art just shows the buddy flying).
// If its Waiter goes in, or its player goes, what it carries lands on the shelves at once (what doesn't fit stays in the sling).
//
//   S.ferry   { by: { pid: { st: 'out' | 'back', x, y, z, carry: [ingredient], t } }, dev: 0 | 1 | 2 }
//             by: only buddies on a trip (one at the Waiter's shoulder has no entry); dev: a tester's override
//             (1 = the basket, 2 = every level; sim command devFerry, the ?dev button in game/dev.js)
//
// Events: ferryOut { pid, items, n } (it takes them from the sling), ferried { pid, items, n } (on the shelves),
//         ferryHome { pid } (back at the Waiter), ferryFull { pid } (shelves full: it brings the rest back)
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { pantryCount, newPantry, packSize } from './forage.js';
import { upgradeFx } from './town.js';
import { topSpeed } from './avatar.js';
import { levelCfg } from './levels.js';

const F = world => world.content.balance.ferry;
// every town item whose levels carry a ferry fx (the basket, the wings, the bigger basket)
const ferryItems = world => (world.content.balance.town?.shops || []).flatMap(s => s.items).filter(it => it.levels.some(l => 'ferry' in l.fx || 'ferrySpeed' in l.fx || 'ferryLoad' in l.fx));

// what the family's buddy can do: { on, speed, load }. From the town upgrades the family bought (S.prog.town), or a
// tester's override (S.ferry.dev: 1 = just the basket, 2 = every level)
export function ferryStats(S, world) {
  const P = F(world), dev = S.ferry?.dev | 0;
  const fxs = dev >= 2 ? ferryItems(world).flatMap(it => it.levels.map(l => l.fx)) : upgradeFx(world, S.prog);
  let on = dev >= 1, speed = P.speed, load = P.load;
  for (const fx of fxs) {
    if (fx.ferry) on = true;
    if (typeof fx.ferrySpeed === 'number') speed *= fx.ferrySpeed;
    if (typeof fx.ferryLoad === 'number') load += fx.ferryLoad;
  }
  return { on, speed, load };
}
export const ferryOn = (S, world) => ferryStats(S, world).on;
// a player's buddy on a trip, or null (at the Waiter's shoulder)
export const ferryOf = (S, pid) => S.ferry?.by?.[pid] || null;

const hatchPoint = (S, world, api) => { const h = api.beetleToWorld(S.beetle, ...world.content.balance.avatar.out); return { x: h.x, y: world.hgt(h.x, h.z) + F(world).hatch, z: h.z }; };
const maxPantry = (S, world) => S.cafe.stats?.pantry ?? world.content.balance.forage.pantry;
const outAsWaiter = p => !!p && p.mode === 'exit' && p.av?.kind === 'waiter';

// put items on the pantry shelves as far as they have room; returns what didn't fit
function shelve(S, world, items) {
  S.cafe.pantry ??= newPantry(world);
  const max = maxPantry(S, world), on = [], left = [];
  for (const g of items) { if (pantryCount(S) < max) { S.cafe.pantry[g]++; on.push(g); } else left.push(g); }
  return { on, left };
}
// fly (x, y, z) toward a point at speed sp; returns how far is left
function fly(f, to, sp, dt) {
  const dx = to.x - f.x, dy = to.y - f.y, dz = to.z - f.z, d = Math.hypot(dx, dy, dz);
  if (d < 1e-6) return 0;
  const s = Math.min(d, sp * dt); f.x += dx / d * s; f.y += dy / d * s; f.z += dz / d * s;
  return d - s;
}
// the buddy is gone (its Waiter went in, or its player left): what it carries lands on the shelves at once
function settle(S, world, pid, ev) {
  const f = S.ferry.by[pid]; if (!f) return;
  delete S.ferry.by[pid];
  if (!f.carry.length) return;
  const { on, left } = shelve(S, world, f.carry), p = S.players[pid];
  if (on.length) ev.push({ type: 'ferried', pid, items: on, n: on.length });
  if (left.length && p) (p.pack ??= []).push(...left);   // the shelves are full: back in the sling, like the rest of it
}

export function stepFerry(S, world, dt, ev, api) {
  const FY = S.ferry; if (!FY) return;
  const P = F(world), st = ferryStats(S, world);
  for (const pid of Object.keys(FY.by)) if (!outAsWaiter(S.players[pid])) settle(S, world, pid, ev);
  if (!st.on) return;
  for (const p of Object.values(S.players)) {
    if (!outAsWaiter(p)) continue;
    const av = p.av, home = { x: av.x, y: av.y + P.hover, z: av.z };
    let f = FY.by[p.id];
    if (!f) {   // at the Waiter's shoulder: off it goes with a full load, a full sling, or a part load that has waited
      const n = p.pack?.length || 0;
      if (!n) { delete p.ferryWait; continue; }
      p.ferryWait = (p.ferryWait || 0) + dt;
      const h = hatchPoint(S, world, api);
      if (Math.hypot(av.x - h.x, av.z - h.z) < world.content.balance.forage.unloadReach) continue;   // at the hatch the sling empties anyway
      if (pantryCount(S) >= maxPantry(S, world)) continue;
      if (n < st.load && n < packSize(S, world, p.id) && p.ferryWait < P.wait) continue;
      const items = p.pack.splice(0, Math.min(st.load, n));
      delete p.ferryWait;
      f = FY.by[p.id] = { st: 'out', ...home, carry: items, t: 0 };
      ev.push({ type: 'ferryOut', pid: p.id, items: [...items], n: items.length });
      continue;
    }
    f.t += dt;
    if (f.st === 'out') {
      if (fly(f, hatchPoint(S, world, api), st.speed, dt) > P.reach) continue;
      const { on, left } = shelve(S, world, f.carry);
      if (on.length) ev.push({ type: 'ferried', pid: p.id, items: on, n: on.length });
      if (left.length) ev.push({ type: 'ferryFull', pid: p.id });
      Object.assign(f, { st: 'back', carry: left, t: 0 });
    } else {
      const sp = Math.max(st.speed * P.back, topSpeed(levelCfg(S, world, p, world.content.avatars.waiter)) + P.catchUp);
      if (fly(f, home, sp, dt) > P.reach) continue;
      if (f.carry.length) (p.pack ??= []).push(...f.carry);   // the shelves were full: back into the sling
      delete FY.by[p.id];
      ev.push({ type: 'ferryHome', pid: p.id });
    }
  }
}

export function devFerry(S, world, p, c, ev) {
  const lv = Math.max(0, Math.min(2, c.lv | 0)); if (!S.ferry || S.ferry.dev === lv) return;
  S.ferry.dev = lv; ev.push({ type: 'devFerry', lv, pid: p.id });
}

export const feature = {
  id: 'ferry', version: 1, order: 62, live: true,   // after the players (60) have moved, so it chases where the Waiter is now
  init: () => ({ by: {}, dev: 0 }),
  step: stepFerry,
  commands: {
    devFerry: { doc: 'lv: a tester gives the buddy ferry without the town upgrades: 0 none, 1 the basket, 2 every level (sim/ferry.js)', run: devFerry },
  },
  // in through the hatch: whatever the buddy is carrying lands on the shelves with the sling's load
  leftOutside: (S, world, p, ev) => { delete p.ferryWait; if (S.ferry) settle(S, world, p.id, ev); },
};
