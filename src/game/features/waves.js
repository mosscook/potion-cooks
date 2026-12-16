// Swarm waves (sim/waves.js), in the client: a pillar of light where a wave gathers, from the warning until the last
// of it has arrived. (Wave toasts, the wave readout and the Glow ledger are in ui.js.)
import * as THREE from 'three';
import { halo, polyline, circlePts } from '../../art/assets.js';
import { clamp } from '../../sim/index.js';

export const client = {
  id: 'waves',
  view({ scene, world, hgt }) {
    const route = world.route, beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
    {
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = polyline([[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * 0.4, 26, Math.sin(a) * 0.4]], 0xffd36b, { o: 0.55 }); beacon.add(l); }
      const ring = polyline(circlePts(4.5, 36), 0xffd36b, { loop: true, o: 0.7 }); ring.position.y = 0.3; beacon.add(ring); beacon.userData.ring = ring;
      const h = halo(0xffd36b, 9, 0.35); h.position.y = 6; beacon.add(h);
    }
    return {
      sync(S, I, dt, time) {
        const B = I.beetle, X = S.waves, Wb = world.content.balance.waves, a = X?.warn ? X.warn.a : X?.active && X.active.made < X.active.queue.length ? X.active.a : null;
        beacon.visible = a != null;
        if (a == null) return;
        const half = route.halfWidth, x = clamp(B.x + Math.sin(a) * Wb.dist, -half + 4, half - 4), z = clamp(B.z + Math.cos(a) * Wb.dist, 4, route.length - 4);
        beacon.position.set(x, hgt(x, z), z); beacon.rotation.y = time * 0.3;
        beacon.userData.ring.scale.setScalar(1 + (time * 0.8) % 1 * 0.6);
      },
    };
  },
};
