// The Bird's perch on the cafe (Moss, 2026-12-23: "add a little perch spot to the model"): a crooked branch growing
// out of the cafe's back with a bar across its fork, bound with cream cord, two leaves on the end. It goes into the
// model's own batch, so it costs no draw call of its own on the beetle. The Bird's feet land on the middle of the bar:
// content/avatars.js overseer.perch.at says where that is on each body (a test holds the two together).
//
//   addPerchPost(B, foot, bar)   foot: where it grows from; bar: the middle of the bar's top, both [x, y, z]
import * as THREE from 'three';

const BARK = 0xa3805e, CORD = 0xfff1cc, LEAF = 0x9fe09a, FILL = 0x0a0805;
const UP = new THREE.Vector3(0, 1, 0);
// a tapered stick from a to b
function stick(B, a, b, r0, r1, color, sides = 5) {
  const p = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(p), l = d.length();
  B.wire(new THREE.CylinderGeometry(r1, r0, l, sides).translate(0, l / 2, 0), color, FILL, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), new THREE.Vector3(1, 1, 1)));
}
export function addPerchPost(B, foot, bar) {
  const [x, y, z] = bar, r = 0.045, top = y - r, knee = [foot[0] + (x - foot[0]) * 0.35 + 0.05, foot[1] + (top - foot[1]) * 0.5, foot[2] + (z - foot[2]) * 0.3];
  stick(B, foot, knee, 0.1, 0.07, BARK); stick(B, knee, [x, top, z], 0.07, 0.05, BARK);
  stick(B, [x - 0.36, top - 0.02, z], [x + 0.34, top, z], r, r * 0.9, BARK);
  stick(B, [x + 0.3, top, z], [x + 0.44, top + 0.17, z - 0.05], 0.03, 0.018, BARK, 4);   // the twig it ends in
  B.wire(new THREE.CylinderGeometry(0.068, 0.068, 0.1, 6), CORD, FILL, { p: [x, top, z], r: [0, 0, Math.PI / 2] });
  for (const [lx, ly, a] of [[0.44, 0.18, 0.7], [0.4, 0.1, -0.5]]) B.wire(new THREE.OctahedronGeometry(0.1, 0).scale(1.2, 0.18, 0.6), LEAF, FILL, { p: [x + lx + 0.06, top + ly, z - 0.05], r: [0, a, 0.5] });
}
