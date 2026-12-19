// Wire accessories for player spirits (Moss 2026-12-19: "remove hair section and replace it with single strand
// wireframe accessories"). Each accessory is ONE continuous strand of wire, like a little wire sculpture: a crown,
// a halo, a top hat, a witch's hat, a ribbon bow, a flower, a bobble antenna, curly horns, wings or a scarf. No
// accessory is two pieces: where it needs two (two wings, two horns) the strand runs from one to the other.
// Plain numbers only (no three.js). Coordinates as in flames.js: +y up, +z is the spirit's front, belly centre at
// (0, rB, 0) with radius rB; F.tip is the flame's top. The ink body (art/ink.js InkBody.wirePts) bends the points
// with the flame (lean, squash, stream) and the renderers draw them: a thin wire tube in the paper look
// (clay-spirit.js), a line in the ink look.
//
// s: the spirit's options: acc (id), accSize (0.6..1.6), accTilt (-1..1: tips the accessory to a side or picks the
// side it sits on), flicker/sway. phys: { sx, sz } how far the flame streams (spirit space), vy vertical speed, walk.

const PI = Math.PI, TAU = PI * 2;
const nrm = (el, az) => [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
// rotate p about the z axis (a sideways tilt) round the point c
const tiltZ = (p, c, a) => { const x = p[0] - c[0], y = p[1] - c[1], ca = Math.cos(a), sa = Math.sin(a); return [c[0] + x * ca - y * sa, c[1] + x * sa + y * ca, p[2]]; };
// a point in a little frame: origin o, axes u, v, w (unit vectors), coordinates a, b, c
const at = (o, u, v, w, a, b, c = 0) => [o[0] + u[0] * a + v[0] * b + w[0] * c, o[1] + u[1] * a + v[1] * b + w[1] * c, o[2] + u[2] * a + v[2] * b + w[2] * c];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// how far the flame reaches out from its middle line at height y (its parts' widest cross-section there), so a ring
// round it (a crown, a scarf) sits on the outside of whatever base look it wears
function reachAt(F, y) {
  const P = F.P; let w = 0;
  for (let i = 0; i < F.n; i++) { const o = i * 8, ay = P[o + 1], by = P[o + 5], t = Math.abs(by - ay) > 1e-6 ? Math.max(0, Math.min(1, (y - ay) / (by - ay))) : 0;
    const cx = P[o] + (P[o + 4] - P[o]) * t, cy = ay + (by - ay) * t, cz = P[o + 2] + (P[o + 6] - P[o + 2]) * t, r = P[o + 3] + (P[o + 7] - P[o + 3]) * t, dy = y - cy;
    if (Math.abs(dy) < r) w = Math.max(w, Math.hypot(cx, cz) + Math.sqrt(r * r - dy * dy)); }
  return w || F.rB * 0.7;
}

// each: name, desc, build(h) -> the strand's points in order (h: the helpers and numbers below)
export const ACCESSORIES = {
  none: { name: 'None', desc: 'Just the flame.', build: () => null },
  crown: { name: 'Crown', desc: 'A zigzag wire crown round the flame.', build(h) {
    const N = 5, y = h.rB * 1.62, R = Math.max(h.rB * 0.6, h.reach(y) * 1.06) * h.k, up = h.rB * 0.5 * h.k, pts = [], c = [0, y, 0];
    for (let i = 0; i <= N * 2; i++) { const a = i / (N * 2) * TAU + PI / N / 2; pts.push(tiltZ([Math.sin(a) * R, y + (i % 2 ? up : 0), Math.cos(a) * R], c, h.tilt * 0.35)); }
    return pts;
  } },
  halo: { name: 'Halo', desc: 'A ring of wire floating over the tip.', build(h) {
    const R = h.rB * 0.6 * h.k, c = [h.tip[0], h.tip[1] + h.rB * 0.35 + Math.sin(h.T * 2.2) * h.rB * 0.05, h.tip[2]], pts = [];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU; pts.push(tiltZ([c[0] + Math.sin(a) * R, c[1] + Math.cos(a) * R * 0.18, c[2] + Math.cos(a) * R], c, h.tilt * 0.4 + 0.12)); }
    return pts;
  } },
  tophat: { name: 'Top hat', desc: 'A top hat with the flame poking up through it like a chimney.', build(h) {
    // it sits on the flame's top tip, low enough that the tip pokes up through it like a chimney
    const y = Math.max(h.rB * 1.3, h.tip[1] - h.rB * 0.7 * h.k), c = [h.tip[0] * 0.7, y, h.tip[2] * 0.7], rb = h.rB * 0.66 * h.k, rc = h.rB * 0.42 * h.k, ht = h.rB * 0.55 * h.k, pts = [];
    // the brim's ring, up one side, the crown's top ring, and back down to the brim (one strand)
    for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU; pts.push([c[0] + Math.sin(a) * rb, c[1], c[2] + Math.cos(a) * rb]); }
    pts.push([c[0], c[1], c[2] + rc]);
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; pts.push([c[0] + Math.sin(a) * rc, c[1] + ht, c[2] + Math.cos(a) * rc]); }
    pts.push([c[0], c[1] + ht, c[2] - rc], [c[0], c[1], c[2] - rc]);
    return pts.map(p => tiltZ(p, c, -h.tilt * 0.35));
  } },
  witch: { name: 'Pointy hat', desc: 'A tall pointy hat that spirals up and flops at the tip.', build(h) {
    const c = [0, h.rB * 1.7, 0], rb = h.rB * 0.9 * h.k, rc = h.rB * 0.55 * h.k, ht = h.rB * 1.9 * h.k, pts = [], turns = 3.2, n = 40;
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; pts.push([Math.sin(a) * rb, c[1], Math.cos(a) * rb]); }
    for (let i = 1; i <= n; i++) { const u = i / n, a = u * turns * TAU, r = rc * (1 - u), flop = Math.pow(u, 3);
      pts.push([Math.sin(a) * r + flop * (h.rB * 0.5 + h.sx * 1.2) + Math.sin(h.T * 2) * flop * h.rB * 0.08, c[1] + ht * u - flop * h.rB * 0.35, Math.cos(a) * r + flop * h.sz * 1.2 - flop * h.rB * 0.2]); }
    return pts.map(p => tiltZ(p, c, h.tilt * 0.4));
  } },
  bow: { name: 'Ribbon bow', desc: 'A ribbon bow on one side, two loops and two tails.', build(h) {
    const sd = h.tilt < 0 ? -1 : 1, el = 0.75 + Math.abs(h.tilt) * 0.3, az = sd * 1.05, n = nrm(el, az), o = [n[0] * h.rB * 1.04, h.rB + n[1] * h.rB * 1.04, n[2] * h.rB * 1.04];
    const w = n, u = unit(cross([0, 1, 0], w)), v = cross(w, u), s = h.rB * 0.52 * h.k, pts = [], fl = Math.sin(h.T * 3.1) * 0.12;
    const P = (a, b, c = 0) => at(o, u, v, w, a * s, b * s, c * s);
    pts.push(P(-0.55, -1.35 + fl), P(-0.25, -0.6), P(0, 0));
    for (const sx of [-1, 1]) { for (let i = 1; i <= 10; i++) { const a = i / 10 * TAU; pts.push(P(sx * (0.62 - 0.62 * Math.cos(a)) * 1.25, Math.sin(a) * 0.45, 0.15 * Math.sin(a / 2))); } }
    pts.push(P(0.25, -0.6), P(0.6, -1.3 - fl));
    return pts;
  } },
  flower: { name: 'Flower', desc: 'A five-petal wire flower tucked on one side.', build(h) {
    const sd = h.tilt < 0 ? -1 : 1, el = 0.55 + Math.abs(h.tilt) * 0.5, az = sd * 1.2, n = nrm(el, az), o = [n[0] * h.rB * 1.2, h.rB + n[1] * h.rB * 1.2, n[2] * h.rB * 1.2];
    const w = n, u = unit(cross([0, 1, 0], w)), v = cross(w, u), R = h.rB * 0.5 * h.k, pts = [], sp = h.T * 0.4;
    // a rose curve: five petals in one stroke, then the stem back into the flame
    for (let i = 0; i <= 50; i++) { const a = i / 50 * PI, r = R * Math.sin(5 * a); pts.push(at(o, u, v, w, Math.cos(a + sp) * r, Math.sin(a + sp) * r, 0)); }
    pts.push(at(o, u, v, w, 0, 0, -h.rB * 0.1), at(o, u, v, w, R * 0.1, -R * 0.3, -h.rB * 0.28));
    return pts;
  } },
  antenna: { name: 'Bobble', desc: 'A springy wire stalk with a coiled bobble on the end.', build(h) {
    const base = [0, h.rB * 1.85, -h.rB * 0.35], len = h.rB * 1.5 * h.k, pts = [], n = 8, bob = Math.sin(h.T * 5.2) * 0.06;
    const dir = unit([h.tilt * 0.5 + h.sx * 2, 1, -0.35 + h.sz * 2]); let p = base; pts.push(p);
    for (let i = 1; i <= n; i++) { const u = i / n, d = unit([dir[0] + u * u * (h.sx * 3 + bob), dir[1] - u * u * 0.4 * Math.max(0, h.vy * -0.2), dir[2] + u * u * h.sz * 3]); p = [p[0] + d[0] * len / n, p[1] + d[1] * len / n, p[2] + d[2] * len / n]; pts.push(p); }
    // the bobble: a coil of three small turns round the end, tipping as it bobs
    const rb = h.rB * 0.2 * h.k;
    for (let i = 1; i <= 30; i++) { const u = i / 30, a = u * 3 * TAU, r = rb * Math.sin(PI * u); pts.push([p[0] + Math.sin(a) * r, p[1] + rb * (1 - Math.cos(PI * u)), p[2] + Math.cos(a) * r]); }
    return pts;
  } },
  horns: { name: 'Curly horns', desc: 'Two curly ram horns on a wire band over the top.', build(h) {
    const pts = [], R = h.rB * 1.03, horn = sd => {
      const el = 0.45 + h.tilt * 0.15 * sd, az = sd * PI / 2, root = nrm(el, az), o = [root[0] * R, h.rB + root[1] * R, root[2] * R], q = [];
      const w = [sd, 0, 0], u = [0, 0, 1], v = [0, 1, 0], s = h.rB * 0.5 * h.k;
      for (let i = 0; i <= 18; i++) { const t = i / 18, a = t * 1.6 * TAU, r = s * (1 - t * 0.7); q.push(at(o, u, v, w, -Math.sin(a) * r * 0.9, (1 - Math.cos(a)) * r * 0.75, t * s * 0.5)); }
      return q;
    };
    pts.push(...horn(-1).reverse());
    for (let i = 1; i < 12; i++) { const a = -PI / 2 + i / 12 * PI, el = 0.45 + (PI / 2 - 0.45) * Math.sin(i / 12 * PI); const n = nrm(el, a); pts.push([n[0] * R, h.rB + n[1] * R, n[2] * R]); }
    pts.push(...horn(1));
    return pts;
  } },
  wings: { name: 'Wings', desc: 'Little wire wings on the back that flap as you go.', build(h) {
    const o = [0, h.rB * 1.1, -h.rB * 0.92], s = h.rB * 1.05 * h.k, flap = (0.3 + 0.25 * h.walk) * Math.sin(h.T * (5 + 6 * h.walk)) + 0.35, pts = [];
    // a lobe: a petal from the root and back, pointing at angle phi (up from straight out), length L
    const lobe = (sd, phi, L, n = 12) => { const q = [], ca = Math.cos(flap), sa = Math.sin(flap);
      for (let i = 0; i <= n; i++) { const u = i / n * PI, r = L * Math.sin(u), a = phi + (u - PI / 2) * 0.75, x = Math.cos(a) * r, y = Math.sin(a) * r;
        q.push([o[0] + sd * x * ca, o[1] + y, o[2] - x * sa]); }
      return q; };
    // left lower, left upper, right upper, right lower: one strand through the root
    pts.push(...lobe(-1, -0.55, s * 0.6), ...lobe(-1, 0.55, s).reverse(), ...lobe(1, 0.55, s), ...lobe(1, -0.55, s * 0.6).reverse());
    return pts.map(p => tiltZ(p, o, h.tilt * 0.3));
  } },
  scarf: { name: 'Scarf', desc: 'A wire scarf wound twice round, its end streaming out behind.', build(h) {
    const y0 = h.rB * 0.42, R = Math.max(h.rB * 0.8, h.reach(y0 + h.rB * 0.07) * 1.08) * h.k, pts = [], n = 30, turns = 2;
    for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * TAU + PI * 0.6; pts.push([Math.sin(a) * R, y0 + u * h.rB * 0.14 + Math.sin(a * 2) * h.rB * 0.02, Math.cos(a) * R]); }
    let p = pts[pts.length - 1]; const L = h.rB * 1.3 * h.k;
    for (let i = 1; i <= 7; i++) { const u = i / 7, fl = Math.sin(h.T * 6 - u * 4) * h.rB * 0.12 * u * (0.4 + h.walk);
      p = [p[0] + (h.sx * 1.4 + (h.tilt * 0.3)) * L / 7 + fl, p[1] - L / 7 * (0.7 - h.walk * 0.6), p[2] + (h.sz * 1.4 - 0.4) * L / 7]; pts.push(p); }
    return pts;
  } },
};
export const ACC_IDS = Object.keys(ACCESSORIES);

// the strand for spirit options s on frame F at flame clock T (null when it wears none)
export function accessoryStrand(s, F, T, phys = {}) {
  const a = ACCESSORIES[s.acc]; if (!a || s.acc === 'none') return null;
  const h = { rB: F.rB, tip: F.tip || [0, F.rB * 3, 0], T, k: s.accSize ?? 1, tilt: s.accTilt ?? 0, sx: phys.sx || 0, sz: phys.sz || 0, vy: phys.vy || 0, walk: phys.walk || 0, reach: y => reachAt(F, y) };
  return a.build(h);
}
