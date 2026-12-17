// Frenzies (sim/frenzy.js), in the client: a toast with the side they come from, and speed streaks behind each
// frenzied spirit while it is sprinting in (dust lines that trail off behind it), so a pack reads as a charge from far.
import * as THREE from 'three';

const RED = '#ff7a8a', STREAK = 0xffb0a8, MAX = 16, PER = 3;
const SIDE = { ahead: 'ahead', behind: 'behind', left: 'on the left', right: 'on the right' };

export const client = {
  id: 'frenzy',
  toasts: {
    frenzy: (e, me, ui) => ui.toast(`Frenzy ${SIDE[e.side] || ''}!`, RED),
    frenzyCalmed: (e, me, ui) => ui.toast(`Frenzy calmed +${e.bounty}`, RED),
  },
  view({ scene }) {
    const pos = new Float32Array(MAX * PER * 2 * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: STREAK, transparent: true, opacity: 0.75 }));
    lines.frustumCulled = false; lines.userData.stripW = 0.11; lines.name = 'frenzyStreaks'; scene.add(lines);
    return {
      sync(S, I, dt, time) {
        let n = 0;
        for (const s of S.spirits) {
          if (!s.boost || n >= MAX) continue;
          const v = Math.hypot(s.wvx || 0, s.wvz || 0); if (v < 0.5) continue;
          const p = I.pos?.('s', s) || s, ux = s.wvx / v, uz = s.wvz / v, rx = -uz, rz = ux;
          for (let k = 0; k < PER; k++) {
            const off = (k - 1) * 0.35, y = (p.y ?? s.y) + 0.35 + k * 0.28, len = 1.8 + 1.0 * ((time * 3 + k + s.id) % 1), back = 0.6 + 0.3 * k;
            const x0 = p.x - ux * back + rx * off, z0 = p.z - uz * back + rz * off, i = (n * PER + k) * 6;
            pos[i] = x0; pos[i + 1] = y; pos[i + 2] = z0; pos[i + 3] = x0 - ux * len; pos[i + 4] = y; pos[i + 5] = z0 - uz * len;
          }
          n++;
        }
        geo.setDrawRange(0, n * PER * 2); geo.attributes.position.needsUpdate = true; lines.visible = n > 0;
      },
    };
  },
};
