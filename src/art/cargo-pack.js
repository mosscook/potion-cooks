// The Beast's cargo pack (Moss, 2026-12-16): two line-frame panniers slung either side of the spine with a strap over
// the back, and one small glowing bundle per carried ingredient, filling left, right, left, right from the front.
//
//   const pack = makeCargoPack(h, slots);   beastArt.root.add(pack.root);   // h = the Beast's shoulder height
//   pack.set([0xff7a3a, 0x8be36b]);           // colours of what it carries, in order
//   pack.follow(beastArt.anim);              // lean with the body
import * as THREE from 'three';
import { makeBatch } from './batch.js';

const FRAME = 0xfff1cc, STRAP = 0xc4b490;

export function makeCargoPack(h = 0.3, slots = 4) {
  const root = new THREE.Group(); root.name = 'cargoPack';
  const B = makeBatch(), w = 0.16 * h, d = 0.34 * h, tall = 0.2 * h, sx = 0.19 * h, y0 = 0.84 * h;
  for (const side of [-1, 1]) {   // a pannier: an open-topped box hanging off each flank
    const g = new THREE.BoxGeometry(w, tall, d); g.translate(side * sx, y0, -0.05 * h);
    B.edges(g, FRAME);
    B.line([[side * sx, y0 + tall / 2, -0.05 * h - d / 2], [side * (sx - w / 2), y0 + tall / 2 + 0.06 * h, -0.05 * h]], STRAP);
  }
  // strap over the back
  B.line([[-sx + w / 2, y0 + tall / 2, -0.05 * h], [-0.06 * h, 1.04 * h, -0.05 * h], [0.06 * h, 1.04 * h, -0.05 * h], [sx - w / 2, y0 + tall / 2, -0.05 * h]], STRAP);
  root.add(B.build());
  // bundles: one per slot, hidden until filled
  const geo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.075 * h, 0));
  const bundles = [];
  for (let i = 0; i < Math.max(slots, 16); i++) {
    const side = i % 2 ? 1 : -1, row = Math.floor(i / 2), col = row % 2, lay = Math.floor(row / 2);
    const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    m.position.set(side * sx, y0 + tall * 0.55 + lay * 0.12 * h, -0.05 * h + (col ? -1 : 1) * d * 0.24);
    m.visible = false; root.add(m); bundles.push(m);
  }
  let key = '';
  return {
    root,
    set(colors) {
      const k = colors.join(','); if (k === key) return; key = k;
      bundles.forEach((m, i) => { m.visible = i < colors.length; if (m.visible) m.material.color.setHex(colors[i]); });
    },
    follow(anim) { if (anim) { root.rotation.x = -(anim.pitch || 0); root.rotation.z = anim.roll || 0; } },
    dispose() { root.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}
