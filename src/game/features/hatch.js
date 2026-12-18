// The way back in (Moss, 2026-12-18: "Make it easier to get back inside, highlight spot with halo"): while anyone is out
// as an avatar, a soft ring of light lies on the ground round the hatch, as wide as the spot you can climb back in from
// (balance.avatar.returnReach), with a halo hanging over it and motes drifting up. It follows the walking cafe, hugs the
// ground's bumps, and brightens while an avatar stands in it (Leave glows then too: ui.js). Client only: no sim state.
import * as THREE from 'three';
import { halo, haloTex } from '../../art/assets.js';
import { beetleToWorld } from '../../sim/index.js';

const TEAL = 0x7fe0d0, MINT = 0xb8fff0, SEG = 40, MOTES = 7, BAND = 0.45, BEAM_H = 7;
// a soft fade, bright at the bottom and gone at the top, for the beam of light over the spot
const fadeTex = (() => { const c = document.createElement('canvas'); c.width = 1; c.height = 64; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, '#000'); g.addColorStop(0.55, '#555'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, 1, 64); const t = new THREE.CanvasTexture(c); return t; })();

export const client = {
  id: 'hatch',
  view({ scene, world, hgt }) {
    const A = world.content.balance.avatar, R = A.returnReach;
    const root = new THREE.Group(); root.name = 'hatch-halo'; root.visible = false; scene.add(root);
    // the ring: an inner and an outer vertex per step round, lifted to the ground each frame
    const pos = new Float32Array((SEG + 1) * 2 * 3), idx = [];
    for (let k = 0; k < SEG; k++) { const a = k * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
    const ringMat = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(geo, ringMat); ring.frustumCulled = false; root.add(ring);
    // a faint floor inside it, so the whole spot reads, not just its edge
    const floorPos = new Float32Array((SEG + 2) * 3), fIdx = [];
    for (let k = 0; k < SEG; k++) fIdx.push(0, k + 1, k + 2);
    const floorGeo = new THREE.BufferGeometry(); floorGeo.setAttribute('position', new THREE.BufferAttribute(floorPos, 3)); floorGeo.setIndex(fIdx);
    const floorMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide });
    const floor = new THREE.Mesh(floorGeo, floorMat); floor.frustumCulled = false; root.add(floor);
    // a soft beam of light standing on the spot, seen over the bushes from across the clearing
    const beamMat = new THREE.MeshBasicMaterial({ color: TEAL, alphaMap: fadeTex, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1.1, BEAM_H, 14, 1, true).translate(0, BEAM_H / 2, 0), beamMat); beam.frustumCulled = false; root.add(beam);
    // the halo over the spot (a tissue disc in the paper look), and motes rising through it
    const glow = halo(TEAL, 1.8, 0.35); root.add(glow);
    const mGeo = new THREE.BufferGeometry(); mGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MOTES * 3), 3));
    const motes = new THREE.Points(mGeo, new THREE.PointsMaterial({ map: haloTex, color: TEAL, size: 0.5, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false }));
    motes.frustumCulled = false; root.add(motes);
    let k = 0;   // shown 0..1 (fades in and out)
    return {
      sync(S, I, dt, time, cam) {
        const out = S.phase === 'play' ? Object.values(S.players).filter(p => p.mode === 'exit' && p.av) : [];
        k += ((out.length ? 1 : 0) - k) * Math.min(1, dt * 4);
        root.visible = k > 0.02; if (!root.visible) return;
        const h = beetleToWorld(I.beetle, ...A.out), y0 = hgt(h.x, h.z);
        const inside = out.some(p => Math.hypot(p.av.x - h.x, p.av.z - h.z) <= R);
        const pulse = 0.5 + 0.5 * Math.sin(time * (inside ? 6 : 2.2));
        // the ring and floor, hugging the ground
        for (let j = 0; j <= SEG; j++) {
          const a = j / SEG * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
          for (const [n, r] of [[0, R - BAND], [1, R]]) { const x = h.x + c * r, z = h.z + s * r; pos.set([x, hgt(x, z) + 0.06, z], (j * 2 + n) * 3); }
          const x = h.x + c * R, z = h.z + s * R; floorPos.set([x, hgt(x, z) + 0.04, z], (j + 1) * 3);
        }
        floorPos.set([h.x, y0 + 0.04, h.z], 0);
        geo.attributes.position.needsUpdate = true; floorGeo.attributes.position.needsUpdate = true;
        ringMat.opacity = k * (inside ? 0.45 + 0.2 * pulse : 0.4 + 0.12 * pulse);
        floorMat.opacity = k * (inside ? 0.16 : 0.06);
        glow.position.set(h.x, y0 + 2.2 + Math.sin(time * 1.3) * 0.08, h.z);
        // the halo and beam fade away as the camera comes close, so they never wash over the whole view
        const near = cam ? Math.min(1, Math.max(0, (Math.hypot(cam.position.x - h.x, cam.position.z - h.z) - 3) / 6)) : 1;
        beam.position.set(h.x, y0, h.z); beamMat.opacity = k * near * (inside ? 0.5 + 0.15 * pulse : 0.3 + 0.08 * pulse);
        glow.material.opacity = k * near * (inside ? 0.55 : 0.32);
        const mp = mGeo.attributes.position;
        for (let i = 0; i < MOTES; i++) { const u = (time * 0.35 + i / MOTES) % 1, a = i * 2.3 + time * 0.2, r = R * (0.35 + 0.4 * ((i * 37) % 10) / 10);
          mp.setXYZ(i, h.x + Math.cos(a) * r, y0 + 0.2 + u * 2.4, h.z + Math.sin(a) * r); }
        mp.needsUpdate = true; motes.material.opacity = k * (inside ? 0.9 : 0.55);
      },
    };
  },
};
