// Edge tracing for ink spirits: the outline of a flame built straight from its parts, instead of read back off a
// coarse grid (the marching-squares trace in ink.js, which melts tips and joins and lands its corners somewhere new
// every frame).
//
// A flame is a handful of parts, and every part is a chain of circles (a "round cone" chain): one circle is a ball,
// a circle shrinking to nothing is a teardrop with a sharp tip, a longer chain is a curved tongue or a lock of hair.
// The outline of one part is known exactly: the two tangent lines down its flanks and an arc round each end. So:
//
//   1. each part gets its own closed outline, with a vertex AT every feature (the tip is a vertex, each arc keeps
//      its ends), so features hold still from frame to frame
//   2. parts are joined by a hard union: each outline is cut exactly where it crosses another part's outline and
//      only the pieces outside every other part are kept, which leaves a sharp notch between two flames and a crisp
//      crease where a bun sits on a head
//   3. anything that should move (sway, flicker, licks climbing) moves the circles, never the finished outline, so
//      the union stays watertight and only what is meant to move does
//
// Plain numbers only (no three.js). Capsules come in as Q: [ax, ay, ar, bx, by, br] per capsule in the view plane,
// with G[i] = 1 where a new part starts (the format InkBody.shape fills). A capsule that carries on from the one
// before (same point, same radius) extends its chain; anything else starts a new one.

const TAU = Math.PI * 2;
// the edge grid traceEdges sorts outline edges into (kept between calls)
const GRID = 24, HEAD = new Int32Array(GRID * GRID);
let NEXT = new Int32Array(2048), PART = new Int32Array(2048), EDGE = new Int32Array(2048);
function grow() { for (const A of [NEXT, PART, EDGE]) { const B = new Int32Array(A.length * 2); B.set(A); if (A === NEXT) NEXT = B; else if (A === PART) PART = B; else EDGE = B; } }

// exact distance to a round cone (the hull of two circles) in the plane; negative inside
function roundCone(px, py, ax, ay, r1, bx, by, r2) {
  const bax = bx - ax, bay = by - ay, l2 = bax * bax + bay * bay, rr = r1 - r2, pax = px - ax, pay = py - ay;
  if (l2 <= rr * rr + 1e-12) return rr >= 0 ? Math.hypot(pax, pay) - r1 : Math.hypot(px - bx, py - by) - r2;   // one circle holds the other
  const a2 = l2 - rr * rr, il2 = 1 / l2, y = pax * bax + pay * bay, z = y - l2;
  const qx = pax * l2 - bax * y, qy = pay * l2 - bay * y, x2 = qx * qx + qy * qy, y2 = y * y * l2, z2 = z * z * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
  if (Math.sign(y) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
  return (Math.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}

// points on circle (cx, cy, r) from angle a0 clockwise to a1, ends left out. They sit on fixed angles (whole steps
// round the circle), so a round belly keeps the same facets while the flank lines that meet it swing about.
function arc(out, cx, cy, r, a0, a1, step) {
  let span = a0 - a1; span -= Math.floor(span / TAU) * TAU;   // 0..TAU clockwise
  const m = step * 0.3;
  for (let k = Math.floor((a0 - m) / step); k * step > a0 - span + m; k--) out.push([cx + Math.cos(k * step) * r, cy + Math.sin(k * step) * r]);
}

// the closed outline of one chain of circles, clockwise: up the left flank, round the far end (a single vertex when
// it comes to a point), back down the right flank, round the near end. N = [x, y, r, ...] per circle.
function chainOutline(N, n, seg, out) {
  const step = TAU / seg;
  if (n === 1) { for (let i = 0; i < seg; i++) { const a = -i * step; out.push([N[0] + Math.cos(a) * N[2], N[1] + Math.sin(a) * N[2]]); } return out; }
  // per segment: the angle of the flank normal on the left and right (the tangent line leans in as the chain tapers)
  const AL = [], AR = [];
  for (let i = 0; i < n - 1; i++) {
    const j = i * 3, dx = N[j + 3] - N[j], dy = N[j + 4] - N[j + 1], len = Math.hypot(dx, dy) || 1e-9, d = Math.atan2(dy, dx);
    const b = Math.asin(Math.max(-0.999, Math.min(0.999, (N[j + 2] - N[j + 5]) / len)));
    AL.push(d + Math.PI / 2 - b); AR.push(d - Math.PI / 2 + b);
  }
  const at = (i, a, k = 1) => [N[i * 3] + Math.cos(a) * N[i * 3 + 2] * k, N[i * 3 + 1] + Math.sin(a) * N[i * 3 + 2] * k];
  // a corner between two flank normals a0 -> a1 on circle i: round the outside of a bend, a mitre inside it
  const corner = (i, a0, a1) => {
    let d = a1 - a0; d -= Math.round(d / TAU) * TAU;
    if (d < -step * 0.6) { out.push(at(i, a0)); arc(out, N[i * 3], N[i * 3 + 1], N[i * 3 + 2], a0, a0 + d, step); out.push(at(i, a0 + d)); }
    else out.push(at(i, a0 + d / 2, d > 0 ? Math.min(1.6, 1 / Math.cos(d / 2)) : 1));
  };
  const e = n - 1, tipR = N[e * 3 + 2], sharp = tipR < 0.012;
  out.push(at(0, AL[0]));
  for (let i = 1; i < e; i++) corner(i, AL[i - 1], AL[i]);
  if (sharp) { const q = [N[e * 3], N[e * 3 + 1]]; q.tip = true; out.push(q); }
  else { out.push(at(e, AL[e - 1])); arc(out, N[e * 3], N[e * 3 + 1], tipR, AL[e - 1], AR[e - 1], step); out.push(at(e, AR[e - 1])); }
  for (let i = e - 1; i >= 1; i--) corner(i, AR[i], AR[i - 1]);
  out.push(at(0, AR[0]));
  arc(out, N[0], N[1], N[2], AR[0], AL[0], step);
  return out;
}

// traceEdges(Q, G, from, to, opts) -> { runs, parts }
//   Q, G, from, to   capsules [from, to) as above
//   opts.seg         segments in a full circle (detail)
//   opts.fill        also list triangles covering every part (for the dark fill): result.tris = [x, y, ...]
//   opts.skip        optional skip(i): true leaves capsule i out
//   opts.fringe      optional fringe(x, y) -> how far to push an outline vertex outward there (the crackle: small
//                    teeth along the edge). Applied to each part's outline before the parts are joined, so joins stay
//                    exact; sharp tips are left alone, and so are parts no bigger than opts.fringeMin (sparks) and
//                    parts from capsule opts.fringeTo on (hair stays a clean line).
//                    opts.maxEdge: longer edges are split first so the teeth have vertices.
// runs: [{ pts: [[x, y], ...], cap }] open polylines of visible outline; cap = the first capsule of the part a run
// belongs to. parts: how many parts were traced.
export function traceEdges(Q, G, from, to, opts = {}) {
  const seg = Math.max(6, Math.round(opts.seg || 16)), skip = opts.skip, parts = [], runs = [], tris = opts.fill ? [] : null;
  // ---- chains
  let cur = null;
  for (let i = from; i < to; i++) {
    if (skip && skip(i)) continue;
    const j = i * 6, ax = Q[j], ay = Q[j + 1], ar = Q[j + 2], bx = Q[j + 3], by = Q[j + 4], br = Q[j + 5];
    if (!(ar > 0 || br > 0)) continue;
    const N = cur && cur.N, m = N ? N.length : 0;
    const joins = cur && !G[i] && Math.abs(N[m - 3] - ax) < 1e-5 && Math.abs(N[m - 2] - ay) < 1e-5 && Math.abs(N[m - 1] - ar) < 1e-5;
    if (!joins) { cur = { N: [ax, ay, ar], c0: i, c1: i, n: 1, x0: 0, x1: 0, y0: 0, y1: 0, rmax: ar, poly: null }; parts.push(cur); }
    cur.c1 = i; cur.rmax = Math.max(cur.rmax, br);
    if (Math.hypot(bx - ax, by - ay) > 1e-5) cur.N.push(bx, by, br);
    else if (br > cur.N[cur.N.length - 1]) cur.N[cur.N.length - 1] = br;   // a ball written as a zero-length capsule
  }
  for (const p of parts) {
    const N = p.N;
    // an end circle that sits wholly inside its neighbour adds nothing (a blunt tip): the chain ends a circle sooner
    while (N.length > 3) { const m = N.length; if (Math.hypot(N[m - 3] - N[m - 6], N[m - 2] - N[m - 5]) + N[m - 1] <= N[m - 4] + 1e-6) N.length = m - 3; else break; }
    while (N.length > 3 && Math.hypot(N[3] - N[0], N[4] - N[1]) + N[2] <= N[5] + 1e-6) N.splice(0, 3);
    p.n = N.length / 3; p.poly = chainOutline(N, p.n, seg, []);
    if (opts.fringe && p.rmax > (opts.fringeMin ?? 0.08) && p.c0 < (opts.fringeTo ?? 1e9)) p.poly = fringed(p.poly, opts.fringe, opts.maxEdge || 0.08, tris);   // not sparks and teeth
    // can it fold back over itself? only a chain that turns a long way (a curl)
    let turn = 0; for (let i = 2; i < p.n; i++) { let d = Math.atan2(N[i * 3 + 1] - N[i * 3 - 2], N[i * 3] - N[i * 3 - 3]) - Math.atan2(N[i * 3 - 2] - N[i * 3 - 5], N[i * 3 - 3] - N[i * 3 - 6]); d -= Math.round(d / TAU) * TAU; turn += Math.abs(d); }
    p.curved = turn > 1.6;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const q of p.poly) { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; }
    p.x0 = x0; p.x1 = x1; p.y0 = y0; p.y1 = y1;
    // each edge's box (edge k runs from vertex k - 1 to k), so crossing tests can skip most edges on four compares
    const m = p.poly.length, E = p.box = new Float32Array(m * 4), XY = p.xy = new Float64Array(m * 2);
    for (let k = 0; k < m; k++) { XY[k * 2] = p.poly[k][0]; XY[k * 2 + 1] = p.poly[k][1]; }
    for (let k = 0, j = m - 1; k < m; j = k++) { const c = p.poly[j], d = p.poly[k]; E[k * 4] = Math.min(c[0], d[0]); E[k * 4 + 1] = Math.max(c[0], d[0]); E[k * 4 + 2] = Math.min(c[1], d[1]); E[k * 4 + 3] = Math.max(c[1], d[1]); }
    if (tris) fillChain(N, p.n, seg, tris);
  }
  // signed distance to one part (its exact round cones): only used to drop outline folded inside its own part
  const sdPart = (p, x, y) => { const N = p.N; if (p.n === 1) return Math.hypot(x - N[0], y - N[1]) - N[2];
    let d = 1e9; for (let i = 0; i < p.n - 1; i++) { const j = i * 3, di = roundCone(x, y, N[j], N[j + 1], N[j + 2], N[j + 3], N[j + 4], N[j + 5]); if (di < d) d = di; } return d; };
  // is (x, y) inside outline P (even-odd)
  const inside = (XY, x, y) => { let c = false; const n = XY.length; let bx = XY[n - 2], by = XY[n - 1];
    for (let i = 0; i < n; i += 2) { const ax = XY[i], ay = XY[i + 1]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; bx = ax; by = ay; } return c; };
  // ---- cut each outline where it crosses another part's outline, and keep the pieces that lie outside every other part.
  // Outline against outline (not against the exact shapes), so two parts always meet at one shared point.
  // every outline edge goes in a coarse grid first, so an edge is only tested against the few edges near it
  let gx0 = 1e9, gx1 = -1e9, gy0 = 1e9, gy1 = -1e9, total = 0;
  for (const p of parts) { if (p.poly.length < 3) continue; total += p.poly.length; if (p.x0 < gx0) gx0 = p.x0; if (p.x1 > gx1) gx1 = p.x1; if (p.y0 < gy0) gy0 = p.y0; if (p.y1 > gy1) gy1 = p.y1; }
  const cs = Math.max(1e-4, Math.max(gx1 - gx0, gy1 - gy0) / GRID), inv = 1 / cs, nx = Math.min(GRID, Math.floor((gx1 - gx0) * inv) + 1), ny = Math.min(GRID, Math.floor((gy1 - gy0) * inv) + 1);
  const cell = v => v < 0 ? 0 : v;
  HEAD.fill(-1, 0, nx * ny); let ne = 0;
  if (parts.length > 1) for (let pi = 0; pi < parts.length; pi++) { const p = parts[pi], E = p.box, m = p.poly.length; if (m < 3) continue;
    for (let k = 0; k < m; k++) { const k4 = k * 4, ix0 = cell(Math.floor((E[k4] - gx0) * inv)), ix1 = Math.min(nx - 1, Math.floor((E[k4 + 1] - gx0) * inv)), iy0 = cell(Math.floor((E[k4 + 2] - gy0) * inv)), iy1 = Math.min(ny - 1, Math.floor((E[k4 + 3] - gy0) * inv));
      for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) { if (ne >= NEXT.length) grow(); const c = iy * nx + ix; NEXT[ne] = HEAD[c]; PART[ne] = pi; EDGE[ne] = k; HEAD[c] = ne++; } } }
  const ts = [];
  for (let pi = 0; pi < parts.length; pi++) {
    const p = parts[pi], P = p.poly, m = P.length; if (m < 3) continue;
    const others = parts.filter(q => q !== p && q.poly.length >= 3 && q.x0 < p.x1 && q.x1 > p.x0 && q.y0 < p.y1 && q.y1 > p.y0);
    const tol = -(0.06 * p.rmax + 0.004), curved = p.curved, first = runs.length;
    // hid: is the outline inside another part just here. It only changes where the outline crosses another outline, so
    // it is carried along edge to edge and looked up afresh (hidden) only at the start and on edges with crossings
    const hidden = (x, y) => { for (const q of others) if (x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1 && inside(q.xy, x, y)) return true; return false; };
    let run = null, hid = others.length ? hidden((P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2) : false;
    const end = () => { if (run && run.length > 1) runs.push({ pts: run, cap: p.c0 }); run = null; };
    const piece = (a, b) => {   // a visible piece of edge: joins the run it carries on from
      if (curved && sdPart(p, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < tol) { end(); return; }   // folded inside its own part (tight curls)
      if (run && run[run.length - 1] === a) run.push(b); else { end(); run = [a, b]; } };
    for (let i = 0; i < m; i++) {
      const a = P[i], b = P[(i + 1) % m], ex = b[0] - a[0], ey = b[1] - a[1];
      const ax0 = Math.min(a[0], b[0]), ax1 = Math.max(a[0], b[0]), ay0 = Math.min(a[1], b[1]), ay1 = Math.max(a[1], b[1]);
      ts.length = 0; let near = false;
      if (others.length) { const ix0 = cell(Math.floor((ax0 - gx0) * inv)), ix1 = Math.min(nx - 1, Math.floor((ax1 - gx0) * inv)), iy0 = cell(Math.floor((ay0 - gy0) * inv)), iy1 = Math.min(ny - 1, Math.floor((ay1 - gy0) * inv));
        for (let iy = iy0; iy <= iy1; iy++) for (let ix = ix0; ix <= ix1; ix++) for (let e = HEAD[iy * nx + ix]; e >= 0; e = NEXT[e]) {
          if (PART[e] === pi) continue; near = true;
          const q = parts[PART[e]], k = EDGE[e], k4 = k * 4, E = q.box; if (E[k4] > ax1 || E[k4 + 1] < ax0 || E[k4 + 2] > ay1 || E[k4 + 3] < ay0) continue;
          const Pq = q.poly, c = Pq[k ? k - 1 : Pq.length - 1], d = Pq[k], fx = d[0] - c[0], fy = d[1] - c[1], den = ex * fy - ey * fx; if (Math.abs(den) < 1e-12) continue;
          const t = ((c[0] - a[0]) * fy - (c[1] - a[1]) * fx) / den, u = ((c[0] - a[0]) * ey - (c[1] - a[1]) * ex) / den;
          if (t > -1e-9 && t < 1 + 1e-9 && u > -1e-9 && u < 1 + 1e-9) ts.push(t < 0 ? 0 : t > 1 ? 1 : t);
        } }
      if (!ts.length) { if (others.length && (near ? (i & 7) === 7 : hid)) hid = hidden((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);   // now and then, make sure
        if (hid) end(); else piece(a, b); continue; }
      if (ts.length > 1) ts.sort((x, y) => x - y);
      let t0 = 0, p0 = a;
      for (let k = 0; k <= ts.length; k++) {
        const t1 = k < ts.length ? ts[k] : 1; if (t1 - t0 < 1e-6) continue;
        const p1 = t1 >= 1 ? b : [a[0] + ex * t1, a[1] + ey * t1];
        hid = hidden(a[0] + ex * (t0 + t1) / 2, a[1] + ey * (t0 + t1) / 2);
        if (hid) end(); else piece(p0, p1);
        t0 = t1; p0 = p1;
      }
    }
    // the outline is a loop: a run that reaches the last vertex carries on into the one that began at the first
    const head = runs[first];
    if (run && head && head.pts[0] === P[0] && run[run.length - 1] === P[0]) { head.pts = run.concat(head.pts.slice(1)); run = null; }
    end();
  }
  return { runs, tris, parts: parts.length };
}

// split edges longer than maxEdge, then push every vertex but the sharp tips outward by fringe(x, y).
// T (optional): triangles for the band between the old outline and the new are added to it, so the fill follows.
function fringed(P, fringe, maxEdge, T) {
  const S = [];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = Math.min(8, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / maxEdge));
    S.push(a); for (let k = 1; k < n; k++) S.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
  const m = S.length, out = new Array(m);
  for (let i = 0; i < m; i++) { const q = S[i]; if (q.tip) { out[i] = q; continue; }
    const a = S[(i + m - 1) % m], b = S[(i + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, d = fringe(q[0], q[1]);
    out[i] = d ? [q[0] - dy / l * d, q[1] + dx / l * d] : q; }   // the outline runs clockwise: outward is to its left
  if (T) for (let i = 0; i < m; i++) { const j = (i + 1) % m, a = S[i], b = S[j], c = out[j], d = out[i]; if (c === b && d === a) continue;
    T.push(a[0], a[1], b[0], b[1], c[0], c[1]); if (d !== a) T.push(a[0], a[1], c[0], c[1], d[0], d[1]); }
  return out;
}

// triangles covering a chain: a quad per segment between its flank lines and a fan per circle
function fillChain(N, n, seg, T) {
  for (let i = 0; i < n; i++) {
    const x = N[i * 3], y = N[i * 3 + 1], r = N[i * 3 + 2];
    const sg = i ? Math.min(seg, 8) : seg;   // the first circle is the round end everyone sees; the rest only fill bends
    if (r > 0.012) for (let k = 0; k < sg; k++) { const a = k / sg * TAU, b = (k + 1) / sg * TAU; T.push(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(b) * r, y + Math.sin(b) * r); }
    if (i === n - 1) break;
    const x2 = N[i * 3 + 3], y2 = N[i * 3 + 4], r2 = N[i * 3 + 5], dx = x2 - x, dy = y2 - y, len = Math.hypot(dx, dy) || 1e-9, d = Math.atan2(dy, dx);
    const bt = Math.asin(Math.max(-0.999, Math.min(0.999, (r - r2) / len))), al = d + Math.PI / 2 - bt, ar = d - Math.PI / 2 + bt;
    const lx = x + Math.cos(al) * r, ly = y + Math.sin(al) * r, rx = x + Math.cos(ar) * r, ry = y + Math.sin(ar) * r;
    const lx2 = x2 + Math.cos(al) * r2, ly2 = y2 + Math.sin(al) * r2, rx2 = x2 + Math.cos(ar) * r2, ry2 = y2 + Math.sin(ar) * r2;
    T.push(lx, ly, lx2, ly2, rx2, ry2, lx, ly, rx2, ry2, rx, ry);
  }
}
