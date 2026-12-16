// Rest and hide (sim/rest.js), in the client: its toasts, the hollows by the path (roots arching over a dip), and a
// slow breathing glow round the cafe while it rests (green in a hollow). The Rest button is at Steer (ui.js).
import * as THREE from 'three';
import { makeBatch } from '../../art/batch.js';
import { addHollow } from '../../art/hollow.js';
import { halo } from '../../art/assets.js';
import { hollows } from '../../sim/rest.js';

const SLEEP = 0xc49bff, SAFE = 0x8be36b;

export const client = {
  id: 'rest',
  toasts: {
    restStart: (e, me, ui) => ui.toast(e.hollow >= 0 ? 'Hidden in a hollow' : 'Resting', e.hollow >= 0 ? '#8be36b' : '#c49bff'),
    rested: (e, me, ui) => ui.toast(e.hollow >= 0 ? 'Fully rested' : 'Rested', e.hollow >= 0 ? '#8be36b' : '#c49bff'),
  },
  view({ scene, world, hgt }) {
    const R = world.content.balance.rest; if (!R) return {};
    const B = makeBatch(); for (const h of hollows(world)) addHollow(B, h.x, h.z, hgt, R.r);
    const g = B.build(); g.name = 'hollows'; scene.add(g);
    const glow = halo(SLEEP, 9, 0); scene.add(glow); let k = 0;
    return {
      sync(S, I, dt, time) {
        const r = S.rest, on = !!r?.on;
        k += ((on ? 1 : 0) - k) * (1 - Math.exp(-dt * (on ? 1.5 : 4)));
        glow.visible = k > 0.02; if (!glow.visible) return;
        glow.material.color.setHex(r?.hollow >= 0 ? SAFE : SLEEP);
        glow.position.set(I.beetle.x, I.beetle.y + 1.2, I.beetle.z);
        glow.material.opacity = k * (0.18 + Math.sin(time * 1.3) * 0.08);   // a slow breath
      },
    };
  },
};
