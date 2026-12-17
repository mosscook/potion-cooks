// The Beast's cargo pack (Moss, 2026-12-16; "affix the pack on better", 2026-12-17): a saddle blanket over the back
// with a girth strap under the belly, a pannier basket hanging on each flank and a bedroll across the top, and one
// glowing bundle per carried ingredient, filling left, right, left, right from the front.
// It sits on the Beast's saddle point (beastArt.anim.saddle: the top of the back behind the shoulders, turned with
// the spine), so it rides the bob, the rock of the walk, the gallop's flex and the lean of a turn with the body.
//
//   const pack = makeCargoPack(h, slots);   beastArt.root.add(pack.root);   // h = the Beast's shoulder height
//   pack.set([0xff7a3a, 0x8be36b]);           // colours of what it carries, in order
//   pack.follow(beastArt.anim);              // each frame, after beastArt.update()
// On its own (a shop sign) it stands where a standing Beast would carry it.
import * as THREE from 'three';
import { makeBatch } from './batch.js';
import { PAPER } from './paper.js';
import { clay, M, PAL } from './claymesh.js';

const FRAME = 0xfff1cc, STRAP = 0xc4b490;
const BLANKET = 0x5a4688, BLANKET_TOP = 0x8f76c4, ROLL = 0xff8f7a;   // the cafe's violet and its awning's coral

// a strip of quads through cross-section points [[x, y], ...] between z0 and z1 (both faces show)
function sheet(pts, z0, z1) {
  const P = [];
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; P.push(ax, ay, z0, bx, by, z0, bx, by, z1, ax, ay, z0, bx, by, z1, ax, ay, z1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}

export function makeCargoPack(h = 0.3, slots = 4) {
  const root = new THREE.Group(); root.name = 'cargoPack';
  // everything hangs off the saddle point: origin on top of the back, x across, y up, z forward
  const seat = new THREE.Group(); seat.position.set(0, 0.69 * h, -0.02 * h); root.add(seat);
  const bundles = [], N = Math.max(slots, 16);
  if (PAPER.on) {
    const W = 0.29, BX = 0.375, BY = -0.2;   // the trunk's half width at the saddle, and where a basket's middle hangs (in h)
    const drape = [[-W, -0.33], [-W, -0.15], [-0.12, 0.012], [0.12, 0.012], [W, -0.15], [W, -0.33]];   // over the trunk's eight-sided hoop there
    const body = clay(c => c.at(M(0, 0, 0, 0, 0, 0, h), () => {
      c.add(sheet(drape, -0.2, 0.17), { color: BLANKET, top: BLANKET_TOP });
      for (const z of [-0.2, 0.15]) c.add(sheet(drape.map(([x, y]) => [x * 1.012, y + 0.004]), z, z + 0.035), { color: PAL.creamLow, top: PAL.trim });   // pale hems
      // the girth strap, under the belly
      c.tube([[-W, -0.3, 0], [-W + 0.005, -0.35, 0], [-0.115, -0.487, 0], [0.115, -0.487, 0], [W - 0.005, -0.35, 0], [W, -0.3, 0]], 0.018, { sides: 4, color: PAL.creamLow, top: PAL.trim });
      for (const sd of [-1, 1]) {
        // a pannier: a tapered basket hung on the flank, a pale rim round its mouth, a strap up to the blanket
        c.cyl(0.8, 1, { sides: 6, m: M(sd * BX, BY - 0.11, -0.02, 0, Math.PI / 6, 0, 0.085, 0.22, 0.165), color: PAL.wood, top: PAL.woodTop });
        c.cyl(1, 1, { sides: 6, m: M(sd * BX, BY + 0.105, -0.02, 0, Math.PI / 6, 0, 0.093, 0.022, 0.175), color: PAL.trim });
        c.tube([[sd * 0.2, -0.06, -0.02], [sd * (BX + 0.04), BY + 0.1, -0.02]], 0.02, { sides: 4, color: PAL.bark, top: PAL.barkTop });
      }
      // a bedroll across the top, behind the baskets' straps
      c.cyl(1, 1, { sides: 6, m: M(-0.2, 0.062, -0.13, 0, 0, -Math.PI / 2, 0.056, 0.4, 0.056), color: ROLL, top: 0xffc0a8 });
      for (const x of [-0.11, 0.11]) c.cyl(1, 1, { sides: 6, m: M(x - 0.014, 0.062, -0.13, 0, 0, -Math.PI / 2, 0.06, 0.028, 0.06), color: PAL.trim });
    }), { own: true, side: THREE.DoubleSide });
    seat.add(body);
    // bundles: one per slot, sitting in the baskets' mouths, hidden until filled
    const one = clay(c => c.ball({ color: 0xcfcfcf, top: 0xffffff, glow: [0.25, 0.5], lod: 0.5, m: M(0, 0, 0, 0.3, 0.2, 0, 0.078 * h) }), { own: true });
    for (let i = 0; i < N; i++) {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), col = row % 2, lay = Math.floor(row / 2);
      const m = i ? new THREE.Mesh(one.geometry, one.material.clone()) : one;
      if (i) { m.material.color = m.material.uniforms.uTint.value = one.material.color.clone(); Object.defineProperty(m.material, 'opacity', { get() { return this.uniforms.uOp.value; }, set(v) { this.uniforms.uOp.value = v; } }); }
      m.position.set(side * (BX - 0.005 - lay * 0.03) * h, (BY + 0.13 + lay * 0.11) * h, (-0.02 + (col ? -1 : 1) * 0.075) * h);
      m.visible = false; seat.add(m); bundles.push(m);
    }
  } else {
    // the wire look: two line-frame panniers either side of the spine with a strap over the back
    const B = makeBatch(), w = 0.16 * h, d = 0.34 * h, tall = 0.2 * h, sx = 0.19 * h, y0 = -0.2 * h;
    for (const side of [-1, 1]) {   // a pannier: an open-topped box hanging off each flank
      const g = new THREE.BoxGeometry(w, tall, d); g.translate(side * sx, y0, 0);
      B.edges(g, FRAME);
      B.line([[side * sx, y0 + tall / 2, -d / 2], [side * (sx - w / 2), y0 + tall / 2 + 0.06 * h, 0]], STRAP);
    }
    B.line([[-sx + w / 2, y0 + tall / 2, 0], [-0.06 * h, 0, 0], [0.06 * h, 0, 0], [sx - w / 2, y0 + tall / 2, 0]], STRAP);   // strap over the back
    seat.add(B.build());
    const geo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.075 * h, 0));
    for (let i = 0; i < N; i++) {
      const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), col = row % 2, lay = Math.floor(row / 2);
      const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff }));
      m.position.set(side * sx, y0 + tall * 0.55 + lay * 0.12 * h, (col ? -1 : 1) * d * 0.24);
      m.visible = false; seat.add(m); bundles.push(m);
    }
  }
  let key = '';
  return {
    root, seat,
    set(colors) {
      const k = colors.join(','); if (k === key) return; key = k;
      bundles.forEach((m, i) => { m.visible = i < colors.length; if (m.visible) m.material.color.setHex(colors[i]); });
    },
    // sit on the Beast's saddle point (its anim, after its update)
    follow(anim) { const s = anim?.saddle; if (s?.on) { seat.position.copy(s.p); seat.quaternion.copy(s.q); } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}
