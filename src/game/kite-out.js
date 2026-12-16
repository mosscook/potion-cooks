// The Kite in the game (Moss, 2026-12-16): flying your spirit on its string over the cafe, just to look around.
// The sim runs it (sim/kite.js); this turns the move stick into the 'avatar' drift wish and runs its camera: a little
// behind and above the kite, orbiting it with the look stick (left and right turns the view, up and down tips it
// between looking out at the forest and looking down on the ground). Stick up drifts the kite the way the view faces.
// The view is lit only by two pools of light: the cafe's, and the kite's own little one (game/light-pools.js).
//
//   const kout = makeKiteOut({ world, send, camera: outCam });
//   each frame while you fly a kite: kout.frame(dt, { me, S, move, look })  -> true;   kout.hide() otherwise.
//   kout.pools(): the light pools to draw the view with ({ cafe, cafeR, kite, kiteR }), null when not flying
import * as THREE from 'three';
import { kiteView, kiteAnchorView } from './features/kite.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
export const KITE_CAM = { dist: 6.5, pitch: 0.32, pitchRange: [-0.45, 1.35], fov: 55, up: 0.35 };

export function makeKiteOut({ world, send, camera }) {
  const o = { active: false, yaw: 0, pitch: KITE_CAM.pitch, sent: null };
  const focus = new THREE.Vector3(), want = new THREE.Vector3(), pos = new THREE.Vector3();
  const L = world.content.balance.kite.light;
  let pools = null;

  o.hide = () => { if (!o.active) return; o.active = false; o.sent = null; pools = null; };
  o.frame = (dt, { me, S, move, look }) => {
    const v = me.mode === 'kite' && me.av?.kind === 'kite' ? kiteView(me.id) : null;
    if (!v) { o.hide(); return false; }
    const anchor = kiteAnchorView(me.id);
    if (!o.active) {   // just up: it drifts out behind the cafe, so look forward over it, back at the cafe
      o.active = true; o.yaw = S.beetle.h; o.pitch = KITE_CAM.pitch;
      focus.set(v.x, v.y + KITE_CAM.up, v.z);
    }
    o.yaw -= look.x * 1.6 * dt;
    o.pitch = clamp(o.pitch + look.y * 1.1 * dt, ...KITE_CAM.pitchRange);
    // drift: stick up goes the way the view faces
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), m = { x: move.x, y: -move.y };
    const w = { x: +(fx * m.y - fz * m.x).toFixed(3), z: +(fz * m.y + fx * m.x).toFixed(3) };
    const p = o.sent;
    if (!p || Math.abs(p.x - w.x) > 0.01 || Math.abs(p.z - w.z) > 0.01) { o.sent = w; send({ type: 'avatar', ...w }); }
    // camera: orbit the kite (eased), never under the ground
    want.set(v.x, v.y + KITE_CAM.up, v.z);
    focus.lerp(want, damp(8, dt));
    const up = Math.sin(o.pitch), back = Math.cos(o.pitch);
    pos.set(focus.x - fx * back * KITE_CAM.dist, focus.y + up * KITE_CAM.dist, focus.z - fz * back * KITE_CAM.dist);
    pos.y = Math.max(pos.y, world.hgt(pos.x, pos.z) + 0.8);
    camera.position.copy(pos); camera.lookAt(focus);
    if (Math.abs(camera.fov - KITE_CAM.fov) > 0.05) { camera.fov = KITE_CAM.fov; camera.updateProjectionMatrix(); }
    pools = { cafe: anchor, cafeR: L.cafe, kite: v, kiteR: L.kite };
    return true;
  };
  o.focus = () => focus;
  o.pools = () => pools;
  return o;
}
