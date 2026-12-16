// The next navigation marker as the Steer player sees it (Moss, 2026-12-16): a tall gold beacon standing in the
// forest where the Map station's first marker is, a ring on the ground the beetle walks into to reach it, and a
// pointer at the edge of the screen while it is out of view. One at a time: when the beetle reaches it, the next
// marker (S.map.marks) takes its place. Markers are set at the Map station (src/game/map-view.js, src/sim/map.js).
//
//   const nav = makeNavMarker(world, outsideScene, document.getElementById('navPin'));
//   each frame: nav.sync(S, dt, camera, show, W, H, pointer)   show = this player should see it (steering, planning);
//   pointer = also pin it to the screen's edge when it is out of view (the main view is the outside)
import * as THREE from 'three';
import { U, halo, polyline } from '../art/assets.js';
import { mapCfg } from '../sim/index.js';
import { MAP_COLORS } from './map-view.js';

export function makeNavMarker(world, scene, pinEl) {
  const PIN = MAP_COLORS.PIN, M = mapCfg(world), g = new THREE.Group(); g.visible = false; scene.add(g);
  // the beacon: a few vertical strands of light rising from the ground, twisting slowly, with a lantern-glow on top
  const beam = new THREE.Group(); g.add(beam);
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * Math.PI * 2, pts = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12, r = 0.35 + u * 0.15; pts.push([Math.sin(a + u * 2.4) * r, u * 16, Math.cos(a + u * 2.4) * r]); }
    const l = polyline(pts, PIN, { o: 0.75 }); l.material.blending = THREE.AdditiveBlending; beam.add(l);
  }
  const top = halo(PIN, 4, 0.8); top.position.y = 16; g.add(top);
  const foot = halo(PIN, 7, 0.45); foot.position.y = 0.6; g.add(foot);
  // the ring the beetle walks into (reach), in dashes on the ground
  const ring = new THREE.Group(); g.add(ring);
  for (let k = 0; k < 24; k += 2) { const a = k / 24 * Math.PI * 2, b = (k + 1) / 24 * Math.PI * 2;
    ring.add(polyline([[Math.sin(a) * M.reach, 0.15, Math.cos(a) * M.reach], [Math.sin(b) * M.reach, 0.15, Math.cos(b) * M.reach]], PIN)); }
  let key = '', fadeK = 0;
  const v = new THREE.Vector3();
  function sync(S, dt, cam, show, W, H, pointer = true) {
    const m = show && S.map?.marks[0];
    if (!m) { g.visible = false; if (pinEl) pinEl.hidden = true; key = ''; return; }
    const k = m.x + ',' + m.z;
    if (k !== key) { key = k; fadeK = 0; }   // a new marker: rise out of the ground
    fadeK = Math.min(1, fadeK + dt * 1.5);
    const y = world.hgt(m.x, m.z); g.visible = true; g.position.set(m.x, y, m.z);
    beam.scale.y = fadeK; top.position.y = 16 * fadeK; beam.rotation.y += dt * 0.6; ring.rotation.y -= dt * 0.25;
    top.material.opacity = 0.6 + Math.sin(U.time.value * 3) * 0.2;
    // off screen (or behind): a pointer on the screen's edge, turned toward it
    if (!pinEl) return;
    if (!pointer) { pinEl.hidden = true; return; }
    v.set(m.x, y + 4, m.z).project(cam);
    const behind = v.z > 1, on = !behind && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.92;
    pinEl.hidden = on;
    if (on) return;
    let dx = behind ? -v.x : v.x, dy = behind ? -v.y : v.y; if (behind && Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) dy = -1;
    const s = 0.86 / Math.max(Math.abs(dx), Math.abs(dy)), px = (dx * s + 1) / 2 * W, py = (1 - dy * s) / 2 * H;
    pinEl.style.transform = `translate(${px.toFixed(0)}px,${py.toFixed(0)}px) translate(-50%,-50%)`;
    pinEl.style.setProperty('--a', `${Math.atan2(dx, dy).toFixed(3)}rad`);
  }
  return { group: g, sync };
}
