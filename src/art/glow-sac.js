// The Glow sac: the cafe beetle's energy store, one model used in two places (Moss 2026-12-16):
// the abdomen on the outside of the Cozy beetle, and the tank in the cabin's back alcove.
//
//   const g = makeGlowSac({ size });  parent.add(g.root);    g.swell is the group that swells (hang decor on it)
//   each frame: g.setEnergy(glow, max, ref)   g.tick(t, dt, { nod, roll, frameX, frameZ })
//
// A translucent membrane with lantern bands, a liquid filled to the stored Glow whose surface stays level and
// sloshes (a damped spring kicked by the walk's nod and roll), and a bright core with sparks that grow with the
// charge. It swells with how full it is and is sized by the capacity. root's origin is the hinge: the sac hangs
// backward (-z) and a little down from it. frameX / frameZ: how far the sac's frame is tilted from level (so the
// liquid can stay level); nod / roll: the lumber that kicks the slosh.
import * as THREE from 'three';
import { wire, halo } from './assets.js';
import { makeDots } from './batch.js';

const TAU = Math.PI * 2, GLOW = 0x9ff5e6, TEAL = 0x7fe0d0, SKIN = 0x9fd8c8, LOW = 0xff6f91;
const ellipsoid = (rx, ry, rz, w = 10, h = 7) => new THREE.SphereGeometry(1, w, h).scale(rx, ry, rz);

export function makeGlowSac({ size = 1 } = {}) {
  const root = new THREE.Group(), swell = new THREE.Group(); root.add(swell);
  const AR = [1.0, 0.78, 0.92].map(v => v * size), AZ = -AR[2] * 0.62, Y = -0.05 * size;
  const membrane = wire(ellipsoid(AR[0], AR[1], AR[2], 12, 8).translate(0, Y, AZ), SKIN, 0x041210, { fo: 0.6 }); swell.add(membrane);
  membrane.userData.fill.material.depthWrite = false;   // see the Glow liquid through the skin
  // the liquid: a cap of a unit sphere filled to the level (tilted inside it), then scaled to the sac
  const liqS = new THREE.Group(); liqS.position.set(0, Y, AZ); liqS.scale.set(AR[0] * 0.95, AR[1] * 0.95, AR[2] * 0.95); swell.add(liqS);
  const liqT = new THREE.Group(); liqS.add(liqT);
  const liqFill = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: GLOW, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const liqTop = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xe9fffb, transparent: true, opacity: 0.95 }));
  const liqRings = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0.5 }));
  for (const m of [liqFill, liqTop, liqRings]) { m.renderOrder = 3; m.frustumCulled = false; liqT.add(m); }
  let liqLevel = -1;
  const buildLiquid = (lvl) => {   // lvl 0..1 of the sac's height
    const ys = -0.98 + 1.96 * lvl, th0 = Math.acos(Math.max(-0.999, Math.min(0.999, ys)));
    liqFill.geometry.dispose(); liqFill.geometry = new THREE.SphereGeometry(1, 14, 7, 0, TAU, th0, Math.PI - th0);
    const r = Math.sin(th0), top = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; top.push(Math.cos(a) * r, ys, Math.sin(a) * r); }
    liqTop.geometry.dispose(); liqTop.geometry = new THREE.BufferGeometry(); liqTop.geometry.setAttribute('position', new THREE.Float32BufferAttribute(top, 3));
    const rs = []; for (let k = 1; k <= 3; k++) { const yy = ys - (ys + 1) * k / 4, rr = Math.sqrt(Math.max(0, 1 - yy * yy)); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = (i + 1) / 16 * TAU; rs.push(Math.cos(a) * rr, yy, Math.sin(a) * rr, Math.cos(b) * rr, yy, Math.sin(b) * rr); } }
    liqRings.geometry.dispose(); liqRings.geometry = new THREE.BufferGeometry(); liqRings.geometry.setAttribute('position', new THREE.Float32BufferAttribute(rs, 3));
  };
  const slosh = { x: 0, z: 0, vx: 0, vz: 0 };
  // segment bands: loops across the sac like a firefly's lantern belly (one line object)
  const bandPts = [];
  for (let k = 0; k < 4; k++) {
    const u = -0.1 - k * 0.24, rr = Math.sqrt(Math.max(0.04, 1 - u * u));
    for (let i = 0; i < 22; i++) for (const j of [i, i + 1]) { const a = j / 22 * TAU; bandPts.push(Math.cos(a) * AR[0] * rr * 1.01, Y + Math.sin(a) * AR[1] * rr * 1.01, AZ + u * AR[2]); }
  }
  const bandGeo = new THREE.BufferGeometry(); bandGeo.setAttribute('position', new THREE.Float32BufferAttribute(bandPts, 3));
  swell.add(new THREE.LineSegments(bandGeo, new THREE.LineBasicMaterial({ color: SKIN })));
  // the stored Glow: a bright core and drifting sparks, both scaled by how full the sac is
  const coreG = new THREE.Group(); coreG.position.set(0, Y - 0.03 * size, AZ); swell.add(coreG);
  const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(AR[1] * 0.62, 0)), new THREE.LineBasicMaterial({ color: GLOW, transparent: true, opacity: 0.9 })); coreG.add(core);
  const coreHalo = halo(GLOW, AR[0] * 3.2, 0.5); coreG.add(coreHalo);
  const sparkPts = Array.from({ length: 18 }, (_, i) => { const a = i * 2.39996, r = 0.25 + (i % 5) * 0.12; return [Math.cos(a) * r * AR[0], Math.sin(a * 1.7) * r * AR[1] * 0.8, Math.sin(a) * r * AR[2]]; });
  const sparks = makeDots(sparkPts, [GLOW, 0xffffff, TEAL], 3, 0.9); coreG.add(sparks);

  let energy = 0.7, cap = 1;
  const api = {
    root, swell, AR, AZ, size,
    // stored Glow and capacity: the sac's size follows capacity, its swell and brightness follow how full it is
    setEnergy(glow, max = 150, ref = 150) { energy = Math.max(0, Math.min(1, glow / Math.max(1, max))); cap = Math.sqrt(max / ref); },
    get energy() { return energy; },
    tick(t, dt, { nod = 0, roll = 0, frameX = 0, frameZ = 0 } = {}) {
      const sw = cap * (0.7 + 0.42 * energy), br = 1 + Math.sin(t * 1.6) * 0.025 * (0.4 + energy);
      swell.scale.set(sw * br, sw * (0.92 + 0.12 * energy) * br, sw * (1 + 0.1 * energy) * br);
      coreG.scale.setScalar(0.35 + 0.75 * energy); core.rotation.y = t * 0.5; core.rotation.x = t * 0.3;
      core.material.opacity = 0.35 + 0.6 * energy; coreHalo.material.opacity = 0.12 + 0.5 * energy; sparks.material.opacity = 0.2 + 0.8 * energy;
      sparks.rotation.y = t * 0.4;
      const lv = Math.round(Math.max(0.03, energy) * 50) / 50; if (lv !== liqLevel) { liqLevel = lv; buildLiquid(lv); }
      const kd = Math.min(dt, 0.05);
      slosh.vx += (-(slosh.x) * 18 - slosh.vx * 2.2 + nod * 30) * kd; slosh.vz += (-(slosh.z) * 14 - slosh.vz * 1.8 - roll * 26) * kd;
      slosh.x += slosh.vx * kd; slosh.z += slosh.vz * kd;
      liqT.rotation.set(slosh.x * 0.6 - frameX, 0, slosh.z * 0.6 - frameZ);   // stays roughly level, then sloshes
      const low = energy < 0.18, blink = Math.sin(t * 8) > 0;
      liqFill.material.opacity = 0.12 + 0.22 * energy; liqTop.material.color.setHex(low && blink ? LOW : 0xe9fffb);
      membrane.userData.lines.material.color.setHex(low && blink ? LOW : SKIN);
    },
  };
  api.tick(0, 0);
  return api;
}
