// The deck inside the beetle: the cabin (art/cabin.js), players and bots at their stations' work spots, the drink rack, the Glow tank
// and every player's spirit.
import * as THREE from 'three';
import { makeCabin } from '../art/cabin.js';
import { setBottle } from '../art/assets.js';
import { lerp, ease, clamp, nearPad, workerAt } from '../sim/index.js';
import { playerSpirit } from './world-view.js';
import { makePetPack, petGoesOut } from './pets.js';

export function makeDeckView(world, { drinks, stations, bots: BOTS, looks }) {
  const scene = new THREE.Scene(), rackMax = world.content.balance.rack.max;
  const cabin = makeCabin(stations, rackMax), { root, padRings, bots, bottles } = cabin; scene.add(root);
  for (const b of BOTS) if (bots[b.id]) bots[b.id].position.set(b.bay[0], 0, b.bay[1]);
  const avatars = new Map();   // pid -> { holder, ink }
  // each player's pet pads about the deck after their spirit (game/pets.js); it waits on deck while they fly the Bird
  // or a kite, and goes out after a Waiter or a Beast (features/pets.js draws it out there)
  const pets = makePetPack(root, { scale: looks.player.deckScale, follow: world.content.balance.pets?.follow }), petList = [];
  function avatarFor(p) {
    let a = avatars.get(p.id); if (a && a.ink.look === (p.look ?? null)) return a;
    const holder = a?.holder || new THREE.Group(); if (!a) { holder.position.set(p.ax, 0, p.az); root.add(holder); }
    if (a) holder.remove(a.ink.g);   // a new look from the spirit maker: swap the spirit, keep its place
    const ink = playerSpirit(looks, p.look, looks.player.deckScale); holder.add(ink.g);
    a = { holder, ink }; avatars.set(p.id, a); return a;
  }

  function sync(S, dt, cam) {
    const C = S.cafe, t = S.time;
    // players walk the deck (smoothed toward the sim position); at a station they take its work spot (cabin posts)
    const planners = Object.values(S.players).filter(p => p.mode === 'map');   // several can stand round the plan table
    for (const p of Object.values(S.players)) {
      const { holder: ap, ink } = avatarFor(p), k = ease(14, dt);
      let post = p.mode !== 'deck' ? cabin.posts[p.mode === 'bar' && p.barSpot === 'brew' ? 'brew' : p.mode]?.spirit : null;   // the Bar's two spots: the window, the cauldron
      if (p.mode === 'map' && planners.length > 1) post = roundTable(planners.indexOf(p), planners.length);
      ap.visible = p.mode !== 'exit' && p.mode !== 'kite';   // out in the world as an avatar, or up on a kite
      const [tx, ty, tz] = post ? post.p : [p.ax, 0, p.az], kk = post ? ease(6, dt) : k;
      ap.position.x = lerp(ap.position.x, tx, kk); ap.position.z = lerp(ap.position.z, tz, kk); ap.position.y = lerp(ap.position.y, ty, ease(5, dt));
      const mv = Math.hypot(tx - ap.position.x, tz - ap.position.z); ink.px ??= ap.position.x; ink.pz ??= ap.position.z;
      // the ink body steers in the avatar's own space, so feed it the avatar's motion and keep the holder at the avatar
      const vx = dt > 0 ? (ap.position.x - ink.px) / dt : 0, vz = dt > 0 ? (ap.position.z - ink.pz) / dt : 0; ink.px = ap.position.x; ink.pz = ap.position.z;
      const Bd = ink.e.body; Bd.pos.set(0, 0, 0); ink.e.drive(vx / 2.2, vz / 2.2);
      const want = post ? post.face : Math.PI;   // face the work, or the camera when idle
      if (mv < 0.05 && Math.hypot(vx, vz) < 0.3) { const a = Math.atan2(Math.sin(want - Bd.heading), Math.cos(want - Bd.heading)); Bd.heading += a * Math.min(1, dt * (post ? 4 : 2)); }
      ink.e.tick(t, dt, cam);
    }
    for (const [id, a] of avatars) if (!S.players[id]) { root.remove(a.holder); avatars.delete(id); }
    petList.length = 0;
    for (const p of Object.values(S.players)) { const a = avatars.get(p.id); if (a && p.pet) petList.push({ key: p.id, pet: p.pet, x: a.holder.position.x, z: a.holder.position.z, h: a.ink.e.body.heading, show: a.holder.visible || !petGoesOut(p) }); }
    pets.sync(petList, dt, t, cam);
    // bots walk to their station's bot spot when switched on, back to their bay when off. A person at the station
    // supersedes its bot (Moss, 2026-12-18): it steps back from its spot and watches them, idle. Brew is shared: the
    // Brewor keeps to its side of the cauldron while a person brews on the other.
    for (const b of BOTS) {
      const bot = bots[b.id]; if (!bot) continue; const on = C.bots[b.id], post = on ? cabin.posts[b.station]?.bot : null;
      const aside = post && b.station !== 'brew' && (workerAt(S, b.station) || (b.station === 'counter' && workerAt(S, 'bar'))) ? stepAside(cabin.posts[b.station]) : null, spot = aside || post;
      const [x, , z] = spot ? spot.p : on ? [b.deck[0], 0, b.deck[1]] : [b.bay[0], 0, b.bay[1]], k = ease(2, dt);
      bot.position.x = lerp(bot.position.x, x, k); bot.position.z = lerp(bot.position.z, z, k);
      const far = Math.hypot(x - bot.position.x, z - bot.position.z) > 0.3;   // still walking there: face the way it goes
      const yaw = far ? Math.atan2(x - bot.position.x, z - bot.position.z) : spot ? spot.face : Math.PI;
      bot.rotation.y += Math.atan2(Math.sin(yaw - bot.rotation.y), Math.cos(yaw - bot.rotation.y)) * ease(4, dt);
      bot.position.y = far ? Math.abs(Math.sin(t * 6)) * 0.05 : 0;
      const working = !aside && (b.id === 'brew' ? !!C.botBrew : on);
      bot.userData.act(t, working, b.id === 'lob' && C.lobAim > 0 ? 1 - C.lobAim / world.bot.lob.aimTime : 0);
    }
    // rack bottles and cauldron colour
    bottles.forEach((b, i) => setBottle(b, i < C.rack.length ? C.rack[i] : -1));
    const brewing = C.brew || C.botBrew;
    cabin.tick(t, dt, { glow: C.glow, max: C.max, ref: world.content.balance.glow.max, brewing: brewing ? drinks[brewing.type].color : null, hatchOpen: Object.values(S.players).some(p => p.mode === 'exit'), kites: Object.values(S.players).filter(p => p.mode === 'kite').length,
      phase: S.beetle.phase, moving: Math.min(1, Math.abs(S.beetle.speed) / 2), marks: S.map?.marks.length || 0 });   // the tank sloshes with the walk
    // pads glow where someone stands or works
    const lit = new Set();
    for (const p of Object.values(S.players)) { if (p.mode === 'deck') { const np = nearPad(world, p); if (np) lit.add(np.id); } else lit.add(p.mode); }
    for (const st of stations) if (padRings[st.id]) padRings[st.id].disc.material.opacity = lit.has(st.id) ? 0.35 + Math.sin(t * 6) * 0.1 : 0.1;
    root.rotation.z = Math.sin(S.beetle.phase * 0.5) * 0.012 * clamp(Math.abs(S.beetle.speed), 0, 1);
  }
  // a superseded bot's spot: a step back from its post, away from the person's spot, facing them
  function stepAside(P) {
    const [bx, , bz] = P.bot.p, [sx, , sz] = P.spirit.p, d = Math.hypot(bx - sx, bz - sz) || 1, u = (bx - sx) / d, w = (bz - sz) / d;
    return { p: [bx + u * 0.9, 0, bz + w * 0.9], face: Math.atan2(-u, -w) };
  }
  // spot k of n round the plan table, spread over its near side, facing the middle
  function roundTable(k, n) {
    const M = cabin.posts.map, [tx, tz] = M.table, a = Math.PI + (k - (n - 1) / 2) * Math.min(0.8, 2.6 / n);
    return { p: [tx + Math.sin(a) * M.around, 0, tz + Math.cos(a) * M.around], face: a + Math.PI };
  }
  // name tags: the players' spirits on the deck -> [{ pid, e }]
  function nameSpots(S, out = []) { for (const [pid, a] of avatars) if (a.holder.visible) out.push({ pid, e: a.ink.e }); return out; }
  // where a player's spirit stands in the cabin (deck coordinates), for the watchers' camera (watch.js); null while outside
  const spotOf = pid => { const a = avatars.get(pid); return a?.holder.visible ? a.holder.position : null; };
  return { scene, sync, cabin, nameSpots, spotOf, pets };
}
