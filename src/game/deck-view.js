// The deck inside the beetle: the cabin (art/cabin.js), bots walking to their posts, the drink rack, the Glow tank
// and every player's spirit.
import * as THREE from 'three';
import { makeCabin } from '../art/cabin.js';
import { lerp, ease, clamp, nearPad } from '../sim/index.js';
import { INK_DEFAULTS } from '../art/ink.js';
import { inkSpirit } from './world-view.js';

export function makeDeckView(world, { drinks, stations, bots: BOTS, looks }) {
  const scene = new THREE.Scene(), rackMax = world.content.balance.rack.max;
  const cabin = makeCabin(stations, rackMax), { root, padRings, bots, bottles } = cabin; scene.add(root);
  for (const b of BOTS) if (bots[b.id]) bots[b.id].position.set(b.bay[0], 0, b.bay[1]);
  const avatars = new Map();   // pid -> { holder, ink }
  function avatarFor(p) {
    let a = avatars.get(p.id); if (a) return a;
    const holder = new THREE.Group(); holder.position.set(p.ax, 0, p.az); root.add(holder);
    const ink = inkSpirit(looks.player.ink.color ?? INK_DEFAULTS.color, looks.player.deckScale, 1 + avatars.size, looks.player.ink); holder.add(ink.g);
    a = { holder, ink }; avatars.set(p.id, a); return a;
  }

  function sync(S, dt, cam) {
    const C = S.cafe, t = S.time;
    // players walk the deck (smoothed toward the sim position)
    for (const p of Object.values(S.players)) {
      const { holder: ap, ink } = avatarFor(p), k = ease(14, dt);
      ap.visible = p.mode !== 'exit';   // out in the world as an avatar
      ap.position.x = lerp(ap.position.x, p.ax, k); ap.position.z = lerp(ap.position.z, p.az, k);
      const mv = Math.hypot(p.ax - ap.position.x, p.az - ap.position.z); ink.px ??= ap.position.x; ink.pz ??= ap.position.z;
      // the ink body steers in the avatar's own space, so feed it the avatar's motion and keep the holder at the avatar
      const vx = dt > 0 ? (ap.position.x - ink.px) / dt : 0, vz = dt > 0 ? (ap.position.z - ink.pz) / dt : 0; ink.px = ap.position.x; ink.pz = ap.position.z;
      const Bd = ink.e.body; Bd.pos.set(0, 0, 0); ink.e.drive(vx / 2.2, vz / 2.2);
      if (mv < 0.05 && Math.hypot(vx, vz) < 0.3) { const a = Math.atan2(Math.sin(Math.PI - Bd.heading), Math.cos(Math.PI - Bd.heading)); Bd.heading += a * Math.min(1, dt * 2); }
      ink.e.tick(t, dt, cam);
    }
    for (const [id, a] of avatars) if (!S.players[id]) { root.remove(a.holder); avatars.delete(id); }
    // bots walk to their posts when switched on
    for (const b of BOTS) {
      const bot = bots[b.id]; if (!bot) continue; const on = C.bots[b.id], [x, z] = on ? b.deck : b.bay, k = ease(2, dt);
      bot.position.x = lerp(bot.position.x, x, k); bot.position.z = lerp(bot.position.z, z, k);
      bot.position.y = on ? Math.abs(Math.sin(t * 4)) * 0.08 : 0; bot.rotation.y = on ? Math.sin(t * 1.3) * 0.3 : Math.PI;
    }
    if (C.botBrew) bots.brew.rotation.y = 0.9 + Math.sin(t * 5) * 0.4;
    if (C.bots.lob) { bots.lob.rotation.y = Math.PI * 0.85 + (C.lobAim > 0 ? Math.sin(C.lobAim * 14) * 0.5 : 0); if (C.lobAim > 0.5) bots.lob.position.y += 0.25 * Math.sin((C.lobAim - 0.5) / 0.4 * Math.PI); }
    // rack bottles and cauldron colour
    bottles.forEach((b, i) => { b.visible = i < C.rack.length; if (b.visible) { const c = drinks[C.rack[i]].color; b.userData.lines.material.color.setHex(c); b.userData.fill.material.color.setHex(c); } });
    const brewing = C.brew || C.botBrew;
    cabin.tick(t, dt, { glow: C.glow, max: C.max, ref: world.content.balance.glow.max, brewing: brewing ? drinks[brewing.type].color : null, hatchOpen: Object.values(S.players).some(p => p.mode === 'exit') });
    // pads glow where someone stands or works
    const lit = new Set();
    for (const p of Object.values(S.players)) { if (p.mode === 'deck') { const np = nearPad(world, p); if (np) lit.add(np.id); } else lit.add(p.mode); }
    for (const st of stations) padRings[st.id].disc.material.opacity = lit.has(st.id) ? 0.35 + Math.sin(t * 6) * 0.1 : 0.1;
    root.rotation.z = Math.sin(S.beetle.phase * 0.5) * 0.012 * clamp(Math.abs(S.beetle.speed), 0, 1);
  }
  return { scene, sync, cabin };
}
