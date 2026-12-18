// The Overseer in the game: floating high over the stopped cafe, looking down on the ground around it.
// The sim runs it (sim/overseer.js, sim/towers.js); this turns the move stick into the 'avatar' glide wish, keys into
// 'tower' commands, and runs its camera: high above and a little behind, tipped down toward the ground under it, so
// the ring it drops towers into is always in the middle of the view. The look stick turns the view round (left and
// right) and tips it between looking straight down and looking out across the ground (up and down).
//
//   const oout = makeOverseerOut({ world, send, camera: outCam });
//   each frame while you are the Overseer outside: oout.frame(dt, { me, S, outside, move, look, keys })  -> true
//   oout.hide() otherwise.
//
// Keys: Z drops a sprinkler, X a snare, R a lure, G a glowcap, C pours brew in, V salvages (the buttons: game/ui.js #ovBtns);
// 1 to 4 lay waymarks: a pin, a star, a warning, a trail (#wayBtns).
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);

export function makeOverseerOut({ world, send, camera }) {
  const o = { active: false, yaw: 0, pitch: 1.05, dist: 17, sent: null };
  const PITCH = [0.62, 1.42];
  const focus = new THREE.Vector3(), want = new THREE.Vector3(), pos = new THREE.Vector3();
  const KEYS = { KeyZ: { act: 'build', kind: 'sprinkler' }, KeyX: { act: 'build', kind: 'snare' }, KeyR: { act: 'build', kind: 'lure' }, KeyG: { act: 'build', kind: 'glowcap' }, KeyC: { act: 'pour' }, KeyV: { act: 'salvage' } };
  addEventListener('keydown', e => { if (!o.active || e.repeat || !KEYS[e.code]) return; send({ type: 'tower', ...KEYS[e.code] }); });
  // waymarks (sim/waymarks.js): 1 a pin for the steerer, 2 a star, 3 a warning, 4 a trail on / off (the buttons: #wayBtns)
  const WAY = { Digit1: 'pin', Digit2: 'star', Digit3: 'warn', Digit4: 'trail' };
  addEventListener('keydown', e => { if (!o.active || e.repeat || !WAY[e.code]) return; send({ type: 'waymark', kind: WAY[e.code] }); });

  o.hide = () => { if (!o.active) return; o.active = false; o.sent = null; };
  // move: the move stick (x right, y down); look: the look stick; both -1..1
  o.frame = (dt, { me, S, outside, move, look }) => {
    const av = me.av, v = outside.avatarView(me.id);
    if (!av || av.kind !== 'overseer' || !v) { o.hide(); return false; }
    if (!o.active) {   // just out: face the way the cafe faces, ground under the Overseer in the middle
      o.active = true; o.yaw = S.beetle.h; o.pitch = 1.05;
      { const gy = world.hgt(v.x, v.z); focus.set(v.x, gy + (v.y - gy) * 0.45, v.z); }
    }
    o.yaw -= look.x * 1.6 * dt;
    o.pitch = clamp(o.pitch + look.y * 1.1 * dt, ...PITCH);
    // glide: stick up drifts away from the camera
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), m = { x: move.x, y: -move.y };
    const w = { x: +(fx * m.y - fz * m.x).toFixed(3), z: +(fz * m.y + fx * m.x).toFixed(3) };
    const p = o.sent;
    if (!p || Math.abs(p.x - w.x) > 0.01 || Math.abs(p.z - w.z) > 0.01) { o.sent = w; send({ type: 'avatar', ...w }); }
    // camera: orbit a point partway up between the ground ring and the Overseer (eased, a little ahead of its drift),
    // so the floating spirit sits above the middle of the view and the ring it drops into below it
    const gy = world.hgt(v.x, v.z);
    want.set(v.x + (v.vx || 0) * 0.35, gy + (v.y - gy) * 0.45, v.z + (v.vz || 0) * 0.35);
    focus.lerp(want, damp(6, dt));
    const up = Math.sin(o.pitch), back = Math.cos(o.pitch);
    pos.set(focus.x - fx * back * o.dist, focus.y + up * o.dist, focus.z - fz * back * o.dist);
    camera.position.copy(pos); camera.lookAt(focus);
    if (Math.abs(camera.fov - 50) > 0.05) { camera.fov = 50; camera.updateProjectionMatrix(); }
    return true;
  };
  o.focus = () => focus;
  return o;
}
