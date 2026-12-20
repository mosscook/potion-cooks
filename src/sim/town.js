// Mushroom Hollow, the town (Moss 2026-12-16: "a little rpg town with shops and npcs for the players to individually
// run around in"). Between runs the family can go into town: the game is then in phase 'town', a state of its own
// made from the family's save (newGame(world, { phase: 'town', progress })). Each player walks their own spirit round
// the square, talks to the townsfolk and buys upgrades for the cafe with their own pebbles (sim/purses.js: the run's
// pebbles are shared out evenly between the players when it ends). Once every player has
// boarded the cafe again, it sets off on the next run. Layout, shops and lines: content/town.js (balance.town).
//
//   S.town     { npcs: [{ id, x, z, h, i (next route point), wait, hold (seconds left facing a talker), with }],
//                off (the cafe has set off) } in phase 'town'; null in a run
//   player.tw  { x, z, h, board (in the cafe, ready to go), said: { npc id: times talked } }: your spirit in town,
//              made the first time it steps there
//   S.prog.town  { item id: levels bought }: the family's upgrades (kept in the save, sim/progress.js); cafeStats
//              (sim/growth.js) adds each level's fx to the cafe's numbers through upgradeFx
//
// Commands (town only): talk { npc }, buy { item }, board { on }. Walking is the ordinary stick command: stepPlayer
// (sim.js) calls stepWalker in town, so a client predicts its own spirit there as on the deck.
// Events: talk { pid, npc, line, shop }, bought { pid, item, level, price, shop }, cantAfford { pid, item },
//         needsFirst { pid, item, needs } (an item that needs another one first: content/town.js needs),
//         soldOut { pid, item }, pet { pid, pet } (a pet bought tags along after its buyer: sim/pets.js), boarded { pid, on, all }, setOff (everyone is aboard: start the next run).
//
// Pure: plain data in, plain data out, no three.js or DOM.
import { spend } from './purses.js';

export const TOWN_PHASE = 'town';
const T = world => world.content.balance.town;
export const inTown = S => S.phase === TOWN_PHASE;

// the way a house's door looks (content face; south, toward the camera, unless given)
export const faceOf = h => h.face ?? Math.PI;
// where each shop's keeper stands (in front of its door) and its stall (in front of the keeper)
const SPOTS = new WeakMap();
export function townSpots(world) {
  if (SPOTS.has(world)) return SPOTS.get(world);
  const TN = T(world), shops = {}, solid = [];
  for (const s of TN.shops) {
    const h = faceOf(s), ux = Math.sin(h), uz = Math.cos(h);
    shops[s.id] = { keeper: { x: s.x + ux * (s.r + 1.0), z: s.z + uz * (s.r + 1.0), h }, stall: { x: s.x + ux * (s.r + 2.2), z: s.z + uz * (s.r + 2.2), r: 0.9, h } };
    solid.push([s.x, s.z, s.r], [shops[s.id].stall.x, shops[s.id].stall.z, 0.9]);
    if (s.pen) solid.push(s.pen);   // the pet shop's pen (content/town.js)
  }
  for (const h of TN.houses) solid.push([h.x, h.z, h.r]);
  for (const c of [TN.well, ...(TN.trees || []), TN.pond]) if (c) solid.push(c);
  for (const [x, z] of TN.gate.posts || []) solid.push([x, z, 0.9]);
  if (TN.gate.sign) solid.push([TN.gate.sign[0], TN.gate.sign[1], 0.35]);   // the signpost (sim/travel.js)
  const C = TN.gate.cafe; if (C.r) solid.push([C.x, C.z, C.r]);   // the parked cafe
  const out = { shops, solid, keeperOf: Object.fromEntries(TN.shops.map(s => [s.keeper, s.id])) };
  SPOTS.set(world, out); return out;
}
// every town's shops (balance.towns, content/towns.js): the family's items count wherever it goes; this town's only
// when there is no list of towns
export const allShops = world => { const TS = world.content.balance.towns; return TS ? Object.values(TS).flatMap(t => t.shops || []) : T(world)?.shops || []; };
export const shopOfItem = (world, item) => allShops(world).find(s => s.items.some(i => i.id === item)) || null;
export const itemDef = (world, item) => shopOfItem(world, item)?.items.find(i => i.id === item) || null;
export const npcDef = (world, id) => T(world).npcs.find(n => n.id === id) || null;
// levels of an item the family owns, and the next level's price (null when sold out)
export const owned = (prog, item) => Math.max(0, prog?.town?.[item] | 0);
export function nextPrice(world, prog, item) { const it = itemDef(world, item), n = owned(prog, item); return it && n < it.levels.length ? it.levels[n].price : null; }
// every owned level's fx (cafeStats adds them up): [{ pack: 2 }, ...]
// an avatar's movement numbers with the family's town upgrades in (Spring paws: the Beast's double jump). A tester's
// ?dev unlock of an item's id counts as one level of it (sim/dev.js).
export function avatarUpgrades(S, world, kind, cfg) {
  if (kind !== 'beast') return cfg;
  let n = 0;
  for (const fx of upgradeFx(world, S.prog)) n += fx.beastJumps || 0;
  for (const id of S.dev?.unlock || []) for (const l of itemDef(world, id)?.levels.slice(0, 1) || []) n += l.fx.beastJumps || 0;
  return n ? { ...cfg, airJumps: (cfg.airJumps || 0) + n } : cfg;
}
// the sum of one fx (e.g. 'wispGlow') over the levels the family owns, and one level of each item a tester unlocked
export function townFx(S, world, key) {
  let n = 0;
  for (const fx of upgradeFx(world, S.prog)) n += +fx[key] || 0;
  for (const id of S.dev?.unlock || []) for (const l of itemDef(world, id)?.levels.slice(0, 1) || []) n += +l.fx[key] || 0;
  return n;
}
export function upgradeFx(world, prog) {
  const out = [];
  for (const s of allShops(world)) for (const it of s.items) {
    const n = Math.min(owned(prog, it.id), it.levels.length);
    for (let k = 0; k < n; k++) out.push(it.levels[k].fx);
  }
  return out;
}

export function newTown(world) {
  const sp = townSpots(world);
  const npcs = T(world).npcs.map(n => {
    const k = sp.shops[sp.keeperOf[n.id]]?.keeper, at = k ? [k.x, k.z] : n.at || n.route?.[0] || [0, 0];
    return { id: n.id, x: at[0], z: at[1], h: k ? k.h : Math.PI, i: n.route ? 1 % n.route.length : 0, wait: 0, hold: 0, with: null };
  });
  return { npcs, off: false };
}

// ---------------------------------------------------------------- walking (also run by a client predicting itself)
// a player's spirit appears by the gate, the family spread out in rows so nobody stands inside anybody else
function place(S, world, p) {
  const [x, z] = T(world).gate.spawn, k = Math.max(0, Object.keys(S.players).indexOf(p.id));
  p.tw = { x: x + ((k % 3) - 1) * 1.4, z: z - Math.floor(k / 3) * 1.2, h: 0, board: false, said: {} };
}
export function stepWalker(S, world, p, dt) {
  if (!inTown(S)) return;
  const W = T(world).walk;
  if (!p.tw) place(S, world, p);
  const w = p.tw; if (w.board) return;
  let mx = -p.stick.x, mz = -p.stick.y; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  w.x += mx * W.speed * dt; w.z += mz * W.speed * dt;
  if (l > 0.15) { const a = Math.atan2(mx, mz), d = Math.atan2(Math.sin(a - w.h), Math.cos(a - w.h)); w.h += d * Math.min(1, W.turn * dt); }
  collide(world, w);
}
export function collide(world, w) {
  const W = T(world).walk;
  for (const [x, z, r] of townSpots(world).solid) {
    const dx = w.x - x, dz = w.z - z, d = Math.hypot(dx, dz), m = r + W.pad;
    if (d < m) { if (d < 1e-4) { w.z = z - m; continue; } w.x = x + dx / d * m; w.z = z + dz / d * m; }
  }
  const d = Math.hypot(w.x, w.z); if (d > W.radius) { w.x *= W.radius / d; w.z *= W.radius / d; }
}

// ---------------------------------------------------------------- townsfolk
function stepNpcs(S, world, dt) {
  for (const n of S.town.npcs) {
    const def = npcDef(world, n.id); if (!def) continue;
    if (n.hold > 0) {   // talking: stop and face whoever is talking
      n.hold = Math.max(0, n.hold - dt); const p = S.players[n.with]?.tw;
      if (p) { const a = Math.atan2(p.x - n.x, p.z - n.z), d = Math.atan2(Math.sin(a - n.h), Math.cos(a - n.h)); n.h += d * Math.min(1, 6 * dt); }
      if (!n.hold) n.with = null;
      continue;
    }
    const keeper = townSpots(world).shops[townSpots(world).keeperOf[n.id]]?.keeper;
    if (keeper) { const d = Math.atan2(Math.sin(keeper.h - n.h), Math.cos(keeper.h - n.h)); n.h += d * Math.min(1, 3 * dt); continue; }
    if (!def.route) continue;
    if (n.wait > 0) { n.wait = Math.max(0, n.wait - dt); continue; }
    const [tx, tz] = def.route[n.i], dx = tx - n.x, dz = tz - n.z, d = Math.hypot(dx, dz), mv = (def.speed || 1.5) * dt;
    if (d <= mv) { n.x = tx; n.z = tz; n.i = (n.i + 1) % def.route.length; n.wait = def.wait || 0; continue; }
    n.x += dx / d * mv; n.z += dz / d * mv;
    const a = Math.atan2(dx, dz), da = Math.atan2(Math.sin(a - n.h), Math.cos(a - n.h)); n.h += da * Math.min(1, 6 * dt);
  }
}
// the townsfolk near enough to talk to (nearest first): [{ id, d }]; keepers answer from across their stall
export function talkable(S, world, p) {
  const W = T(world).walk, w = p?.tw; if (!S.town || !w || w.board) return [];
  const keepers = townSpots(world).keeperOf;
  return S.town.npcs.map(n => ({ id: n.id, d: Math.hypot(n.x - w.x, n.z - w.z) }))
    .filter(o => o.d <= (keepers[o.id] ? W.shopReach : W.talkReach)).sort((a, b) => a.d - b.d);
}
// the shop whose keeper is within reach (its id), or null
export function shopNear(S, world, p) {
  const keepers = townSpots(world).keeperOf, near = talkable(S, world, p).find(o => keepers[o.id]);
  return near ? keepers[near.id] : null;
}
// standing by the signpost at the gate (where the roads out of town are picked: sim/travel.js, game/town-ui.js)
export const nearSign = (world, p) => { const G = T(world).gate, w = p?.tw; return !!w && !!G.sign && !w.board && Math.hypot(w.x - G.sign[0], w.z - G.sign[1]) <= (G.signReach ?? 2.2); };
export const nearBoard = (world, p) => { const G = T(world).gate, w = p?.tw; return !!w && Math.hypot(w.x - G.board[0], w.z - G.board[1]) <= G.boardReach; };

// ---------------------------------------------------------------- commands
function talk(S, world, p, id, ev) {
  if (!inTown(S) || !S.town) return;
  const near = talkable(S, world, p).find(o => o.id === id); if (!near) return;
  const def = npcDef(world, id), n = S.town.npcs.find(o => o.id === id), w = p.tw;
  const k = w.said[id] | 0; w.said[id] = k + 1;
  n.hold = 3.5; n.with = p.id;
  const shop = townSpots(world).keeperOf[id] || null;
  ev.push({ type: 'talk', pid: p.id, npc: id, line: k % def.lines.length, ...(shop && { shop }) });
}
function buy(S, world, p, item, ev) {
  if (!inTown(S) || !S.prog || p.tw?.board) return;
  const shop = shopOfItem(world, item); if (!shop || !T(world).shops.includes(shop) || shopNear(S, world, p) !== shop.id) return;
  const price = nextPrice(world, S.prog, item), need = itemDef(world, item)?.needs;
  if (need && !owned(S.prog, need)) { ev.push({ type: 'needsFirst', pid: p.id, item, needs: need }); return; }   // e.g. the Buddy wings need the Buddy basket
  if (price == null) { ev.push({ type: 'soldOut', pid: p.id, item }); return; }
  if (!spend(S, p, price)) { ev.push({ type: 'cantAfford', pid: p.id, item, price }); return; }   // from your own purse (sim/purses.js)
  S.prog.town = { ...S.prog.town, [item]: owned(S.prog, item) + 1 };
  ev.push({ type: 'bought', pid: p.id, item, level: S.prog.town[item], price, shop: shop.id });
  if (itemDef(world, item).pet) { p.pet = item; ev.push({ type: 'pet', pid: p.id, pet: item }); }   // a new pet tags along at once (sim/pets.js)
}
function board(S, world, p, on, ev) {
  if (!inTown(S) || !S.town || S.town.off || !p.tw) return;
  if (!!p.tw.board === on) return;
  p.tw.board = on;
  if (!on) { const G = T(world).gate; p.tw.x = G.board[0]; p.tw.z = G.board[1] + 1; p.tw.h = 0; }   // steps back out by the hatch
  ev.push({ type: 'boarded', pid: p.id, on, all: everyoneAboard(S) });
}
export const everyoneAboard = S => { const ps = Object.values(S.players).filter(p => !p.watcher); return ps.length > 0 && ps.every(p => p.tw?.board); };

export const feature = {
  id: 'town', version: 1, order: 97,
  init: (world, S) => inTown(S) ? newTown(world) : null,
  step(S, world, dt, ev) {
    if (!inTown(S) || !S.town) return;
    stepNpcs(S, world, dt);
    if (!S.town.off && everyoneAboard(S)) { S.town.off = true; ev.push({ type: 'setOff' }); }   // (also when the last one still walking leaves)
  },
  commands: {
    talk: { doc: 'npc: talk to a townsfolk within reach (town only; content/town.js npcs); a shopkeeper also opens its shop', phases: [TOWN_PHASE],
      run: (S, world, p, c, ev) => talk(S, world, p, String(c.npc), ev) },
    buy: { doc: "item: buy the next level of a shop item for the family's cafe (town only, standing at that item's shop; paid from your own purse, sim/purses.js)", phases: [TOWN_PHASE],
      run: (S, world, p, c, ev) => buy(S, world, p, String(c.item), ev) },
    board: { doc: 'on: climb into the cafe (true) or step back out (false) (town only); when everyone is aboard it sets off', phases: [TOWN_PHASE],
      run: (S, world, p, c, ev) => board(S, world, p, !!c.on, ev) },
  },
};
