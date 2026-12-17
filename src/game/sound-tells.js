// Hear trouble before you see it (Moss, 2026-12-17). Each frame this looks at the state and says which little warning
// sounds are due, and where: a patron in line grumbles more often and higher as its patience runs out; a hungry
// spirit growls once as it gets close to turning feral; a sky treasure near you twinkles now and then so you can
// find it by ear; out on foot near an awake bramble shadow your heart starts thumping, faster the closer it is, and it
// whispers from where it is. Plain state in, a list out (src null: in your own head, centred) (game/sound.js plays them through hear(), so they come from their side).
//
//   const tells = makeTells(TELLS); tells.step(S, world, dt, listener) -> [{ id, src: {x, y, z}, pitch, vol }]
import { skyOf, skyPos } from '../sim/sky.js';
import { shadowAwake } from '../sim/brambles.js';

export function makeTells(T) {
  const grumbleAt = new Map(), growled = new Set();
  let skyT = T.sky.every[0], skyAt = {}, beatT = 0, whisperT = T.shadow.whisper[0] * 0.5;
  function step(S, world, dt, L) {
    const out = [];
    if (!S || S.phase !== 'play' || !L) { grumbleAt.clear(); growled.clear(); return out; }
    const near = s => Math.hypot(s.x - L.x, s.z - L.z);
    // grumbles from the line: the closest few whose patience is low
    const G = T.grumble, low = S.spirits.filter(s => s.state === 'wait' && s.patience < G.below).sort((a, b) => near(a) - near(b)).slice(0, G.most);
    const keep = new Set();
    for (const s of low) {
      keep.add(s.id);
      const u = 1 - Math.max(0, s.patience) / G.below;   // 0 just started grumbling .. 1 about to give up
      let t = grumbleAt.get(s.id) ?? G.every[0] * 0.3;
      t -= dt;
      if (t <= 0) { out.push({ id: 'grumble', src: { x: s.x, y: s.y ?? null, z: s.z }, pitch: Math.round(u * G.rise), vol: 0.6 + 0.4 * u }); t = G.every[0] + (G.every[1] - G.every[0]) * (1 - u); }
      grumbleAt.set(s.id, t);
    }
    for (const id of grumbleAt.keys()) if (!keep.has(id)) grumbleAt.delete(id);
    // growls: once, as a hungry spirit gets close to feral (need falls under `below`); again only if it is fed and falls again
    const R = T.growl;
    for (const s of S.spirits) {
      const hungry = s.state === 'crave' && s.need < R.below && s.kind !== 'drifter';
      if (hungry && !growled.has(s.id)) { growled.add(s.id); out.push({ id: 'growl', src: { x: s.x, y: s.y ?? null, z: s.z }, pitch: 0, vol: 1 }); }
      else if (!hungry && growled.has(s.id) && s.need > R.below + 10) growled.delete(s.id);
    }
    // a bramble shadow close by (only on foot: aboard or on the kite nothing can reach you)
    const H = T.shadow;
    let sh = null, sd = H.near;
    if (!L.aboard && !L.kite) for (const P of S.brambles || []) for (const o of P.shadows || []) if (shadowAwake(o)) { const d = Math.hypot(o.x - L.x, o.z - L.z); if (d < sd) { sd = d; sh = o; } }
    if (sh) {
      const u = 1 - sd / H.near;   // 0 at the edge .. 1 right on you
      if ((beatT -= dt) <= 0) { out.push({ id: 'heartbeat', src: null, pitch: Math.round(u * 3), vol: 0.45 + 0.55 * u }); beatT = H.beat[0] + (H.beat[1] - H.beat[0]) * u; }
      if ((whisperT -= dt) <= 0) { out.push({ id: 'shadowWhisper', src: { x: sh.x, y: sh.y ?? null, z: sh.z }, pitch: 0, vol: 1 }); whisperT = H.whisper[0] + Math.random() * (H.whisper[1] - H.whisper[0]); }
    } else { beatT = 0; whisperT = Math.min(whisperT, H.whisper[0] * 0.5); }
    // a sky treasure twinkles: the nearest one still drifting, if it is within reach of the ear (outside only)
    if (!L.inside && S.sky && (skyT -= dt) <= 0) {
      skyT = T.sky.every[0] + Math.random() * (T.sky.every[1] - T.sky.every[0]);
      let best = null, bd = T.sky.within;
      skyOf(world).forEach((it, k) => { if (S.sky[k] || (it.yard && !S.lobby)) return; const p = skyPos(world, it, S.time, skyAt), d = Math.hypot(p.x - L.x, p.z - L.z); if (d < bd) { bd = d; best = { x: p.x, y: p.y, z: p.z }; } });
      if (best) out.push({ id: 'skyTwinkle', src: best, pitch: 0, vol: 1 });
    }
    return out;
  }
  return { step };
}
