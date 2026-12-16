// A hollow (sim/rest.js): a sheltered dip by the path where the cafe can rest unseen. Old roots arch over a round
// dip like the ribs of a basket, with moss along their feet. Static: drawn into a batch.
//
//   addHollow(B, x, z, hgt, r)   B: a batch (art/batch.js), r: the hollow's radius (balance.rest.r)
const ROOT = 0x8a7a60, MOSS = 0x8be36b, RIM = 0x5f6d4a;

export function addHollow(B, x, z, hgt, r) {
  const y0 = hgt(x, z), ring = [];
  // the dip's rim, a little ragged
  for (let k = 0; k <= 14; k++) { const a = k / 14 * Math.PI * 2, rr = r * (1 + Math.sin(k * 2.7 + x) * 0.06); const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; ring.push([px, hgt(px, pz) + 0.05, pz]); }
  B.line(ring, RIM);
  // roots: five arches from the rim, leaning in over the middle (the cafe sits under them)
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2 + 0.4, b = a + Math.PI * (0.62 + (k % 2) * 0.12), top = 4.2 + (k % 3) * 0.5;
    const ax = x + Math.cos(a) * r * 1.05, az = z + Math.sin(a) * r * 1.05, bx = x + Math.cos(b) * r * 1.05, bz = z + Math.sin(b) * r * 1.05;
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const u = i / 8, px = ax + (bx - ax) * u, pz = az + (bz - az) * u, base = hgt(ax, az) * (1 - u) + hgt(bx, bz) * u;
      pts.push([px + Math.sin(u * 9 + k) * 0.12, base + Math.sin(u * Math.PI) * top, pz + Math.cos(u * 7 + k) * 0.12]);   // a little gnarled
    }
    B.line(pts, ROOT);
    // moss tufts at each foot
    for (const [fx, fz] of [[ax, az], [bx, bz]]) { const fy = hgt(fx, fz); B.line([[fx - 0.3, fy, fz], [fx, fy + 0.35, fz + 0.1], [fx + 0.3, fy, fz]], MOSS); }
  }
  return y0;
}
