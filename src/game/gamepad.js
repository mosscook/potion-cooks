// Game controllers (Moss 2026-12-16 "add gamepad support"): any controller the browser reports with the standard
// layout (Xbox, PlayStation, Switch Pro, MFi on iPad). The sticks stand in for the two touch sticks, and the buttons
// press the game's own keys (synthetic key events), so every station and avatar already knows what to do with them.
// Cards (the spirit maker, the title and end card, the evolution card) get a focus ring the d-pad moves; A presses.
//
//   const pad = makeGamepad({ context, special, onConnect });
//   each frame: const p = pad.poll(dt)  -> null (no controller), or { move: {x, y}, look: {x, y} } (x right, y down, -1..1)
//
// context() -> { phase, mode, av, glide, atExit, menu }   (menu: the open card's element, or null in play)
// special: { growth(), avatar(dir) } for the bindings that are not keys.
// The bindings themselves are plain data (padBindings) so the tests and the guide read the same table.

// the standard layout's button numbers (https://w3c.github.io/gamepad/#remapping)
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'L3', 'R3', 'Up', 'Down', 'Left', 'Right'];
const DPAD_DRINKS = { Left: 'Digit1', Up: 'Digit2', Right: 'Digit3', Down: 'Digit4' };
const DPAD_WAYMARKS = { Up: 'Digit1', Left: 'Digit2', Right: 'Digit3', Down: 'Digit4' };   // the Overseer: up a pin, left a star, right a warning, down a trail

// The Waiter follows the classic 3D adventure remake's controller roles (Moss 2026-12-16), by button position
// (Nintendo and Xbox labels swap, positions don't): the bottom face swings the weapon, the right face is the context
// action (harvest a plant or climb in at the hatch, else roll), the left and top faces are the item buttons
// (bomb, bow: hold to aim and draw, let go to loose), the left shoulder and trigger lock on (tap again to let go;
// flick the right stick to switch spirits), and the right shoulder and trigger, where the shield sits, jump (the Waiter
// carries no shield, and its double jump needs a button of its own).
export const WAITER_PAD = { A: 'KeyJ', B: 'KeyK', X: 'KeyB', Y: 'KeyF', LB: 'KeyL', LT: 'KeyL', RB: 'Space', RT: 'Space' };

// what each button does in a place: a key code (held while the button is held), or '@growth' / '@avatar-1' / '@avatar+1'
// action: 'use' when E would do something outside (a ripe plant in reach, or back at the hatch)
export function padBindings({ phase = 'play', mode = 'deck', av = null, atExit = false, action = null, glide = false } = {}) {
  if (phase !== 'play') return { A: 'Enter', Start: 'Enter' };
  const b = { Back: 'KeyQ', B: 'KeyQ', Start: '@growth' };
  if (mode === 'deck') {
    Object.assign(b, { A: 'KeyE', X: 'KeyE' });
    if (atExit) Object.assign(b, { LB: '@avatar-1', RB: '@avatar+1' });
    return b;
  }
  if (mode === 'exit' && av === 'waiter') return Object.assign(b, WAITER_PAD, DPAD_DRINKS, action === 'use' ? { B: 'KeyE' } : {});   // the D-pad picks the brew it carries (game/waiter-kit.js)
  // the UFO: clicking the left stick (L3) morphs; as the UFO the face buttons drop towers and LT a sleepy brew (sleepy-drop.js), as the glider A / RT climb and X / RB dive (overseer-out.js); the D-pad lays waymarks (sim/waymarks.js)
  if (mode === 'exit' && av === 'overseer') return Object.assign(b, { L3: 'KeyU' }, glide ? { A: 'Space', RT: 'Space', X: 'ShiftLeft', RB: 'ShiftLeft' } : { X: 'KeyZ', Y: 'KeyX', A: 'KeyR', RT: 'KeyG', RB: 'KeyC', LB: 'KeyV', LT: 'KeyF' }, DPAD_WAYMARKS);
  if (mode === 'exit') return Object.assign(b, { A: 'Space', X: 'KeyE', Y: 'KeyC', LB: 'KeyT', LT: 'KeyT', RB: 'KeyR', RT: 'KeyF' });   // the Beast: Y camouflage (camouflaged, Y held pounces too), LB / LT (hold) tail swing, RB rolling orb, RT (hold) pounce (beast-out.js)
  Object.assign(b, DPAD_DRINKS, { A: 'Space' });
  if (mode === 'launch') b.RT = 'Space';
  if (mode === 'bar') b.Y = 'KeyB';   // the Bar: between its window and its cauldron (game/bar-ui.js)
  if (mode === 'map') b.Y = 'KeyB';   // the Map's bag of lenses (game/map-bag.js)
  return b;
}

// the guide's table: button -> what it does, per place
export const PAD_GUIDE = [
  ['Left stick', 'Walk, drive, run; pan the map'], ['Right stick', 'Look, aim the launcher'],
  ['A', 'Enter a station, jump, fire, stir or pour'], ['B', 'Leave (the Waiter: harvest or roll)'], ['X', 'Enter, harvest'],
  ['D-pad', 'Drinks 1 to 4, white brew, bots'], ['Y', 'Bar: to the cauldron and back; Map: the bag of lenses'], ['LB / RB', 'On the Exit pad: pick the avatar'],
  ['Start', 'The evolution card'], ['Back', 'Leave'],
  ['Beast', 'A jump, X harvest, Y camouflage, RT (hold) pounce: let go to leap (camouflaged, Y again does it too), RB rolling orb, LB / LT (hold) tail swing: the right stick swings it'],
  ['Waiter', 'A mace, B harvest or roll (climbs in at the hatch), Y (hold) bow, X (hold) bomb, the right stick aims it, LB / LT lock on (flick the right stick for the next spirit), RB / RT jump, the D-pad picks the brew (left Ember, up Dew, right Moss, down White)'],
  ['UFO', 'L3 (click the left stick) morphs into the glider and back. As the UFO: X sprinkler, Y snare, A lure, RT glowcap, RB pour, LB salvage, LT sleepy brew drop. As the glider: A / RT climb, X / RB dive, the right stick looks all round (tip it up and fly on to climb). The D-pad lays waymarks (up a pin for the steerer, left a star, right a warning, down a trail on and off)'],
  ['Cards', 'D-pad or left stick moves, A presses, B closes, Start plays'],
];

// spatial pick for card navigation: from rect `from`, the nearest rect in direction (dx, dy); -1 when none
export function pickToward(from, rects, dx, dy) {
  const fx = from.x + from.w / 2, fy = from.y + from.h / 2;
  let best = -1, bs = Infinity;
  rects.forEach((r, i) => {
    const vx = r.x + r.w / 2 - fx, vy = r.y + r.h / 2 - fy, along = vx * dx + vy * dy, across = Math.abs(vx * dy - vy * dx);
    if (along <= 4 || across > along) return;   // only buttons that way, not far off to the side
    const s = along + across * 2;
    if (s < bs) { bs = s; best = i; }
  });
  return best;
}

const deadzone = (x, y, dz = 0.16) => {   // radial, rescaled so the stick still reaches 1
  const l = Math.hypot(x, y); if (l < dz) return { x: 0, y: 0 };
  const k = Math.min(1, (l - dz) / (1 - dz)) / l; return { x: x * k, y: y * k };
};
const CSS = `body[data-input=pad] #knobBase,body[data-input=pad] #swRing{opacity:0}
.padfocus{outline:3px solid #ffcf6b!important;outline-offset:3px;box-shadow:0 0 18px rgba(255,207,107,.55)!important}`;
const FOCUSABLE = 'button,a[href],[role=button],input[type=range]';

export function makeGamepad({ context, special = {}, onConnect = null, nav = globalThis.navigator, win = globalThis.window } = {}) {
  const doc = win?.document;
  if (doc && !doc.getElementById('gp-css')) { const st = doc.createElement('style'); st.id = 'gp-css'; st.textContent = CSS; doc.head.append(st); }
  const held = new Map();   // button -> the key code it pressed (released as the same key, whatever changed meanwhile)
  let prev = [], live = false, focus = null, menuWas = null, rep = { dir: '', t: 0 };
  const key = (type, code) => win.dispatchEvent(new win.KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code.replace(/^Key|^Digit/, ''), bubbles: true, cancelable: true }));
  const releaseAll = () => { for (const code of held.values()) if (code[0] !== '@') key('keyup', code); held.clear(); };
  const usePad = () => { if (doc && doc.body.dataset.input !== 'pad') doc.body.dataset.input = 'pad'; };
  if (win) {
    // a touch or a real key hands the screen back to the touch sticks
    win.addEventListener('pointerdown', e => { if (e.isTrusted && doc.body.dataset.input === 'pad') delete doc.body.dataset.input; }, true);
    win.addEventListener('keydown', e => { if (e.isTrusted && doc.body.dataset.input === 'pad') delete doc.body.dataset.input; }, true);
    win.addEventListener('gamepadconnected', e => onConnect?.(e.gamepad));
    win.addEventListener('blur', releaseAll);
  }
  const current = () => {
    const all = nav?.getGamepads ? [...nav.getGamepads()].filter(g => g && g.connected) : [];
    return all.find(g => g.mapping === 'standard') || all[0] || null;
  };

  // ---------------------------------------------------------------- cards: a focus ring the d-pad moves
  const targets = root => [...root.querySelectorAll(FOCUSABLE)].filter(el => { if (el.disabled || el.closest('[hidden]')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < win.innerHeight; });
  const setFocus = el => { focus?.classList.remove('padfocus'); focus = el; if (el) { el.classList.add('padfocus'); el.focus?.({ preventScroll: true }); } };
  function menuMove(root, dx, dy) {
    const list = targets(root); if (!list.length) return;
    if (!focus || !list.includes(focus)) { setFocus(list[0]); return; }
    const box = el => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    const i = pickToward(box(focus), list.map(box), dx, dy); if (i >= 0) setFocus(list[i]);
  }
  // the card's main button gets the ring first: Play / Done in the spirit maker, Start on the title card
  const primary = root => root.querySelector('[data-a="close"], .go, #bStart, #bAgain') || targets(root)[0] || null;
  function menuStep(dt, root, gp, down) {
    if (root !== menuWas) { setFocus(null); menuWas = root; }
    if (focus && !root.contains(focus)) setFocus(null);
    const fresh = !focus;   // the press that shows the ring only shows it (A then presses what it is on)
    if (fresh && doc.body.dataset.input === 'pad') setFocus(primary(root));
    const s = deadzone(gp.axes[0] || 0, gp.axes[1] || 0, 0.5), btn = n => !!gp.buttons[BUTTONS.indexOf(n)]?.pressed;
    const dir = btn('Left') || s.x < -0.5 ? 'L' : btn('Right') || s.x > 0.5 ? 'R' : btn('Up') || s.y < -0.5 ? 'U' : btn('Down') || s.y > 0.5 ? 'D' : '';
    if (dir && !fresh && (dir !== rep.dir || (rep.t -= dt) <= 0)) {
      rep.t = dir !== rep.dir ? 0.4 : 0.16;
      const [dx, dy] = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] }[dir];
      const r = focus?.type === 'range' && dx ? focus : null;   // left / right on a slider slides it
      if (r) { r.value = +r.value + dx * (+r.step || 1) * Math.max(1, Math.round((r.max - r.min) / (+r.step || 1) / 20)); r.dispatchEvent(new win.Event('input', { bubbles: true })); }
      else menuMove(root, dx, dy);
    }
    rep.dir = dir;
    if (down.has('A') && !fresh && focus && root.contains(focus)) focus.click();
    const close = root.querySelector('#bEvoClose, [data-close]');
    if (down.has('Start')) (close || primary(root))?.click();
    if (down.has('B')) close?.click();
  }

  return {
    get live() { return live; },
    poll(dt = 1 / 60) {
      const gp = current();
      if (!gp) { if (live) { live = false; releaseAll(); prev = []; return { move: { x: 0, y: 0 }, look: { x: 0, y: 0 } }; } return null; }
      live = true;
      const now = BUTTONS.map((_, i) => !!(gp.buttons[i]?.pressed || gp.buttons[i]?.value > 0.5));
      const down = new Set(), up = new Set();
      BUTTONS.forEach((n, i) => { if (now[i] && !prev[i]) down.add(n); if (!now[i] && prev[i]) up.add(n); });
      prev = now;
      const move = deadzone(gp.axes[0] || 0, gp.axes[1] || 0), look = deadzone(gp.axes[2] || 0, gp.axes[3] || 0);
      if (down.size || move.x || move.y || look.x || look.y) usePad();
      const ctx = context();
      if (ctx.menu) { releaseAll(); menuStep(dt, ctx.menu, gp, down); return { move: { x: 0, y: 0 }, look: { x: 0, y: 0 } }; }
      if (menuWas) { setFocus(null); menuWas = null; }
      for (const n of up) { const code = held.get(n); held.delete(n); if (code && code[0] !== '@') key('keyup', code); }
      const map = padBindings(ctx);
      for (const n of down) {
        const code = map[n]; if (!code) continue;
        held.set(n, code);
        if (code === '@growth') special.growth?.();
        else if (code.startsWith('@avatar')) special.avatar?.(code.endsWith('-1') ? -1 : 1);
        else key('keydown', code);
      }
      return { move, look };
    },
  };
}
