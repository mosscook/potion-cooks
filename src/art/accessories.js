// Wire accessories for player spirits (Moss 2026-12-19: "remove hair section and replace it with single strand
// wireframe accessories"). Each accessory is ONE continuous strand of wire, like a little wire sculpture: a crown,
// a halo, a top hat, a witch's hat, a ribbon bow, a flower, a bobble antenna, curly horns, wings or a scarf, and
// since 2026-12-20 a bow tie, headphones, a woolly hat, a propeller cap, a lantern, a moon,
// a star, cat ears, a seedling, a butterfly, a snail shell and a planet ring. No accessory is two pieces: where it needs two (two wings, two horns) the strand runs from one to the other.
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
  // more (2026-12-20): still one strand each
  bowtie: { name: 'Bow tie', desc: 'A little wire bow tie low on the front, under the mind eye.', build(h) {
    const n = nrm(-0.8, h.tilt * 0.45), o = [n[0] * h.rB * 1.04, h.rB + n[1] * h.rB * 1.04, n[2] * h.rB * 1.04];
    const w = n, u = unit(cross([0, 1, 0], w)), v = cross(w, u), s = h.rB * 0.34 * h.k, fl = Math.sin(h.T * 7) * 0.08 * h.walk, pts = [];
    const P = (a, b, c = 0) => at(o, u, v, w, a * s, b * s, c * s);
    // the knot (a small loop), then the left wing, back through the knot, the right wing, and home to the knot
    for (let i = 0; i <= 8; i++) { const a = i / 8 * TAU; pts.push(P(Math.sin(a) * 0.22, Math.cos(a) * 0.22, 0.1)); }
    pts.push(P(-1.15, 0.62 + fl, -0.12), P(-1.2, -0.62 - fl, -0.12), P(0, 0, 0.1), P(1.15, 0.62 - fl, -0.12), P(1.2, -0.62 + fl, -0.12), P(0, 0, 0.1));
    return pts;
  } },
  headphones: { name: 'Headphones', desc: 'A wire band over the top with a coiled ear cup on each side.', build(h) {
    const yc = h.rB * 1.15, W = Math.max(h.rB * 0.95, h.reach(yc) * 1.05) * (0.9 + 0.1 * h.k), top = Math.max(h.tip[1], yc + h.rB * 0.6) + h.rB * 0.18 * h.k;
    const H = top - yc, rc = h.rB * 0.32 * h.k, c = [0, yc, 0], pts = [];
    // an ear cup: a flat coil standing on the side of the head, from its rim in to its middle
    const cup = sd => { const q = []; for (let i = 0; i <= 20; i++) { const u = i / 20, a = u * 2 * TAU, r = rc * (1 - 0.6 * u); q.push([sd * (W + rc * 0.4 * u), yc + Math.cos(a) * r, Math.sin(a) * r]); } return q; };
    pts.push(...cup(-1).reverse());
    for (let i = 0; i <= 16; i++) { const a = PI - i / 16 * PI; pts.push([Math.cos(a) * W, yc + rc + Math.sin(a) * (H - rc), 0]); }
    pts.push(...cup(1));
    return pts.map(p => tiltZ(p, c, h.tilt * 0.25));
  } },
  beanie: { name: 'Woolly hat', desc: 'A snug knitted hat with a coiled bobble on top, the flame poking out of it.', build(h) {
    const y0 = h.rB * 1.45, R = Math.max(h.rB * 0.7, h.reach(y0) * 1.06) * (0.85 + 0.15 * h.k), D = h.rB * 0.85 * h.k, cuff = h.rB * 0.2 * h.k, pts = [];
    const rim = (az, y = y0 + cuff) => [Math.sin(az) * R, y, Math.cos(az) * R];
    // the turned-up cuff: twice round, rising
    for (let i = 0; i <= 24; i++) { const a = i / 12 * TAU; pts.push([Math.sin(a) * R * 1.05, y0 + cuff * i / 24, Math.cos(a) * R * 1.05]); }
    // the crown: knitted panels, up a seam to the top and down the next, round the hat, ending on top
    const seams = 5, up = (az, dir) => { for (let i = 1; i <= 7; i++) { const u = dir > 0 ? i / 7 : 1 - i / 7, ph = u * PI / 2; pts.push([Math.sin(az) * R * Math.cos(ph), y0 + cuff + Math.sin(ph) * D, Math.cos(az) * R * Math.cos(ph)]); } };
    for (let j = 0; j < seams; j++) { const az = j / seams * TAU; if (j % 2 === 0) { if (j) for (let i = 1; i <= 3; i++) pts.push(rim(((j - 1) + i / 3) / seams * TAU)); up(az, 1); } else up(az, -1); }
    // the bobble: a little coil ball that lags behind as you move
    const c = [h.sx * 0.8, y0 + cuff + D, h.sz * 0.8], rp = h.rB * 0.24 * h.k;
    for (let i = 1; i <= 24; i++) { const u = i / 24, a = u * 3 * TAU, r = rp * Math.sin(PI * u); pts.push([c[0] + Math.sin(a) * r, c[1] + rp * (1 - Math.cos(PI * u)), c[2] + Math.cos(a) * r]); }
    return pts.map(p => tiltZ(p, [0, y0, 0], h.tilt * 0.3));
  } },
  propeller: { name: 'Propeller cap', desc: 'A little cap with a two-blade propeller that spins faster as you run.', build(h) {
    const y = Math.max(h.rB * 1.4, h.tip[1] - h.rB * 0.55 * h.k), c = [h.tip[0] * 0.7, y, h.tip[2] * 0.7], R = h.rB * 0.52 * h.k, D = h.rB * 0.32 * h.k, pts = [];
    // the cap: its rim, then an arc over the front up to the top
    for (let i = 0; i <= 14; i++) { const a = i / 14 * TAU; pts.push([c[0] + Math.sin(a) * R, y, c[2] + Math.cos(a) * R]); }
    for (let i = 1; i <= 6; i++) { const a = i / 6 * PI / 2; pts.push([c[0], y + Math.sin(a) * D, c[2] + Math.cos(a) * R]); }
    // the stalk, up past the flame's tip, and two blades, each a petal out from the stalk's top and back
    const st = [c[0], Math.max(y + D + h.rB * 0.3 * h.k, h.tip[1] + h.rB * 0.2), c[2]], spin = h.T * (9 + 14 * h.walk), L = h.rB * 0.7 * h.k;
    pts.push(st);
    for (const b of [0, PI]) for (let i = 1; i <= 9; i++) { const u = i / 9 * PI, r = L * Math.sin(u), a = spin + b + (u - PI / 2) * 0.3;
      pts.push([st[0] + Math.cos(a) * r, st[1] + Math.sin(u) * h.rB * 0.05, st[2] + Math.sin(a) * r]); }
    return pts.map(p => tiltZ(p, c, -h.tilt * 0.35));
  } },
  lantern: { name: 'Lantern', desc: 'A wire stalk curling over the top with a little lantern swinging from its end.', build(h) {
    const top = h.tip[1], yb = h.rB * 1.5, base = [0, yb, -Math.max(h.rB * 0.6, h.reach(yb) * 0.95)], end = [h.tip[0], top + h.rB * 0.45 * h.k, h.rB * 1.15 * h.k], ctl = [h.tip[0] * 0.5, top + h.rB * 1.1 * h.k, -h.rB * 0.2], pts = [];
    // the stalk: one smooth curve from the back of the head, over the top, out in front
    for (let i = 0; i <= 10; i++) { const u = i / 10, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; pts.push([base[0] * a + ctl[0] * b + end[0] * c, base[1] * a + ctl[1] * b + end[1] * c, base[2] * a + ctl[2] * b + end[2] * c]); }
    // a short string, swinging against how the flame streams (not too far)
    const lim = v => Math.max(-h.rB * 0.6, Math.min(h.rB * 0.6, v)), Ls = h.rB * 0.3 * h.k;
    const hang = [end[0] + lim(-h.sx * 1.4 + Math.sin(h.T * 2.3) * h.rB * 0.06), end[1] - Ls, end[2] + lim(-h.sz * 1.4)], r0 = h.rB * 0.1 * h.k, rm = h.rB * 0.26 * h.k, Lh = h.rB * 0.55 * h.k;
    for (let i = 1; i <= 3; i++) { const t = i / 3; pts.push([end[0] + (hang[0] - end[0]) * t, end[1] + (hang[1] - end[1]) * t, end[2] + (hang[2] - end[2]) * t]); }
    // the lantern: a ring at the top, four ribs bulging round its sides and a ring at the bottom, as one strand
    const rib = (az, down) => { for (let i = 1; i <= 6; i++) { const u = down ? i / 6 : 1 - i / 6, r = r0 + (rm - r0) * Math.sin(PI * u); pts.push([hang[0] + Math.sin(az) * r, hang[1] - Lh * u, hang[2] + Math.cos(az) * r]); } };
    const ring = (a0, a1, y) => { for (let i = 1; i <= 4; i++) { const a = a0 + (a1 - a0) * i / 4; pts.push([hang[0] + Math.sin(a) * r0, y, hang[2] + Math.cos(a) * r0]); } };
    pts.push([hang[0], hang[1], hang[2] + r0]); ring(0, TAU, hang[1]);
    for (let q = 0; q < 4; q++) { const az = q * PI / 2, down = q % 2 === 0; rib(az, down); if (q < 3) ring(az, az + PI / 2, down ? hang[1] - Lh : hang[1]); }
    return pts;
  } },
  moon: { name: 'Moon', desc: 'A crescent moon floating over the tip, rocking gently.', build(h) {
    const R = h.rB * 0.5 * h.k, c = [h.tip[0], h.tip[1] + h.rB * 0.6 * h.k + Math.sin(h.T * 1.8) * h.rB * 0.05, h.tip[2]], rock = Math.sin(h.T * 1.3) * 0.25 - h.tilt * 0.7, yaw = Math.sin(h.T * 0.7) * 0.5, pts = [];
    // the outer edge from horn to horn round the left, then the inner edge back (a circle shifted right)
    const h0 = 0.95, d = 0.4, hx = Math.cos(h0) - d, hy = Math.sin(h0), ri = Math.hypot(hx, hy), b0 = Math.atan2(hy, hx);
    for (let i = 0; i <= 16; i++) { const a = h0 + (TAU - 2 * h0) * i / 16; pts.push([Math.cos(a), Math.sin(a)]); }
    for (let i = 1; i <= 12; i++) { const b = TAU - b0 - (TAU - 2 * b0) * i / 12; pts.push([d + Math.cos(b) * ri, Math.sin(b) * ri]); }
    const cr = Math.cos(rock), sr = Math.sin(rock), cy = Math.cos(yaw), sy = Math.sin(yaw);
    return pts.map(([x, y]) => { const X = (x * cr - y * sr) * R, Y = (x * sr + y * cr) * R; return [c[0] + X * cy, c[1] + Y, c[2] - X * sy]; });
  } },
  star: { name: 'Star', desc: 'A five-point wire star floating over the tip, turning slowly.', build(h) {
    const R = h.rB * 0.5 * h.k, c = [h.tip[0], h.tip[1] + h.rB * 0.6 * h.k + Math.sin(h.T * 2) * h.rB * 0.05, h.tip[2]], yaw = h.T * 0.9, cy = Math.cos(yaw), sy = Math.sin(yaw), tw = h.tilt * 0.5, pts = [];
    for (let i = 0; i <= 10; i++) { const a = i / 10 * TAU + tw, r = i % 2 ? R * 0.42 : R, x = Math.sin(a) * r, y = Math.cos(a) * r; pts.push([c[0] + x * cy, c[1] + y, c[2] - x * sy]); }
    return pts;
  } },
  catears: { name: 'Cat ears', desc: 'Two pointy wire ears on a band round the back of the head.', build(h) {
    const y = h.rB * 1.62, R = Math.max(h.rB * 0.6, h.reach(y) * 1.04), s = h.rB * 0.6 * h.k, tw = Math.sin(h.T * 1.7) * Math.sin(h.T * 0.37) * 0.25, pts = [];
    const ring = az => [Math.sin(az) * R, y, Math.cos(az) * R];
    // an ear: from one corner up to its tip (a little out from the head) and down to the other corner
    const ear = (a0, a1, twitch) => { const am = (a0 + a1) / 2, o = 1.32 + twitch; return [ring(a0), [Math.sin(am) * R * o, y + s * (1.4 + twitch), Math.cos(am) * R * o], ring(a1)]; };
    pts.push(...ear(-0.3, -1.1, 0));
    for (let i = 1; i < 14; i++) pts.push(ring(-1.1 - i / 14 * (TAU - 2.2)));   // the band round the back
    pts.push(...ear(1.1, 0.3, tw));
    return pts.map(p => tiltZ(p, [0, y, 0], h.tilt * 0.3));
  } },
  seedling: { name: 'Seedling', desc: 'A wire seedling on top: a little stem and two leaves that sway.', build(h) {
    const b = [h.tip[0], h.tip[1] - h.rB * 0.08, h.tip[2]], L = h.rB * 0.6 * h.k, sw = Math.sin(h.T * 1.9) * 0.2 + h.tilt * 0.5 + h.sx * 3, pts = [b];
    let p = b; for (let i = 1; i <= 5; i++) { const u = i / 5, a = sw * u; p = [p[0] + Math.sin(a) * L / 5, p[1] + Math.cos(a) * L / 5, p[2] + h.sz * 0.6 * u]; pts.push(p); }
    // a leaf: a pointed lens out from the stem's top and back
    const leaf = sd => { const q = [], tipL = [p[0] + sd * L * 0.9 * Math.cos(sw * 0.5), p[1] + L * 0.35 - sd * Math.sin(sw * 0.5) * L * 0.4, p[2]], dx = tipL[0] - p[0], dy = tipL[1] - p[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, wdt = L * 0.26;
      for (const side of [1, -1]) for (let i = 1; i <= 7; i++) { const t = side > 0 ? i / 7 : 1 - i / 7, bul = Math.sin(PI * t) * wdt * side * sd; q.push([p[0] + dx * t + nx * bul, p[1] + dy * t + ny * bul, p[2] + Math.sin(PI * t) * wdt * 0.3]); }
      return q; };
    pts.push(...leaf(-1), ...leaf(1));
    return pts;
  } },
  butterfly: { name: 'Butterfly', desc: 'A wire butterfly resting on one side, slowly opening and closing its wings.', build(h) {
    const sd = h.tilt < 0 ? -1 : 1, el = 0.5 + Math.abs(h.tilt) * 0.5, az = sd * 1.0, n = nrm(el, az), y = h.rB + n[1] * h.rB;
    const out = Math.max(h.rB, Math.hypot(n[0], n[2]) > 0.05 ? h.reach(y) / Math.hypot(n[0], n[2]) * Math.cos(el) : h.rB) * 1.2;
    const o = [n[0] * out, y + n[1] * h.rB * 0.12, n[2] * out], w = n, u = unit(cross([0, 1, 0], w)), v = cross(w, u), s = h.rB * 0.72 * h.k, pts = [];
    // the wings close up over its back and open flat again, every few seconds, and shiver when you run
    const flap = 0.55 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(h.T * 1.6), 2) + Math.sin(h.T * 20) * 0.12 * h.walk, cf = Math.cos(flap), sf = Math.sin(flap);
    const P = (a, b, c = 0) => at(o, u, v, w, a * s, b * s, c * s);
    // a wing: a petal from the body pointing at angle phi (up from sideways), folded up about the body by flap
    const wing = (side, phi, L) => { for (let i = 1; i <= 10; i++) { const t = i / 10 * PI, r = L * Math.sin(t), a = phi + (t - PI / 2) * 0.8, x = Math.cos(a) * r;
      pts.push(P(side * x * cf, Math.sin(a) * r, x * sf)); } };
    pts.push(P(0, -0.45), P(0, 0));
    wing(-1, 0.45, 1); wing(-1, -0.55, 0.65); wing(1, 0.45, 1); wing(1, -0.55, 0.65);
    pts.push(P(0, 0.3), P(-0.3, 0.75, 0.1), P(0, 0.3), P(0.3, 0.75, 0.1));
    return pts;
  } },
  shell: { name: 'Snail shell', desc: 'A coiled wire snail shell on the back.', build(h) {
    const yc = h.rB * 1.15, back = Math.max(h.rB, h.reach(yc)), R = h.rB * 0.78 * h.k, c = [0, yc + R * 0.25, -back * 0.95 - R * 0.85], sd = h.tilt < 0 ? -1 : 1, bob = Math.sin(h.T * 3 * (0.4 + h.walk)) * h.rB * 0.04 * h.walk, pts = [];
    // a flat coil standing up on the back (seen whole from the side), its middle a little out to one side
    const n = 40, turns = 2.6;
    for (let i = 0; i <= n; i++) { const u = i / n, a = u * turns * TAU, r = R * (1 - 0.9 * u); pts.push([sd * u * R * 0.45 + h.tilt * 0.2 * R, c[1] + Math.sin(a) * r + bob, c[2] + Math.cos(a) * r]); }
    return pts;
  } },
  ring: { name: 'Planet ring', desc: 'A tilted wire ring round the middle, like a little planet.', build(h) {
    const y = h.rB * 1.05, R = Math.max(h.rB * 1.25, h.reach(y) * 1.4) * (0.8 + 0.2 * h.k), tl = 0.38 + h.tilt * 0.3, spin = h.T * 0.35 + Math.sin(h.T * 1.1) * 0.1;
    const ct = Math.cos(tl), st = Math.sin(tl), cs = Math.cos(spin), ss = Math.sin(spin), pts = [];
    for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, x = Math.sin(a) * R, z = Math.cos(a) * R, X = x * ct, Y = x * st; pts.push([X * cs + z * ss, y + Y, -X * ss + z * cs]); }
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
