// Pets in the client (content/pets.js, sim/pets.js, art/pets.js): the pet each player takes along, tagging after
// their spirit in every view that draws it (town-view.js round Mushroom Hollow, deck-view.js about the cabin,
// features/pets.js after the Waiter and the Beast out in the forest), and which pet this device takes along.
//
//   savedPet() / keepPet(id)   the pet this device takes along (localStorage), sent to the game with the spirit's look
//                              and name (main.js sendMe), and kept when the sim says it changed (a pet bought, or picked
//                              on the pet shop's card)
//   petWanted(S, me, mine)     the pet command to send now, or null: the device's pet when the sim doesn't have it on
//                              us yet but the family owns it (a new run, a room whose save came in late), at most once
//                              a second
//   makePetPack(parent, o)     a set of pets following their owners in one view:
//     o.scale                    world units per spirit unit (a spirit is about 1 tall in spirit units; the pet
//                                is drawn PET_K times its model's size in them, art/pets.js)
//     o.ground(x, z)             the ground's height (default 0)
//     o.bump(pos, r)             push a walking pet out of whatever it can't walk through (optional)
//     o.trail                    { behind, side } in place of follow's (out in the forest: beside rather than
//                                behind, or the chase camera would look through the pet)
//     pack.sync(list, dt, t, cam)  list: [{ key, pet, x, z, h, show, exact?, side?, behind? }]: each owner's pet, where its owner is
//                                (x, z, heading h; the pet keeps to the ground, o.ground), show: false while
//                                the owner is out of this view (aboard the cafe, gone outside): the pet shrinks away,
//                                and pops up beside them when they're back. exact: go to (x, z) itself rather than
//                                trail behind (the pet shop's pen). Owners not in the list lose their pets. cam: the
//                                view's camera (a pet sitting by its owner keeps to the side the camera can see).
//                                side, behind: this owner's own trailing spot (a big owner needs its pet further out)
//     pack.at(key)               the pet's root (tests and the viewer), or null
//     pack.dispose()
// Everything here is visual, apart from the two storage calls.
import { makePet, MOVES, PET_K } from '../art/pets.js';
import { ownsPet } from '../sim/index.js';

const KEY = 'potion-cooks.pet';
export function savedPet() { try { return localStorage.getItem(KEY) || null; } catch { return null; } }
export function keepPet(id) { try { if (id) localStorage.setItem(KEY, id); else localStorage.removeItem(KEY); return true; } catch { return false; } }

let askedAt = -1e9, askedFor = null;
export function petWanted(S, world, me, mine, now = performance.now()) {
  if (!S || !me?.id || !mine || (me.pet ?? null) === mine || !ownsPet(S, world, mine)) return null;
  if (askedFor === mine && now - askedAt < 1000) return null;
  askedAt = now; askedFor = mine;
  return { type: 'pet', pet: mine };
}

// out in the forest a pet goes after a Waiter or a Beast (features/pets.js); while its player flies the Bird or a kite
// it waits aboard the cafe (deck-view.js)
export const petGoesOut = p => p.mode === 'exit' && (p.av?.kind === 'waiter' || p.av?.kind === 'beast');

const TAU = Math.PI * 2;
const angTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const seedOf = (s) => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

export function makePetPack(parent, { scale = 1, ground = () => 0, bump = null, follow, trail = null } = {}) {
  const F = { behind: 0.75, side: 0.55, near: 0.35, speed: 1, hurry: 2.2, jump: 9, ...follow, ...trail };
  const view = { x: 0, z: 1 };   // which way the camera looks, flat (sync's cam): a sitting pet keeps to your side of the picture
  const pets = new Map();   // key -> { art, id, x, z, h, v, k (shown 0..1), side, ph, wander, ox, oz, osp }
  function add(e) {
    const art = makePet(e.pet), s = seedOf(e.key + e.pet), sd = (s & 1) ? 1 : -1;
    art.root.scale.setScalar(0.001); parent.add(art.root);
    const back = -F.behind * scale, side = sd * F.side * scale;
    const x = e.x + Math.sin(e.h) * back + Math.cos(e.h) * side, z = e.z + Math.cos(e.h) * back - Math.sin(e.h) * side;
    const p = { art, id: e.pet, x: e.exact ? e.x : x, z: e.exact ? e.z : z, h: e.h, v: 0, k: 0, side: sd, ph: (s % 628) / 100, wander: null, wt: 0, ox: e.x, oz: e.z, osp: 0, seed: s };
    pets.set(e.key, p); return p;
  }
  function drop(key) { const p = pets.get(key); if (!p) return; p.art.dispose(); pets.delete(key); }
  function sync(list, dt, t, cam = null) {
    if (cam) { const e = cam.matrixWorld.elements, x = -e[8], z = -e[10], l = Math.hypot(x, z); if (l > 1e-3) { view.x = x / l; view.z = z / l; } }
    const seen = new Set();
    for (const e of list) {
      if (!e.pet) continue;
      seen.add(e.key);
      let p = pets.get(e.key);
      if (p && p.id !== e.pet) { drop(e.key); p = null; }
      if (!p) { if (!e.show) continue; p = add(e); }
      step(p, e, dt, t);
    }
    for (const key of [...pets.keys()]) if (!seen.has(key)) drop(key);
  }
  function step(p, e, dt, t) {
    const MV = MOVES[p.art.move], pace = MV.pace * F.speed * scale;
    p.ph += dt;
    // how fast the owner goes (smoothed), so a pet can always catch up with a runner
    if (dt > 0) { const osp = Math.hypot(e.x - p.ox, e.z - p.oz) / dt; p.osp += ((osp < 60 * scale ? osp : 0) - p.osp) * Math.min(1, dt * 4); }
    p.ox = e.x; p.oz = e.z;
    // shown: pop in beside the owner; hidden: shrink away
    const was = p.k;
    p.k += ((e.show ? 1 : 0) - p.k) * Math.min(1, dt * (e.show ? 7 : 9));
    if (!e.show && p.k < 0.02) { p.k = 0; p.art.root.visible = false; return; }
    p.art.root.visible = true;
    // where it wants to be: behind and to one side of its owner (an orbiter circles their head; a pen pet goes to the spot)
    let tx, tz;
    if (e.exact) { tx = e.x; tz = e.z; }
    else if (p.art.move === 'orbit') { const a = p.ph * 1.7 + p.seed; tx = e.x + Math.sin(a) * 0.55 * scale; tz = e.z + Math.cos(a) * 0.55 * scale; }
    else {
      if (p.wander && t > p.wt) p.wander = null;
      if (p.osp > 0.4 * scale) {   // on the go: behind its owner and to one side
        const back = -(e.behind ?? F.behind) * scale, side = p.side * (e.side ?? F.side) * scale;
        tx = e.x + Math.sin(e.h) * back + Math.cos(e.h) * side; tz = e.z + Math.cos(e.h) * back - Math.sin(e.h) * side;
      } else {   // stopped: beside its owner as the camera sees them (never hidden behind them), a little toward the camera
        const side = p.side * Math.max(e.side ?? F.side, 0.6) * scale, front = 0.25 * scale;
        tx = e.x - view.z * side - view.x * front; tz = e.z + view.x * side - view.z * front;
      }
      if (p.wander) { tx += p.wander[0]; tz += p.wander[1]; }
    }
    let dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz);
    if (d > F.jump * scale || (was < 0.05 && e.show)) {   // left far behind (a door, a teleport), or back in view: pop up there
      p.x = tx; p.z = tz; p.v = 0; dx = dz = d = 0;
      if (!e.exact && p.art.move !== 'orbit') p.h = e.h;
    }
    const near = (e.exact ? 0.12 : p.art.move === 'orbit' ? 0.02 : F.near) * scale, hurry = d > F.hurry * scale;
    let want = 0;
    if (d > near) want = hurry ? Math.max(pace * 2.2, p.osp * 1.15) : Math.max(pace, Math.min(p.osp, pace * 2.2) * (d > near * 2 ? 1 : 0.6));
    if (p.art.move === 'orbit') want = Math.max(want, d / Math.max(dt, 1e-3) * 0.5);
    p.v += (want - p.v) * Math.min(1, dt * (want > p.v ? 6 : 8));
    const mv = Math.min(d, p.v * dt);
    if (d > 1e-5) { p.x += dx / d * mv; p.z += dz / d * mv; }
    if (bump && !MV.fly) bump(p, 0.12 * scale);
    // facing: the way it goes, else its owner (an orbiter faces along its circle; a sitter looks about now and then)
    const going = p.v > pace * 0.15 && d > near;
    let face = going ? Math.atan2(dx, dz) : Math.atan2(e.x - p.x, e.z - p.z);
    if (!going && !e.exact) face += Math.sin(p.ph * 0.9 + p.seed) * 0.5;
    if (Math.hypot(e.x - p.x, e.z - p.z) < 1e-3 && !going) face = p.h;
    p.h += angTo(p.h, face) * Math.min(1, dt * (going ? 8 : 3));
    // idle: wander a little round its spot now and then
    if (going) p.nw = Math.max(p.nw || 0, t + 2);
    else if (!e.exact && p.art.move !== 'orbit' && !p.wander && t > (p.nw ??= t + 3)) {
      p.n = (p.n | 0) + 1; const a = (p.n * 2.4 + p.seed) % TAU, r = (0.18 + ((p.seed >> 3) + p.n) % 4 * 0.06) * scale;
      p.wander = [Math.sin(a) * r, Math.cos(a) * r]; p.wt = t + 2.5; p.nw = t + 4 + (p.seed + p.n * 3) % 5;
    }
    const R = p.art.root;
    R.position.set(p.x, ground(p.x, p.z), p.z); R.rotation.y = p.h; R.scale.setScalar(Math.max(0.001, p.k * scale * PET_K));
    p.art.set({ speed: p.v / scale, hurry: hurry && p.v > pace * 1.3, sit: !going }, t, dt);
  }
  return {
    sync,
    at: key => pets.get(key)?.art.root || null,
    get size() { return pets.size; },
    dispose() { for (const key of [...pets.keys()]) drop(key); },
  };
}
