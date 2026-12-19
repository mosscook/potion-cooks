// Fern beds (route.ferns, Moss 2026-12-19: "expand+extend the map"): tall arching ferns where Fiddleheads grow, most
// of them in the Fernwood before the town. Decor only: the fiddlehead plants themselves are in art/plants.js.
//
//   addFern(B, t, ph)   one fern (5 arching fronds with leaflets, about 1.2 tall at scale 1; the beds draw them 2 to 3.2 times that) into a makeBatch() B, placed by
//                       t = { p, r, s } (see batch.js); ph = its sway phase
import { M, PAL, mix } from './claymesh.js';
import { PAPER } from './paper.js';

const FRONDS = 5, FROND = 0x5f8a6a, LEAFLET = 0x7ea58c;
// a frond: up from the crown and out, arching over, as a few points; a = its heading round the crown, k = 0..1 size
function frond(a, k) {
  const out = [], len = 0.9 + 0.5 * k, s = Math.sin(a), c = Math.cos(a);
  for (let i = 0; i <= 4; i++) { const t = i / 4, r = len * t * 0.85, y = len * (1.1 * t - 0.75 * t * t) + 0.05; out.push([s * r, y, c * r]); }
  return out;
}

export function addFern(B, t, ph = 0) {
  if (PAPER.on) {
    B.clay(c => {
      c.sway(0.35, 1.2, 1.6, ph);
      for (let f = 0; f < FRONDS; f++) {
        const a = f / FRONDS * Math.PI * 2 + (f % 2) * 0.3, k = ((f * 7) % 5) / 4, P = frond(a, k);
        c.tube(P, [0.03, 0.008], { color: PAL.mossDark, top: PAL.moss, sides: 3 });
        for (let i = 1; i < P.length - 1; i++) {   // a pair of leaflets at each joint, smaller toward the tip
          const q = P[i], L = 0.26 * (1 - i / P.length) + 0.06;
          for (const sd of [-1, 1]) c.leaf({ m: M(q[0], q[1], q[2], 0, -(a + sd * 1.25 - Math.PI / 2), 0.25, L, L, L * 0.55), color: mix(PAL.moss, 0x1c5c48, 0.25), top: PAL.mossLight });
        }
      }
      c.calm();
    }, t);
    return;
  }
  for (let f = 0; f < FRONDS; f++) {
    const a = f / FRONDS * Math.PI * 2 + (f % 2) * 0.3, k = ((f * 7) % 5) / 4, P = frond(a, k);
    B.line(P, FROND, { t });
    for (let i = 1; i < P.length - 1; i++) {
      const q = P[i], L = 0.22 * (1 - i / P.length) + 0.05;
      for (const sd of [-1, 1]) { const b = a + sd * 1.25; B.line([q, [q[0] + Math.sin(b) * L, q[1] + 0.03, q[2] + Math.cos(b) * L]], LEAFLET, { t }); }
    }
  }
}
