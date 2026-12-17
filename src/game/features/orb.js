// The Beast's rolling orb (sim/orb.js), in the client: a big ball of white brew rolling over the ground with a tissue
// halo, a white flash on every spirit it rolls through, and a burst where it stops.
import * as THREE from 'three';
import { PAPER } from '../../art/paper.js';
import { clay } from '../../art/claymesh.js';
import { halo } from '../../art/assets.js';

const WHITE = 0xeaf6ff;

// one orb's model: unit radius (scaled to the sim's), a clay ball of white brew (paper) or a line ball (ink)
function makeOrb() {
  const g = new THREE.Group(), spin = new THREE.Group(); g.add(spin);
  if (PAPER.on) spin.add(clay(c => c.ball({ color: 0xdfe9ee, top: 0xffffff, glow: [0.35, 0.7], lod: 1.4 }), { own: true }));
  else {
    const ico = new THREE.IcosahedronGeometry(1, 1);
    spin.add(new THREE.Mesh(ico, new THREE.MeshBasicMaterial({ color: 0x000000, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })),
      new THREE.LineSegments(new THREE.EdgesGeometry(ico), new THREE.LineBasicMaterial({ color: 0xffffff })));
  }
  const h = halo(WHITE, 3.2, 0.45); g.add(h);
  return { g, spin, h };
}

export const client = {
  id: 'orb',
  positions(S, put) { for (const o of S.orb?.list || []) put('o', o); },
  view({ scene, world, pop }) {
    const O = world.content.avatars.beast?.orb, views = new Map(), axis = new THREE.Vector3(), q = new THREE.Quaternion();
    return {
      sync(S, I, dt) {
        const live = new Set();
        for (const o of S.orb?.list || []) {
          let v = views.get(o.id);
          if (!v) { v = makeOrb(); v.g.scale.setScalar(O.r); scene.add(v.g); v.last = null; v.grow = 0; views.set(o.id, v); }
          live.add(o.id);
          const p = I.pos('o', o);
          v.grow = Math.min(1, v.grow + dt / 0.12);   // swells out of the Beast's tail in a blink
          v.g.scale.setScalar(O.r * (0.35 + 0.65 * v.grow));
          v.g.position.set(p.x, p.y, p.z);
          // roll: turn about the axis across its way by the distance covered over its radius
          if (v.last) {
            const d = Math.hypot(p.x - v.last.x, p.z - v.last.z);
            if (d > 1e-5) { axis.set(o.dz, 0, -o.dx).normalize(); q.setFromAxisAngle(axis, d / O.r); v.spin.quaternion.premultiply(q); }
          }
          v.last = { x: p.x, z: p.z };
        }
        for (const [id, v] of views) if (!live.has(id)) { scene.remove(v.g); v.g.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); views.delete(id); }
      },
      onEvent(e) {
        if (e.type === 'orbHit') { pop(WHITE, e.x, e.y, e.z, 1.4, 0.95); return true; }
        if (e.type === 'orbEnd') { pop(WHITE, e.x, e.y, e.z, 2.6, 0.9); return true; }
        return e.type === 'orb';
      },
    };
  },
};
