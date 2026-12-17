// The Waiter in the game: out through the Exit hatch with the mace, the bow and the mind-eye lock-on.
// The sim runs the Waiter (sim/waiter.js through sim.js, so it works the same online); this turns the game's sticks,
// the Waiter's buttons and keys into 'avatar' (held) and 'avatarTap' (quick press) commands, and runs the camera:
// chase behind, framing a locked spirit, first person while the bow is up.
//
//   const wout = makeWaiterOut({ world, send, camera: outCam });
//   each frame while you are the Waiter outside: wout.frame(dt, { me, S, I, outside, move, look, jumpHeld, keys })
//   wout.hide() otherwise. wout.tapAt(x, y, ...) for a tap on the 3D view (locks the spirit under it).
//
// Keys: J mace (or squeezer: hold to keep squirting), K or Shift roll, L lock, Tab switches spirits, F (hold) bow, B (hold)
// bomb (arrows aim it), 1-4 pick the brew (Ember, Dew, Moss, White), G swaps the mace and the bulb squeezer; Space jumps
// (the game's own keys). The kit picker under the minimap does the same by touch (game/waiter-kit.js).
// The held Bomb button is an aim stick: slide the thumb the way to throw, farther for a longer throw (a pad's right stick
// does the same while X is held).
import * as THREE from 'three';
import { topSpeed, patchAt } from '../sim/index.js';
import { makeChaseCam, SPEED_LOOKS } from './avatar-play.js';
import { makeWaiterButtons, makeReticle, makeBombAim, makeBowAim, ICONS } from './waiter-play.js';
import { makeKitPicker } from './waiter-kit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// the right thumb's arc: Mace in the corner, Jump (the game's button), Roll and Bow around it, Lock above, Bomb out
// past Roll;
// the left Bow sits over the move stick for a left-handed archer. Leave is far away, top left.
function placeButtons(els, W, H, at) {
  const sr = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sr')) || 0, sb = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sb')) || 0;
  const cx = W - 16 - sr - 52, cy = H - 16 - sb - 52, ring = (deg, r) => [cx - Math.sin(deg * Math.PI / 180) * r, cy - Math.cos(deg * Math.PI / 180) * r];
  at(els.mace, cx, cy); at(els.roll, ...ring(45, 150)); at(els.bowR, ...ring(0, 150)); at(els.lock, ...ring(22, 262)); at(els.bomb, ...ring(68, 262));
  at(els.bowL, 16 + 60, H * 0.42);
}

export function makeWaiterOut({ world, send, camera, host = document.body }) {
  const cfg = world.content.avatars.waiter;
  const btns = makeWaiterButtons(host, placeButtons), reticle = makeReticle(host);
  const bombAim = makeBombAim(), bowAim = makeBowAim({ camPitch: 0.42 });
  const kit = makeKitPicker({ send, content: world.content, host });
  let maceIcon = 'mace';
  btns.setVisible(false); reticle.set(false);
  const K = cfg.scale ?? 1;   // framing follows the body size
  const chase = makeChaseCam(camera, { height: 0.78 * K, dist: 2 + 3 * K, pitch: 0.42, groundAt: world.hgt, overAt: (x, z) => !!patchAt(world, x, z), speed: { ...SPEED_LOOKS.calm, fov: 6, dist: 0.8 } });
  chase.fov = 54;
  const o = { chase, active: false, fpK: 0, fp: false, aimYaw: 0, aimPitch: 0, sent: null, firstPerson: true };
  const tap = (act, extra = {}) => send({ type: 'avatarTap', act, ...extra });
  // quick presses go out at once (never lost between frames); held state follows each frame
  btns.st.onPress = k => { if (!o.active) return; if (k === 'mace') tap('attack'); else if (k === 'roll') tap('roll'); else if (k === 'lock') tap('lock'); else if (k === 'bomb') tap('bomb'); };
  const keys = new Set();
  const KEY_TAPS = { KeyJ: 'attack', KeyK: 'roll', ShiftLeft: 'roll', ShiftRight: 'roll', KeyL: 'lock', KeyB: 'bomb' };
  addEventListener('keydown', e => {
    if (!o.active || e.repeat) return;
    if (KEY_TAPS[e.code]) tap(KEY_TAPS[e.code]);
    else if (e.code === 'Tab') { e.preventDefault(); tap('cycle', { dir: e.shiftKey ? -1 : 1 }); }
    else if (e.code === 'Space') tap('jump');
    else if (/^Digit[1-4]$/.test(e.code)) kit.pick(+e.code.slice(5) - 1);   // the white brew's index is 3, so 4 is White
    else if (e.code === 'KeyG') kit.toggleGear();
    keys.add(e.code);
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  o.jumpPressed = () => { if (o.active) tap('jump'); };

  const eye = new THREE.Vector3(), tPos = new THREE.Vector3(), lockP = new THREE.Vector3(), chasePos = new THREE.Vector3(), chaseQ = new THREE.Quaternion(), fpQ = new THREE.Quaternion(), look = new THREE.Vector3(), proj = new THREE.Vector3();
  let flick = 0, bowHeldWas = false, bowDownAt = 0;

  o.hide = () => { if (!o.active) return; o.active = false; btns.setVisible(false); kit.hide(); reticle.set(false); o.fpK = 0; o.fp = false; chase.inited = false; o.sent = null; bowAim.st.on = false; };

  // a tap on the 3D view: lock the spirit nearest it on screen (within 70 px of its middle)
  o.tapAt = (x, y, S, I, outside) => {
    if (!o.active) return false;
    let best = null, bd = 70;
    for (const s of S.spirits) {
      if (s.decor || s.state === 'content' || s.state === 'leave') continue;
      if (!outside.spiritPos(S, I, s.id, proj)) continue; proj.project(camera); if (proj.z > 1) continue;
      const d = Math.hypot((proj.x * 0.5 + 0.5) * innerWidth - x, (0.5 - proj.y * 0.5) * innerHeight - y);
      if (d < bd) { bd = d; best = s.id; }
    }
    if (best != null) tap('lock', { id: best });
    return best != null;
  };

  // move: the move stick (x right, y down, as main's inputVec); look: the look stick; both -1..1
  o.frame = (dt, { me, S, I, outside, move, look: lookIn, jumpHeld }) => {
    const av = me.av, v = outside.avatarView(me.id), art = outside.avatarArt(me.id);
    if (!av || av.kind !== 'waiter' || !v || !art) { o.hide(); return false; }
    if (!o.active) { o.active = true; btns.setVisible(true); btns.home(); }
    kit.sync(me, S);
    // the Mace button shows the bulb squeezer while it is in hand
    const gear = me.kit?.gear === 'squeezer' ? 'squeezer' : 'mace';
    if (gear !== maceIcon) { maceIcon = gear; btns.els.mace.innerHTML = ICONS[gear]; btns.els.mace.setAttribute('aria-label', gear === 'squeezer' ? 'Squeezer' : 'Mace'); }
    const b = btns.read(), bowHeld = b.bow || keys.has('KeyF'), left = b.bowSide === 'L', inBow = av.mode === 'bow';
    // aim: follows the camera until the bow comes up; raising it while locked aims straight at that spirit
    const bowNow = inBow || bowHeld;
    // a quick press while locked on is a quick shot: say so with a tap too, in case the press came and went between steps
    if (bowHeld && !bowHeldWas) bowDownAt = performance.now();
    if (!bowHeld && bowHeldWas && av.lock != null && performance.now() - bowDownAt < 250) tap('shot');
    bowHeldWas = bowHeld;
    // (Moss 2026-12-17: it couldn't aim up well) the bow comes up aimed where the view looks, keeps its last aim for the
    // next shot, and the drag climbs faster: makeBowAim in waiter-play.js
    let lockAim = null;
    if (bowNow && !bowAim.st.on && av.lock != null && outside.spiritPos(S, I, av.lock, tPos)) { art.eye(eye); const dx = tPos.x - eye.x, dy = tPos.y - eye.y, dz = tPos.z - eye.z, d = Math.hypot(dx, dz); lockAim = { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, d) + 0.02 * d / 6 }; }
    const ax = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), ay = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    const aim = bowAim.frame(bowNow, chase, lockAim, { dx: b.aimDX, dy: b.aimDY, kx: ax, ky: ay, sx: left ? 0 : lookIn.x, sy: left ? 0 : lookIn.y }, dt);
    o.aimYaw = aim.yaw; o.aimPitch = aim.pitch;

    // movement: with the left Bow button held, the right-hand stick moves (left-handed archery)
    const m = left ? { x: lookIn.x, y: -lookIn.y } : { x: move.x, y: -move.y };
    const yaw = inBow ? o.aimYaw : chase.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const w = { x: fx * m.y - fz * m.x, z: fz * m.y + fx * m.x };
    const bombHeld = b.bomb || keys.has('KeyB');
    // the bomb's aim: the Bomb button's thumb slide, else the right stick (a pad), else the arrow keys
    const akx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0), aky = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    const ba = bombAim.frame(bombHeld && !bowNow, chase.yaw, { px: { x: b.bombDX, y: b.bombDY }, stick: left ? null : lookIn, keys: { x: akx, y: aky } }, dt);
    const squeeze = gear === 'squeezer' && (btns.st.mace || keys.has('KeyJ'));   // the squeezer keeps squirting while held
    const held = { x: +w.x.toFixed(3), z: +w.z.toFixed(3), jump: !!jumpHeld, bow: bowHeld, bomb: bombHeld, squeeze, aimYaw: +o.aimYaw.toFixed(3), aimPitch: +o.aimPitch.toFixed(3) };
    if (ba) { held.bombYaw = ba.yaw; held.bombDist = ba.dist; }
    const p = o.sent;
    if (!p || Math.abs(p.x - held.x) > 0.01 || Math.abs(p.z - held.z) > 0.01 || p.jump !== held.jump || p.bow !== held.bow || p.bomb !== held.bomb || p.squeeze !== held.squeeze || (bowNow && (Math.abs(p.aimYaw - held.aimYaw) > 0.002 || Math.abs(p.aimPitch - held.aimPitch) > 0.002))
      || (ba && (p.bombYaw == null || Math.abs(p.bombYaw - ba.yaw) > 0.004 || Math.abs(p.bombDist - ba.dist) > 0.004))) { o.sent = held; send({ type: 'avatar', ...held }); }
    o.bombAim = ba;
    // locked and not aiming: flick the look stick sideways to switch spirits
    const fl = av.lock != null && !bowNow && !bombHeld ? (lookIn.x > 0.75 ? 1 : lookIn.x < -0.75 ? -1 : 0) : 0;
    if (fl && fl !== flick) tap('cycle', { dir: fl });
    flick = fl;

    // ---- camera: chase behind; framing the locked spirit; first person while the bow is up
    const cv = { x: v.x, y: v.y, z: v.z, vx: v.vx, vz: v.vz, heading: v.heading, ground: v.ground };
    let lk = bowNow || left || bombHeld ? { x: 0, y: 0 } : lookIn;   // while the bomb is held the right stick aims it
    const locked = av.lock != null && outside.spiritPos(S, I, av.lock, lockP);
    if (locked) {
      const want = Math.atan2(lockP.x - v.x, lockP.z - v.z);
      chase.yaw += angDiff(chase.yaw, want) * damp(5, dt);
      // look along the line to the spirit from a little to the right, so the frame never hides it
      cv.x += (lockP.x - v.x) * 0.3 - Math.cos(chase.yaw) * 0.55; cv.z += (lockP.z - v.z) * 0.3 + Math.sin(chase.yaw) * 0.55; cv.vx = cv.vz = 0;
      lk = { x: 0, y: bowNow || bombHeld ? 0 : lookIn.y };
    }
    // on the vines (sim/climb.js) the view swings round behind, looking at the wall: the stick toward it climbs
    if ((av.cling || av.climb) && !locked && Math.abs(lk.x) < 0.05) chase.yaw += angDiff(chase.yaw, v.heading) * damp(2.4, dt);
    const fresh = !chase.inited;
    chase.update(dt, cv, lk, { x: 0, y: 0 }, topSpeed(cfg));
    if (fresh) {   // just out of the hatch: swing the camera off to the side so it isn't inside the cafe
      const Bt = S.beetle, d = s => { const y = v.heading + s; return Math.hypot(v.x - Math.sin(y) * 4 - Bt.x, v.z - Math.cos(y) * 4 - Bt.z); };
      chase.yaw = v.heading + (d(1.0) > d(-1.0) ? 1.0 : -1.0);
    }
    // first person only for free aiming: locked on, the bow shoots from behind at the locked spirit. Quick in and out.
    const fpWant = o.firstPerson && inBow && av.lock == null ? 1 : 0;
    o.fpK += (fpWant - o.fpK) * damp(fpWant ? 26 : 22, dt);
    if (o.fpK > 0.002) {
      chasePos.copy(camera.position); chaseQ.copy(camera.quaternion);
      art.eye(eye);
      look.set(Math.sin(o.aimYaw) * Math.cos(o.aimPitch), Math.sin(o.aimPitch), Math.cos(o.aimYaw) * Math.cos(o.aimPitch)).add(eye);
      camera.position.copy(eye); camera.lookAt(look); fpQ.copy(camera.quaternion);
      const k = o.fpK * o.fpK * (3 - 2 * o.fpK);
      camera.position.lerpVectors(chasePos, eye, k); camera.quaternion.slerpQuaternions(chaseQ, fpQ, k);
      const fov = chase.fov + (64 - chase.fov) * k; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
    o.fp = o.fpK > 0.5;
    art.setFirstPerson(o.fpK > 0.55);

    // ---- reticle + button states
    const Bw = av.bow, bc = cfg.bow;
    if (o.fpK > 0.6) {
      const f = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), sp = Bw.phase === 'draw' ? Bw.spread : bc.spreadMax, r = Math.max(10, Math.tan(sp) / f * innerHeight / 2);
      let state = 'draw', k = 0;
      if (Bw.phase === 'nock') { state = 'nock'; k = clamp(Bw.t / bc.nock, 0, 1); }
      else if (Bw.phase === 'empty') state = 'empty';
      else if (Bw.phase === 'draw' && Bw.draw >= 1) state = 'steady';
      reticle.set(true, r, state, k);
    } else reticle.set(false);
    btns.els.lock.classList.toggle('on', av.lock != null); btns.els.lock.classList.toggle('ready', av.lock == null && av.soft != null);
    // hands full: on the vines or swimming in deep water (sim/climb.js, sim/swim.js) the weapons wait
    const busy = !!(av.cling || av.climb || av.swim === 'paddle' || av.swim === 'crawl');
    for (const el of [btns.els.bowL, btns.els.bowR]) el.classList.toggle('dim', busy || (av.brew < bc.cost && Bw.phase !== 'draw'));
    btns.els.mace.classList.toggle('dim', busy);
    const bph = av.bomb?.phase || 'none';
    btns.els.bomb.classList.toggle('on', bph !== 'none'); btns.els.bomb.classList.toggle('dim', busy || (bph === 'none' && av.brew < (cfg.bomb?.cost ?? 0)));
    return true;
  };
  o.camPos = () => camera.position;
  o.focus = () => chase.focus;
  o.buttons = btns; o.kit = kit; o.bowAim = bowAim;
  return o;
}
