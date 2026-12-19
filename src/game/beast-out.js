// The Beast in the game: its Tail, Camo and Orb buttons (Moss, 2026-12-16 / 2026-12-17; the rules are in sim/beast.js
// and sim/orb.js).
// Hold Tail (the button on the left, T, or LB / LT on a controller) and the Beast roots to the spot: the look stick
// (or the move keys / left stick, when no thumb is on the look stick) swings its tail ball instead of turning the
// view, and the camera holds still. Camo (the button beside Jump, C, or Y) makes it vanish from every spirit for a few
// seconds; its ring fills back up while it recharges. Orb (the button above Camo, R, or RB / RT) sets a big white brew
// orb rolling where the view looks; its ring fills over the 10 s reload.
// Pounce (Moss, 2026-12-19; sim/pounce.js) shows beside Camo only while the Beast is camouflaged: hold it to crouch with
// a bottle of white brew in its mouth (longer = farther; slide the thumb to aim it like the Waiter's bomb, else it goes
// where the view looks), let go to leap; the bottle bursts where it lands. Keys: F, or C again while camouflaged (a
// controller's Y). Its ring shows the camouflage time left.
//
//   const bout = makeBeastOut({ send });
//   bout.input({ move, look, chase, jump }) -> the 'avatar' command's fields for this frame (main.js sends them)
//   bout.tailHeld()                         -> true while Tail is held (the camera stops following the look stick)
//   bout.sync(me, world)                    -> shows, hides and fills the buttons (every frame)
import { makeBombAim } from './waiter-play.js';
const $ = id => document.getElementById(id);

export function makeBeastOut({ send }) {
  const tailEl = $('bTail'), camoEl = $('bCamo'), orbEl = $('bOrb'), pounceEl = $('bPounce'), keys = new Set();
  const o = { tailBtn: null, active: false, chase: null, camo: false, pounceN: 0, pounceBtn: null, drag: { x: 0, y: 0 }, aim: makeBombAim() };
  // Pounce: a press counts at once (pounceN, so a quick tap is never lost between sends), held while a finger is on it;
  // the thumb's slide from where it pressed is an aim stick (makeBombAim, waiter-play.js)
  let pox = 0, poy = 0;
  pounceEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); if (!o.active) return; o.pounceBtn = e.pointerId; pox = e.clientX; poy = e.clientY; o.drag.x = o.drag.y = 0; o.pounceN++; try { pounceEl.setPointerCapture(e.pointerId); } catch {} pounceEl.classList.add('down'); });
  pounceEl.addEventListener('pointermove', e => { if (e.pointerId !== o.pounceBtn) return; o.drag.x = e.clientX - pox; o.drag.y = e.clientY - poy; });
  const pup = e => { if (e.pointerId !== o.pounceBtn) return; o.pounceBtn = null; o.drag.x = o.drag.y = 0; pounceEl.classList.remove('down'); };
  pounceEl.addEventListener('pointerup', pup); pounceEl.addEventListener('pointercancel', pup);
  // Tail: held while a finger is on it (captured, so sliding off the button doesn't let go)
  tailEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); o.tailBtn = e.pointerId; try { tailEl.setPointerCapture(e.pointerId); } catch {} tailEl.classList.add('down'); });
  const up = e => { if (e.pointerId !== o.tailBtn) return; o.tailBtn = null; tailEl.classList.remove('down'); };
  tailEl.addEventListener('pointerup', up); tailEl.addEventListener('pointercancel', up);
  const camo = () => { if (o.active) send({ type: 'camo' }); };
  camoEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); camo(); });
  // the orb rolls where the view looks (the chase camera's forward), else the way the Beast faces
  const orb = () => { if (!o.active) return; const f = o.chase?.wish({ x: 0, y: 1 }); send(f ? { type: 'orb', dx: +f.x.toFixed(3), dz: +f.z.toFixed(3) } : { type: 'orb' }); };
  orbEl.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); orb(); });
  addEventListener('keydown', e => {
    if (e.repeat || !o.active) return;
    if (e.code === 'KeyT') keys.add('tail');
    else if (e.code === 'KeyC' && o.camo) { keys.add('pounceC'); o.pounceN++; }   // camouflaged already: C (a controller's Y) pounces
    else if (e.code === 'KeyC') camo();
    else if (e.code === 'KeyF') { keys.add('pounceF'); o.pounceN++; }
    else if (e.code === 'KeyR') orb();
  });
  addEventListener('keyup', e => { if (e.code === 'KeyT') keys.delete('tail'); else if (e.code === 'KeyC') keys.delete('pounceC'); else if (e.code === 'KeyF') keys.delete('pounceF'); });
  addEventListener('blur', () => keys.clear());

  o.tailHeld = () => o.active && (o.tailBtn !== null || keys.has('tail'));
  o.pounceHeld = () => o.active && (o.pounceBtn !== null || keys.has('pounceC') || keys.has('pounceF'));
  // the pounce's fields for the 'avatar' command: held, the press count, the aim (a thumb slide on the button, else the
  // view's forward) and, once slid, the share of the range
  const pounceIn = (chase, dt) => {
    const held = o.pounceHeld(), a = o.aim.frame(held && o.pounceBtn !== null, chase.yaw, { px: o.drag }, dt);
    const f = chase.wish({ x: 0, y: 1 }), out = { pounce: held, pounceN: o.pounceN, pounceYaw: a ? a.yaw : +Math.atan2(f.x, f.z).toFixed(3) };
    if (a) out.pounceDist = a.dist;
    return out;
  };
  // move, look: sticks with x right, y down (-1..1); chase: the chase camera (its wish() turns a stick into world space)
  o.input = ({ move, look, chase, jump, dt = 0 }) => {
    o.chase = chase;
    const pn = pounceIn(chase, dt);
    if (!o.tailHeld()) { const w = chase.wish({ x: move.x, y: -move.y }); return { x: w.x, z: w.z, jump, ...pn }; }
    const lm = Math.hypot(look.x, look.y), s = lm > 0.08 ? look : move;   // a thumb on the look stick swings it; else the keys
    const w = chase.wish({ x: s.x, y: -s.y });
    return { x: 0, z: 0, jump: false, tail: true, tx: +w.x.toFixed(3), tz: +w.z.toFixed(3), ...pn };
  };
  // the buttons while you are the Beast outside: Tail always, Camo and Orb with their recharge rings
  const ring = (el, k, cls, st) => {
    if (Math.abs(k - st.k) > 0.01) { el.style.setProperty('--k', k.toFixed(3)); st.k = k; }
    if (cls !== st.cls) { el.classList.toggle('on', cls === 'on'); el.classList.toggle('wait', cls === 'wait'); st.cls = cls; }
  };
  const camoSt = { k: -1, cls: '' }, orbSt = { k: -1, cls: '', top: 0 }, pounceSt = { k: -1, cls: '' };
  o.sync = (me, world) => {
    const av = me?.mode === 'exit' && me.av?.kind === 'beast' ? me.av : null, C = world.content.avatars.beast;
    o.active = !!av;
    o.camo = !!av && av.camo > 0;
    tailEl.hidden = !av || !C.tail; camoEl.hidden = !av || !C.camo; orbEl.hidden = !av || !C.orb;
    pounceEl.hidden = !av || !C.pounce || !(o.camo || av.pounce || o.pounceBtn !== null);   // only while camouflaged (and through its own pounce)
    if (!av) { if (o.tailBtn !== null) { o.tailBtn = null; tailEl.classList.remove('down'); } if (o.pounceBtn !== null) { o.pounceBtn = null; pounceEl.classList.remove('down'); } return; }
    if (C.camo && !pounceEl.hidden) ring(pounceEl, o.camo ? av.camo / C.camo.time : 0, av.pounce ? 'on' : '', pounceSt);
    tailEl.classList.toggle('down', o.tailHeld());
    if (C.camo) ring(camoEl, av.camo > 0 ? av.camo / C.camo.time : av.camoCD > 0 ? 1 - av.camoCD / C.camo.recharge : 1, av.camo > 0 ? 'on' : av.camoCD > 0 ? 'wait' : '', camoSt);
    const cd = me.orbCD || 0; orbSt.top = cd > 0 ? Math.max(orbSt.top, cd) : 0;   // (the reload it started from: Spark shortens it)
    if (C.orb) ring(orbEl, cd > 0 ? 1 - cd / orbSt.top : 1, cd > 0 ? 'wait' : '', orbSt);
  };
  return o;
}
