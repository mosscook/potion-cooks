// Clouds for the dream diorama. Everything cloudy (the cloud folk patron's body, tree canopies, the cloud sea,
// the airship's steam puffs) is described the same way: a list of puffs { x, y, z, r, tint? } in the cloud's own
// space. HOW those puffs are drawn is a swappable method, so the cloud material research can plug in a better one
// without touching the models: add a builder to METHODS and it shows up on the page's Clouds switch.
//
// A method: (puffs, opts) => THREE.Object3D, with optional obj.update(t) each frame. opts: { detail, name }.
// Methods: fuzzy (the default: the cloud lab's lean shells), spheres, faceted (plain balls), soft, fluffy (the cloud
// lab's soft cloud layer). The lab's methods are in art/clouds.js.
// Puffs can be changed after building: obj.userData.puffs is the list; call obj.userData.refresh?.() after editing.
import * as THREE from 'three';
import { cloudMat, U } from './look.js';
import { CloudLayer, ShellClouds, SKY } from '../art/clouds.js';

const BALLS = {};
const ball = (detail) => (BALLS[detail] ||= new THREE.IcosahedronGeometry(1, detail));

// 1. spheres: one instanced draw call per cloud, each puff a ball that breathes a little (look.js cloudMat)
function spheres(puffs, { detail = 2 } = {}) {
  const mesh = new THREE.InstancedMesh(ball(detail), cloudMat, puffs.length);
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const refresh = () => {
    puffs.forEach((p, i) => {
      m.makeScale(p.r, p.r * (p.squash ?? 1), p.r).setPosition(p.x, p.y, p.z);
      mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(p.tint ?? 0xffffff));
    });
    mesh.count = puffs.length;
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  refresh();
  mesh.userData = { puffs, refresh, cloud: true };
  return mesh;
}

// 2. faceted: the same puffs as chunky low-poly gems, a cheaper toy-like read to compare against
function faceted(puffs) { return spheres(puffs, { detail: 0 }); }

// 3. soft, 4. fluffy: the cloud lab's pick (art/clouds.js, clouds.html). The balls are drawn with frayed outlines into
// a small picture of their own, which is blurred and laid over the scene by depth: soft, wispy edges with no sorting,
// while the toys stay crisp. Fluffy adds puff cards to the heaps (not to the wide cloud ground) for a lumpier outline.
// Tuned to keep the models' shapes: the balls stay their own size and only lightly lumpy, and anything resting on a
// cloud (the patron's face, its nightcap) shows through from 0.14 deep.
export const cloudLayer = new CloudLayer({ scale: 0.75, grow: 1.02, bias: 0.14, halo: 0.3, wisp: 0.85, wispSize: 0.14 });
const layered = (cards) => (puffs, { detail = 2, name = '' } = {}) => {
  const field = /cloud-ground|cloud-far/.test(name);   // a wide field of cloud, not one heap
  const obj = cloudLayer.cloud(puffs, { detail, flat: field, puffs: cards && !field, dynamic: true });
  obj.userData = { puffs, refresh: () => obj.setBlobs(puffs), cloud: true };
  return obj;
};
const soft = layered(false), fluffy = layered(true);

// 5. fuzzy, the default: shell fluff, the lean way (art/clouds.js ShellClouds). Each ball is drawn again a little
// bigger, up to five times, with tufts cut out of each skin: a plush, furry cloud drawn straight into the scene, no
// layer and no blur. The toys and trees get all five skins, the cloud ground four, the far backdrop two.
export const shellClouds = new ShellClouds({ fluff: 0.22, tuft: 0.5 });
function fuzzy(puffs, { detail = 2, name = '' } = {}) {
  const field = /cloud-ground|cloud-far/.test(name), far = /cloud-far|far-cloud/.test(name);
  const obj = shellClouds.cloud(puffs, { detail, flat: field, skins: far ? 2 : field ? 4 : 5 });
  obj.userData = { puffs, refresh: () => obj.setBlobs(puffs), cloud: true };
  return obj;
}

export const METHODS = { spheres, faceted, soft, fluffy, fuzzy };
export const METHOD_NAMES = { spheres: 'Spheres', faceted: 'Faceted', soft: 'Soft', fluffy: 'Fluffy', fuzzy: 'Fuzzy' };
let current = 'fuzzy';
export const cloudMethod = () => current;

// every cloud built through makeCloud, so a method switch can rebuild them all in place
const all = [];
export function makeCloud(puffs, opts = {}) {
  const holder = new THREE.Group(); holder.name = opts.name || 'cloud';
  holder.userData = { puffs, opts, cloud: true };
  const build = () => {
    holder.clear();
    const obj = (METHODS[current] || spheres)(puffs, opts);
    holder.add(obj); holder.userData.obj = obj;
  };
  build(); holder.userData.rebuild = build;
  holder.userData.refresh = () => holder.userData.obj.userData.refresh?.();
  all.push(holder);
  return holder;
}
export function setCloudMethod(id) {
  if (!METHODS[id]) return;
  current = id;
  for (const h of all) h.userData.rebuild();
}
// before rebuilding the whole scene: forget the old clouds
export function resetClouds() { all.length = 0; }
export function updateClouds(t) { for (const h of all) h.userData.obj.update?.(t); }
// The cloud lab's clouds (soft, fluffy, fuzzy): call each frame before the scene is drawn into a picture w x h pixels.
// The scene must hold cloudLayer.quad. Their light follows the diorama's sky mood (look.js U).
export function drawCloudLayer(renderer, scene, camera, w, h) {
  const on = current === 'soft' || current === 'fluffy';
  cloudLayer.quad.visible = on; if (!on && current !== 'fuzzy') return;
  SKY.uMoonDir.value.copy(U.uMoon.value); SKY.uLit.value.copy(U.uCloud.value);
  SKY.uShade.value.copy(U.uCloudShade.value).lerp(U.uCloud.value, 0.6); SKY.uDeep.value.copy(U.uCloudShade.value);
  SKY.uLump.value = 0.14; SKY.uBillow.value = 0.45;
  SKY.uRim.value.copy(U.uRim.value); SKY.uGlow.value.copy(U.uBounce.value);
  SKY.uFog.value.copy(U.uFog.value); SKY.uFogNear.value = U.uFogNear.value; SKY.uFogFar.value = U.uFogFar.value;
  shellClouds.update(U.uTime.value, h);
  if (on) cloudLayer.render(renderer, scene, camera, w, h);
}

// ---- puff recipes ----
// a round fluffy blob (body, canopy): a big core and a ring of smaller puffs over its surface
export function blob(r, n = 14, seed = 1, o = {}) {
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [{ x: 0, y: 0, z: 0, r: r * 0.86, tint: o.tint }];
  for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, rr = Math.sqrt(1 - y * y), a = i * 2.39996 + R() * 0.4;
    const k = r * (0.62 + R() * 0.12), q = r * (0.36 + R() * 0.16) * (o.bottomFlat && y < -0.3 ? 0.7 : 1);
    out.push({ x: Math.cos(a) * rr * k, y: y * k * (o.squash ?? 1), z: Math.sin(a) * rr * k, r: q, tint: o.tint });
  }
  return out;
}
// a long low bank of cloud (the sea, drifting islands): puffs scattered over a disc or ring, bigger in the middle
export function bank({ r0 = 0, r1 = 20, n = 60, y = 0, size = [1.5, 3.5], seed = 3, tint, flat = 0.55 } = {}) {
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, d = Math.sqrt(r0 * r0 + R() * (r1 * r1 - r0 * r0));
    const r = size[0] + R() * (size[1] - size[0]);
    out.push({ x: Math.cos(a) * d, y: y + (R() - 0.3) * r * 0.5, z: Math.sin(a) * d, r, squash: flat + R() * 0.2, tint });
  }
  return out;
}
