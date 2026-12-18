// The Beast in the game: its Tail, Camo and Orb buttons (Moss, 2026-12-16 / 2026-12-17; the rules are in sim/beast.js
// and sim/orb.js).
// Hold Tail (the button on the left, T, or LB / LT on a controller) and the Beast roots to the spot: the look stick
// (or the move keys / left stick, when no thumb is on the look stick) swings its tail ball instead of turning the
// view, and the camera holds still. Camo (the button beside Jump, C, or Y) makes it vanish from every spirit for a few
// seconds; its ring fills back up while it recharges. Orb (the button above Camo, R, or RB / RT) sets a big white brew
// orb rolling where the view looks; its ring fills over the 10 s reload.
//
//   const bout = makeBeastOut({ send });
//   bout.input({ move, look, chase, jump }) -> the 'avatar' command's fields for this frame (main.js sends them)
//   bout.tailHeld()                         -> true while Tail is held (the camera stops following the look stick)
//   bout.sync(me, world)                    -> shows, hides and fills the buttons (every frame)
const $ = id => document.getElementById(id);

export function makeBeastOut({ send }) {
  const tailEl = $('bTail'), camoEl = $('bCamo'), orbEl = $('bOrb'), keys = new Set();
  const o = { tailBtn: null, active: false, chase: null };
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
    else if (e.code === 'KeyC') camo();
    else if (e.code === 'KeyR') orb();
  });
  addEventListener('keyup', e => { if (e.code === 'KeyT') keys.delete('tail'); });
  addEventListener('blur', () => keys.clear());

  o.tailHeld = () => o.active && (o.tailBtn !== null || keys.has('tail'));
  // move, look: sticks with x right, y down (-1..1); chase: the chase camera (its wish() turns a stick into world space)
  o.input = ({ move, look, chase, jump }) => {
    o.chase = chase;
    if (!o.tailHeld()) { const w = chase.wish({ x: move.x, y: -move.y }); return { x: w.x, z: w.z, jump }; }
    const lm = Math.hypot(look.x, look.y), s = lm > 0.08 ? look : move;   // a thumb on the look stick swings it; else the keys
    const w = chase.wish({ x: s.x, y: -s.y });
    return { x: 0, z: 0, jump: false, tail: true, tx: +w.x.toFixed(3), tz: +w.z.toFixed(3) };
  };
  // the buttons while you are the Beast outside: Tail always, Camo and Orb with their recharge rings
  const ring = (el, k, cls, st) => {
    if (Math.abs(k - st.k) > 0.01) { el.style.setProperty('--k', k.toFixed(3)); st.k = k; }
    if (cls !== st.cls) { el.classList.toggle('on', cls === 'on'); el.classList.toggle('wait', cls === 'wait'); st.cls = cls; }
  };
  const camoSt = { k: -1, cls: '' }, orbSt = { k: -1, cls: '', top: 0 };
  o.sync = (me, world) => {
    const av = me?.mode === 'exit' && me.av?.kind === 'beast' ? me.av : null, C = world.content.avatars.beast;
    o.active = !!av;
    tailEl.hidden = !av || !C.tail; camoEl.hidden = !av || !C.camo; orbEl.hidden = !av || !C.orb;
    if (!av) { if (o.tailBtn !== null) { o.tailBtn = null; tailEl.classList.remove('down'); } return; }
    tailEl.classList.toggle('down', o.tailHeld());
    if (C.camo) ring(camoEl, av.camo > 0 ? av.camo / C.camo.time : av.camoCD > 0 ? 1 - av.camoCD / C.camo.recharge : 1, av.camo > 0 ? 'on' : av.camoCD > 0 ? 'wait' : '', camoSt);
    const cd = me.orbCD || 0; orbSt.top = cd > 0 ? Math.max(orbSt.top, cd) : 0;   // (the reload it started from: Spark shortens it)
    if (C.orb) ring(orbEl, cd > 0 ? 1 - cd / orbSt.top : 1, cd > 0 ? 'wait' : '', orbSt);
  };
  return o;
}
