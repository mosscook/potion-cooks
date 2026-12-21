// The town view (sim/town.js, art/town.js): Mushroom Hollow with every player's spirit walking round it, the
// townsfolk going about, and the cafe parked at the gate. A fixed three-quarter camera follows your own spirit, like
// a little adventure-game town (the camera looks north, so the stick's up is north and right is screen right).
// It only reads state; main.js draws it while the game is in phase 'town'.
import * as THREE from 'three';
import { HAZE } from '../art/paper.js';
import { makeTown } from '../art/town.js';
import { makeCafeBody } from '../art/cafe-beetle.js';
import { makeLarvaCafe } from '../art/larva.js';
import { makePatron } from '../art/patrons.js';
import { lerp, ease, townSpots, npcDef } from '../sim/index.js';
import { playerSpirit, inkSpirit, inkStep } from './world-view.js';
import { makePetPack } from './pets.js';

// sizes in town units: players' spirits, townsfolk rigs (patron kinds), the parked cafe
export const TOWN_LOOK = { spirit: 1.0, folk: 1.1, plain: 0.85, cafe: 1.4, cam: { up: 13, back: 8.5, ahead: 1.2, fov: 40 }, fog: [18, 52] };

export function makeTownView(world, { looks }) {
  const TN = world.content.balance.town, spots = townSpots(world), L = TOWN_LOOK;
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog(HAZE.getHex(), ...L.fog);
  const town = makeTown(TN, spots); scene.add(town.root);
  const cam = new THREE.PerspectiveCamera(L.cam.fov, 1, 0.3, 200);

  // ---- the cafe, parked at the gate facing into town, in the family's life stage
  const G = TN.gate;
  let cafe = null, cafeKind = null;
  function cafeFor(stage) {
    const kind = world.content.stages?.[stage]?.body === 'larva' ? 'larva' : 'beetle';
    if (kind === cafeKind) return cafe;
    if (cafe) scene.remove(cafe.g);
    cafe = kind === 'larva' ? makeLarvaCafe() : makeCafeBody(looks.cafe.beetle); cafeKind = kind;
    cafe.g.position.set(G.cafe.x, 0, G.cafe.z); cafe.g.rotation.y = G.cafe.h; cafe.g.scale.setScalar(L.cafe); scene.add(cafe.g);
    return cafe;
  }
  // the board spot by the hatch: a soft ring that glows while someone could climb in
  const boardRing = new THREE.Mesh(new THREE.RingGeometry(G.boardReach * 0.55, G.boardReach * 0.62, 24), new THREE.MeshBasicMaterial({ color: 0x7fe0d0, transparent: true, opacity: 0.25, depthWrite: false }));
  boardRing.rotation.x = -Math.PI / 2; boardRing.position.set(G.board[0], 0.02, G.board[1]); scene.add(boardRing);

  // ---- players' spirits
  const walkers = new Map();   // pid -> { g, ink, look, k (shown 0..1) }
  function walkerFor(p) {
    let w = walkers.get(p.id); if (w && w.look === (p.look ?? null)) return w;
    const g = w?.g || new THREE.Group(); if (!w) { g.position.set(p.tw.x, 0, p.tw.z); scene.add(g); }
    if (w) g.remove(w.ink.g);
    const ink = playerSpirit(looks, p.look, L.spirit); g.add(ink.g);
    w = { g, ink, look: p.look ?? null, k: w?.k ?? 1 }; walkers.set(p.id, w); return w;
  }
  // ---- townsfolk
  const folk = new Map();   // npc id -> { g, rig | ink, k, px, pz, hop }
  function folkFor(n) {
    let f = folk.get(n.id); if (f) return f;
    const def = npcDef(world, n.id), g = new THREE.Group(); scene.add(g);
    const seed = [...n.id].reduce((a, c) => a + c.charCodeAt(0), 0);
    if (world.patrons[def.kind]) { const rig = makePatron(def.kind, { seed, heading: n.h, ...(def.color && { color: def.color }) }); g.scale.setScalar(L.folk); g.add(rig.root); f = { g, rig, k: L.folk, hop: 0 }; }
    else { const ink = inkSpirit(def.color ?? 0x9ff5e6, L.plain, seed % 97, looks.patrons.ink); g.add(ink.g); f = { g, ink }; }
    folk.set(n.id, f); return f;
  }

  // ---- pets: each player's tags along after their spirit (game/pets.js); the pet shop's critters play in its pen
  const solid = spots.solid, PF = world.content.balance.pets?.follow;
  const bump = (p, r) => { for (const [x, z, rr] of solid) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), m = rr + r; if (d < m && d > 1e-4) { p.x = x + dx / d * m; p.z = z + dz / d * m; } } };
  const pets = makePetPack(scene, { scale: L.spirit, bump, follow: PF });
  const penShop = TN.shops.find(s => s.pen), penPets = makePetPack(scene, { scale: L.spirit, follow: PF });
  const penList = penShop ? (world.content.balance.pets?.list || []).map((d, i) => ({ key: 'pen:' + d.id, pet: d.id, x: penShop.pen[0], z: penShop.pen[1], h: 0, show: true, exact: true, i })) : [];
  function penSpots(t) {   // each critter ambles between spots in the pen, a new one every few seconds
    const [px, pz, pr] = penShop.pen;
    for (const e of penList) { const n = Math.floor(t / (3 + e.i * 0.7) + e.i * 0.37), a = n * 2.39996 + e.i * 1.7, r = pr * 0.62 * (0.35 + ((n * 7 + e.i * 3) % 5) / 6.5);
      e.x = px + Math.sin(a) * r; e.z = pz + Math.cos(a) * r; }
    return penList;
  }

  let focus = new THREE.Vector3(G.spawn[0], 0, G.spawn[1]), camInit = false;
  function sync(S, me, dt, t, aspect) {
    if (!S.town) return;
    const c = cafeFor(S.prog?.stage);
    c.updateLegs?.(0, 0, 0, 0); c.tick?.(t, dt);
    town.tick(t);
    const meTw = me?.tw;
    boardRing.material.opacity = meTw && !meTw.board && Math.hypot(meTw.x - G.board[0], meTw.z - G.board[1]) <= G.boardReach ? 0.55 + Math.sin(t * 6) * 0.15 : 0.18;
    // players: smoothed toward the sim (your own is already moved at once by the prediction); boarded ones fade into the cafe
    for (const p of Object.values(S.players)) {
      if (!p.tw) continue;
      const w = walkerFor(p), mine = p.id === me?.id, k = mine ? ease(30, dt) : ease(12, dt);
      if (p.tw.board) { w.g.position.x = lerp(w.g.position.x, G.cafe.x, ease(4, dt)); w.g.position.z = lerp(w.g.position.z, G.cafe.z, ease(4, dt)); }
      else { w.g.position.x = lerp(w.g.position.x, p.tw.x, k); w.g.position.z = lerp(w.g.position.z, p.tw.z, k); if (Math.hypot(w.g.position.x - p.tw.x, w.g.position.z - p.tw.z) > 6) w.g.position.set(p.tw.x, 0, p.tw.z); }
      w.k = lerp(w.k, p.tw.board ? 0 : 1, ease(p.tw.board ? 5 : 8, dt)); w.g.visible = w.k > 0.03; w.g.scale.setScalar(Math.max(0.01, w.k));
      if (w.g.visible) inkStep(w.ink, w.g.position.x, w.g.position.z, dt, t, p.tw.h, cam);
    }
    for (const [pid, w] of walkers) if (!S.players[pid]) { scene.remove(w.g); walkers.delete(pid); }
    const petList = [];
    for (const p of Object.values(S.players)) { const w = walkers.get(p.id); if (w && p.pet) petList.push({ key: p.id, pet: p.pet, x: w.g.position.x, z: w.g.position.z, h: p.tw.h, show: !p.tw.board && w.k > 0.5 }); }
    pets.sync(petList, dt, t, cam);
    if (penShop) penPets.sync(penSpots(t), dt, t);
    // townsfolk: placed where the sim has them, facing the way they go (or whoever they are talking to)
    for (const n of S.town.npcs) {
      const f = folkFor(n), def = npcDef(world, n.id);
      const px = f.px ?? n.x, pz = f.pz ?? n.z, x = lerp(px, n.x, ease(10, dt)), z = lerp(pz, n.z, ease(10, dt));
      const vx = dt > 0 ? (x - px) / dt : 0, vz = dt > 0 ? (z - pz) / dt : 0; f.px = x; f.pz = z;
      if (f.rig) {
        const o = { face: n.h };
        if (def.kind === 'hopper') { const K = world.patrons.hopper.sim, cyc = K.crouch + K.air; f.hop = (f.hop + dt) % cyc; o.hop = Math.hypot(vx, vz) > 0.2 ? (f.hop < K.crouch ? -1 : (f.hop - K.crouch) / K.air) : undefined; }
        if (def.kind === 'duskwing') { o.alt = 0.35; o.altitude = 1.2 / f.k; }
        f.rig.place(x / f.k, z / f.k, vx / f.k, vz / f.k, o); f.rig.tick(t, dt, cam);
      } else { f.g.position.set(x, 0, z); inkStep(f.ink, x, z, dt, t, n.h, cam); }
    }
    // the camera: three-quarters from the south, following your spirit (or the cafe once you're aboard)
    const want = meTw && !meTw.board ? new THREE.Vector3(meTw.x, 0, meTw.z + L.cam.ahead) : new THREE.Vector3(G.cafe.x + 4, 0, G.cafe.z + 2);
    if (!camInit) { focus.copy(want); camInit = true; } else focus.lerp(want, ease(5, dt));
    cam.position.set(focus.x, L.cam.up, focus.z - L.cam.back); cam.lookAt(focus.x, 0.8, focus.z);
    cam.aspect = aspect; cam.updateProjectionMatrix();
  }
  // where to hang things over a townsfolk's head (talk bubbles), in world space
  const headY = { strider: 3.0, duskwing: 2.4, hopper: 1.6, inchling: 1.7, pillbug: 1.6, drifter: 1.9 };
  function npcHead(id, out) { const f = folk.get(id); if (!f || f.px === undefined) return null; return out.set(f.px, headY[npcDef(world, id).kind] ?? 1.5, f.pz); }
  // name tags (main.js): the players' spirits walking about -> [{ pid, e }]
  function nameSpots(S, out = []) { for (const [pid, w] of walkers) if (w.g.visible && w.k > 0.5) out.push({ pid, e: w.ink.e }); return out; }
  return { scene, cam, sync, npcHead, nameSpots, look: L, pets, penPets, reset() { camInit = false; } };
}
