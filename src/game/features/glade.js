// The Lantern Glade (sim/glade.js), in the client: the ring of lantern mushrooms, the gate and the glow spring
// (art/glade.js), the lanterns' soft breathing glow, fireflies over the grass, motes rising off the spring while it
// tops the sac up, and toasts when the cafe sets off and comes back. Drawn only while the beetle is near the glade.
import * as THREE from 'three';
import { makeBatch } from '../../art/batch.js';
import { addGlade, GLADE_COLORS } from '../../art/glade.js';
import { haloTex } from '../../art/assets.js';
import { gladeOf } from '../../sim/glade.js';

const GOLD = '#ffc46b', SPRING = '#5fe0d0';
const FLIES = 14, MOTES = 8;
function glows(n, color, size, opacity) {
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  return new THREE.Points(geo, new THREE.PointsMaterial({ map: haloTex, color, size, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
}

export const client = {
  id: 'glade',
  toasts: {
    gladeOut: (e, me, ui) => ui.toast(e.first ? 'Off into the night' : 'Out of the glade', GOLD),
    gladeIn: (e, me, ui) => ui.toast('Safe in the glade', GOLD),
    gladeFull: (e, me, ui) => ui.toast('Topped up at the spring', SPRING),
  },
  view({ scene, world, hgt }) {
    const G = gladeOf(world), K = world.content.balance.glade; if (!G || !K) return {};
    const root = new THREE.Group(); root.name = 'glade'; scene.add(root);
    const BB = makeBatch(), spots = addGlade(BB, G, hgt); root.add(BB.build({ glassOpacity: 0.7 }));
    // the lanterns' glow: one point per lantern, all in one draw
    const lamps = glows(spots.lamps.length, GLADE_COLORS.lampGlow, 2.6, 0.5);
    spots.lamps.forEach(([x, y, z], i) => lamps.geometry.attributes.position.setXYZ(i, x, y, z));
    root.add(lamps);
    // fireflies drifting over the grass, and motes rising off the spring
    const flies = glows(FLIES, 0xd8ff8a, 0.32, 0.8), motes = glows(MOTES, GLADE_COLORS.spring, 0.6, 0);
    root.add(flies, motes);
    const seeds = Array.from({ length: FLIES }, (_, i) => [((i * 97) % 23) / 23 * Math.PI * 2, 2 + ((i * 53) % 17) / 17 * (G.r - 3), 0.4 + (i % 5) * 0.12]);
    let topping = 0, mainCam = null;
    // drawn only by the main view's camera: the Counter's small inset (the same forest from above) skips the glade, which
    // keeps the Counter view inside the iPad line budget (it draws the forest twice). An empty draw range draws nothing.
    root.traverse(o => { if (o.geometry) o.onBeforeRender = (r, sc, camera, geo) => geo.setDrawRange(0, !mainCam || camera === mainCam ? Infinity : 0); });
    return {
      sync(S, I, dt, time, cam) {
        mainCam = cam || null;
        root.visible = Math.abs(I.beetle.z - G.z) < K.showWithin; if (!root.visible) return;
        lamps.material.opacity = 0.42 + Math.sin(time * 1.1) * 0.08;   // a slow breath
        const fp = flies.geometry.attributes.position;
        seeds.forEach(([a0, d, sp], i) => {
          const a = a0 + time * sp * 0.25, dd = d + Math.sin(time * sp + i) * 0.8, x = G.x + Math.sin(a) * dd, z = G.z + Math.cos(a) * dd;
          fp.setXYZ(i, x, hgt(x, z) + 0.6 + Math.sin(time * 1.7 + i * 2.1) * 0.35, z);
        });
        fp.needsUpdate = true;
        // the spring's motes show while it is topping the sac up (the cafe in the glade, standing still, short of full)
        const g = S.glade, on = !!g?.in && g.still >= K.settle && !g.full && S.cafe.glow < Math.min(S.cafe.max, world.content.balance.glow.start);
        topping += ((on ? 1 : 0) - topping) * Math.min(1, dt * 3);
        motes.material.opacity = topping * 0.85; motes.visible = topping > 0.02;
        if (motes.visible) {
          const mp = motes.geometry.attributes.position, [sx, sy, sz] = spots.spring;
          for (let i = 0; i < MOTES; i++) { const u = (time * 0.4 + i / MOTES) % 1, a = i * 2.4; mp.setXYZ(i, sx + Math.cos(a) * 0.8 * (1 - u * 0.5), sy + u * 2.6, sz + Math.sin(a) * 0.8 * (1 - u * 0.5)); }
          mp.needsUpdate = true;
        }
      },
    };
  },
};
