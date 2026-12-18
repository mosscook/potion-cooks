// The UFO in the game (the Overseer until 2026-12-18; its id stays 'overseer'). The sim runs it (sim/overseer.js,
// sim/towers.js); this turns the move stick into the 'avatar' wish, keys into 'tower' and 'ufoForm' commands, and runs
// its camera, which follows the form it is in (and blends between the two while it morphs):
//
//   tower  the action form: high above and a little behind, tipped down toward the ground under it, so the ring it
//          drops towers into is always in the middle of the view. The look stick turns the view round (left and
//          right) and tips it between looking straight down and looking out across the ground (up and down), and
//          no further: the stick glides it in 2D.
//   glide  the travel form: a chase view close behind the glider that looks all around, from under it up at the sky
//          to straight down. The stick flies it where the view looks: tip the view up and push on to climb, down to
//          dive, level to cruise (Jump climbs too, Shift dives). The view swings in behind it as it flies.
//
//   const oout = makeOverseerOut({ world, send, camera: outCam });
//   each frame while you are the UFO outside: oout.frame(dt, { me, S, outside, move, look, rise })  -> true
//   oout.hide() otherwise. oout.gliding(): the view is (mostly) the glider's.
//
// Keys: Z drops a sprinkler, X a snare, R a lure, G a glowcap, C pours brew in, V salvages (the buttons: game/ui.js
// #ovBtns), U morphs (#bMorph); 1 to 4 lay waymarks: a pin, a star, a warning, a trail (#wayBtns, shown on the glider).
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// the two views: pitch range and resting pitch (radians down from level), distance, and how far up between the ground
// and the UFO the view centres (1 = on it)
export const UFO_VIEWS = {
  tower: { pitch: [0.62, 1.42], rest: 1.05, dist: 17, focus: 0.45, fov: 50 },
  glide: { pitch: [-0.6, 1.38], rest: 0.3, dist: 7.5, focus: 1, fov: 60, level: 0.3, dead: 0.1, climbK: 2.4, follow: 0.9 },
};

export function makeOverseerOut({ world, send, camera }) {
  const o = { active: false, yaw: 0, pitch: UFO_VIEWS.tower.rest, sent: null, md: 1, form: 'tower', settle: 0 };
  const focus = new THREE.Vector3(), want = new THREE.Vector3(), pos = new THREE.Vector3();
  const KEYS = { KeyZ: { act: 'build', kind: 'sprinkler' }, KeyX: { act: 'build', kind: 'snare' }, KeyR: { act: 'build', kind: 'lure' }, KeyG: { act: 'build', kind: 'glowcap' }, KeyC: { act: 'pour' }, KeyV: { act: 'salvage' } };
  addEventListener('keydown', e => {
    if (!o.active || e.repeat) return;
    if (e.code === 'KeyU') { send({ type: 'ufoForm' }); return; }
    if (KEYS[e.code] && o.form !== 'glide') send({ type: 'tower', ...KEYS[e.code] });
  });
  // waymarks (sim/waymarks.js): 1 a pin for the steerer, 2 a star, 3 a warning, 4 a trail on / off (the buttons: #wayBtns)
  const WAY = { Digit1: 'pin', Digit2: 'star', Digit3: 'warn', Digit4: 'trail' };
  addEventListener('keydown', e => { if (!o.active || e.repeat || !WAY[e.code]) return; send({ type: 'waymark', kind: WAY[e.code] }); });

  o.hide = () => { if (!o.active) return; o.active = false; o.sent = null; };
  o.gliding = () => o.active && o.md < 0.5;
  // move: the move stick (x right, y down); look: the look stick; both -1..1. rise: +1 climb (Jump), -1 dive (Shift)
  o.frame = (dt, { me, S, outside, move, look, rise = 0 }) => {
    const av = me.av, v = outside.avatarView(me.id);
    if (!av || av.kind !== 'overseer' || !v) { o.hide(); return false; }
    const form = av.form ?? 'tower';
    if (!o.active) {   // just out: face the way the cafe faces, ground under the UFO in the middle
      o.active = true; o.yaw = S.beetle.h; o.form = form; o.md = form === 'glide' ? 0 : 1; o.pitch = UFO_VIEWS[form].rest; o.settle = 0;
      { const gy = world.hgt(v.x, v.z); focus.set(v.x, gy + (v.y - gy) * lerp(1, 0.45, o.md), v.z); }
    }
    if (form !== o.form) { o.form = form; o.settle = 1.4; }   // a morph: the view eases to the new form's resting tilt
    o.md = clamp(v.morph ?? (form === 'glide' ? 0 : 1), 0, 1);
    const Gv = UFO_VIEWS.glide, Tv = UFO_VIEWS.tower, md = o.md;
    o.yaw -= look.x * 1.6 * dt;
    if (o.settle > 0) { o.settle -= dt; if (Math.abs(look.y) < 0.1) o.pitch += (UFO_VIEWS[form].rest - o.pitch) * damp(3.5, dt); }
    o.pitch = clamp(o.pitch + look.y * 1.1 * dt, lerp(Gv.pitch[0], Tv.pitch[0], md), lerp(Gv.pitch[1], Tv.pitch[1], md));
    // the glider: the view swings in behind it as it flies (not while you look round)
    const sp = Math.hypot(v.vx || 0, v.vz || 0);
    if (form === 'glide' && Math.abs(look.x) < 0.1 && move.y < 0.3 && sp > 2) o.yaw += angDiff(o.yaw, v.heading) * damp(Gv.follow * Math.min(1, sp / 8), dt);
    // the wish: stick up goes away from the camera; the glider climbs where the view looks up, dives where it looks down
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), m = { x: move.x, y: -move.y };
    let y = 0;
    if (form === 'glide') {
      const tip = Gv.level - o.pitch, t = Math.abs(tip) < Gv.dead ? 0 : (tip - Math.sign(tip) * Gv.dead) * Gv.climbK;
      y = clamp(clamp(t, -1, 1) * m.y + rise, -1, 1);
    }
    const w = { x: +(fx * m.y - fz * m.x).toFixed(3), z: +(fz * m.y + fx * m.x).toFixed(3), y: +y.toFixed(2) };
    const p = o.sent;
    if (!p || Math.abs(p.x - w.x) > 0.01 || Math.abs(p.z - w.z) > 0.01 || Math.abs(p.y - w.y) > 0.02) { o.sent = w; send({ type: 'avatar', ...w }); }
    // camera: orbit a point between the ground ring and the UFO (eased, a little ahead of its drift); for the glider,
    // the glider itself
    const gy = world.hgt(v.x, v.z), fk = lerp(Gv.focus, Tv.focus, md), lead = lerp(0.15, 0.35, md);
    want.set(v.x + (v.vx || 0) * lead, gy + (v.y - gy) * fk + lerp(0.6, 0, md), v.z + (v.vz || 0) * lead);
    focus.lerp(want, damp(lerp(9, 6, md), dt));
    const dist = lerp(Gv.dist, Tv.dist, md), up = Math.sin(o.pitch), back = Math.cos(o.pitch);
    pos.set(focus.x - fx * back * dist, focus.y + up * dist, focus.z - fz * back * dist);
    const floor = world.hgt(pos.x, pos.z) + 0.7; if (pos.y < floor) pos.y = floor;   // looking up from under it: never into the ground
    camera.position.copy(pos); camera.lookAt(focus);
    const fov = lerp(Gv.fov, Tv.fov, md); if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return true;
  };
  o.focus = () => focus;
  return o;
}
