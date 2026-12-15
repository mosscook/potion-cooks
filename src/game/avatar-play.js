// Play an avatar in third person: touch sticks (move on the left, look + jump on the right), keyboard and
// gamepad, a chase camera, an endless test field, and the fixed-step avatar sim with interpolated drawing.
// Used by the asset viewer's Beast page; the game can reuse the pad and camera later.
//
//   const play = makeAvatarPlay({ scene, camera, host, makeBeast, beastOpts, cfg, props: { makeRock, makeMushroom } });
//   each frame: play.frame(dt, t)   ·   play.dispose() when leaving
import * as THREE from 'three';
import { newAvatar, stepAvatar, speedForStick, topSpeed, AVATAR_DT } from '../sim/avatar.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// ---------------------------------------------------------------- pad: touch sticks, keys, gamepad
const CSS = `
.ap-layer{position:fixed;inset:0;z-index:5;touch-action:none;-webkit-user-select:none;user-select:none}
.ap-stick{position:fixed;width:132px;height:132px;margin:-66px 0 0 -66px;border:2px solid rgba(233,243,241,.28);border-radius:50%;pointer-events:none;transition:opacity .2s}
.ap-stick i{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(233,243,241,.16);border:2px solid rgba(233,243,241,.6)}
.ap-stick.idle{opacity:.35}.ap-stick.idle i{background:none}
.ap-stick b{position:absolute;left:0;right:0;top:-26px;text-align:center;font:600 13px/1 "Pixelify Sans",system-ui,sans-serif;color:rgba(233,243,241,.6)}
.ap-jump{position:fixed;width:104px;height:104px;border-radius:50%;border:3px solid rgba(255,207,107,.7);background:rgba(255,207,107,.08);color:#ffcf6b;
  font:600 20px/1 "Pixelify Sans",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;z-index:6;touch-action:none}
.ap-jump.down{background:rgba(255,207,107,.3);transform:scale(.94)}
.ap-hud{position:fixed;left:50%;top:calc(12px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:7;pointer-events:none;text-align:center;
  font:600 22px/1.1 "Pixelify Sans",system-ui,sans-serif;color:#ffcf6b;background:rgba(6,10,12,.7);border:2px solid #2b3a40;border-radius:14px;padding:6px 16px 8px;min-width:190px}
.ap-hud small{display:block;font:13px/1.2 system-ui,sans-serif;color:#8ea3a6;margin-top:3px}
.ap-hud .bar{height:6px;border-radius:3px;background:#1b262c;margin-top:5px;overflow:hidden}.ap-hud .bar i{display:block;height:100%;background:#7fe0d0;width:0}
`;
export function makePad(host = document.body) {
  if (!document.getElementById('ap-css')) { const st = document.createElement('style'); st.id = 'ap-css'; st.textContent = CSS; document.head.append(st); }
  const layer = document.createElement('div'); layer.className = 'ap-layer';
  const mk = (lbl) => { const d = document.createElement('div'); d.className = 'ap-stick idle'; d.innerHTML = `<b>${lbl}</b><i></i>`; host.append(d); return d; };
  const moveEl = mk('Move'), lookEl = mk('Look');
  const jumpEl = document.createElement('div'); jumpEl.className = 'ap-jump'; jumpEl.textContent = 'Jump'; jumpEl.setAttribute('role', 'button'); jumpEl.setAttribute('aria-label', 'Jump');
  host.append(layer, jumpEl);
  const R = 58;   // stick throw in CSS pixels
  const sticks = { move: { el: moveEl, id: null, ox: 0, oy: 0, x: 0, y: 0 }, look: { el: lookEl, id: null, ox: 0, oy: 0, x: 0, y: 0 } };
  const pad = { move: { x: 0, y: 0 }, look: { x: 0, y: 0 }, mouseLook: { x: 0, y: 0 }, jump: false, keys: new Set(), keySpeed: 0.64, source: 'touch' };
  let jumpId = null, mouseId = null, mx = 0, my = 0;
  const home = () => {
    const W = innerWidth, H = innerHeight;
    if (sticks.move.id === null) place(sticks.move, 120, H - 130);
    if (sticks.look.id === null) place(sticks.look, W - 270, H - 130);
    jumpEl.style.left = (W - 140) + 'px'; jumpEl.style.top = (H - 182) + 'px';
  };
  const place = (s, x, y) => { s.ox = x; s.oy = y; s.el.style.left = x + 'px'; s.el.style.top = y + 'px'; s.el.firstElementChild.nextElementSibling.style.transform = ''; };
  const knob = s => { s.el.lastElementChild.style.transform = `translate(${s.x * R}px,${s.y * R}px)`; };
  home(); addEventListener('resize', home);
  layer.addEventListener('pointerdown', e => {
    e.preventDefault(); layer.setPointerCapture(e.pointerId); pad.source = 'touch';
    if (e.pointerType === 'mouse' && e.clientX > innerWidth / 2) { mouseId = e.pointerId; mx = e.clientX; my = e.clientY; return; }
    const s = e.clientX < innerWidth / 2 ? sticks.move : sticks.look;
    if (s.id !== null) return;
    s.id = e.pointerId; place(s, e.clientX, e.clientY); s.x = s.y = 0; s.el.classList.remove('idle'); knob(s);
  });
  layer.addEventListener('pointermove', e => {
    if (e.pointerId === mouseId) { pad.mouseLook.x += e.clientX - mx; pad.mouseLook.y += e.clientY - my; mx = e.clientX; my = e.clientY; return; }
    for (const s of Object.values(sticks)) if (s.id === e.pointerId) {
      let dx = (e.clientX - s.ox) / R, dy = (e.clientY - s.oy) / R; const l = Math.hypot(dx, dy);
      // the base follows a thumb that slides past the edge, so the stick never runs out
      if (l > 1) { place(s, s.ox + (dx - dx / l) * R, s.oy + (dy - dy / l) * R); dx /= l; dy /= l; }
      s.x = dx; s.y = dy; knob(s);
    }
  });
  const up = e => {
    if (e.pointerId === mouseId) mouseId = null;
    for (const s of Object.values(sticks)) if (s.id === e.pointerId) { s.id = null; s.x = s.y = 0; s.el.classList.add('idle'); knob(s); home(); }
  };
  layer.addEventListener('pointerup', up); layer.addEventListener('pointercancel', up);
  jumpEl.addEventListener('pointerdown', e => { e.preventDefault(); jumpEl.setPointerCapture(e.pointerId); jumpId = e.pointerId; jumpEl.classList.add('down'); pad.source = 'touch'; });
  const jup = e => { if (e.pointerId === jumpId) { jumpId = null; jumpEl.classList.remove('down'); } };
  jumpEl.addEventListener('pointerup', jup); jumpEl.addEventListener('pointercancel', jup);
  // keys: WASD move (1-5 set the cruising gait, Shift gallops, C stalks), arrows look, Space jumps
  const kd = e => { if (e.target.tagName === 'INPUT' && e.target.type !== 'range') return; const k = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', ' ', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'shift', 'c'].includes(k)) { e.preventDefault(); pad.keys.add(k); pad.source = 'keys'; }
    const n = '12345'.indexOf(k); if (n >= 0) pad.keySpeed = [0.2, 0.42, 0.64, 0.83, 1][n]; };
  const ku = e => pad.keys.delete(e.key.toLowerCase());
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', () => pad.keys.clear());

  pad.read = () => {
    const K = pad.keys, kx = (K.has('d') ? 1 : 0) - (K.has('a') ? 1 : 0), ky = (K.has('w') ? 1 : 0) - (K.has('s') ? 1 : 0);
    let m = { x: sticks.move.x, y: -sticks.move.y }, l = { x: sticks.look.x, y: sticks.look.y }, jump = jumpId !== null;
    if (kx || ky) { const s = K.has('shift') ? 1 : K.has('c') ? 0.2 : pad.keySpeed, n = Math.hypot(kx, ky); m = { x: kx / n * s, y: ky / n * s }; }
    const lx = (K.has('arrowright') ? 1 : 0) - (K.has('arrowleft') ? 1 : 0), ly = (K.has('arrowdown') ? 1 : 0) - (K.has('arrowup') ? 1 : 0);
    if (lx || ly) l = { x: lx * 0.7, y: ly * 0.7 };
    if (K.has(' ')) jump = true;
    // first connected gamepad: left stick moves, right stick looks, A / cross jumps
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null;
    if (gp) {
      const dz = v => Math.abs(v) < 0.12 ? 0 : v;
      const gx = dz(gp.axes[0] || 0), gy = dz(gp.axes[1] || 0), rx = dz(gp.axes[2] || 0), ry = dz(gp.axes[3] || 0);
      if (gx || gy) { m = { x: gx, y: -gy }; pad.source = 'gamepad'; }
      if (rx || ry) l = { x: rx, y: ry };
      if (gp.buttons[0]?.pressed) jump = true;
    }
    pad.move = m; pad.look = l; pad.jump = jump;
    return pad;
  };
  pad.setVisible = v => { for (const el of [layer, moveEl, lookEl, jumpEl]) el.hidden = !v; };
  pad.dispose = () => { removeEventListener('resize', home); removeEventListener('keydown', kd); removeEventListener('keyup', ku); for (const el of [layer, moveEl, lookEl, jumpEl]) el.remove(); };
  return pad;
}

// ---------------------------------------------------------------- chase camera (Roblox-style third person)
// The look stick turns it (rate control); with follow on it drifts back behind a running avatar.
export function makeChaseCam(camera, { dist = 4.4, pitch = 0.32, height = 1 } = {}) {
  const c = { yaw: 0, pitch, dist, follow: true, idle: 0, focus: new THREE.Vector3(), fov: 52, inited: false, height };
  c.update = (dt, v, look, mouse, maxSpeed) => {
    const h = c.height, sp = Math.hypot(v.vx, v.vz), sp01 = clamp(sp / maxSpeed, 0, 1);
    const curve = x => Math.sign(x) * Math.abs(x) ** 1.6;
    const lx = curve(look.x), ly = curve(look.y);
    c.yaw -= lx * 3.2 * dt + mouse.x * 0.006; c.pitch = clamp(c.pitch + ly * 1.8 * dt + mouse.y * 0.004, -0.15, 1.25);
    mouse.x = mouse.y = 0;
    c.idle = (Math.abs(lx) + Math.abs(ly) > 0.02) ? 0 : c.idle + dt;
    if (c.follow && c.idle > 0.8 && sp > 2) c.yaw += angDiff(c.yaw, v.heading) * dt * 1.4 * sp01;
    const tx = v.x + v.vx * 0.12, ty = v.y + h * 1.05, tz = v.z + v.vz * 0.12;
    if (!c.inited) { c.focus.set(tx, ty, tz); c.yaw = v.heading; c.inited = true; }
    const kh = damp(14, dt), kv = damp(v.ground ? 10 : 5, dt);
    c.focus.x += (tx - c.focus.x) * kh; c.focus.z += (tz - c.focus.z) * kh; c.focus.y += (ty - c.focus.y) * kv;
    const d = (c.dist + sp01 * 1.4) * h, cp = Math.cos(c.pitch);
    camera.position.set(c.focus.x - Math.sin(c.yaw) * cp * d, c.focus.y + Math.sin(c.pitch) * d, c.focus.z - Math.cos(c.yaw) * cp * d);
    camera.position.y = Math.max(0.25 * h, camera.position.y);
    camera.lookAt(c.focus);
    const fov = c.fov + sp01 * 10; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * damp(4, dt); camera.updateProjectionMatrix(); }
  };
  // move stick (x right, y up) -> world wish direction relative to the camera
  c.wish = m => { const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); return { x: fx * m.y - fz * m.x, z: fz * m.y + fx * m.x }; };
  return c;
}

// ---------------------------------------------------------------- endless test field: a grid and props that wrap around
export function makeField({ makeRock, makeMushroom } = {}, { tile = 64, seed = 3 } = {}) {
  const root = new THREE.Group(), G = 2, N = 40;
  const pts = [], cols = [], a = new THREE.Color(0x1c2c34), b = new THREE.Color(0x30505c);
  for (let i = -N; i <= N; i++) {
    const c = i % 5 ? a : b;
    pts.push(i * G, 0, -N * G, i * G, 0, N * G, -N * G, 0, i * G, N * G, 0, i * G);
    for (let k = 0; k < 4; k++) cols.push(c.r, c.g, c.b);
  }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); gg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const grid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ vertexColors: true })); root.add(grid);
  let s = seed * 9301 + 7; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  const props = [];
  const CAPS = [0x6fa8ff, 0xff9f6b, 0x8be36b, 0xc49bff];
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - 0.5) * tile, z = (rnd() - 0.5) * tile; if (Math.hypot(x, z) < 4) continue;
    let g;
    if (rnd() < 0.62 && makeRock) { const r = 0.25 + rnd() ** 2 * 1.1; g = makeRock(r, rnd() * 100); g.position.y = r * 0.15; g.userData.y = r * 0.15; }
    else if (makeMushroom) { g = makeMushroom(0.25 + rnd() * 0.45, CAPS[Math.floor(rnd() * CAPS.length)], false); g.userData.y = 0; }
    if (!g) continue;
    g.userData.bx = x; g.userData.bz = z; g.rotation.y = rnd() * 6; root.add(g); props.push(g);
  }
  return { root, update(cx, cz) {
    grid.position.set(Math.round(cx / (G * 5)) * G * 5, 0, Math.round(cz / (G * 5)) * G * 5);
    for (const p of props) { const u = p.userData; p.position.x = u.bx + Math.round((cx - u.bx) / tile) * tile; p.position.z = u.bz + Math.round((cz - u.bz) / tile) * tile; }
  } };
}

// ---------------------------------------------------------------- the play session
const DEMO = { stalk: 0.2, walk: 0.42, trot: 0.64, lope: 0.83, gallop: 1 };
export function makeAvatarPlay({ scene, camera, host = document.body, makeBeast, beastOpts = {}, cfg, props = {} }) {
  const root = new THREE.Group(); scene.add(root);
  const field = makeField(props); root.add(field.root);
  const beast = makeBeast(beastOpts, cfg); root.add(beast.root);
  const pad = makePad(host), cam = makeChaseCam(camera, { height: beast.opts.height });
  const hud = document.createElement('div'); hud.className = 'ap-hud'; hud.innerHTML = '<span>Stand</span><small></small><div class="bar"><i></i></div>'; host.append(hud);
  const play = { root, beast, pad, cam, cfg, timeScale: 1, demo: null, wander: null, acc: 0, events: [],
    cur: newAvatar('beast'), prev: null, view: {}, steps: 0 };
  play.prev = structuredClone(play.cur);
  const gaitName = id => (cfg.gaits.find(g => g.id === id) || {}).name || id;
  let hudAcc = 1;
  play.input = () => {
    if (play.demo) {
      // demo: wander at the chosen gait. The path bends by a few overlapping waves over the distance travelled, so
      // the beast meanders in long curves with the odd tighter turn at any gait (the field is endless)
      const s = play.cur, m = DEMO[play.demo], w = play.wander ??= { d: 0, dir: s.heading };
      const step = speedForStick(cfg, m) * AVATAR_DT, h = beast.opts.height;
      w.d += step / h;
      w.dir += step / h * (0.12 * Math.sin(w.d * 0.13) + 0.16 * Math.sin(w.d * 0.37 + 2) + 0.1 * Math.sin(w.d * 0.9 + 4));
      return { x: Math.sin(w.dir) * m, z: Math.cos(w.dir) * m, jump: pad.jump };
    }
    const w = cam.wish(pad.move); return { x: w.x, z: w.z, jump: pad.jump };
  };
  play.frame = (dtReal, t) => {
    pad.read();
    const dt = Math.min(0.1, dtReal) * play.timeScale;
    play.acc += dt; let n = 0;
    while (play.acc >= AVATAR_DT && n < 12) {
      play.acc -= AVATAR_DT; n++; play.steps++;
      Object.assign(play.prev, play.cur);
      play.events.push(...stepAvatar(play.cur, cfg, play.input(), AVATAR_DT));
    }
    // draw between the last two steps so motion is smooth at any frame rate
    const a = play.acc / AVATAR_DT, p = play.prev, c = play.cur, v = play.view;
    for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'yawRate', 'accel']) v[k] = p[k] + (c[k] - p[k]) * a;
    v.heading = p.heading + angDiff(p.heading, c.heading) * a; v.ground = c.ground; v.gait = c.gait;
    beast.update(v, dt, t, camera, play.events); play.events.length = 0;
    field.update(v.x, v.z);
    cam.height = beast.opts.height;
    cam.update(Math.min(0.1, dtReal), v, pad.look, pad.mouseLook, topSpeed(cfg));
    if ((hudAcc += dtReal) > 0.1) {
      hudAcc = 0;
      hud.firstChild.textContent = c.ground ? gaitName(c.gait) : (c.vy > 0 ? 'Leap' : 'Falling');
      const m = Math.hypot(pad.move.x, pad.move.y);
      hud.children[1].textContent = `${c.speed.toFixed(2)} u/s · stick ${Math.round(Math.min(1, m) * 100)}%` + (play.demo ? ' · demo' : '') + (play.timeScale !== 1 ? ` · ${play.timeScale}x` : '');
      hud.querySelector('.bar i').style.width = (c.speed / topSpeed(cfg) * 100).toFixed(0) + '%';
    }
  };
  play.reset = () => { play.cur = newAvatar('beast'); play.prev = structuredClone(play.cur); cam.inited = false; };
  play.dispose = () => { scene.remove(root); pad.dispose(); hud.remove(); beast.dispose(); };
  play.speedForStick = m => speedForStick(cfg, m);
  Object.defineProperty(play, 'topSpeed', { get: () => topSpeed(cfg) });
  return play;
}
