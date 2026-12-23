// The Bird in the game (its id stays 'overseer'). The sim flies it (sim/bird.js); this turns the sticks into its wish
// and runs its camera: one chase view, close behind it, that looks all around, from under it up at the sky to nearly
// straight down. The move stick flies it any way: forward is where the view looks, so tip the view up and push on to
// climb, down to dive, level to cruise. Jump lifts it straight up, Shift lowers it. The view swings in behind it as it
// flies, and draws back as it looks down, so the ground it drops things on has room round it.
//
//   const oout = makeBirdOut({ world, send, camera: outCam });
//   each frame while you are the Bird outside: oout.frame(dt, { me, S, outside, move, look, rise })  -> true
//   oout.hide() otherwise. oout.twirl() is the Twirl button (T); oout.rush 0..1 is how hard it is twirling, for the
//   speed blur, and oout.down 0..1 how far the view looks down.
//
// Its buttons are in game/bird-ui.js.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// pitch range and resting pitch (radians down from level), distance (level, and looking down), and the tip of the view
// that still counts as level: within `dead` of `level` the stick flies flat, past it climbs or dives climbK x as steeply
export const BIRD_VIEW = { pitch: [-0.6, 1.3], rest: 0.3, dist: [7.5, 12.5], from: 0.45, fov: 60, rushFov: 14, level: 0.3, dead: 0.1, climbK: 2.4, follow: 0.9 };

export function makeBirdOut({ world, send, camera }) {
  const V = BIRD_VIEW;
  const o = { active: false, yaw: 0, pitch: V.rest, sent: null, twirlN: 0, rush: 0, down: 0 };
  const focus = new THREE.Vector3(), want = new THREE.Vector3(), pos = new THREE.Vector3();
  // presses are counted, so a tap is never lost between two sends
  o.twirl = () => { if (o.active) o.twirlN++; };
  o.hide = () => { if (!o.active) return; o.active = false; o.sent = null; o.rush = o.down = 0; };
  // move: the move stick (x right, y down); look: the look stick; both -1..1. rise: +1 climb (Jump), -1 sink (Shift)
  o.frame = (dt, { me, S, outside, move, look, rise = 0 }) => {
    const av = me.av, v = outside.avatarView(me.id);
    if (!av || av.kind !== 'overseer' || !v) { o.hide(); return false; }
    if (!o.active) { o.active = true; o.yaw = S.beetle.h; o.pitch = V.rest; focus.set(v.x, v.y, v.z); }   // just out: face the way the cafe faces
    o.yaw -= look.x * 1.6 * dt;
    o.pitch = clamp(o.pitch + look.y * 1.1 * dt, V.pitch[0], V.pitch[1]);
    o.down = clamp((o.pitch - V.from) / (V.pitch[1] - V.from), 0, 1);
    // the view swings in behind it as it flies (not while you look round, back it up, look down to aim, or ride the perch)
    const sp = Math.hypot(v.vx || 0, v.vz || 0);
    if (!av.perch && Math.abs(look.x) < 0.1 && move.y < 0.3 && sp > 2) o.yaw += angDiff(o.yaw, v.heading) * damp(V.follow * Math.min(1, sp / 8) * (1 - o.down * 0.8), dt);
    // the wish: stick up goes away from the camera, climbing where the view looks up and diving where it looks down
    const fx = Math.sin(o.yaw), fz = Math.cos(o.yaw), m = { x: move.x, y: -move.y };
    const tip = V.level - o.pitch, t = Math.abs(tip) < V.dead ? 0 : (tip - Math.sign(tip) * V.dead) * V.climbK;
    const y = clamp(clamp(t, -1, 1) * m.y + rise, -1, 1);
    const w = { x: +(fx * m.y - fz * m.x).toFixed(3), z: +(fz * m.y + fx * m.x).toFixed(3), y: +y.toFixed(2), twirlN: o.twirlN };
    const p = o.sent;
    if (!p || Math.abs(p.x - w.x) > 0.01 || Math.abs(p.z - w.z) > 0.01 || Math.abs(p.y - w.y) > 0.02 || p.twirlN !== w.twirlN) { o.sent = w; send({ type: 'avatar', ...w }); }
    // the camera orbits a point just over the Bird, a little ahead of its drift
    o.rush += ((av.twirl ? 1 : 0) - o.rush) * damp(av.twirl ? 10 : 3.5, dt);
    want.set(v.x + (v.vx || 0) * 0.15, v.y + 0.6, v.z + (v.vz || 0) * 0.15);
    focus.lerp(want, damp(9, dt));
    const e = o.down * o.down * (3 - 2 * o.down), dist = V.dist[0] + (V.dist[1] - V.dist[0]) * e, up = Math.sin(o.pitch), back = Math.cos(o.pitch);
    pos.set(focus.x - fx * back * dist, focus.y + up * dist, focus.z - fz * back * dist);
    const floor = world.hgt(pos.x, pos.z) + 0.7; if (pos.y < floor) pos.y = floor;   // looking up from under it: never into the ground
    camera.position.copy(pos); camera.lookAt(focus);
    const fov = V.fov + V.rushFov * o.rush; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    return true;
  };
  o.focus = () => focus;
  return o;
}
