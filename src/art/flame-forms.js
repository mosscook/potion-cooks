// Base looks for player spirits: the flame's silhouette as a few clear parts, after Moss's sketches (2026-12-16,
// "spirit shapes": single, double-asym, double-sym, tripple, bun-single-top-small / -large, bun-double-top / -bottom).
//
// Every look is made of two kinds of part, both chains of circles that ink-edge.js outlines exactly:
//   ball    a circle (a head, a bun); a `to` point makes it a pill
//   petal   a circle drawn up to a sharp tip: a teardrop. Its spine can bow (a leaf with one fuller side) and
//           curl at the tip
// A look is plain data: its parts in sketch units (1 = the radius of the round belly in the "single" sketch, x to
// the spirit's left / right, y up from the ground line). Sliders reshape every look the same way: Tall stretches
// the tips, Wide scales it all, Side size and Spread move the side parts, Lean and Tip curl bend the tips, Pointy
// thins them.
//
// What moves (all of it moves the circles, never the finished outline, so the silhouette stays whole):
//   sway     tips swing together, more the higher up the petal
//   flicker  tips pump a little longer and shorter, and a ripple runs up each petal
//   licks    small sharp teeth climb the flanks of petals and balls and vanish at the top
// genForm fills the same frame genPrims (flames.js) fills, so ink.js physics, hair cuts and sparks work on top.
// Plain numbers only (no three.js). Coordinates: +y up, +z is the spirit's front, the belly rests on y = 0.

export const FORM_DEFAULTS = { side: 1, spread: 1 };
// [min, max, step, label, group]
export const FORM_RANGES = { side: [0.5, 1.5, 0.05, 'Side size', 'Base look'], spread: [0.5, 1.5, 0.05, 'Spread', 'Base look'] };

// part: { at: [x, y], r, tip: [x, y] (petal) | to: [x, y] (pill; a pill's ends may take a z too, front to back, so
// three pills crossed like a star make a round cap or base from every side), mirror (also at -x), side (a side part: Side size
// and Spread move it), bow (how far the spine bulges outward, in spine lengths) }. body: the belly's radius (hair
// cuts and the mind eye sit on it).
export const FLAME_FORMS = {
  drop:   { name: 'Drop', desc: 'One flame: a round belly drawn up to a single sharp tip.', body: 1,
    parts: [{ at: [0, 1], r: 1, tip: [0, 2.91] }] },
  duo:    { name: 'Duo', desc: 'A tall flame with a smaller one tucked in beside it.', body: 0.97,
    parts: [{ at: [0, 0.97], r: 0.97, tip: [0.4, 2.95], bow: -0.04 }, { at: [-0.63, 0.79], r: 0.53, tip: [-1.15, 2.1], side: true, bow: 0.06 }] },
  tulip:  { name: 'Tulip', desc: 'Two matched flames side by side, their tips flaring apart over a deep notch.', body: 0.88,
    parts: [{ at: [0.155, 0.88], r: 0.88, tip: [0.86, 2.74], mirror: true, bow: 0.09 }] },
  crown:  { name: 'Crown', desc: 'Three flames: a tall one in the middle and one leaning out each side.', body: 0.83,
    parts: [{ at: [0, 0.83], r: 0.83, tip: [0, 2.91] }, { at: [0.56, 1.11], r: 0.59, tip: [1.21, 2.34], mirror: true, side: true, bow: 0.07 }] },
  bun:    { name: 'Bun', desc: 'A round head with one small bun on top.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0, 2.26], r: 0.69, side: true }] },
  puff:   { name: 'Puff', desc: 'A big soft puff sitting on a small round body.', body: 0.83,
    parts: [{ at: [0, 0.81], r: 0.83 }, { at: [-0.185, 2.11], to: [0.185, 2.11], r: 1.16, side: true }] },
  ears:   { name: 'Ears', desc: 'A round head with two buns high on the sides.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [1, 1.84], r: 0.58, mirror: true, side: true }] },
  cloud:  { name: 'Cloud', desc: 'A round head with two buns low on the sides.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [1, 0.42], r: 0.58, mirror: true, side: true }] },
  // built from the same two parts, beyond the sketches
  horns:  { name: 'Horns', desc: 'A round head with two little flames for horns.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0.52, 1.58], r: 0.42, tip: [1.0, 2.62], mirror: true, side: true, bow: 0.08 }] },
  sprout: { name: 'Sprout', desc: 'A round head with a bun on top that burns up to a point.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0, 2.2], r: 0.62, tip: [0.14, 3.5], side: true }] },
  blaze:  { name: 'Blaze', desc: 'Five flames fanned out like a campfire.', body: 0.9,
    parts: [{ at: [0, 0.9], r: 0.9, tip: [0, 3.0] }, { at: [0.5, 0.95], r: 0.66, tip: [1.05, 2.5], mirror: true, side: true, bow: 0.07 },
      { at: [0.84, 0.72], r: 0.45, tip: [1.5, 1.72], mirror: true, side: true, bow: 0.1 }] },
  // more looks (2026-12-20): the two loose sketches beside the "spirit shapes" frame (a tall slim flame and a wide
  // squat one), then shapes that read as hair cuts and forest things, from the same two parts
  wisp:   { name: 'Wisp', desc: 'A tall slim flame, like a candle\'s, on a small round belly.', body: 0.72,
    parts: [{ at: [0, 0.72], r: 0.72, tip: [0, 3.55] }] },
  dumpling: { name: 'Dumpling', desc: 'A wide squat flame pinched up to a short point.', body: 0.95,
    parts: [{ at: [-0.45, 0.85], to: [0.45, 0.85], r: 0.85 }, { at: [0, 0.95], r: 0.95, tip: [0, 2.8] }] },
  pigtails: { name: 'Pigtails', desc: 'A round head with two flames hanging down the sides like pigtails.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0.74, 1.6], r: 0.44, tip: [1.5, 0.3], mirror: true, side: true, bow: -0.14 }] },
  ponytail: { name: 'Ponytail', desc: 'A round head with one flame swinging out to the side like a ponytail.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0.3, 1.82], r: 0.52, tip: [1.8, 0.75], side: true, bow: -0.3 }] },
  spiky:  { name: 'Spiky', desc: 'A round head with five short spikes on top.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0, 1.7], r: 0.42, tip: [0, 2.75], side: true }, { at: [0.48, 1.58], r: 0.38, tip: [1.02, 2.5], mirror: true, side: true, bow: 0.05 },
      { at: [0.8, 1.25], r: 0.32, tip: [1.5, 1.92], mirror: true, side: true, bow: 0.08 }] },
  bunny:  { name: 'Bunny', desc: 'A round head with two long round ears standing up.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0.42, 1.75], to: [0.62, 2.95], r: 0.3, mirror: true, side: true }] },
  candle: { name: 'Candle', desc: 'A stout round-topped candle with a little flame burning on top.', body: 0.78,
    parts: [{ at: [0, 0.78], to: [0, 1.5], r: 0.78 }, { at: [0, 2.42], r: 0.42, tip: [0, 3.5], side: true }] },
  stack:  { name: 'Stack', desc: 'Three round buns piled up, each smaller than the last.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0, 2.3], r: 0.66, side: true }, { at: [0, 3.05], r: 0.42, side: true }] },
  toadstool: { name: 'Toadstool', desc: 'A wide flat cap on a small round body, like a toadstool.', body: 0.85,
    parts: [{ at: [0, 0.85], r: 0.85 }, { at: [-0.6, 1.95], to: [0.6, 1.95], r: 0.7, side: true }, { at: [-0.3, 1.95, -0.52], to: [0.3, 1.95, 0.52], r: 0.7, side: true },
      { at: [0.3, 1.95, -0.52], to: [-0.3, 1.95, 0.52], r: 0.7, side: true }] },
  // pointed ears to go with Bunny's round ones (2026-12-20): a canine, hunter's ears
  fox:    { name: 'Fox', desc: 'A round head with two tall pointed ears, like a fox or a wolf.', body: 1,
    parts: [{ at: [0, 1], r: 1 }, { at: [0.5, 1.5], r: 0.52, tip: [0.8, 3.0], mirror: true, side: true, bow: -0.03 }] },
};
export const FORM_IDS = Object.keys(FLAME_FORMS);

const SEG = 5;   // segments along a petal's spine
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// fill frame F (flames.js newFrame) with this instant's capsules for look s.form. T is the flame clock.
// Sets F.form, F.coreTo (the parts the inner flame copies), F.emit (where sparks leave: tips and bun tops).
export function genForm(s, T, F) {
  const form = FLAME_FORMS[s.form] || FLAME_FORMS.drop, P = F.P, G = F.G, cap = G.length; let n = 0;
  let rs = Math.floor(Math.abs(s.seed || 1) * 7919 + 13) % 233280 || 1; const rnd = () => (rs = (rs * 9301 + 49297) % 233280) / 233280;
  const put = (a, ra, b, rb, g) => { if (n >= cap) return; const o = n * 8; P[o] = a[0]; P[o + 1] = a[1]; P[o + 2] = a[2]; P[o + 3] = ra; P[o + 4] = b[0]; P[o + 5] = b[1]; P[o + 6] = b[2]; P[o + 7] = rb; G[n] = g ? 1 : 0; n++; };
  const fl = s.flicker ?? 1, sw = s.sway ?? 1, R = 0.3 * (s.width ?? 1), th = 0.4 + 0.6 * (s.height ?? 1), sideK = s.side ?? 1, spread = s.spread ?? 1;
  const lift = 0.6 + 0.4 * (s.height ?? 1), taper = s.taper ?? 1, lean = s.lean ?? 0, hook = s.hook ?? 0, seg = Math.max(2, Math.min(SEG, Math.round(s.spineSeg ?? SEG)));
  const rB = form.body * R; let top = rB * 2, tipTop = null;
  F.rB = rB; F.k = 0.02; F.piv = rB * 0.4; F.c = (s.core ?? 0) * (1 + 0.04 * fl * Math.sin(T * 7.7 + 2)); F.spine.length = 0; F.emit = []; F.form = true;
  const hosts = [];
  for (const p of form.parts) for (const sx of p.mirror ? [1, -1] : [1]) {
    const ph = rnd() * 6.283, k = p.side ? sideK : 1, out = sx * (p.at[0] < -1e-6 || (p.tip && p.tip[0] < p.at[0] - 1e-6 && !p.mirror) ? -1 : 1);
    const cx = p.at[0] * sx * spread * R, cy = p.side ? rB + (p.at[1] * R - rB) * lift : p.at[1] * R, r = p.r * R * k * (1 + 0.006 * fl * Math.sin(T * 3.1 + ph));
    const c = [cx, cy, 0];
    if (!p.tip) {   // ball or pill (a pill may also run front to back: a third coordinate, z)
      if (p.at[2]) c[2] = p.at[2] * spread * R;
      const b = p.to ? [cx + (p.to[0] - p.at[0]) * sx * spread * k * R, cy + (p.to[1] - p.at[1]) * R * k, c[2] + ((p.to[2] || 0) - (p.at[2] || 0)) * spread * k * R] : c;
      put(c, r, b, r, 1); top = Math.max(top, cy + r);
      hosts.push({ ball: true, c: [(c[0] + b[0]) / 2, cy, (c[2] + b[2]) / 2], r, half: Math.abs(b[0] - c[0]) / 2 });
      if (p.side || form.parts.length === 1) F.emit.push([(c[0] + b[0]) / 2, cy + r * 0.9, 0]);
      continue;
    }
    // petal: a spine from the circle's centre to the tip, bowed and curled, the radius running out to a point
    const pump = 1 + 0.05 * fl * Math.sin(T * 6.3 + ph) + 0.025 * fl * Math.sin(T * 11.7 + 1.3 + ph);
    const tx0 = (p.tip[0] - p.at[0]) * sx * spread * R * k, ty0 = (p.tip[1] - p.at[1]) * R * k * th;
    const tx = (tx0 + lean * 0.45 * ty0) * pump, ty = ty0 * pump, len = Math.hypot(tx, ty) || 1e-6, nx = ty / len, ny = -tx / len;   // n: to the spine's right
    const bow = (p.bow || 0) * out, e = Math.max(0.3, taper), curl = hook * (p.mirror ? out : 1) * 0.3;
    const wave = u => sw * 0.055 * len * Math.pow(u, 1.5) * (Math.sin(T * 2.1 + ph - u * 1.6) + 0.4 * Math.sin(T * 4.7 + 2 + ph));
    const at = u => { const o = len * (bow * 4 * u * (1 - u) + curl * u * u * u) + wave(u);
      return [cx + tx * u + nx * o, cy + ty * u * (1 - 0.12 * Math.abs(hook) * u * u) + ny * o, sw * 0.03 * len * Math.pow(u, 1.5) * Math.sin(T * 1.7 + 1 + ph)]; };
    const rad = u => u >= 1 ? 0.004 : r * Math.pow(1 - u, e) * (1 + 0.08 * fl * smooth(0.1, 0.5, u) * Math.sin(T * 7.1 - u * 6 + ph)) + 0.004;
    let prev = c, pr = r;
    for (let i = 1; i <= seg; i++) { const u = i / seg, q = at(u), qr = rad(u); put(prev, pr, q, qr, i === 1); prev = q; pr = qr; }
    hosts.push({ c, r, at, rad, nx, ny, tx: tx / len, ty: ty / len, out });
    F.emit.push(prev); if (!tipTop || prev[1] > tipTop[1]) tipTop = prev; top = Math.max(top, prev[1]);
  }
  F.coreTo = n;
  // licks: small sharp teeth that climb a flank and die at the top, each on its own clock
  const nl = Math.round(s.licks ?? 0), ls = s.lickSize ?? 0.5, around = s.around ?? 0;
  for (let j = 0; j < nl && hosts.length; j++) {
    const h = hosts[(j + Math.floor(rnd() * hosts.length)) % hosts.length], off = rnd(), az = (rnd() - 0.5) * Math.PI * around, rate = 0.9 + rnd() * 0.5;
    const ph = ((T * rate * 1.1 + off + j / nl) % 1 + 1) % 1, sd = (j % 2 ? -1 : 1), grow = Math.pow(Math.sin(Math.PI * ph), 0.8), ca = Math.cos(az), sa = Math.sin(az);
    if (h.ball) {
      const el = 0.1 + 1.15 * ph, tr = ls * 0.34 * h.r * grow, d = h.r - tr * 0.75, ox = Math.cos(el) * sd;
      const b = [h.c[0] + (ox * d + sd * h.half) * ca, h.c[1] + Math.sin(el) * d, ox * d * sa];
      put(b, tr, [b[0] + ox * ca * tr * 1.3, b[1] + tr * 3.0, b[2] + ox * sa * tr * 1.3], 0.004, 1);
    } else {
      const u = 0.08 + 0.7 * ph, q = h.at(u), hr = h.rad(u), tr = Math.min(ls * 0.36 * h.r * grow, hr * 0.9), d = Math.max(0, hr - tr * 0.75);
      const b = [q[0] + h.nx * sd * d * ca, q[1] + h.ny * sd * d * ca, q[2] + sd * d * sa];
      put(b, tr, [b[0] + (h.nx * sd * ca * 0.9 + h.tx * 2.3) * tr, b[1] + (h.ny * sd * ca * 0.9 + h.ty * 2.3) * tr, b[2] + sd * sa * 0.9 * tr], 0.004, 1);
    }
  }
  F.L = Math.max(0.2, top - rB); F.tip = tipTop ? [tipTop[0], tipTop[1], tipTop[2], 0.004] : [0, top, 0, 0.004];
  F.n = n; F.hairFrom = F.hairTo = n; return F;
}

// how tall and wide look s stands at rest (no flicker or sway), in spirit units: { top, half }
export function formSize(s) {
  const F = { P: new Float32Array(64 * 8), G: new Float32Array(64), n: 0, spine: [] };
  genForm({ ...s, flicker: 0, sway: 0, licks: 0 }, 0, F); let top = 0, half = 0;
  for (let i = 0; i < F.n; i++) for (const q of [0, 4]) { const o = i * 8 + q, r = F.P[o + 3]; top = Math.max(top, F.P[o + 1] + r); half = Math.max(half, Math.abs(F.P[o]) + r); }
  return { top, half };
}
