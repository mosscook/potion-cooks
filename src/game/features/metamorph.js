// Metamorphosis (sim/metamorph.js), in the client: its toasts, and the cocoon. While the larva lies in a hollow
// changing, a cage of silk lines wraps it, brightening as the change comes; when it is done the cocoon bursts and the
// beetle's body swaps in (world-view.js picks the body for the stage).
import * as THREE from 'three';
import { halo } from '../../art/assets.js';

const SILK = 0xfff1cc, GOLD = '#ffcf6b';

export const client = {
  id: 'metamorph',
  toasts: {
    metaReady: (e, me, ui) => ui.toast('Ready to change: rest in a hollow', GOLD),
    metaStart: (e, me, ui) => ui.toast('Changing…', GOLD),
    metaStopped: (e, me, ui) => ui.toast('Woke too soon', ui.GREY),
    metamorphosed: (e, me, ui) => ui.toast('A beetle!', GOLD),
  },
  view({ scene, world, pop }) {
    const M = world.content.balance.metamorph; if (!M) return {};
    // the cocoon: a long low cage of silk lines round the larva's body, and a glow inside it
    const cage = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1, 1).scale(1.35, 0.95, 2.3)),
      new THREE.LineBasicMaterial({ color: SILK, transparent: true, opacity: 0, depthWrite: false }));
    const glow = halo(SILK, 7, 0), g = new THREE.Group(); g.add(cage, glow); g.visible = false; scene.add(g);
    let k = 0;
    return {
      sync(S, I, dt, time) {
        const t = S.metamorph?.t || 0, u = Math.min(1, t / M.time);
        k += ((t > 0 ? 1 : 0) - k) * (1 - Math.exp(-dt * 2));
        g.visible = k > 0.02; if (!g.visible) return;
        g.position.set(I.beetle.x, I.beetle.y + 0.9, I.beetle.z); g.rotation.y = I.beetle.h;
        cage.rotation.z = Math.sin(time * 0.7) * 0.04; cage.scale.setScalar(0.9 + 0.1 * k);
        cage.material.opacity = k * (0.25 + 0.55 * u);
        glow.material.opacity = k * (0.1 + 0.4 * u) * (0.85 + 0.15 * Math.sin(time * (2 + u * 6)));   // it beats faster as the change nears
      },
      onEvent(e) {
        if (e.type !== 'metamorphosed') return false;
        k = 0; g.visible = false;
        pop?.(0xffcf6b, g.position.x, g.position.y, g.position.z, 4);   // the cocoon bursts
        return false;   // the toast and the save still see it
      },
    };
  },
};
