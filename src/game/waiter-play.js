// Play the Waiter: third person with a lock-on camera, first-person archery, touch buttons laid out for either hand,
// keys and gamepad, practice spirits that wander a test field and brighten as they are energized.
// Used by the asset viewer's Waiter page.
//
//   const play = makeWaiterPlay({ scene, camera, host, makeWaiter, waiterOpts, cfg, props: { makeRock, makeMushroom }, spirits: { makeInkSpirit, INK_DEFAULTS, scale } });
//   each frame: play.frame(dt, t)   ·   play.dispose() when leaving
//
// Touch layout (landscape iPad):
//   left:  move stick (anywhere on the left half), Lock (the mind eye), Bow
//   right: look stick (anywhere on the right half), Jump, Mace, Roll, Bow
// Bow: hold either Bow button for first-person archery. The arrow nocks, then draws while you hold; drag the same thumb
// to aim; let go to loose. With the left Bow button held, the right-hand stick moves you (left-handed play).
// Lock: tap it to lock the spirit the mind eye is watching (or tap a spirit on screen); flick the look stick sideways to
// switch spirits; tap Lock again to let go.
import * as THREE from 'three';
import { newWaiter, stepWaiter, speedForStick, topSpeed, AVATAR_DT } from '../sim/index.js';
import { makePad, makeChaseCam, makeField, SPEED_LOOKS } from './avatar-play.js';
import { makeBottle } from '../art/assets.js';
import { potionOf } from '../art/waiter.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export const ICONS = {
  mace: '<svg viewBox="0 0 40 40"><line x1="9" y1="33" x2="25" y2="15" stroke="currentColor" stroke-width="3"/><polygon points="28,4 36,9 35,18 27,20 21,14 22,7" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
  bow: '<svg viewBox="0 0 40 40"><path d="M12 4 Q34 20 12 36" fill="none" stroke="currentColor" stroke-width="3"/><line x1="12" y1="4" x2="12" y2="36" stroke="currentColor" stroke-width="1.5"/><line x1="6" y1="20" x2="33" y2="20" stroke="currentColor" stroke-width="2"/><circle cx="34" cy="20" r="3" fill="currentColor"/></svg>',
  roll: '<svg viewBox="0 0 40 40"><path d="M30 12 A12 12 0 1 0 32 24" fill="none" stroke="currentColor" stroke-width="3"/><polygon points="26,6 35,9 30,17" fill="currentColor"/></svg>',
  bomb: '<svg viewBox="0 0 40 40"><path d="M15 8 H25 M17 8 V14 Q8 18 8 27 Q8 36 20 36 Q32 36 32 27 Q32 18 23 14 V8" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><path d="M12 26 Q20 30 28 26" fill="none" stroke="currentColor" stroke-width="2"/><path d="M27 4 L31 2 M30 8 L35 7 M20 3 L20 0" stroke="currentColor" stroke-width="2"/></svg>',
  // the bulb squeezer (Moss 2026-12-17): a round rubber bulb, a short nozzle, and a squirt of drops out of it
  squeezer: '<svg viewBox="0 0 40 40"><ellipse cx="13" cy="25" rx="9" ry="8" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M20 20 L29 13" stroke="currentColor" stroke-width="3"/><circle cx="33" cy="9" r="1.8" fill="currentColor"/><circle cx="36" cy="4.5" r="1.3" fill="currentColor"/><circle cx="31" cy="4" r="1.1" fill="currentColor"/></svg>',
  lock: '<svg viewBox="0 0 40 40"><circle cx="20" cy="21" r="3.5" fill="currentColor"/><polygon points="16,5 24,5 20,11" fill="none" stroke="currentColor" stroke-width="2.5"/><polygon points="5,30 9,23 12,31" fill="none" stroke="currentColor" stroke-width="2.5"/><polygon points="35,30 31,23 28,31" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>',
};
const CSS = `
.wp-btn{position:fixed;border-radius:50%;border:3px solid rgba(233,243,241,.55);background:rgba(233,243,241,.06);color:#e9f3f1;z-index:6;touch-action:none;
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font:600 12px/1 "Pixelify Sans",system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.wp-btn svg{width:50%;height:50%}
.wp-btn.down{background:rgba(233,243,241,.26);transform:scale(.94)}
.wp-btn.mace{border-color:rgba(255,255,255,.8)}
.wp-btn.bow{border-color:rgba(127,224,208,.75);color:#7fe0d0}.wp-btn.bow.down{background:rgba(127,224,208,.25)}
.wp-btn.bomb{border-color:rgba(255,255,255,.7)}.wp-btn.bomb.on{background:rgba(255,255,255,.22);box-shadow:0 0 14px rgba(255,255,255,.45)}
.wp-btn.lock{border-color:rgba(255,241,204,.6);color:#fff1cc}.wp-btn.lock.on{background:rgba(255,241,204,.28);box-shadow:0 0 14px rgba(255,241,204,.5)}
.wp-btn.lock.ready{border-color:#fff1cc}
.wp-btn.dim{opacity:.4}
.wp-reticle{position:fixed;left:50%;top:50%;width:0;height:0;z-index:5;pointer-events:none}
.wp-reticle svg{position:absolute;left:-150px;top:-150px;width:300px;height:300px;overflow:visible}
.wp-flash{position:fixed;inset:0;pointer-events:none;z-index:4;background:radial-gradient(ellipse at center,rgba(255,255,255,0) 55%,rgba(255,255,255,.18));opacity:0;transition:opacity .25s}
`;

// ---------------------------------------------------------------- the Waiter's touch buttons
// Mace, Roll, a Bow on each side, Bomb and Lock. A press is latched until the next read(), so a quick tap between two frames
// still counts; a Bow button captures its thumb, and dragging it aims (aimDX/DY pile up until read); the Bomb button
// does too (bombDX/DY: the thumb's offset from its press, an aim stick).
// place(els, W, H) lays them out; the default is the viewer's layout around its sticks.
export function makeWaiterButtons(host = document.body, place = null) {
  if (!document.getElementById('wp-css')) { const st = document.createElement('style'); st.id = 'wp-css'; st.textContent = CSS; document.head.append(st); }
  const btn = (cls, label, size) => { const b = document.createElement('div'); b.className = 'wp-btn ' + cls; b.innerHTML = ICONS[cls] || '';
    b.style.width = b.style.height = size + 'px'; b.setAttribute('role', 'button'); b.setAttribute('aria-label', label); host.append(b); return b; };
  const els = { mace: btn('mace', 'Mace', 104), roll: btn('roll', 'Roll', 76), bowR: btn('bow', 'Bow', 84), bowL: btn('bow', 'Bow', 84), lock: btn('lock', 'Lock', 64), bomb: btn('bomb', 'Bomb', 76) };
  els.bowR.classList.add('right'); els.bowL.classList.add('left');
  const at = (el, cx, cy) => { const s = parseFloat(el.style.width); el.style.left = (cx - s / 2) + 'px'; el.style.top = (cy - s / 2) + 'px'; };
  const home = () => {
    const W = innerWidth, H = innerHeight;
    if (place) { place(els, W, H, at); return; }
    at(els.mace, W - 222, H - 84); at(els.roll, W - 72, H - 250); at(els.bowR, W - 200, H - 250);
    at(els.bowL, 200, H - 250); at(els.lock, 74, H - 262); at(els.bomb, W - 330, H - 170);
  };
  home(); addEventListener('resize', home);
  const st = { mace: false, roll: false, lock: false, bomb: false, bombDX: 0, bombDY: 0, bow: false, bowSide: null, aimDX: 0, aimDY: 0, latch: {}, onPress: null };
  const hold = (el, key) => {
    let id = null;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.setPointerCapture(e.pointerId); id = e.pointerId; st[key] = true; st.latch[key] = true; el.classList.add('down'); st.onPress?.(key); });
    const u = e => { if (e.pointerId === id) { id = null; st[key] = false; el.classList.remove('down'); } };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u);
  };
  hold(els.mace, 'mace'); hold(els.roll, 'roll'); hold(els.lock, 'lock'); hold(els.bomb, 'bomb');
  // the held Bomb button is an aim stick (Moss 2026-12-16, like the bow): bombDX/DY = how far the thumb has slid from
  // where it pressed, in px (0 when not held)
  { let id = null, ox = 0, oy = 0; const el = els.bomb;
    el.addEventListener('pointerdown', e => { id = e.pointerId; ox = e.clientX; oy = e.clientY; st.bombDX = st.bombDY = 0; });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; st.bombDX = e.clientX - ox; st.bombDY = e.clientY - oy; });
    const u = e => { if (e.pointerId === id) { id = null; st.bombDX = st.bombDY = 0; } };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u); }
  // bow buttons: hold for archery; the thumb drags to aim
  for (const [el, side] of [[els.bowR, 'R'], [els.bowL, 'L']]) {
    let id = null, lx = 0, ly = 0;
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (st.bow) return; el.setPointerCapture(e.pointerId); id = e.pointerId; lx = e.clientX; ly = e.clientY; st.bow = true; st.bowSide = side; el.classList.add('down'); st.onPress?.('bow'); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; st.aimDX += e.clientX - lx; st.aimDY += e.clientY - ly; lx = e.clientX; ly = e.clientY; });
    const u = e => { if (e.pointerId === id) { id = null; st.bow = false; st.bowSide = null; el.classList.remove('down'); } };
    el.addEventListener('pointerup', u); el.addEventListener('pointercancel', u);
  }
  return {
    els, st, home,
    // held || pressed since the last read, and the aim drag since then
    read() { const L = st.latch; const o = { mace: st.mace || !!L.mace, roll: st.roll || !!L.roll, lock: st.lock || !!L.lock, bomb: st.bomb, bombP: !!L.bomb, bombDX: st.bomb ? st.bombDX : 0, bombDY: st.bomb ? st.bombDY : 0, pressed: { ...L }, bow: st.bow, bowSide: st.bow ? st.bowSide : null, aimDX: st.aimDX, aimDY: st.aimDY };
      st.latch = {}; st.aimDX = st.aimDY = 0; return o; },
    setVisible(v) { for (const el of Object.values(els)) el.hidden = !v; },
    dispose() { for (const el of Object.values(els)) el.remove(); removeEventListener('resize', home); },
  };
}

// ---------------------------------------------------------------- bow aim
// Moss 2026-12-17: the bow couldn't aim up well. Each draw started level whatever the view was looking at, so every
// shot at a hive or a duskwing meant dragging a thumb ~250 px up from the bottom corner, again and again. Now:
//   - raising the bow aims where the chase camera looks: tip the view up (camera low) and the bow comes up aimed high
//     (level at the camera's resting pitch, camK radians of aim per radian the camera tips);
//   - lowering it turns the chase camera to where the bow pointed (and tips it part way), and raising it again before
//     the camera moves picks up exactly the same aim, so shot after shot at one spot needs no re-aiming;
//   - dragging up and down is quicker than across (dragY > dragX), and the aim goes up to `up` (about 69 degrees).
//   const ba = makeBowAim({ camPitch: cam.pitch }); each frame:
//   const aim = ba.frame(bowUp, cam, lockAim | null, { dx, dy, sx, sy, kx, ky, mx, my }, dt) -> { yaw, pitch }
//   dx, dy: thumb drag in px since the last frame; sx, sy: a stick -1..1; kx, ky: arrow keys -1..1; mx, my: mouse px.
//   lockAim { yaw, pitch }: raising the bow while locked on aims straight at that spirit.
export const BOW_AIM = { dragX: 0.0045, dragY: 0.0065, stickX: 2.2, stickY: 1.8, keyX: 1.8, keyY: 1.6, mouse: 0.004, up: 1.2, down: -1.1,
  level: 0.04, camPitch: 0.42, camK: 1.3, camMin: 0.12, camMax: 0.95 };
export const bowPitchForCam = (camPitch, C = BOW_AIM) => clamp(C.level + (C.camPitch - camPitch) * C.camK, C.down, C.up);
export function makeBowAim(opts = {}) {
  const C = { ...BOW_AIM, ...opts }, st = { on: false, yaw: 0, pitch: C.level, keep: null };
  const curve = v => Math.sign(v) * Math.abs(v) ** 1.6;
  return {
    st, C,
    frame(on, cam, lockAim = null, inp = {}, dt = 0) {
      if (on && !st.on) {
        if (lockAim) { st.yaw = lockAim.yaw; st.pitch = lockAim.pitch; }
        else if (st.keep && Math.abs(angDiff(st.keep.cy, cam.yaw)) < 0.03 && Math.abs(st.keep.cp - cam.pitch) < 0.03) { st.yaw = st.keep.yaw; st.pitch = st.keep.pitch; }
        else { st.yaw = cam.yaw; st.pitch = bowPitchForCam(cam.pitch, C); }
      }
      if (on) {
        st.yaw -= (inp.dx || 0) * C.dragX + curve(inp.sx || 0) * C.stickX * dt + (inp.kx || 0) * C.keyX * dt + (inp.mx || 0) * C.mouse;
        st.pitch = clamp(st.pitch - (inp.dy || 0) * C.dragY - curve(inp.sy || 0) * C.stickY * dt - (inp.ky || 0) * C.keyY * dt - (inp.my || 0) * C.mouse, C.down, C.up);
      } else {
        if (st.on) {   // just lowered: the view keeps looking where the bow pointed
          cam.yaw = st.yaw; cam.pitch = clamp(C.camPitch - (st.pitch - C.level) / C.camK, C.camMin, C.camMax);
          st.keep = { yaw: st.yaw, pitch: st.pitch, cy: cam.yaw, cp: cam.pitch };
        }
        st.yaw = cam.yaw; st.pitch = C.level;
      }
      st.on = on;
      return st;
    },
  };
}

// ---------------------------------------------------------------- bomb aim (the held Bomb button is an aim stick)
// Moss 2026-12-16: aim the potion toss like the bow, with the held button as the joystick. The thumb's slide from where
// it pressed points the throw on the ground, screen up = away from the camera, and how far it slides sets the distance
// (minDist at the edge of the dead zone, maxDist at `reach` px). A pad stick or the arrow keys do the same in stick units.
// makeBombAim() keeps one hold's state: the camera yaw is fixed when the press starts (so the camera turning after the
// Waiter cannot drag the aim round), and once aimed, the aim stays aimed (back in the middle = the shortest throw).
//   const ba = makeBombAim(); each frame: const aim = ba.frame(held, camYaw, { px: { x, y } } | { stick: { x, y } }, dt)
//   -> null (not aimed yet: the throw goes at the locked spirit or winds up with time) or { yaw, dist }
export const BOMB_AIM = { dead: 14, reach: 120, stickDead: 0.2, keyRate: 1.4 };
export function bombAimDir(sx, sy, camYaw) {   // screen-space direction (x right, y up) -> world yaw
  const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
  return Math.atan2(fx * sy - fz * sx, fz * sy + fx * sx);
}
export function makeBombAim(C = BOMB_AIM) {
  const st = { held: false, base: 0, aimed: false, touch: false, yaw: 0, dist: 0, kx: 0, ky: 0 };
  return {
    st,
    frame(held, camYaw, { px = null, stick = null, keys = null } = {}, dt = 0) {
      if (!held) { st.held = false; st.aimed = st.touch = false; st.kx = st.ky = 0; return null; }
      if (!st.held) { st.held = true; st.base = camYaw; st.aimed = st.touch = false; st.kx = st.ky = 0; }
      let x = 0, y = 0, l = 0, k = 0;   // screen direction (y up) and share of the throw range
      if (keys && (keys.x || keys.y)) { st.kx = Math.max(-1, Math.min(1, st.kx + keys.x * C.keyRate * dt)); st.ky = Math.max(-1, Math.min(1, st.ky - keys.y * C.keyRate * dt)); }
      if (px && Math.hypot(px.x, px.y) > (st.touch ? 2 : C.dead)) { st.touch = true; x = px.x; y = -px.y; l = Math.hypot(x, y); k = (l - C.dead) / (C.reach - C.dead); }
      else if (stick && Math.hypot(stick.x, stick.y) > C.stickDead) { x = stick.x; y = -stick.y; l = Math.hypot(x, y); k = (l - C.stickDead) / (1 - C.stickDead); }
      else if (st.kx || st.ky) { x = st.kx; y = st.ky; l = Math.hypot(x, y); k = l; }
      if (l > 0) { st.aimed = true; st.yaw = bombAimDir(x / l, y / l, st.base); st.dist = Math.max(0, Math.min(1, k)); }
      else if (st.touch) st.dist = 0;   // the thumb back on its press point: the shortest throw, same way
      return st.aimed ? { yaw: +st.yaw.toFixed(3), dist: +st.dist.toFixed(3) } : null;
    },
  };
}

// ---------------------------------------------------------------- touch buttons on top of the stick pad (the viewer)
export function makeWaiterPad(host = document.body) {
  const pad = makePad(host);
  pad.keySpeed = 1;   // WASD runs; 1-5 still pick a slower pace
  const B = makeWaiterButtons(host), els = B.els;
  B.st.onPress = () => { pad.source = 'touch'; };
  const sticks = host.querySelectorAll('.ap-stick');
  // the idle look ring would sit under the Mace button: hide it until a thumb lands
  if (sticks[1]) sticks[1].classList.add('wp-look');
  const idleCss = document.createElement('style'); idleCss.textContent = '.ap-stick.wp-look.idle{opacity:0}'; document.head.append(idleCss);
  const st = { taps: [], latch: {} };
  host.querySelector('.ap-jump')?.addEventListener('pointerdown', () => { st.latch.jump = true; });
  // quick taps on the open screen (not a stick drag) can pick a spirit to lock
  const downs = new Map();
  const pd = e => { if (e.target.classList?.contains('ap-layer')) downs.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now() }); };
  const pu = e => { const d = downs.get(e.pointerId); downs.delete(e.pointerId); if (!d) return;
    if (performance.now() - d.t < 260 && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) st.taps.push({ x: e.clientX, y: e.clientY }); };
  addEventListener('pointerdown', pd, true); addEventListener('pointerup', pu, true);
  // keys: E mace, Shift or K roll, Q or Z lock, Tab switch target, F (hold) bow, B (hold) bomb; mouse drag aims while the bow is up
  const keys = new Set();
  const kd = e => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; const k = e.key.toLowerCase();
    if (['e', 'k', 'q', 'z', 'f', 'b', 'tab', 'shift'].includes(k)) { if (k !== 'shift') e.preventDefault(); if (!e.repeat) st.latch['key:' + k] = true; keys.add(k); pad.source = 'keys'; } };
  const ku = e => keys.delete(e.key.toLowerCase());
  addEventListener('keydown', kd); addEventListener('keyup', ku);

  const out = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, mouseLook: pad.mouseLook, jump: false, mace: false, roll: false, lock: false, bomb: false, bombP: false, bow: false, bowSide: null, cycle: 0, aim: { x: 0, y: 0 }, aimDrag: { x: 0, y: 0 }, pad, els };
  out.read = () => {
    pad.read();
    out.move = pad.move; out.look = pad.look; out.jump = pad.jump || !!st.latch.jump;
    const L = st.latch, kh = k => keys.has(k) || !!L['key:' + k], b = B.read();
    out.mace = b.mace || kh('e'); out.roll = b.roll || kh('k') || kh('shift'); out.lock = b.lock || kh('q') || kh('z');
    out.bomb = b.bomb || keys.has('b'); out.bombP = b.bombP || !!L['key:b'];
    st.latch = {};
    out.bow = b.bow || keys.has('f'); out.bowSide = b.bow ? b.bowSide : (keys.has('f') ? 'K' : null);
    out.cycle = keys.has('tab') ? 1 : 0;
    out.aimDrag.x = b.aimDX; out.aimDrag.y = b.aimDY; out.bombDrag = { x: b.bombDX, y: b.bombDY };
    const K = pad.keys; out.aim.x = (K.has('arrowright') ? 1 : 0) - (K.has('arrowleft') ? 1 : 0); out.aim.y = (K.has('arrowdown') ? 1 : 0) - (K.has('arrowup') ? 1 : 0);
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
    if (gp) {
      const b = i => !!gp.buttons[i]?.pressed;
      if (b(3)) { out.bomb = true; if (!out.gpBomb) out.bombP = true; } out.gpBomb = b(3);
      if (b(2)) out.mace = true; if (b(1)) out.roll = true; if (b(6)) out.lock = true; if (b(7)) { out.bow = true; out.bowSide = out.bowSide || 'K'; }
      if (b(5)) out.cycle = 1; else if (b(4)) out.cycle = -1;
      const dz = v => Math.abs(v) < 0.12 ? 0 : v; const rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
      if (rx || ry) { out.aim.x = rx; out.aim.y = ry; }
    }
    return out;
  };
  out.taps = () => st.taps.splice(0);
  out.setVisible = v => { pad.setVisible(v); B.setVisible(v); };
  out.dispose = () => {
    pad.dispose(); B.dispose(); idleCss.remove();
    removeEventListener('pointerdown', pd, true); removeEventListener('pointerup', pu, true); removeEventListener('keydown', kd); removeEventListener('keyup', ku);
  };
  return out;
}

// ---------------------------------------------------------------- triangle reticle (first-person archery)
export function makeReticle(host) {
  const el = document.createElement('div'); el.className = 'wp-reticle';
  el.innerHTML = '<svg viewBox="-150 -150 300 300"><g class="tri"></g><circle class="dot" r="1.6" fill="#fff"/><circle class="nock" r="14" fill="none" stroke-width="2.5" stroke-dasharray="0 100" transform="rotate(-90)"/></svg>';
  host.append(el);
  const tri = el.querySelector('.tri'), nock = el.querySelector('.nock'), dot = el.querySelector('.dot');
  // three chevrons at the corners of a triangle (apex up), pointing in; plus a faint outline between them
  const paths = []; for (let i = 0; i < 4; i++) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke-linecap', 'square'); tri.append(p); paths.push(p); }
  return {
    el,
    // r: radius in px; state: 'draw' | 'steady' | 'loose' | 'nock' | 'off'; k: nock progress 0..1 or decay 0..1
    set(vis, r, state, k = 0) {
      el.style.display = vis ? '' : 'none'; if (!vis) return;
      const col = state === 'steady' ? '#7fe0d0' : state === 'decay' ? `rgb(255,${Math.round(207 - 120 * k)},${Math.round(107 - 60 * k)})` : state === 'nock' || state === 'empty' ? '#5d6e72' : '#ffffff';
      const pts = [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * Math.PI * 2 / 3; return [Math.cos(a) * r, Math.sin(a) * r]; });
      const L = Math.max(5, Math.min(14, r * 0.45));
      for (let i = 0; i < 3; i++) {
        const [x, y] = pts[i], [x1, y1] = pts[(i + 1) % 3], [x2, y2] = pts[(i + 2) % 3];
        const d1 = Math.hypot(x1 - x, y1 - y), d2 = Math.hypot(x2 - x, y2 - y);
        paths[i].setAttribute('d', `M${x + (x1 - x) / d1 * L} ${y + (y1 - y) / d1 * L} L${x} ${y} L${x + (x2 - x) / d2 * L} ${y + (y2 - y) / d2 * L}`);
        paths[i].setAttribute('stroke', col); paths[i].setAttribute('stroke-width', state === 'steady' ? 3 : 2.2);
      }
      paths[3].setAttribute('d', `M${pts[0][0]} ${pts[0][1]} L${pts[1][0]} ${pts[1][1]} L${pts[2][0]} ${pts[2][1]} Z`); paths[3].setAttribute('stroke', col); paths[3].setAttribute('stroke-width', 1); paths[3].setAttribute('opacity', 0.25);
      dot.setAttribute('fill', col);
      nock.setAttribute('stroke', '#7fe0d0'); nock.setAttribute('stroke-dasharray', state === 'nock' ? `${(k * 88).toFixed(1)} 100` : '0 100');
    },
    dispose() { el.remove(); },
  };
}

// ---------------------------------------------------------------- practice spirits: wander, flinch when hit, brighten
function makeSpirits({ makeInkSpirit, INK_DEFAULTS, scale = 0.75 }, n = 7) {
  const root = new THREE.Group(), list = [];
  const HUES = [0xff5a4a, 0x5cc8ff, 0xffb347, 0xc49bff, 0x8be36b, 0xff6f91, 0x7f9bff];
  const WHITE = new THREE.Color(0xfff6e6);
  let seed = 11; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group(); g.scale.setScalar(scale); root.add(g);
    const color = HUES[i % HUES.length], e = makeInkSpirit({ ...INK_DEFAULTS, color, seed: 20 + i }); g.add(e.root);
    const a = i / n * Math.PI * 2 + 0.4, r = 3 + rnd() * 4;
    e.body.pos.set(Math.sin(a) * r / scale, 0, Math.cos(a) * r / scale);
    list.push({ id: 'spirit' + i, e, g, color: new THREE.Color(color), energy: 0, content: 0, flee: 0, timer: rnd() * 2, tx: e.body.pos.x, tz: e.body.pos.z, sp: 0, hop: 0, cur: new THREE.Color(color) });
  }
  const tmp = new THREE.Color();
  return {
    root, list,
    // sim targets in world units
    targets() {
      return list.map(p => { const B = p.e.body; return { id: p.id, x: B.pos.x * scale, y: B.y * scale, z: B.pos.z * scale, r: 0.27, h: 0.42 }; })
        .filter(q => Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z));
    },
    pos(id, out) { const p = list.find(q => q.id === id); if (!p) return null; const B = p.e.body; return out.set(B.pos.x * scale, (B.y + 0.42 / scale) * scale, B.pos.z * scale); },
    hit(id, power, from) {
      const p = list.find(q => q.id === id); if (!p) return;
      p.e.act('flare'); if (p.content <= 0) { p.e.act('startle'); p.flee = 0.35; p.fx = from.x; p.fz = from.z; }
      p.energy = Math.min(3, p.energy + power);
      if (p.energy >= 3 && p.content <= 0) { p.content = 6; p.hop = 0; }
    },
    tick(t, dt, cam, px, pz) {
      const k = 1 / scale;
      for (const p of list) {
        const B = p.e.body;
        p.timer -= dt; p.flee -= dt;
        // stay near the player on the endless field: anyone left far behind reappears ahead
        const wx = B.pos.x * scale, wz = B.pos.z * scale;
        if (!(Math.hypot(wx - px, wz - pz) <= 15)) { const a = rnd() * Math.PI * 2; B.pos.set((px + Math.sin(a) * 8) * k, 0, (pz + Math.cos(a) * 8) * k); p.tx = B.pos.x; p.tz = B.pos.z; }
        if (p.content > 0) {
          // energized: bright and bouncy, staying put, then it fades back to normal
          p.content -= dt; p.hop -= dt; if (p.hop <= 0) { p.e.jump(0.7); p.hop = 0.7; }
          p.e.drive(0, 0);
          if (p.content <= 0) p.energy = 0;
        } else if (p.flee > 0) {
          const dx = B.pos.x - p.fx * k, dz = B.pos.z - p.fz * k, d = Math.hypot(dx, dz) || 1; p.e.drive(dx / d * 0.7, dz / d * 0.7);   // a flinch, not a getaway
        } else {
          if (p.timer <= 0) { const a = rnd() * Math.PI * 2, r = 1.5 + rnd() * 3; p.tx = (px + Math.sin(a) * (3 + rnd() * 5)) * k; p.tz = (pz + Math.cos(a) * (3 + rnd() * 5)) * k; p.sp = rnd() < 0.35 ? 0 : 0.3 + rnd() * 0.5; p.timer = 1.5 + rnd() * 3; void r; }
          const dx = p.tx - B.pos.x, dz = p.tz - B.pos.z, d = Math.hypot(dx, dz);
          if (d > 0.2 && p.sp > 0) p.e.drive(dx / d * p.sp, dz / d * p.sp); else p.e.drive(0, 0);
        }
        // colour: from its own hue toward warm white with energy
        tmp.copy(p.color).lerp(WHITE, p.content > 0 ? 0.85 : p.energy / 3 * 0.6);
        if (!tmp.equals(p.cur)) { p.cur.copy(tmp); p.e.set({ color: tmp.getHex() }); }
        p.e.tick(t, dt, cam);
      }
    },
    dispose() { root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); },
  };
}

// ---------------------------------------------------------------- arrows and bombs in flight, white bursts on a hit
// sync(arrows, dt, bombs, drops) each frame with the sim's lists; burst(x, y, z, power, potion) on a hit; boom(x, y, z,
// splash, potion) where a bomb bursts (a ring out to the splash radius). Everything takes the colour of the brew it
// carries (potion: null = white, else a drink index; sim/waiter-kit.js); drops are the bulb squeezer's squirts.
export const ARROW_TIP = 0.44, BOMB_SIZE = 0.34;   // brew bottle sizes: the arrow tip (Moss: 2x the first 2026-12-16, bigger again 2026-12-17) and a bomb
export function makeShots() {
  const root = new THREE.Group(), arrows = new Map(), bombs = new Map(), tint = new Map();
  const colOf = i => { let c = tint.get(i ?? null); if (!c) { c = new THREE.Color(potionOf(i).color); tint.set(i ?? null, c); } return c; };
  const cap = 600, g = new THREE.BufferGeometry(), P = new Float32Array(cap * 3), C = new Float32Array(cap * 3);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(C, 3).setUsage(THREE.DynamicDrawUsage));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); lines.frustumCulled = false; root.add(lines);
  const bursts = [], shaft = 0.42, d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  let n = 0;
  let hue = null;   // the colour the next vertices are tinted (null: white)
  const v = (x, y, z, c) => { if (n >= cap) return; P[n * 3] = x; P[n * 3 + 1] = y; P[n * 3 + 2] = z; if (hue) { C[n * 3] = hue.r * c; C[n * 3 + 1] = hue.g * c; C[n * 3 + 2] = hue.b * c; } else C[n * 3] = C[n * 3 + 1] = C[n * 3 + 2] = c; n++; };
  return {
    root,
    burst(x, y, z, power = 1, potion = null) { bursts.push({ x, y, z, t: 0, k: power, seed: Math.random() * 6, potion }); },
    boom(x, y, z, splash = 1.6, potion = null) { bursts.push({ x, y, z, t: 0, k: 2.2, seed: Math.random() * 6, potion }); bursts.push({ x, y: y + 0.05, z, t: 0, k: 1, ring: splash, seed: 0, potion }); },
    sync(list, dt, bombList = [], dropList = []) {
      const seen = new Set();
      for (const a of list) {
        seen.add(a.id); let m = arrows.get(a.id);
        if (!m) { const tip = makeBottle(potionOf(a.potion).id); tip.scale.setScalar(ARROW_TIP); const grp = new THREE.Group(); grp.add(tip); root.add(grp); m = { grp, tip, dir: new THREE.Vector3(0, 0, 1), potion: a.potion ?? null }; arrows.set(a.id, m); }
        if (!a.stuck) { d.set(a.vx, a.vy, a.vz); if (d.lengthSq() > 1e-6) m.dir.copy(d.normalize()); }
        m.grp.position.set(a.x, a.y, a.z); m.tip.quaternion.setFromUnitVectors(Y, m.dir);
        m.fade = a.stuck ? Math.max(0, 1 - a.t / 2) : 1;
      }
      for (const [id, m] of arrows) if (!seen.has(id)) { root.remove(m.grp); arrows.delete(id); }
      // bombs: a big white brew bottle tumbling end over end
      const seenB = new Set();
      for (const b of bombList) {
        seenB.add(b.id); let m = bombs.get(b.id);
        if (!m) { const bt = makeBottle(potionOf(b.potion).id); bt.scale.setScalar(BOMB_SIZE); bt.position.y = -0.1; const grp = new THREE.Group(), spin = new THREE.Group(); spin.add(bt); grp.add(spin); root.add(grp); m = { grp, spin }; bombs.set(b.id, m); }
        m.grp.position.set(b.x, b.y, b.z); m.grp.rotation.y = Math.atan2(b.vx, b.vz); m.spin.rotation.x += dt * 9;
      }
      for (const [id, m] of bombs) if (!seenB.has(id)) { root.remove(m.grp); bombs.delete(id); }
      n = 0;
      // shafts: from behind the tip back along the flight
      for (const [, m] of arrows) { const p = m.grp.position, k = m.fade; v(p.x, p.y, p.z, 0.95 * k); v(p.x - m.dir.x * shaft, p.y - m.dir.y * shaft, p.z - m.dir.z * shaft, 0.6 * k); }
      // squirts: a bright head and a short tail of droplets back along the flight
      for (const q of dropList) {
        hue = colOf(q.potion); const l = Math.hypot(q.vx, q.vy, q.vz) || 1, ux = q.vx / l, uy = q.vy / l, uz = q.vz / l;
        for (let j = 0; j < 3; j++) { const a0 = j * 0.11, a1 = a0 + 0.06; v(q.x - ux * a0, q.y - uy * a0, q.z - uz * a0, 1 - j * 0.28); v(q.x - ux * a1, q.y - uy * a1, q.z - uz * a1, 0.8 - j * 0.28); }
      }
      hue = null;
      // bursts: white rays and a ring that expand and fade
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]; b.t += dt; const u = b.t / (b.ring ? 0.5 : 0.42); if (u >= 1) { bursts.splice(i, 1); continue; }
        hue = b.potion == null ? null : colOf(b.potion);
        if (b.ring) {   // a bomb's splash: a ring on the ground racing out to the splash radius
          const rr = b.ring * Math.sqrt(u), c = (1 - u) * 0.9;
          for (let j = 0; j < 28; j++) { const a0 = j / 28 * Math.PI * 2, a1 = (j + 1) / 28 * Math.PI * 2; v(b.x + Math.cos(a0) * rr, b.y, b.z + Math.sin(a0) * rr, c); v(b.x + Math.cos(a1) * rr, b.y, b.z + Math.sin(a1) * rr, c); }
          continue;
        }
        const r0 = 0.08 + u * 0.45 * b.k, r1 = r0 + 0.12 * (1 - u), c = (1 - u) * (1 - u);
        for (let j = 0; j < 10; j++) { const a = j / 10 * Math.PI * 2 + b.seed, e = Math.sin(j * 2.3 + b.seed) * 0.8;
          const dx = Math.cos(a) * Math.cos(e), dy = Math.sin(e) + 0.3, dz = Math.sin(a) * Math.cos(e);
          v(b.x + dx * r0, b.y + dy * r0, b.z + dz * r0, c); v(b.x + dx * r1, b.y + dy * r1, b.z + dz * r1, c * 0.3); }
        const rr = 0.1 + u * 0.6 * b.k;
        for (let j = 0; j < 16; j++) { const a0 = j / 16 * Math.PI * 2, a1 = (j + 1) / 16 * Math.PI * 2; v(b.x + Math.cos(a0) * rr, b.y, b.z + Math.sin(a0) * rr, c * 0.7); v(b.x + Math.cos(a1) * rr, b.y, b.z + Math.sin(a1) * rr, c * 0.7); }
      }
      hue = null;
      g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.setDrawRange(0, n);
    },
    get count() { return arrows.size; },
    dispose() { root.traverse(x => { x.geometry?.dispose(); x.material?.dispose?.(); }); },
  };
}

// ---------------------------------------------------------------- the play session
export function makeWaiterPlay({ scene, camera, host = document.body, makeWaiter, waiterOpts = {}, cfg, props = {}, spirits: spiritKit }) {
  const root = new THREE.Group(); scene.add(root);
  const field = makeField(props); root.add(field.root);
  const waiter = makeWaiter(waiterOpts, cfg); root.add(waiter.root, waiter.fairy);
  const spirits = makeSpirits(spiritKit); root.add(spirits.root);
  const shots = makeShots(); root.add(shots.root);
  const pad = makeWaiterPad(host), reticle = makeReticle(host);
  const bombAim = makeBombAim();
  const K = cfg.scale ?? 1;   // framing follows the body size
  const cam = makeChaseCam(camera, { height: 0.78 * K, dist: 2 + 3 * K, pitch: 0.42, speed: { ...SPEED_LOOKS.calm, fov: 6, dist: 0.8 } });
  cam.fov = 54;
  const hud = document.createElement('div'); hud.className = 'ap-hud'; hud.innerHTML = '<span>Stand</span><small></small><div class="bar"><i></i></div>'; host.append(hud);
  const flash = document.createElement('div'); flash.className = 'wp-flash'; host.append(flash);
  const play = { root, waiter, spirits, shots, pad, cam, cfg, timeScale: 1, acc: 0, events: [], firstPerson: true, fpK: 0, aimYaw: 0, aimPitch: 0,
    cur: newWaiter({ seed: 7 }), prev: null, view: {}, steps: 0, frames: 0, hits: 0, booms: 0, pendingLock: null, lastTargets: [], pend: { jump: false, roll: false, mace: false, lock: false, bomb: false } };
  play.prev = structuredClone(play.cur);
  const gaitName = id => (cfg.gaits.find(g => g.id === id) || {}).name || id;
  const tPos = new THREE.Vector3(), softPos = new THREE.Vector3(), lockPos = new THREE.Vector3(), eye = new THREE.Vector3(), chasePos = new THREE.Vector3(), chaseQ = new THREE.Quaternion(), fpQ = new THREE.Quaternion(), proj = new THREE.Vector3(), look = new THREE.Vector3();
  let hudAcc = 1, flashT = 0;
  const bowAim = makeBowAim({ camPitch: cam.pitch });

  // pick the spirit nearest a screen tap (within 70 px of its middle)
  const pickAt = (x, y) => {
    let best = null, bd = 70;
    for (const p of spirits.list) {
      if (!spirits.pos(p.id, proj)) continue; proj.project(camera); if (proj.z > 1) continue;
      const sx = (proj.x * 0.5 + 0.5) * innerWidth, sy = (0.5 - proj.y * 0.5) * innerHeight, d = Math.hypot(sx - x, sy - y);
      if (d < bd) { bd = d; best = p.id; }
    }
    return best;
  };

  play.input = () => {
    const P = pad, s = play.cur, inBow = s.mode === 'bow';
    // with the left Bow button held, the right-hand stick moves (left-handed archery)
    const m = P.bowSide === 'L' ? { x: P.look.x, y: -P.look.y } : P.move;
    const yaw = inBow ? play.aimYaw : cam.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
    const w = { x: fx * m.y - fz * m.x, z: fz * m.y + fx * m.x };
    const lockId = play.pendingLock; play.pendingLock = null;
    // locked and not aiming: flicking the look stick sideways switches spirits
    let cycle = P.cycle; if (!cycle && s.lock != null && !inBow && !P.bomb && P.bowSide !== 'L') cycle = P.look.x > 0.75 ? 1 : P.look.x < -0.75 ? -1 : 0;
    // a press seen in a frame that ran no sim step is kept for the next step, so no tap is lost
    const q = play.pend; play.pend = { jump: false, roll: false, mace: false, lock: false, bomb: false };
    return { x: w.x, z: w.z, jump: P.jump || q.jump, roll: P.roll || q.roll, attack: P.mace || q.mace, bow: P.bow, bomb: P.bomb, bombTap: q.bomb, lock: P.lock || q.lock, lockId, cycle, aimYaw: play.aimYaw, aimPitch: play.aimPitch,
      bombYaw: play.bombAim?.yaw ?? null, bombDist: play.bombAim?.dist ?? null };
  };

  play.frame = (dtReal, t) => {
    dtReal = Number.isFinite(dtReal) ? Math.max(0, dtReal) : 0; play.frames++;
    pad.read();
    { const q = play.pend; q.jump ||= pad.jump; q.roll ||= pad.roll; q.mace ||= pad.mace; q.lock ||= pad.lock; q.bomb ||= pad.bombP; }
    for (const tap of pad.taps()) { const id = pickAt(tap.x, tap.y); if (id) play.pendingLock = id; }
    const dt = Math.min(0.1, dtReal) * play.timeScale, s = play.cur;
    // aim: follows the camera until the bow comes up; then drags, sticks, keys and the mouse move it.
    // Raising the bow while locked on aims straight at that spirit.
    const bowNow = s.mode === 'bow' || pad.bow;
    let lockAim = null;
    if (bowNow && !bowAim.st.on && s.lock != null && spirits.pos(s.lock, tPos)) { waiter.eye(eye); const dx = tPos.x - eye.x, dy = tPos.y - eye.y, dz = tPos.z - eye.z; lockAim = { yaw: Math.atan2(dx, dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) + 0.02 * Math.hypot(dx, dz) / 6 }; }
    // the look stick also aims when it is not moving you
    const aimLook = pad.bowSide !== 'L';
    const ba0 = bowAim.frame(bowNow, cam, lockAim, { dx: pad.aimDrag.x, dy: pad.aimDrag.y, sx: aimLook ? pad.look.x : 0, sy: aimLook ? pad.look.y : 0, kx: pad.aim.x, ky: pad.aim.y, mx: pad.mouseLook.x, my: pad.mouseLook.y }, dtReal);
    if (bowNow) pad.mouseLook.x = pad.mouseLook.y = 0;
    play.aimYaw = ba0.yaw; play.aimPitch = ba0.pitch;
    // the held Bomb button is an aim stick (so are the look stick and the arrow keys while it is held)
    play.bombAim = bombAim.frame(pad.bomb && !bowNow, cam.yaw, { px: pad.bombDrag, stick: pad.bowSide === 'L' ? null : pad.look, keys: pad.aim }, dtReal);

    const targets = spirits.targets(); play.lastTargets = targets;
    play.acc += dt; let n = 0;
    while (play.acc >= AVATAR_DT && n < 12) {
      play.acc -= AVATAR_DT; n++; play.steps++;
      play.prev = { ...play.cur };
      play.events.push(...stepWaiter(play.cur, cfg, play.input(), AVATAR_DT, { targets }));
    }
    for (const e of play.events) {
      if (e.type === 'hit') { spirits.hit(e.id, e.power * (e.hits || 1), play.cur); shots.burst(e.x, e.y, e.z, e.power, e.potion); play.hits++; if (e.by === 'arrow' && play.fpK > 0.5) flashT = 0.12; }
      if (e.type === 'boom') { shots.boom(e.x, e.y, e.z, cfg.bomb?.splash, e.potion); play.booms++; }
    }
    const a = play.acc / AVATAR_DT, p = play.prev, c = play.cur, v = play.view;
    Object.assign(v, c);
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'accel']) v[k] = p[k] + (c[k] - p[k]) * a;
    v.heading = p.heading + angDiff(p.heading, c.heading) * a;
    spirits.tick(t, dt, camera, v.x, v.z);
    const softP = c.soft != null && c.lock == null ? spirits.pos(c.soft, softPos) : null, lockP = c.lock != null ? spirits.pos(c.lock, lockPos) : null;
    waiter.update(v, dt, t, camera, play.events, { soft: softP, lock: lockP });
    play.events.length = 0;
    field.update(v.x, v.z);
    shots.sync(c.arrows, dt, c.bombs || [], c.drops || []);

    // ---- camera: chase behind; framing the locked spirit; first person while the bow is up
    const camDt = Math.min(0.1, dtReal);
    const cv = { x: v.x, y: v.y, z: v.z, vx: v.vx, vz: v.vz, heading: v.heading, ground: v.ground };
    let lookIn = pad.bowSide === 'L' || c.mode === 'bow' || pad.bomb ? { x: 0, y: 0 } : pad.look;
    if (lockP) {
      const want = Math.atan2(lockP.x - v.x, lockP.z - v.z);
      // frame both: look along the line to the spirit from a little to the right, so the frame never hides it
      cam.yaw += angDiff(cam.yaw, want) * damp(5, camDt);
      cv.x += (lockP.x - v.x) * 0.3 - Math.cos(cam.yaw) * 0.55; cv.z += (lockP.z - v.z) * 0.3 + Math.sin(cam.yaw) * 0.55; cv.vx = cv.vz = 0;
      lookIn = { x: 0, y: pad.look.y };
    }
    cam.update(camDt, cv, lookIn, c.mode === 'bow' ? { x: 0, y: 0 } : pad.mouseLook, topSpeed(cfg));
    const fpWant = play.firstPerson && c.mode === 'bow' && c.lock == null ? 1 : 0;   // locked on, the bow shoots from behind
    play.fpK += (fpWant - play.fpK) * damp(fpWant ? 26 : 22, camDt);
    if (play.fpK > 0.002) {
      chasePos.copy(camera.position); chaseQ.copy(camera.quaternion);
      waiter.eye(eye);
      look.set(Math.sin(play.aimYaw) * Math.cos(play.aimPitch), Math.sin(play.aimPitch), Math.cos(play.aimYaw) * Math.cos(play.aimPitch)).add(eye);
      camera.position.copy(eye); camera.lookAt(look); fpQ.copy(camera.quaternion);
      const k = play.fpK * play.fpK * (3 - 2 * play.fpK);
      camera.position.lerpVectors(chasePos, eye, k); camera.quaternion.slerpQuaternions(chaseQ, fpQ, k);
      const fov = cam.fov + (64 - cam.fov) * k; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    }
    waiter.setFirstPerson(play.fpK > 0.55);

    // ---- reticle + HUD
    const B = c.bow, inFP = play.fpK > 0.6;
    if (inFP) {
      const H = innerHeight, f = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2), bc = cfg.bow;
      const sp = B.phase === 'draw' ? B.spread : bc.spreadMax, r = Math.max(10, Math.tan(sp) / f * H / 2);
      let state = 'draw', k = 0;
      if (B.phase === 'nock') { state = 'nock'; k = clamp(B.t / bc.nock, 0, 1); }
      else if (B.phase === 'empty') state = 'empty';
      else if (B.phase === 'draw' && B.draw >= 1) state = 'steady';
      reticle.set(true, r, state, k);
    } else reticle.set(false);
    flashT = Math.max(0, flashT - dtReal); flash.style.opacity = flashT > 0 ? 1 : 0;
    pad.els.lock.classList.toggle('on', c.lock != null); pad.els.lock.classList.toggle('ready', c.soft != null);
    pad.els.mace.classList.toggle('dim', c.mode === 'bow');
    pad.els.bomb.classList.toggle('on', c.bomb?.phase !== 'none'); pad.els.bomb.classList.toggle('dim', c.bomb?.phase === 'none' && c.brew < (cfg.bomb?.cost ?? 0));
    if ((hudAcc += dtReal) > 0.1) {
      hudAcc = 0;
      const label = c.roll > 0 ? (c.rollAir ? 'Dash' : 'Roll') : c.mode === 'bow' ? ({ nock: 'Nock', draw: B.draw >= 1 ? 'Full draw' : 'Draw', ready: 'Aim', loose: 'Loose', empty: 'No brew', idle: 'Aim' })[B.phase]
        : c.bomb?.phase === 'lift' ? 'Lift' : c.bomb?.phase === 'hold' ? (c.bomb.aimed ? 'Aim' : c.bomb.charge >= 1 ? 'Far throw' : 'Wind up') : c.swing.n >= 0 ? ['Sweep', 'Sweep', 'Slam'][c.swing.n] : !c.ground ? (c.airJumps ? 'Double jump' : c.vy > 0 ? 'Jump' : 'Falling') : gaitName(c.gait);
      hud.firstChild.textContent = label;
      hud.children[1].textContent = (c.lock != null ? 'Locked on' : c.soft != null ? 'Mind eye sees a spirit' : 'No spirit near') + ` · ${play.hits} hits` + (play.timeScale !== 1 ? ` · ${play.timeScale}x` : '');
      hud.querySelector('.bar i').style.width = (c.brew * 100).toFixed(0) + '%';
    }
  };
  play.renderFX = (renderer, rt) => rt.texture;
  play.reset = () => { play.cur = newWaiter({ seed: 7 }); play.prev = structuredClone(play.cur); cam.inited = false; };
  play.dispose = () => { scene.remove(root); pad.dispose(); reticle.dispose(); hud.remove(); flash.remove(); waiter.dispose(); spirits.dispose(); shots.dispose(); };
  play.speedForStick = m => speedForStick(cfg, m);
  Object.defineProperty(play, 'topSpeed', { get: () => topSpeed(cfg) });
  Object.defineProperty(play, 'fp', { get: () => play.fpK > 0.5 });
  return play;
}
