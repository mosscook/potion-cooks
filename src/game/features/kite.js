// The Kite station's part of the forest view (Moss, 2026-12-16): every player flying a kite drawn as a little diamond
// kite with their spirit at its cross (art/kite.js), on a string down to its knot on the cafe's back, moved between
// sim ticks like the avatars. The Kite's camera (game/kite-out.js) reads our own kite's drawn position here.
import { makeKite, KITE_DEFAULTS } from '../../art/kite.js';
import { decodeStyle, styleInk, STYLE_DEFAULT } from '../../content/spirit-style.js';

const K = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'yawRate', 'taut'];
const views = new Map();   // pid -> { art, prev, cur, tick, view, anchor }
// where a player's kite is drawn this frame ({ x, y, z, vx, vz, heading, taut }), and the knot its string is tied to
export const kiteView = pid => views.get(pid)?.view || null;
export const kiteAnchorView = pid => views.get(pid)?.anchor || null;
export const kiteArt = pid => views.get(pid)?.art || null;

export const client = {
  id: 'kite',
  view({ scene, world, looks }) {
    const A = world.content.balance.kite.anchor;
    const ink = code => { const { legs, ...o } = { ...looks.player.ink, ...styleInk(decodeStyle(code) || STYLE_DEFAULT) }; return { ...KITE_DEFAULTS.spirit, ...o }; };
    function sync(S, I, dt, time, cam) {
      const B = I?.beetle || S.beetle, c = Math.cos(B.h), s = Math.sin(B.h);
      const anchor = { x: B.x + A[0] * c + A[2] * s, y: B.y + A[1], z: B.z - A[0] * s + A[2] * c };   // the knot, on the drawn beetle
      for (const p of Object.values(S.players)) {
        let v = views.get(p.id);
        const flying = p.mode === 'kite' && p.av?.kind === 'kite';
        if (v && (!flying || v.look !== (p.look ?? null))) { scene.remove(v.art.root); v.art.dispose(); views.delete(p.id); v = null; }
        if (!flying) continue;
        if (!v) { const art = makeKite({ spirit: ink(p.look) }); scene.add(art.root); v = { art, look: p.look ?? null, prev: structuredClone(p.av), cur: structuredClone(p.av), tick: p._tick ?? S.tick, view: {}, anchor }; views.set(p.id, v); }
        const tk = p._tick ?? S.tick;   // online, our own predicted player steps on its own clock (predict.js)
        if (v.tick !== tk) { v.prev = v.cur; v.cur = structuredClone(p.av); v.tick = tk; }
        const a = Math.max(0, Math.min(1, p._alpha ?? I?.alpha ?? 1)), P = v.prev, C = v.cur, w = v.view;
        for (const k of K) w[k] = P[k] + (C[k] - P[k]) * a;
        w.heading = P.heading + Math.atan2(Math.sin(C.heading - P.heading), Math.cos(C.heading - P.heading)) * a;
        v.anchor = anchor;
        v.art.update(w, dt, time, cam, anchor);
      }
      for (const [pid, v] of views) if (!S.players[pid]) { scene.remove(v.art.root); v.art.dispose(); views.delete(pid); }
    }
    return { sync };
  },
};
