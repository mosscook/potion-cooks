// Hair-cut shapes for ink spirits: extra flame parts on the spirit's crown that read as a ponytail, pigtails,
// buns, a mohawk and so on. Each part is a chain of tapered capsules added to the same frame genPrims fills
// (flames.js), so it joins the body's distance field like a side lick and the boiling-ink outline wraps body and
// hair in one silhouette, true from any angle. Strands bend toward gravity (or float up like flame when they're
// light), stream behind when the spirit runs, lift and drop with jumps, and flicker at the tips.
// Plain numbers only (no three.js). Coordinates as in flames.js: +y up, +z is the spirit's front, belly centre at
// (0, rB, 0) with radius rB.

// hairDroop: 0 floats up like flame, 1 hangs like heavy hair. hairSide: parts to one side / moves the tail round.
// hairColor -1 = the flame's own colour.
export const HAIR_DEFAULTS = { hair: 'none', hairSize: 1, hairLen: 1, hairDroop: 0.75, hairSide: 0, hairSwing: 1, hairColor: -1 };
// [min, max, step, label, group]
export const HAIR_RANGES = {
  hairSize: [0.5, 1.6, 0.05, 'Hair size', 'Hair'], hairLen: [0.4, 2, 0.05, 'Hair length', 'Hair'], hairDroop: [0, 1, 0.05, 'Floaty / heavy', 'Hair'],
  hairSide: [-1, 1, 0.05, 'Side', 'Hair'], hairSwing: [0, 2, 0.05, 'Bounce', 'Hair'],
};

const PI = Math.PI;
// a point on the belly sphere: el = elevation from the equator (PI/2 = top), az = round from the front (+z) toward +x
const nrm = (el, az) => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
// rotate v about unit axis k by angle a (Rodrigues)
function rot(v, k, a) {
  const c = Math.cos(a), s = Math.sin(a), d = (k[0] * v[0] + k[1] * v[1] + k[2] * v[2]) * (1 - c);
  return [v[0] * c + (k[1] * v[2] - k[2] * v[1]) * s + k[0] * d, v[1] * c + (k[2] * v[0] - k[0] * v[2]) * s + k[1] * d, v[2] * c + (k[0] * v[1] - k[1] * v[0]) * s + k[2] * d];
}

// Each style: name, desc (for the customizer), build(h) using the helpers in h (see addHair).
export const HAIR_STYLES = {
  none: { name: 'Bare flame', desc: 'Just the flame.', build() {} },
  ponytail: { name: 'Ponytail', desc: 'Tied high at the back and swishing as you run. Side moves it round to a side pony.', build(h) {
    const az = PI + h.side * 1.2, el = 0.95, out = nrm(0, az);
    h.strand(h.surf(el, az, 0.1), add(out, [0, 0.8, 0]), 2.8 * h.len, 7, 0.34, 0.07, { bend: 1.1, knot: 0.34, wave: 0.06 });
  } },
  pigtails: { name: 'Pigtails', desc: 'Two bunches at the sides. Side lifts them into high twin tails or drops them low.', build(h) {
    for (const sx of [1, -1]) { const az = sx * (PI / 2 + 0.25), el = 0.6 + h.side * 0.45, out = nrm(0, az);
      h.strand(h.surf(el, az, 0.1), add(out, [0, 0.5, 0]), 2.0 * h.len, 6, 0.3, 0.07, { bend: 1.1, knot: 0.3, wave: 0.05, ph: sx }); }
  } },
  buns: { name: 'Space buns', desc: 'Two round buns, each with a little flame flick on top.', build(h) {
    for (const sx of [1, -1]) { const az = sx * 1.0, el = 0.85 + h.side * sx * 0.25, c = h.surf(el, az, 0.4 * h.size);
      h.ball(c, 0.5, [0, 0.08, 0]);
      h.strand(add(c, [0, 0.45 * h.rB * h.size, 0]), [sx * 0.35, 1, -0.1], 0.6 * h.len, 2, 0.16, 0.02, { bend: 0.3, ph: sx, join: true, float: true }); }
  } },
  topknot: { name: 'Top knot', desc: 'One big bun up top with a tuft of flame.', build(h) {
    const c = [h.side * 0.4 * h.rB, 2 * h.rB + 0.55 * h.rB * h.size, -0.3 * h.rB];
    h.ball(c, 0.55);
    h.strand(add(c, [0, 0.45 * h.rB * h.size, 0]), [h.side * 0.4, 1, -0.2], 0.8 * h.len, 3, 0.2, 0.02, { bend: 0.4, join: true, float: true });
  } },
  mohawk: { name: 'Mohawk', desc: 'A tall crest of spikes from brow to back, swept back a little.', build(h) {
    const N = 5;
    for (let i = 0; i < N; i++) { const a = 0.95 - 2.2 * i / (N - 1), n = unit([h.side * 0.3, Math.cos(a), Math.sin(a)]);
      const base = [0, h.rB + h.rB * Math.cos(a) * 0.85, h.rB * Math.sin(a) * 0.85], tall = (1.25 - 0.35 * Math.abs(a + 0.15)) * h.len;
      h.strand(base, add(n, [0, 0.2, -0.5]), tall, 3, 0.3, 0.02, { bend: 0.25, ph: i * 1.7, float: true }); }
  } },
  spikes: { name: 'Spiky', desc: 'Spikes all over, like a bed-head or a chestnut.', build(h) {
    const D = [[1.3, 0], [0.8, 0.75], [0.8, -0.75], [0.6, 1.75], [0.6, -1.75], [0.7, 2.6], [0.7, -2.6], [1.0, PI]];
    D.forEach(([el, az], i) => { const j = (h.rnd() - 0.5) * 0.35, n = nrm(el + j, az + j + h.side * 0.5);
      h.strand(h.surf(el + j, az + j + h.side * 0.5, -0.05), add(n, [0, 0.4, 0]), 1.0 * h.len * (0.8 + h.rnd() * 0.4), 3, 0.28, 0.015, { bend: 0.25, ph: i, float: true }); });
  } },
  bob: { name: 'Bob', desc: 'A rounded cap with a blunt edge at the chin. Side makes it longer on one side.', build(h) {
    h.cap(1.18);
    for (const az of [1.0, 1.65, 2.3, PI, -2.3, -1.65, -1.0]) { const el = 0.75, n = nrm(el, az), k = 1 + h.side * Math.sign(Math.sin(az)) * 0.4;
      h.strand(h.surf(el, az, 0.12), add(n, [0, -0.6, 0], 0.5), 1.25 * h.len * k, 4, 0.3, 0.24, { bend: 1.4, ph: az, join: true }); }
  } },
  long: { name: 'Long hair', desc: 'Long locks down the back that flow out behind you.', build(h) {
    h.cap(1.12);
    for (const az of [1.25, 1.9, 2.55, PI, -2.55, -1.9, -1.25]) { const el = 0.8 + h.side * Math.sign(Math.sin(az)) * 0.2, n = nrm(el, az);
      h.strand(h.surf(el, az, 0.08), add(n, [0, -0.3, 0], 0.6), 2.8 * h.len * (Math.abs(az) > 2.4 ? 1 : 0.8), 6, 0.28, 0.1, { bend: 1.5, ph: az * 2, wave: 0.06, join: true }); }
  } },
  puff: { name: 'Puff', desc: 'A big round cloud of curls. Length makes it puffier.', build(h) {
    const D = [[1.4, 0], [0.9, 0.55], [0.9, -0.55], [0.75, 1.5], [0.75, -1.5], [0.85, 2.45], [0.85, -2.45], [0.3, 2.0], [0.3, -2.0], [0.35, PI], [1.05, PI], [0.3, 1.1], [0.3, -1.1]];
    D.forEach(([el, az], i) => { const out = (0.45 + 0.3 * h.len / h.rB) * h.size, c = h.surf(el, az + h.side * 0.4, out), b = 0.02 * h.fl * Math.sin(h.T * 4.1 + i * 1.9);
      h.ball(add(c, [0, b, 0]), 0.36 + 0.06 * h.len / h.rB); });
  } },
  braid: { name: 'Braid', desc: 'One plait of beads down the back. Side brings it over a shoulder.', build(h) {
    const az = PI + h.side * 1.3, el = 0.6, out = nrm(0, az);
    h.strand(h.surf(el, az, 0.12), add(out, [0, 0.3, 0]), 2.6 * h.len, 6, 0.3, 0.2, { bend: 1.2, beads: true, tuft: true });
  } },
  quiff: { name: 'Quiff', desc: 'A big wave at the front that rolls forward.', build(h) {
    const az = h.side * 0.45, el = 1.0;
    h.strand(h.surf(el, az, 0), [0, 1, -0.2], 1.6 * h.len, 6, 0.45, 0.12, { bend: 0.1, curl: 3.2, axis: [1, 0, 0], float: true });
  } },
  swoop: { name: 'Side swoop', desc: 'A fringe swept down over one side. Side picks the side.', build(h) {
    const sd = h.side < 0 ? -1 : 1, az = -sd * 0.6, el = 1.2;
    h.strand(h.surf(el, az, 0.1), [sd, 1.1, 0.5], 2.7 * h.len, 7, 0.42, 0.08, { bend: 0.5, curl: 2.2, axis: unit([0, 0, -sd]) });
  } },
  curl: { name: 'Curly-q', desc: 'One springy curl on top.', build(h) {
    const ax = rot([1, 0, 0], [0, 1, 0], h.side * PI / 2);
    h.strand(h.surf(1.3, 0, -0.04), [0, 1, 0.1], 3.2 * h.len, 12, 0.3, 0.12, { bend: 0.05, curl: 5.6, axis: ax, float: true });
  } },
};
export const HAIR_IDS = Object.keys(HAIR_STYLES);

// Append the hair parts for s.hair to frame F (after genPrims). T is the flame clock. phys (optional):
// { sx, sz } = how far the flame streams (the ink body's drag spring, spirit space), vy = vertical speed.
// Sets F.hairFrom / F.hairTo, the prim range that is hair.
export function addHair(s, T, F, phys = null) {
  const style = HAIR_STYLES[s.hair]; F.hairFrom = F.hairTo = F.n;
  if (!style || s.hair === 'none') return F;
  const P = F.P, G = F.G, cap = G.length, rB = F.rB, size = s.hairSize ?? 1, len = (s.hairLen ?? 1) * rB, fl = s.flicker ?? 1, sw = s.hairSwing ?? 1;
  let rs = Math.floor(Math.abs(s.seed || 1) * 7919 + 101) % 233280 || 1; const rnd = () => (rs = (rs * 9301 + 49297) % 233280) / 233280;
  const put = (a, ra, b, rb, g) => { if (F.n >= cap) return; const o = F.n * 8; P[o] = a[0]; P[o + 1] = a[1]; P[o + 2] = a[2]; P[o + 3] = ra; P[o + 4] = b[0]; P[o + 5] = b[1]; P[o + 6] = b[2]; P[o + 7] = rb; G[F.n] = g ? 1 : 0; F.n++; };
  // gravity: floaty hair rises like flame, heavy hair hangs; it streams behind a run and lags a jump
  const ph0 = T * 1.3, idle = 0.12 * (s.sway ?? 1);
  const gx = ((phys?.sx || 0) * 1.6 + Math.sin(ph0) * idle) * sw, gz = ((phys?.sz || 0) * 1.6 + Math.sin(ph0 * 0.8 + 1) * idle * 0.6) * sw;
  const gy = (0.4 - 1.6 * (s.hairDroop ?? 0.75)) - Math.max(-0.9, Math.min(0.9, (phys?.vy || 0) * 0.18 * sw));
  const h = {
    T, rB, size, len, fl, side: s.hairSide ?? 0, rnd,
    surf: (el, az, out = 0) => { const n = nrm(el, az), r = rB * (1 + out); return [n[0] * r, rB + n[1] * r, n[2] * r]; },
    // a ball (radius in rB units, scaled by size), stretched along `up` (spirit units)
    ball(c, r, up = [0, 0, 0]) { const R = r * rB * size; put(c, R, add(c, up, rB * size), R * 0.97, 1); },
    // a cap hugging the crown, for bobs and long hair
    cap(k) { const R = rB * (1 + (k - 1) * size); put([0, rB * 1.02, -0.06 * rB], R, [0, rB * 1.12, -0.1 * rB], R * 0.98, 1); },
    // a strand: k capsules from p0 heading `dir`, radius r0 -> r1 (rB units, scaled by size), total length `length`
    // opts: bend (how much gravity bends it), curl + axis (rolls round axis over its length), wave (tip flutter),
    // ph (phase), knot (ball at the root), beads (a plait), tuft (flared end), join (joins the last part with a plain min)
    strand(p0, dir, length, k, r0, r1, o = {}) {
      const bend = o.bend ?? 1, ph = o.ph ?? 0, R0 = r0 * rB * size, R1 = r1 * rB * size;
      const Lk = length * (1 + 0.06 * fl * Math.sin(T * 5.3 + ph * 2.1)) / k;
      const d0 = unit(dir), gv = o.float ? [gx, Math.max(gy, 0.4 - (s.hairDroop ?? 0.75) * 0.5), gz] : [gx, gy, gz];
      let d = d0, p = p0, pr = R0, first = !o.join, cur = 0;
      if (o.knot) { const kr = o.knot * rB * size; put(p0, kr, p0, kr, first); first = false; }
      for (let i = 1; i <= k; i++) {
        const u = i / k, w = bend * 3 * Math.pow(u, 0.8);
        d = unit([d0[0] + gv[0] * w, d0[1] + gv[1] * w, d0[2] + gv[2] * w]);
        if (o.curl) { cur += o.curl / k; d = rot(d, o.axis || [1, 0, 0], cur); }
        let q = add(p, d, Lk);
        if (o.wave) { const w = o.wave * rB * u * fl * Math.sin(T * 4.2 + ph + u * 3); q = [q[0] + d[2] * w, q[1], q[2] - d[0] * w]; }
        const r = R0 + (R1 - R0) * Math.pow(u, 0.8);
        if (o.beads) { put(q, r, q, r, first); put(p, r * 0.45, q, r * 0.45, 0); }
        else put(p, pr, q, r, first);
        first = false; p = q; pr = r;
      }
      if (o.tuft) for (const sx of [-1, 1]) put(p, pr * 0.7, add(p, unit([d[0] + sx * d[2] * 0.8, d[1], d[2] - sx * d[0] * 0.8]), pr * 3), 0.01, 0);
      return p;
    },
  };
  style.build(h);
  F.hairTo = F.n;
  return F;
}
