// Trinket quests (Moss, 2026-12-17, in the Waiter list: "Add trinket finding/trading friendly npc quests placed along
// the route"). Numbers, trinkets, travellers and their lines: content/quests.js (balance.quests).
//
// Friendly travellers camp beside the path. When the Waiter walks up to one, they talk (no button): a traveller who
// lost a trinket asks for it and says roughly where it lies, a trader asks for a trinket and offers another, and
// Curio, near town, buys every trinket nobody else still wants for pebbles. Trinkets lie on the ground (the lost ones
// near their owners, a few loose ones along the route) and go into the family's trinket bag when the Waiter or the
// Beast stands on one. Bring the right trinket to its traveller and the swap happens by itself: Glow, pebbles, team
// XP and maybe a trinket back. The travellers are shy of the Beast and won't talk to it. All of it lasts one run.
//
//   questsOf(world)   the static layout, built from the route on every machine (its own seeded generator), never
//                     sent: { folk: [{ id, x, z, y, h (facing the path), lost (item index or -1), way, where }],
//                     items: [{ t (trinket id), x, z, y, owner (folk index or -1) }] }
//   S.quests          { st: [per traveller: 0 not met, 1 asked, 2 helped], got: [per item: 1 = picked up],
//                     bag: [trinket ids the family carries: up to balance.quests.bag, though a trinket a traveller
//                     is waiting for always fits], near: { pid: traveller index it is talking to },
//                     on: { pid: item index it stands on with a full bag } }
//
// Events: questTalk { k, pid, say: ask | remind | after | shy } (a line to show over traveller k, for that player);
//         questDone { k, pid, took, gave, glow, pebbles } (a find or a trade); questSold { k, pid, items, glow, pebbles };
//         trinketFound { i, t, pid, n (bag count) }; trinketFull { i, t, pid } (stood on one with a full bag).
// Pure: plain data in, plain data out, no three.js or DOM.
import { makeRandom } from './rng.js';
import { inPatch } from './brambles.js';
import { pathXAt } from './tracks.js';
import { addPebbles } from './growth.js';
import { addXp } from './levels.js';

const fix = v => +v.toFixed(2);
const LAYOUT = new WeakMap();
const Q = world => world.content.balance.quests;

// ---------------------------------------------------------------- where things are (world building)
// a few words for what is round a spot, for a traveller's directions ("by a big rock")
export function whereWords(world, x, z) {
  const R = world.route, CR = R.creek, SD = R.sand, LG = R.log, ING = world.content.ingredients || [];
  if (CR && Math.abs(z - CR.z) < CR.half + CR.fade + 4) return 'by the creek';
  if (SD && ((x - SD.x) / SD.rx) ** 2 + ((z - SD.z) / SD.rz) ** 2 < 1.4) return 'out on the sand';
  if (LG && Math.abs(x - LG.x) < LG.halfW + 3 && Math.abs(z - LG.z) < LG.halfL + 3) return 'by the fallen log';
  const per = (world.perches || []).find(o => Math.hypot(o.x - x, o.z - z) < o.r + 2.5);
  if (per) return per.kind === 'crag' ? 'under a crag' : 'by an old stump';
  if ((world.rocks || []).some(o => o.r > 1.2 && Math.hypot(o.x - x, o.z - z) < o.r + 2.5)) return 'by a big rock';
  if ((world.brambles || []).some(b => inPatch(b, x, z, 4))) return 'near the brambles';
  const pl = (world.plants || []).find(p => Math.hypot(p.x - x, p.z - z) < 2.6);
  if (pl && ING[pl.g]) return `by the ${ING[pl.g].name.toLowerCase()}`;
  return 'in the long grass';
}
// which way a lost trinket lies from its owner, as the owner would say it
export function wayWords(world, f, it) {
  const px = pathXAt(world.route.path, it.z), across = Math.sign(it.x - px) !== Math.sign(f.x - pathXAt(world.route.path, f.z));
  const dz = it.z - f.z;
  if (dz > 5) return across ? 'up the path and across' : 'up the path';
  if (dz < -5) return across ? 'back down the path and across' : 'back down the path';
  return across ? 'across the path' : 'just over there';
}

export function questsOf(world) {
  let out = LAYOUT.get(world); if (out) return out;
  out = { folk: [], items: [] }; LAYOUT.set(world, out);
  const C = Q(world); if (!C?.folk?.length) return out;
  const route = world.route, rnd = makeRandom((route.worldSeed | 0) * 6131 + 877), R = (a, b) => a + (b - a) * rnd();
  const glade = route.glade, z0 = (glade ? glade.z + glade.r : 10) + 12, z1 = route.town.z - 10;
  const rocks = world.colliders || [], brambles = world.brambles || [], plants = world.plants || [], caches = world.caches || [];
  const taken = [];   // spots used so far: [x, z, r]
  const free = (x, z, pad) => Math.abs(x) < C.edge && z > z0 - 6 && z < z1 + 6 && world.creekBand(z) <= 0 && !world.onLog(x, z)
    && !rocks.some(o => Math.abs(o.z - z) < o.r + pad && Math.hypot(o.x - x, o.z - z) < o.r + pad)
    && !brambles.some(b => inPatch(b, x, z, pad + 0.6))
    && (!glade || Math.hypot(x - glade.x, z - glade.z) > glade.r + 2)
    && !plants.some(p => Math.hypot(p.x - x, p.z - z) < 1.2) && !caches.some(c => Math.hypot(c.x - x, c.z - z) < 1.6)
    && !taken.some(([tx, tz, r]) => Math.hypot(tx - x, tz - z) < r + pad);
  const at = (x, z) => ({ x: fix(x), z: fix(z), y: fix(world.hgt(fix(x), fix(z))) });
  // the travellers, in route order, each camped `off` beside the path
  C.folk.forEach((d, k) => {
    const zc = z0 + (z1 - z0) * d.at;
    let spot = null;
    for (let a = 0; a < 80 && !spot; a++) {
      const z = zc + (a ? R(-6, 6) * Math.min(1, a / 20) * 1.6 : 0), side = a > 40 ? -d.side : d.side, x = pathXAt(route.path, z) + side * (d.off + (a ? R(-0.8, 1.2) : 0));
      if (free(x, z, 1.4) && world.pathDist(x, z) > 2) spot = at(x, z);
    }
    if (!spot) spot = at(pathXAt(route.path, zc) + d.side * d.off, zc);   // (content too crowded: stand there anyway)
    // face the path
    const px = pathXAt(route.path, spot.z);
    out.folk.push({ id: d.id, ...spot, h: fix(Math.atan2(px - spot.x, 0.0001)), lost: -1, way: '', where: '' });
    taken.push([spot.x, spot.z, 2.2]);
  });
  // what each traveller lost, somewhere `lost` away, off the path
  C.folk.forEach((d, k) => {
    if (d.quest?.type !== 'find') return;
    const f = out.folk[k];
    for (let a = 0; a < 120; a++) {
      const ang = R(0, Math.PI * 2), r = R(C.lost[0], C.lost[1]), x = f.x + Math.sin(ang) * r, z = f.z + Math.cos(ang) * r;
      if (!free(x, z, 0.8) || world.pathDist(x, z) < 2.5) continue;
      const it = { t: d.quest.trinket, ...at(x, z), owner: k };
      f.lost = out.items.length; f.way = wayWords(world, f, it); f.where = whereWords(world, it.x, it.z);
      out.items.push(it); taken.push([it.x, it.z, 1.5]);
      break;
    }
  });
  // loose trinkets, spread along the route a little way off the path
  const n = (C.loose || []).length;
  (C.loose || []).forEach((t, j) => {
    const lo = z0 + (z1 - z0) * j / n, hi = z0 + (z1 - z0) * (j + 1) / n;
    for (let a = 0; a < 120; a++) {
      const z = R(lo, hi), x = pathXAt(route.path, z) + (rnd() < 0.5 ? -1 : 1) * R(4, 14);
      if (!free(x, z, 0.8)) continue;
      out.items.push({ t, ...at(x, z), owner: -1 }); taken.push([x, z, 1.5]);
      break;
    }
  });
  return out;
}

// ---------------------------------------------------------------- state and rules
export const newQuests = world => { const L = questsOf(world); return { st: L.folk.map(() => 0), got: L.items.map(() => 0), bag: [], near: {}, on: {} }; };
export const folkDef = (world, k) => Q(world)?.folk[k] || null;
export const trinketDef = (world, t) => Q(world)?.trinkets[t] || null;
// the trinket traveller k is after: a find's lost one or a trade's wanted one (null for Curio, or once helped)
export const wantOf = (world, k) => { const q = folkDef(world, k)?.quest; return q?.type === 'find' ? q.trinket : q?.type === 'trade' ? q.wants : null; };
// trinkets in the bag that no traveller still waiting on one wants: what Curio buys
export function sellable(S, world) {
  const QS = S.quests, wanted = new Set();
  QS.st.forEach((st, k) => { if (st < 2) { const w = wantOf(world, k); if (w) wanted.add(w); } });
  return QS.bag.filter(t => !wanted.has(t));
}
// a traveller has asked for trinket t and is still waiting for it (such a trinket always fits in the bag)
export const awaited = (S, world, t) => S.quests.st.some((st, k) => st === 1 && wantOf(world, k) === t && !S.quests.bag.includes(t));
// the item under avatar av (on the ground, not taken), or -1
export function itemUnder(S, world, av) {
  const C = Q(world), L = questsOf(world);
  for (let i = 0; i < L.items.length; i++) {
    const it = L.items[i]; if (S.quests.got[i] || Math.abs(it.z - av.z) > C.pick || Math.hypot(it.x - av.x, it.z - av.z) > C.pick) continue;
    if ((av.y ?? it.y) - world.hgt(av.x, av.z) > 0.7) continue;
    return i;
  }
  return -1;
}
const onFoot = av => av && (av.kind === 'waiter' || av.kind === 'beast');

function reward(S, world, k, glow, pebbles, ev, api) {
  const g0 = S.cafe.glow;
  if (glow) api.addGlow(S, glow, 'quests');
  if (pebbles) addPebbles(S, pebbles, 'quest', ev);
  addXp(S, world, Q(world).xp, ev);
  return +(S.cafe.glow - g0).toFixed(2);
}
// the Waiter p (standing by traveller k) hands over what they want, if the bag holds it
function tryHelp(S, world, p, k, ev, api) {
  const QS = S.quests, d = folkDef(world, k), q = d.quest;
  if (q.type === 'buy') {
    const items = sellable(S, world); if (!items.length) return false;
    for (const t of items) QS.bag.splice(QS.bag.indexOf(t), 1);
    const worth = items.reduce((a, t) => a + (trinketDef(world, t)?.worth | 0), 0);
    QS.st[k] = Math.max(QS.st[k], 1);
    const glow = reward(S, world, k, (q.glow || 0) * items.length, worth, ev, api);
    ev.push({ type: 'questSold', k, pid: p.id, items, glow, pebbles: worth });
    return true;
  }
  const want = wantOf(world, k), at = QS.bag.indexOf(want); if (QS.st[k] >= 2 || at < 0) return false;
  QS.bag.splice(at, 1);
  if (q.gives) QS.bag.push(q.gives);   // a swap: the bag's count stays the same
  QS.st[k] = 2;
  const glow = reward(S, world, k, q.glow || 0, q.pebbles || 0, ev, api);
  ev.push({ type: 'questDone', k, pid: p.id, took: want, gave: q.gives || null, glow, pebbles: q.pebbles || 0 });
  return true;
}

export function stepQuests(S, world, dt, ev, api) {
  const QS = S.quests, C = Q(world); if (!QS || !C) return;
  const L = questsOf(world);
  for (const p of Object.values(S.players)) {
    const av = p.av;
    if (p.mode !== 'exit' || !onFoot(av) || av.climb) { delete QS.near[p.id]; delete QS.on[p.id]; continue; }
    // trinkets underfoot go into the family's bag
    const i = itemUnder(S, world, av);
    if (i < 0) delete QS.on[p.id];
    else if (QS.bag.length < C.bag || awaited(S, world, L.items[i].t)) { QS.got[i] = 1; QS.bag.push(L.items[i].t); delete QS.on[p.id]; ev.push({ type: 'trinketFound', i, t: L.items[i].t, pid: p.id, n: QS.bag.length }); }
    else if (QS.on[p.id] !== i) { QS.on[p.id] = i; ev.push({ type: 'trinketFull', i, t: L.items[i].t, pid: p.id }); }
    // the traveller it is with: kept until it walks `leave` away, then the nearest within `talk`
    let k = QS.near[p.id] ?? -1, fresh = false;
    if (k >= 0 && Math.hypot(L.folk[k].x - av.x, L.folk[k].z - av.z) > C.leave) k = -1;
    if (k < 0) {
      let best = C.talk;
      L.folk.forEach((f, j) => { const d = Math.hypot(f.x - av.x, f.z - av.z); if (d <= best) { best = d; k = j; } });
      fresh = k >= 0;
    }
    if (k < 0) { delete QS.near[p.id]; continue; }
    QS.near[p.id] = k;
    if (av.kind === 'beast') { if (fresh) ev.push({ type: 'questTalk', k, pid: p.id, say: 'shy' }); continue; }
    // the Waiter: hand over what they want (as soon as the bag holds it), else a line on arriving
    const st = QS.st[k];
    if (tryHelp(S, world, p, k, ev, api)) continue;
    if (!fresh) continue;
    if (st === 0) { QS.st[k] = 1; ev.push({ type: 'questTalk', k, pid: p.id, say: 'ask' }); }
    else ev.push({ type: 'questTalk', k, pid: p.id, say: st === 1 ? 'remind' : 'after' });
  }
}

// ---------------------------------------------------------------- the feature (sim/features.js)
export const feature = {
  id: 'quests', version: 1, order: 59, live: true,
  init: world => newQuests(world),
  step: (S, world, dt, ev, api) => stepQuests(S, world, dt, ev, api),
};
