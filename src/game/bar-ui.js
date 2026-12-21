// The Bar's screens and its bar out in the world (rules in sim/bar.js). Only reads the state and sends commands.
// Moss 2026-12-20 ("brewing change batch"): the Bar has two spots, the window and the cauldron just right of it, and a
// button to step between them without leaving; at the window most of the view is an open window onto the patrons and
// the forest, over a long counter where the bottle slides; the pantry is a shelf across the top; your own spirit works
// the counter; the patron who's up is plain to see.
//
//   the window    your spirit behind the counter, the counter running out under a wide window to the bar where the
//                 patrons stand, a few cozy things on it. The view is fixed: the move stick (or WASD) only leans you
//                 left, right, in or back to peer round the sides (main.js barCamera, BAR_CAM.peek)
//   the cauldron  the brew nook, full view (nook-view.js), with the window's view in the corner
//   the pantry    a shelf across the top of the window view: each ingredient's ripe part (art/plants.js
//                 makePantryPortion) and how many there are. Drag it sideways to see the rest; tap one to garnish
//   bubbles       over each patron in line: the drink it wants and its patience. The one who's up stands at the bar
//                 (sim/line.js), its bubble bigger, a ring of light at its feet and a mark on the bar in front of it.
//                 The order starts by itself; tap another patron before the first move of the brew game to swap.
//                 Tap the one whose order is yours to go and brew it. Boss tickets wait along the top
//   the bottle    once brewed it stands at your end of the bar, steaming with a warm garnish or frosted with a cool
//                 one: drag it and let go to flick it down the bar. A boss's special goes to the launcher (any flick).
//                 A group's round (sim/rounds.js) is a row of bottles on a tray, slid the same way: a dot under the
//                 bubble of the one who's up for each bottle it will pour
//   stars         when it lands: the stars it earned and what the patron wanted, so the tells can be learned
//
// Prep on the road (sim/prep.js): while the cafe walks, the shutters swing shut over the window and the counter is a
// prep bench. Tap a pantry item to put it in the mortar and grind it (tap the view, Space or A as each ring meets the
// mortar's rim); a prepared jar joins the row at the front of the bar and fills two garnishes. The round window where
// the shutters meet shows the road ahead in pictures: the moods of the patrons coming, who'll want warm or cool, and
// the next nest's colours (tap one to batch it at the cauldron).
//
// Rendering the outside from in here (Moss asked how best to): the window view is the outside scene from a camera
// inside the cafe, with the cafe's own model hidden and this room drawn in its place. Only what shows through the
// window costs anything: the view's far plane and fog come in close (main.js), no second outside view is drawn for
// the corner map at the window, and the room itself is a handful of batched pieces.
import * as THREE from 'three';
import { icon, bottle } from './icons.js';
import { TELL_SVG } from './tells.js';
import { clamp, queue, beetleToWorld, slideAt, garnishFits, bossWants, upNext, alongBar, barSpotOf, roadAhead, aheadWants, garnishLeft, preparedLeft, grindRing, prepGame, jarRoom, kitTickets, partyOf, bottlesOf } from '../sim/index.js';
import { wire, polyline, halo, makeBottle } from '../art/assets.js';
import { makePantryPortion } from '../art/plants.js';
import { playerSpirit, inkStep, SETTLE } from './world-view.js';

const CSS = `
#barLayer{position:fixed;inset:0;pointer-events:none;z-index:2}
#barLayer .bb{position:absolute;left:0;top:0;display:flex;align-items:center;justify-content:center;width:58px;height:58px;padding:0;border-radius:50%;
  background:rgba(4,6,8,.72);border:2px solid color-mix(in srgb,var(--c) 60%,transparent);color:var(--c);pointer-events:auto;cursor:pointer;touch-action:manipulation;
  -webkit-tap-highlight-color:transparent;will-change:transform}
#barLayer .bb .ic{width:34px;height:34px}
#barLayer .bb::before{content:"";position:absolute;inset:-6px;border-radius:50%;padding:3px;background:conic-gradient(var(--c) calc(var(--p) * 1turn),rgba(233,243,241,.12) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
#barLayer .bb.sip{border-color:#ff7a7a}
#barLayer .bb.up{width:74px;height:74px;border-width:3px;border-color:var(--c);background:rgba(4,6,8,.86);box-shadow:0 0 0 3px rgba(255,211,107,.9),0 0 26px rgba(255,211,107,.7)}
#barLayer .bb.up .ic{width:44px;height:44px}
#barLayer .bb.mine{box-shadow:0 0 0 3px var(--c),0 0 22px var(--c)}
#barLayer .bb.busy{opacity:.45}
#barLayer .bb.back{width:44px;height:44px;opacity:.8}
#barLayer .bb.back .ic{width:26px;height:26px}
#barLayer .bb .rd{position:absolute;left:50%;bottom:-17px;transform:translateX(-50%);display:flex;gap:4px}
#barLayer .bb .rd i{width:8px;height:8px;border-radius:50%;background:var(--c);box-shadow:0 0 5px var(--c)}
#barLayer .tk{position:fixed;top:calc(var(--T) + 178px);display:flex;align-items:center;gap:2px;height:56px;padding:0 12px;border-radius:28px;background:rgba(4,6,8,.78);
  border:2px dashed #ffd36b;color:#ffd36b;pointer-events:auto;cursor:pointer;touch-action:manipulation}
#barLayer .tk .ic{width:32px;height:32px}
#barLayer .tk .g{color:var(--g)}
#barLayer .tk.mine{border-style:solid;box-shadow:0 0 16px #ffb040}
#barLayer .star{position:absolute;left:0;top:0;display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 10px;border-radius:14px;background:rgba(4,6,8,.82);
  border:2px solid #ffd36b;transform:translate(-50%,-100%);animation:barStar 3.2s ease-out forwards;pointer-events:none}
#barLayer .star b{font:600 24px/1 system-ui;color:#ffd36b;letter-spacing:2px}
#barLayer .star .row{display:flex;gap:4px;align-items:center}
#barLayer .star .ic{width:26px;height:26px}
#barLayer .star .row span{display:flex;opacity:.4}#barLayer .star .row span.ok{opacity:1;filter:drop-shadow(0 0 4px currentColor)}
@keyframes barStar{0%{opacity:0;margin-top:10px}10%{opacity:1;margin-top:0}75%{opacity:1}100%{opacity:0;margin-top:-30px}}
#barBottle{position:fixed;left:0;top:0;width:86px;height:86px;margin:-43px 0 0 -43px;border-radius:50%;color:var(--c);border:3px solid var(--c);background:rgba(0,0,0,.5);
  display:flex;align-items:center;justify-content:center;touch-action:none;cursor:grab;z-index:3;animation:p 1.2s infinite}
#barBottle .ic{width:64%;height:64%}
#barBottle .g,#barTicket .g{position:absolute;right:-6px;top:-6px;width:32px;height:32px;border-radius:50%;background:#000;border:2px solid var(--g);color:var(--g);display:flex;align-items:center;justify-content:center}
#barBottle .g .ic,#barTicket .g .ic{width:80%;height:80%}
#barBottle.boss{border-style:dashed}
#barBottle.tray{border-radius:43px;gap:2px}#barBottle.tray .ic{width:26px;height:46px;flex:none}
#bSpecial{position:fixed;left:var(--L);bottom:calc(var(--B) + 296px);width:84px;height:84px;color:var(--c);border:3px dashed var(--c)}
#bSpecial .ic{width:58%;height:58%}
#bSpecial.sel{border-style:solid;box-shadow:0 0 0 3px var(--c),0 0 18px var(--c)}
#bSpecial .g{position:absolute;right:-6px;top:-6px;width:30px;height:30px;border-radius:50%;background:#000;border:2px solid var(--g);color:var(--g);display:flex;align-items:center;justify-content:center}
#bSpecial .g .ic{width:80%;height:80%}
#bSpecial .n{position:absolute;left:-4px;bottom:-4px;font:600 15px/22px system-ui;min-width:22px;border-radius:11px;background:#000;color:#ffd36b}
#bBarSpot{position:fixed;right:calc(var(--R) + 136px);bottom:calc(var(--B) + 12px);width:88px;height:88px;color:#ffb36b;border-color:#ffb36b}
#bBarSpot.brew{color:#c49bff;border-color:#c49bff}
body.atBar #drinks.pour{left:auto;right:calc(var(--R) + 240px);bottom:calc(var(--B) + 12px)}
#bBarSpot.call{animation:p 1.1s infinite;box-shadow:0 0 0 3px currentColor,0 0 22px currentColor}
#bBarSpot .ic{width:58%;height:58%}
#barTicket{position:fixed;right:calc(var(--R) + 146px);bottom:calc(var(--B) + 122px);width:68px;height:68px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  color:var(--c);background:rgba(4,6,8,.8);border:2px solid var(--c);pointer-events:none;z-index:2}
#barTicket .ic{width:60%;height:60%}
#barTicket::before{content:"";position:absolute;inset:-7px;border-radius:50%;padding:3px;background:conic-gradient(var(--c) calc(var(--p) * 1turn),rgba(233,243,241,.12) 0);
  -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask-composite:exclude}
#pantryShelf{position:fixed;left:0;top:0;pointer-events:auto;touch-action:none;z-index:2;-webkit-tap-highlight-color:transparent;cursor:grab}
#pantryShelf .pc{position:absolute;top:4px;min-width:30px;height:26px;padding:0 6px;border-radius:13px;background:rgba(4,6,8,.85);border:2px solid var(--c);color:#fff;
  font:700 16px/22px system-ui;text-align:center;transform:translateX(-50%);pointer-events:none;z-index:1}
#pantryShelf .pc.none{opacity:.35;border-color:#666}
#pantryShelf .ph{position:absolute;bottom:3px;display:flex;gap:2px;padding:1px 5px;border-radius:9px;background:rgba(4,6,8,.55);transform:translateX(-50%);pointer-events:none;opacity:.85}
#pantryShelf .ph svg{width:16px;height:16px;display:block}
#pantryShelf .sel{position:absolute;bottom:4px;width:86px;height:86px;margin-left:-43px;border-radius:18px;border:3px solid #ffd36b;box-shadow:0 0 16px #ffb040;pointer-events:none}
#pantryShelf .pj{position:absolute;bottom:26px;display:flex;align-items:center;gap:1px;height:24px;padding:0 6px 0 3px;border-radius:12px;background:#ffd36b;color:#1a1206;
  font:800 15px/24px system-ui;transform:translateX(-50%);pointer-events:none;z-index:1;box-shadow:0 0 10px rgba(255,211,107,.6)}
#pantryShelf .pj svg{width:16px;height:18px;display:block}
#pantryShelf .wt{position:absolute;bottom:2px;width:70px;height:6px;margin-left:-35px;border-radius:3px;background:#ffd36b;opacity:0;pointer-events:none;transition:opacity .4s}
#pantryShelf .wt.on{opacity:.75;animation:barWant 1.6s ease-in-out infinite}
@keyframes barWant{50%{opacity:.3}}
#roadAhead{position:fixed;left:0;top:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;border-radius:50%;pointer-events:none;z-index:2}
#roadAhead::before{content:"";position:absolute;inset:6%;border-radius:50%;pointer-events:none;opacity:.5;
  background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Cpath d='M30 100 Q46 62 49 40 M70 100 Q55 62 51 40' fill='none' stroke='%235a7a8a' stroke-width='1.4' stroke-dasharray='3 3'/%3E%3Cpath d='M14 46 l4 -9 l4 9 Z M80 44 l4 -10 l4 10 Z M24 34 l3 -7 l3 7 Z M72 32 l3 -7 l3 7 Z' fill='%23263c44'/%3E%3Ccircle cx='50' cy='38' r='1.6' fill='%23ffd36b'/%3E%3C/svg%3E") center/100% 100% no-repeat}
#roadAhead .row{display:flex;gap:14px;align-items:center;justify-content:center}
#roadAhead .t{position:relative;display:flex;width:var(--s);height:var(--s);filter:drop-shadow(0 0 6px rgba(0,0,0,.9))}
#roadAhead .t svg{width:100%;height:100%}
#roadAhead .n{position:absolute;right:-10px;bottom:-8px;min-width:26px;height:26px;padding:0 5px;border-radius:13px;background:rgba(4,6,8,.92);border:2px solid #e9f3f1;color:#fff;font:800 16px/22px system-ui;text-align:center}
#roadAhead .pod{position:relative;display:flex;align-items:center;justify-content:center;width:calc(var(--s) * 1.15);height:calc(var(--s) * 1.15);padding:0;border-radius:50%;
  border:2px dashed #c49bff;background:rgba(10,6,20,.7);color:var(--c);pointer-events:auto;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#roadAhead .pod .ic{width:70%;height:70%}
#roadAhead .pod .n{border-color:#c49bff}
#pantryShelf .edge{position:absolute;top:0;bottom:0;width:34px;pointer-events:none;display:flex;align-items:center;justify-content:center;color:#ffd36b;font:700 22px/1 system-ui}
#pantryShelf .edge.l{left:0;background:linear-gradient(90deg,rgba(10,6,4,.85),transparent)}
#pantryShelf .edge.r{right:0;background:linear-gradient(-90deg,rgba(10,6,4,.85),transparent)}
`;
const ICON_Y = { strider: 2.6, hollow: 3.4, duskwing: 1.6, drifter: 1.7 };   // as world-view.js
// the bar the bottle slides along (beetle-local: x out to the window side is negative, along = +z toward the bow)
export const BAR_AT = { out: 2.25, y: 0.8, depth: 0.62 };
// the room at the window (beetle-local): the counter runs from `inner` out to the bar's far edge; the wall with the window
// stands at `wall`, its opening from open[0] to open[1] along and up to `top`; your spirit stands on the counter at `me`
// (spirits are small: it works the bar from on top of it, by your end, where the bottle sets off)
export const BAR_ROOM = { inner: 0.35, wall: -0.9, open: [-1.8, 2.2], top: 2.75, len: 13, me: [-0.62, -1.0] };
// the view from the window spot, and how far the move stick leans it: z along the counter, yaw turned that way, lean in
// toward the window (or back), tilt with the lean
export const BAR_CAM = { at: [1.45, 2.2, 0.2], look: [-1, -0.14, 0], fov: 68, far: 95, peek: { z: 1.2, yaw: 0.22, lean: 0.6, back: 0.35, tilt: 0.1 } };
// the pantry shelf's spot on screen (CSS px from the top left): right of the HUD pills, under the top bar
export function pantryRect(W, H) { const x = Math.round(clamp(W * 0.24, 200, 290)), y = Math.round(clamp(H * 0.09, 64, 76)); return { x, y, w: W - x - 12, h: 104 }; }

// the round window where the shutters meet (beetle-local, as BAR_ROOM): its middle's height and its radius
export const ROAD_WIN = { y: 1.86, r: 0.64 };
// the mortar on the counter (prep: sim/prep.js) and where the prepared jars stand along the front of the bar
export const MORTAR = { x: -0.4, z: 0.12, r: 0.22 };
const JARS_AT = { x: -0.46, z: [0.6, 0.92, 1.24, 1.56, 1.88, 2.2] };
const JAR_SVG = '<svg viewBox="0 0 14 16"><rect x="3" y="1" width="8" height="3" rx="1" fill="#6a4a30"/><path d="M2.5 5 h9 v8.5 a1.5 1.5 0 0 1 -1.5 1.5 h-6 a1.5 1.5 0 0 1 -1.5 -1.5 Z" fill="#1a1206" opacity=".85"/></svg>';
const WOOD = 0xb07a48, WOOD_D = 0x6a4a30, WOOD_L = 0xd09a62, WALL = 0x5a4a6a, BRASS = 0xffd36b;

export function makeBarUI({ world, send, camera, outside }) {
  const { drinks: DRINKS, ingredients: ING = [], balance: BAL, looks: LOOKS } = world.content, P = BAL.bar;
  document.head.appendChild(Object.assign(document.createElement('style'), { textContent: CSS }));
  const mk = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const layer = document.body.appendChild(mk('div', { id: 'barLayer' }));
  const tok = document.body.appendChild(mk('div', { id: 'barBottle' })); tok.hidden = true;
  // at the launcher: the bosses' specials waiting there (load one, then fire it like any drink)
  const spBtn = document.body.appendChild(mk('button', { id: 'bSpecial', className: 'btn' })); spBtn.hidden = true;
  spBtn.addEventListener('click', () => send({ type: 'drink', i: P.specialAmmo }));
  // the step between the window and the cauldron (shows where it takes you)
  const spotBtn = document.body.appendChild(mk('button', { id: 'bBarSpot', className: 'btn' })); spotBtn.hidden = true;
  spotBtn.addEventListener('pointerdown', e => { e.preventDefault(); goSpot(spot() === 'brew' ? 'serve' : 'brew'); });
  // at the cauldron: the order you're brewing, its patron's patience round it
  const ticket = document.body.appendChild(mk('div', { id: 'barTicket' })); ticket.hidden = true;
  let spKey = '';
  function syncSpecial(S, me) {
    const sp = S.bar?.specials || [], show = mode === 'launch' && sp.length > 0; spBtn.hidden = !show; if (!show) return;
    const t = sp[0], key = `${t.i}/${t.ing}/${sp.length}`;
    if (key !== spKey) { spKey = key; spBtn.innerHTML = bottle(DRINKS[t.i]) + `<span class="g" style="--g:${ING[t.ing].css}">${icon(ING[t.ing].id)}</span><span class="n">${sp.length}</span>`; spBtn.style.setProperty('--c', DRINKS[t.i].css); spBtn.setAttribute('aria-label', `Load the special: ${DRINKS[t.i].name} with ${ING[t.ing].name}`); }
    spBtn.classList.toggle('sel', me.ammo === P.specialAmmo);
  }
  let mode = 'title', S0 = null, me0 = null;
  const myOrder = () => S0?.bar?.order && S0.bar.order.by === me0?.id ? S0.bar.order : null;
  // my order can still be swapped for another patron's: nothing brewed yet, the game untouched (sim/bar.js swappable)
  const swappable = S => { const o = S?.bar?.order; return !!o && o.by === me0?.id && o.q < 0 && (S.cafe.brew?.presses ?? 0) === 0; };
  // where I stand at the Bar: 'serve' (the window) or 'brew' (the cauldron), as the sim has it (sim/bar.js barSpot),
  // or as I just asked for (until the state catches up, so a tap shows at once online too)
  let want = null, wantT = 0;
  const spot = () => mode !== 'bar' ? null : want && performance.now() - wantT < 1500 ? want : (me0?.barSpot === 'brew' ? 'brew' : 'serve');
  function goSpot(s) { if (mode !== 'bar' || s === spot()) return; want = s; wantT = performance.now(); send({ type: 'barSpot', spot: s }); }
  // the garnish's nature (content/ingredients.js): warm, cool, or any
  const NATURE_GLASS = { warm: 0xffc8a0, cool: 0xb8e4ff };

  // ---------------------------------------------------------------- the bar, out in the world
  // Seen from your own place at the window: from outside, the cafe shows only its own small counter bay and awning
  // (art/cafe-beetle.js; Moss 2026-12-21: this long bar from outside was a second, bigger counter over the small one), so
  // the bar, its mark and the bottle on it are drawn only from the room (syncWorld)
  const G = new THREE.Group(); G.name = 'bar'; outside.scene.add(G);
  const L = 2 * P.slide.half + 0.8, A = BAR_AT, R = BAR_ROOM, cOut = -A.out - A.depth / 2;
  const strip = new THREE.Group(); strip.name = 'barStrip'; G.add(strip);
  const top = wire(new THREE.BoxGeometry(A.depth, 0.12, L), WOOD_L, 0x2a1a10); top.position.set(-A.out, A.y - 0.04, 0); strip.add(top);
  const front = wire(new THREE.BoxGeometry(0.1, A.y, L), WOOD_D, 0x140c08); front.position.set(cOut + 0.05, A.y / 2, 0); strip.add(front);
  for (const z of [-L / 2 + 0.2, L / 2 - 0.2]) { const leg = wire(new THREE.BoxGeometry(0.5, A.y, 0.16), WOOD_D, 0x140c08); leg.position.set(-A.out, A.y / 2, z); strip.add(leg); }
  // a brass rail along the bar's outer edge, and the brewer's end: a lip the bottle sets off from
  strip.add(polyline([[cOut + 0.02, A.y + 0.05, -L / 2], [cOut + 0.02, A.y + 0.05, L / 2]], BRASS, { o: 0.9 }));
  const lip = polyline([[-A.out - 0.28, A.y + 0.04, P.slide.start - 0.25], [-A.out + 0.28, A.y + 0.04, P.slide.start - 0.25]], BRASS, { o: 0.8 }); strip.add(lip);
  // the mark in front of the patron who's up: where the bottle has to stop
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.27, 20), new THREE.MeshBasicMaterial({ color: BRASS, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  mark.rotation.x = -Math.PI / 2; mark.renderOrder = 5; strip.add(mark);
  // the ring of light at its feet (in the world: it stands on the ground, not the bar)
  const upRing = new THREE.Group(); outside.scene.add(upRing);
  const ringM = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 28), new THREE.MeshBasicMaterial({ color: BRASS, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  ringM.rotation.x = -Math.PI / 2; upRing.add(ringM); const upGlow = halo(BRASS, 2.4, 0.35); upGlow.position.y = 0.5; upRing.add(upGlow);

  // ---------------------------------------------------------------- the room at the window (only in your own view from it)
  const room = new THREE.Group(); room.visible = false; G.add(room);
  const leaves = [];   // the shutters' two leaves: { pivot, s } (s: which way the leaf runs from its hinge, along the bar)
  { // the counter: one long slab from behind it, out under the window, to the bar
    const slab = wire(new THREE.BoxGeometry(R.inner - cOut, 0.16, R.len), WOOD, 0x2a1a10); slab.position.set((R.inner + cOut) / 2, A.y - 0.1, 0); room.add(slab);
    const lipIn = wire(new THREE.BoxGeometry(0.12, 0.12, R.len), WOOD_D, 0x140c08); lipIn.position.set(R.inner, A.y - 0.04, 0); room.add(lipIn);
    // the wall round the window: a sheet with the opening cut out (its x along -z, as the sheet turns to face in)
    const [o0, o1] = R.open, sh = new THREE.Shape(); sh.moveTo(-8, A.y - 0.2); sh.lineTo(8, A.y - 0.2); sh.lineTo(8, 6); sh.lineTo(-8, 6); sh.closePath();
    const hole = new THREE.Path(); const hz = [-o1, -o0], ty = R.top, r = 0.55;
    hole.moveTo(hz[0], A.y); hole.lineTo(hz[1], A.y); hole.lineTo(hz[1], ty - r); hole.quadraticCurveTo(hz[1], ty, hz[1] - r, ty); hole.lineTo(hz[0] + r, ty); hole.quadraticCurveTo(hz[0], ty, hz[0], ty - r); hole.closePath();
    sh.holes.push(hole);
    const wall = wire(new THREE.ShapeGeometry(sh, 6).rotateY(Math.PI / 2), WALL, WALL); wall.position.x = R.wall; room.add(wall);
    // the frame: posts, a lintel and a little shelf of a sill, warm wood
    for (const z of [o0 - 0.12, o1 + 0.12]) { const post = wire(new THREE.BoxGeometry(0.22, R.top - A.y + 0.2, 0.24), WOOD, 0x2a1a10); post.position.set(R.wall + 0.08, (R.top + A.y) / 2, z); room.add(post); }
    const lintel = wire(new THREE.BoxGeometry(0.26, 0.26, o1 - o0 + 0.7), WOOD, 0x2a1a10); lintel.position.set(R.wall + 0.09, R.top + 0.08, (o0 + o1) / 2); room.add(lintel);
    // the shutters (prep on the road, sim/prep.js): two leaves hinged on the posts. Open, they fold back against the wall
    // either side; while the cafe walks they swing shut over the window, and the round window where they meet shows the
    // road ahead (its pictures: syncRoad)
    const half = (o1 - o0) / 2, shH = R.top - A.y + 0.04;
    for (const [z, s] of [[o0, 1], [o1, -1]]) {
      const pivot = new THREE.Group(); pivot.position.set(R.wall + 0.18, A.y - 0.02, z); room.add(pivot);
      const board = wire(new THREE.BoxGeometry(0.06, shH, half - 0.01), WOOD_D, 0x140c08); board.position.set(0, shH / 2, s * half / 2); pivot.add(board);
      for (let k = 0; k < 7; k++) { const y = 0.14 + k * (shH - 0.28) / 6; pivot.add(polyline([[0.04, y, s * 0.06], [0.04, y, s * (half - 0.06)]], 0x8a6a48)); }
      pivot.add(polyline([[0.045, 0.2, s * 0.1], [0.045, shH - 0.2, s * (half - 0.15)]], 0x8a6a48));   // a brace
      // this leaf's half of the round window: night glass in a brass rim (CircleGeometry turned to face the room; its
      // half on the hinge's side of the seam)
      const a0 = s > 0 ? -Math.PI / 2 : Math.PI / 2, wy = ROAD_WIN.y - pivot.position.y;
      const glass = new THREE.Mesh(new THREE.CircleGeometry(ROAD_WIN.r, 20, a0, Math.PI).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0b1424 }));
      glass.position.set(0.04, wy, s * half); pivot.add(glass);
      const rimG = wire(new THREE.RingGeometry(ROAD_WIN.r, ROAD_WIN.r + 0.08, 20, 1, a0, Math.PI).rotateY(Math.PI / 2), BRASS, 0x403010); rimG.position.set(0.05, wy, s * half); pivot.add(rimG);
      leaves.push({ pivot, s });
    }
    // fairy lights strung along the lintel
    const n = 12; for (let k = 0; k <= n; k++) { const z = o0 + (o1 - o0) * k / n, y = R.top - 0.12 - Math.sin(k / n * Math.PI) * 0.18;
      const b = halo([0xff9f6b, 0x6fc8ff, 0x8be36b, 0xffd27a][k % 4], 0.13, 0.85); b.position.set(R.wall + 0.25, y, z); room.add(b); }
    room.add(polyline(Array.from({ length: n + 1 }, (_, k) => [R.wall + 0.25, R.top - 0.12 - Math.sin(k / n * Math.PI) * 0.18, o0 + (o1 - o0) * k / n]), 0x4a4030));
    // cozy things on the counter, toward its ends so the middle stays clear: a lantern, a potted mushroom, cups, a few
    // bottles waiting, a tip jar with pebbles, a mortar
    const at = (o, x, z, y = A.y) => { o.position.set(x, y, z); room.add(o); return o; };
    // the sill: a strip of darker wood where the counter passes under the window
    const sill = wire(new THREE.BoxGeometry(0.16, 0.05, o1 - o0 + 0.5), WOOD_D, 0x140c08); sill.position.set(R.wall, A.y + 0.01, (o0 + o1) / 2); room.add(sill);
    // left (toward the bow): a lantern, a potted mushroom, a stack of cups
    at(wire(new THREE.CylinderGeometry(0.13, 0.16, 0.06, 6), 0x4a4038, 0x0a0805), -0.35, 1.55, A.y + 0.03);
    at(wire(new THREE.OctahedronGeometry(0.13, 0).scale(1, 1.5, 1), 0xffd27a, 0x806020), -0.35, 1.55, A.y + 0.25);
    room.add(polyline([[-0.35, A.y + 0.45, 1.55], [-0.35, A.y + 0.6, 1.55]], 0x4a4030));
    const lamp = halo(0xffd27a, 0.7, 0.5); lamp.position.set(-0.35, A.y + 0.25, 1.55); room.add(lamp);
    at(wire(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 6), 0x9a6a4a, 0x0a0605), -0.3, 2.05, A.y + 0.11);
    at(wire(new THREE.SphereGeometry(0.2, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0xff9f6b, 0x200806), -0.28, 2.05, A.y + 0.32);
    room.add(polyline([[-0.3, A.y + 0.22, 2.05], [-0.29, A.y + 0.34, 2.05]], 0xd9c9a6));
    for (let k = 0; k < 3; k++) at(wire(new THREE.CylinderGeometry(0.1, 0.075, 0.13, 6), 0xfff1cc, 0x0a0805), -0.1, 1.2, A.y + 0.07 + k * 0.1);
    // right (your end): a few bottles waiting, a tip jar with pebbles (the mortar is the prep bench's: below)
    ['ember', 'dew', 'moss'].forEach((d, k) => { const b = makeBottle(d); b.scale.setScalar(0.5); b.rotation.y = k * 0.9; at(b, -0.05 - (k % 2) * 0.16, -1.3 - k * 0.2); });
    at(wire(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 7), 0xbfefff, null), -0.15, -2.15, A.y + 0.1);
    for (let k = 0; k < 4; k++) at(wire(new THREE.IcosahedronGeometry(0.035, 0), [0xffd36b, 0x9ff5e6, 0xff9f6b, 0xc49bff][k], null), -0.16 + (k % 2) * 0.04, -2.15 + (k - 1.5) * 0.03, A.y + 0.04 + (k >> 1) * 0.045);
  }
  // ---------------------------------------------------------------- the prep bench (sim/prep.js): the mortar, the rings, the jars
  const PR = BAL.prep, HOT = 0xfff6d8;
  const glowMat = (color, op) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  // a flat glowing ring lying level (a target, as the brew nook's)
  const glowRing = (r, w, color, op) => { const m = new THREE.Mesh(new THREE.RingGeometry(r - w / 2, r + w / 2, 36), glowMat(color, op)); m.rotation.x = -Math.PI / 2; m.renderOrder = 8; return m; };
  const mortar = new THREE.Group(); mortar.position.set(MORTAR.x, A.y, MORTAR.z); room.add(mortar);
  const MR = MORTAR.r, rimY = MR + 0.01;
  { const bowl = wire(new THREE.SphereGeometry(MR, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0xc4b490, 0x07060a); bowl.position.y = MR; mortar.add(bowl);
    const lipM = wire(new THREE.TorusGeometry(MR, 0.025, 3, 14), 0xd9c9a6, 0x07060a); lipM.rotation.x = Math.PI / 2; lipM.position.y = MR; mortar.add(lipM);
    const foot = wire(new THREE.CylinderGeometry(MR * 0.5, MR * 0.62, 0.06, 8), 0xa89878, 0x07060a); foot.position.y = 0.03; mortar.add(foot); }
  // the pestle, leaning in the bowl: it plunges as you grind
  const pestle = new THREE.Group(); pestle.position.set(0, MR * 0.7, 0); mortar.add(pestle);
  { const stick = wire(new THREE.CylinderGeometry(0.035, 0.05, 0.46, 6), 0xd9c9a6, 0x07060a); stick.position.y = 0.2; pestle.add(stick); }
  pestle.rotation.set(0, 0, 0.5);
  // the rim it grinds to: a gold ring; the rings closing in on it (one per tap); the item in the bowl
  const rimGlow = glowRing(MR + 0.02, 0.07, BRASS, 0.7); rimGlow.position.y = rimY; mortar.add(rimGlow);
  const rings = [0, 1, 2].map(() => {
    const g = new THREE.Group(), glow = glowRing(MR + 0.02, 0.09, 0xffffff, 0.55), core = glowRing(MR + 0.02, 0.025, HOT, 0.9);
    g.add(glow, core); g.position.y = rimY; g.visible = false; mortar.add(g); return { g, glow, core };
  });
  const inBowl = new THREE.Group(); inBowl.position.y = MR * 0.85; mortar.add(inBowl); let inK = -2;
  let plunge = 0, mortarFlash = 0, mortarFlashGood = true;
  // the prepared jars at the front of the bar, one per ingredient with a jar (in pantry order)
  const jarSlots = JARS_AT.z.slice(0, Math.max(1, PR?.jars ?? 4)).map(z => {
    const g = new THREE.Group(); g.position.set(JARS_AT.x, A.y, z); g.visible = false; room.add(g);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false }));
    glass.position.y = 0.13; g.add(glass);
    const lid = wire(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 8), 0x8a6a48, 0x140c08); lid.position.y = 0.29; g.add(lid);
    const inner = new THREE.Group(); inner.position.y = 0.12; g.add(inner);
    const h = halo(0xffffff, 0.7, 0.35); h.position.y = 0.15; g.add(h);
    return { g, glass, inner, h, k: -1, pop: 0 };
  });
  // the shutters: 0 open, 1 shut (eased toward the cafe's open state)
  let shutK = 0;

  // your own spirit, behind the counter (its look swapped in when it changes)
  const ME_SCALE = 0.36; let ink = null, inkLook;
  function setLook(code) {
    if (ink && (code ?? null) === inkLook) return; inkLook = code ?? null;
    if (ink) room.remove(ink.g); ink = playerSpirit(LOOKS, code, ME_SCALE); ink.g.position.set(R.me[0], A.y, R.me[1]); room.add(ink.g);
  }
  let lookAt = null;   // where your spirit turns to look (along the bar), for a moment
  function act(name, k = 1) { if (!ink) return; if (name === 'jump') ink.e.jump(k); else ink.e.act(name); }

  // the order's bottle on the bar (resting or sliding), its garnish on top, and a puff of steam or frost; a round's
  // bottles stand in a row on a tray (sim/rounds.js), the garnish on the middle one
  let bot = null, botKind = -1, botKey = '';
  const garn = new THREE.Group(); garn.position.y = 0.55;
  const steam = halo(0xffffff, 0.6, 0), frost = halo(0x9fe2ff, 0.6, 0);
  const shards = [];   // a smashed bottle's bits
  const TRAY_GAP = 0.3;
  function bottleFor(i, n = 1) {
    const key = `${i}/${n}`; if (botKey === key) return bot;
    if (bot) G.remove(bot); botKind = i; botKey = key; bot = new THREE.Group();
    for (let k = 0; k < n; k++) { const b = makeBottle(DRINKS[i].id); b.scale.setScalar(n > 1 ? 0.72 : 0.9); b.position.z = (k - (n - 1) / 2) * TRAY_GAP; b.rotation.y = k * 0.7; bot.add(b); }
    if (n > 1) { const tray = wire(new THREE.BoxGeometry(0.34, 0.04, n * TRAY_GAP + 0.08), WOOD_D, 0x140c08); tray.position.y = 0.0; bot.add(tray); }
    bot.add(garn, steam, frost);
    steam.position.y = frost.position.y = 0.7; G.add(bot); return bot;
  }
  // an ingredient's portion (art/plants.js), centred on its own middle and sized to fit `size`
  function portion(k, size) {
    const f = makePantryPortion(ING[k].id, ING[k].color), box = new THREE.Box3().setFromObject(f), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
    const w = new THREE.Group(), k2 = size / Math.max(0.05, s.x, s.y, s.z); f.position.sub(c); w.add(f); w.scale.setScalar(k2); w.userData.mats = []; f.traverse(o => { if (o.material) w.userData.mats.push(o.material); }); return w;
  }
  let garnK = -2;
  function setGarnish(k) { if (k === garnK) return; garnK = k; garn.clear(); if (k >= 0) garn.add(portion(k, 0.32)); }
  const v3 = new THREE.Vector3();
  let sink = 0;   // how far the bar sits below the cafe's middle (above)
  function syncWorld(S, I, dt, time, show, inRoom) {
    const B = I.beetle; G.visible = !!show && S.phase === 'play';
    room.visible = G.visible && inRoom; upRing.visible = false; mark.visible = false;
    if (!room.visible) shutK = S.cafe.open ? 0 : 1;   // the shutters only swing while you watch from the room
    outside.cutGround(B, room.visible ? -cOut : null);   // seen from the room, no ground pokes up through the counter
    if (!G.visible) return;
    // settled with the cafe (world-view.js); from the room, also down to the ground where the patron who's up stands,
    // when that is lower than under the cafe (the glade slopes away from the window: Moss saw only the tops of heads)
    let want = SETTLE * outside.openK;
    if (room.visible) {
      const u0 = upNext(S, world), Ln = P.line, u = u0 ? barSpotOf(world, u0) : (Ln.spots[0] + Ln.spots[1]) / 2;
      const p = beetleToWorld(B, -Ln.out, 0, u); want += clamp(B.y - world.hgt(p.x, p.z), 0, 1.2);
    }
    sink += (want - sink) * Math.min(1, dt * 4);
    G.position.set(B.x, B.y - sink, B.z); G.rotation.set(0, B.h, 0);
    syncBench(S, dt, time);
    strip.visible = room.visible && shutK < 0.5;   // shut, the bar outside is folded away with them
    const o = S.bar?.order;
    // who's up: the ring at its feet, the mark on the bar in front of it (only while the cafe stands still)
    const up = upNext(S, world);
    if (up && S.cafe.open) {
      const p = outside.spiritPos(S, I, up.id, v3);
      if (p) { upRing.visible = true; upRing.position.set(p.x, world.hgt(p.x, p.z) + 0.04, p.z); const k = 1 + 0.08 * Math.sin(time * 4); ringM.scale.setScalar(k); ringM.material.color.setHex(DRINKS[up.want]?.color ?? BRASS); upGlow.material.opacity = 0.25 + 0.1 * Math.sin(time * 4); }
      mark.visible = true; mark.position.set(-A.out, A.y + 0.025, alongBar(S, up)); mark.material.opacity = 0.55 + 0.25 * Math.sin(time * 5);
    }
    // the bottle
    const show2 = !!o && o.q >= 0 && shutK < 0.5 && room.visible;
    if (bot) bot.visible = show2;
    if (show2) {
      const n = o.n || 1, b = bottleFor(o.i, n), at = o.sl ? slideAt(world, o.sl, o.sl.t + (I.alpha || 0) / 30) : o.at;
      b.position.set(-A.out, A.y + 0.02, at); b.rotation.y = o.sl ? o.sl.t * (n > 1 ? 0.6 : 2) : 0;   // a tray turns slowly as it goes
      setGarnish(o.g);
      const nat = o.g >= 0 ? ING[o.g].nature : null;   // a warm garnish steams, a cool one frosts the glass
      steam.material.opacity = nat === 'warm' ? 0.5 + 0.2 * Math.sin(time * 5) : 0; frost.material.opacity = nat === 'cool' ? 0.55 : 0;
      if (o.by === me0?.id) lookAt = at;
    }
    for (const s of [...shards]) { s.t += dt; s.v.y -= 12 * dt; s.m.position.addScaledVector(s.v, dt); if (s.t > 1.2) { G.remove(s.m); shards.splice(shards.indexOf(s), 1); } }
    // your spirit behind the counter: watches the bottle (or the patron who's up), and fidgets
    if (room.visible) {
      setLook(me0?.look);
      const tz = lookAt ?? (up ? alongBar(S, up) : 0), face = Math.atan2(-A.out - R.me[0], tz - R.me[1]);
      ink.g.position.y = A.y; inkStep(ink, R.me[0], R.me[1], dt, time, face, camera);
    }
  }
  // the shutters swing to the cafe's state; the mortar shows the grind; the jars stand at the front of the bar
  function syncBench(S, dt, time) {
    const want = S.cafe.open ? 0 : 1;
    shutK += clamp(want - shutK, -dt * 1.6, dt * 1.6);
    const e = shutK * shutK * (3 - 2 * shutK);   // eased
    for (const L of leaves) L.pivot.rotation.y = L.s * (Math.PI - 0.5) * (1 - e);
    if (!room.visible) return;
    // the grind (yours, or the Brewor's while you watch)
    const job = S.prep?.job, mine = job && job.by === me0?.id;
    if ((job?.k ?? -1) !== inK) { inK = job?.k ?? -1; inBowl.clear(); if (inK >= 0) inBowl.add(portion(inK, 0.17)); }
    inBowl.rotation.y = time * 0.7; inBowl.scale.setScalar(job ? 1 - 0.18 * (job.presses / 3) : 1);
    plunge = Math.max(0, plunge - dt * 5); mortarFlash = Math.max(0, mortarFlash - dt * 2.5);
    pestle.position.y = MR * 0.7 - plunge * 0.12; pestle.rotation.set(0, job ? time * 2.5 : 0, 0.5 - plunge * 0.25);
    if (job?.by === 'brew' && Math.sin(time * 9) > 0.9) plunge = Math.max(plunge, 0.6);   // the Brewor grinds steadily
    const c = inK >= 0 ? ING[inK].color : BRASS, G2 = mine ? prepGame(world, job.k) : null;
    rimGlow.material.opacity = (mine ? 0.75 : 0.25) + mortarFlash * 0.5; rimGlow.material.color.setHex(mortarFlash > 0 ? (mortarFlashGood ? 0x6dff8a : 0xff5a5a) : BRASS);
    rings.forEach((R2, j) => {
      if (!mine) { R2.g.visible = false; return; }
      const r = grindRing(world, job, j), t = job.t + (lastI?.alpha || 0) / 30, res = job.res[j];
      const shown = t >= r.born - 0.05 && (!res ? true : t <= r.at + 0.35);
      R2.g.visible = shown; if (!shown) return;
      const k = 1 + (G2.from - 1) * clamp((r.at - t) / G2.close, 0, 1);
      R2.g.scale.setScalar(res ? 1 : k);
      R2.glow.material.color.setHex(res ? (res === 'good' ? 0x6dff8a : 0xff5a5a) : c);
      const fade = res ? clamp(1 - (t - r.at) / 0.35, 0, 1) : clamp((t - r.born) / 0.2, 0, 1);
      R2.glow.material.opacity = 0.6 * fade; R2.core.material.opacity = 0.9 * fade * (res ? 0.5 : 1);
    });
    // the jars: every ingredient with a prepared jar, in pantry order
    const ks = (S.prep?.jars || []).map((n, k) => n > 0 ? k : -1).filter(k => k >= 0);
    jarSlots.forEach((J, n) => {
      const k = ks[n] ?? -1;
      if (k !== J.k) { J.k = k; J.inner.clear(); if (k >= 0) { J.inner.add(portion(k, 0.16)); J.glass.material.color.setHex(ING[k].color); J.h.material.color.setHex(ING[k].color); J.pop = 1; } }
      J.g.visible = k >= 0; if (k < 0) return;
      J.pop = Math.max(0, J.pop - dt * 3); J.g.scale.setScalar(1 + 0.35 * Math.sin(J.pop * Math.PI));
      J.inner.rotation.y = time * 0.5 + n; J.h.material.opacity = 0.25 + 0.1 * Math.sin(time * 2 + n);
    });
  }
  function smash(at, i) {
    if (!room.visible) return;   // (the bar it breaks on is drawn only from the room)
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.08, 0), new THREE.MeshBasicMaterial({ color: DRINKS[i]?.color ?? 0xffffff }));
      m.position.set(-A.out, A.y + 0.1, at); G.add(m);
      shards.push({ m, t: 0, v: new THREE.Vector3(-1 - Math.random() * 2, 2 + Math.random() * 2, Math.sign(at) * (1 + Math.random() * 2)) });
    }
  }
  // where a point along the bar top is, in the world
  const barPoint = (B, along, out = v3) => { const p = beetleToWorld(B, -A.out, A.y + 0.3, along); return out.set(p.x, p.y, p.z); };

  // ---------------------------------------------------------------- the pantry shelf across the top
  // its own little scene, drawn into its strip of the screen over the window view (main.js), so it scrolls and clips
  // cleanly whatever the view does: a plank with every ingredient's portion on it, one slot each
  const pScene = new THREE.Scene(), pCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);
  const SLOT = 1, N = ING.length, pan0 = new THREE.Group(); pScene.add(pan0);
  { const plank = wire(new THREE.BoxGeometry(N * SLOT + 0.6, 0.1, 0.7), WOOD, 0x2a1a10); plank.position.set((N - 1) * SLOT / 2, -0.05, 0); pan0.add(plank);
    const back = wire(new THREE.BoxGeometry(N * SLOT + 0.6, 1.4, 0.06), 0x3a2a22, 0x140c08); back.position.set((N - 1) * SLOT / 2, 0.55, -0.4); pan0.add(back);
    for (let k = 0; k <= N; k++) { const b = wire(new THREE.BoxGeometry(0.04, 0.12, 0.6), WOOD_D, 0x140c08); b.position.set((k - 0.5) * SLOT, 0.04, 0); pan0.add(b); } }
  // what an ingredient fixes, as tell pictures (game/tells.js)
  function hintSvg(k) {
    const g = ING[k], sv = b => `<svg viewBox="0 0 16 16">${b}</svg>`;
    if (P.fancy.includes(g.trait)) return sv(TELL_SVG.any);
    const moods = P.moods.filter(m => garnishFits(world, m.id, k)).map(m => sv(TELL_SVG[m.id] || ''));
    return moods.join('') + (g.nature === 'warm' ? sv(TELL_SVG.chilly) : g.nature === 'cool' ? sv(TELL_SVG.toasty) : '');
  }
  const items = ING.map((g, k) => { const w = portion(k, 0.62); w.position.set(k * SLOT, 0.38, 0); pan0.add(w); return { w, n: -1, lit: false }; });
  const shelf = document.body.appendChild(mk('div', { id: 'pantryShelf' })); shelf.hidden = true; shelf.setAttribute('aria-label', 'Pantry');
  const badges = ING.map(g => { const b = shelf.appendChild(mk('span', { className: 'pc' })); b.style.setProperty('--c', g.css); return b; });
  // under each one, small and quiet, the patron tells it answers (Moss 2026-12-20: "subtle visual indications to the
  // foraged items about how they'll affect the potion to match the patrons' symptoms"): the mood it fixes, drawn like
  // that mood's tell round a patron (game/features/bar.js), and the temperature, drawn like the tell it soothes
  const hints = ING.map((g, k) => { const h = shelf.appendChild(mk('span', { className: 'ph', innerHTML: hintSvg(k) })); h.setAttribute('aria-hidden', 'true'); return h; });
  // a prepared jar of it at the front of the bar (sim/prep.js): a gold jar badge with the garnishes it still fills; and,
  // on the prep bench, a soft gold line under the ones the road ahead will want
  const preps = ING.map(() => { const b = shelf.appendChild(mk('span', { className: 'pj' })); b.hidden = true; b.setAttribute('aria-hidden', 'true'); return b; });
  const wants = ING.map(() => shelf.appendChild(mk('i', { className: 'wt' })));
  let wantSet = new Map();
  const selEl = shelf.appendChild(mk('i', { className: 'sel' })); selEl.hidden = true;
  const edgeL = shelf.appendChild(mk('i', { className: 'edge l', textContent: '‹' })), edgeR = shelf.appendChild(mk('i', { className: 'edge r', textContent: '›' }));
  let scroll = 0, fling = 0, pdrag = null, slotPx = 96, pr = { x: 0, y: 0, w: 0, h: 0 };
  const maxScroll = () => Math.max(0, N - pr.w / slotPx);
  shelf.addEventListener('pointerdown', e => {
    e.preventDefault(); try { shelf.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests */ }
    pdrag = { id: e.pointerId, x0: e.clientX, x: e.clientX, t: performance.now(), moved: false, v: 0 }; fling = 0;
  });
  shelf.addEventListener('pointermove', e => {
    const d = pdrag; if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.abs(e.clientX - d.x0) > 8) d.moved = true;
    if (d.moved) { const now = performance.now(), dx = e.clientX - d.x; scroll = clamp(scroll - dx / slotPx, -0.3, maxScroll() + 0.3); d.v = -dx / slotPx / Math.max(0.008, (now - d.t) / 1000); d.t = now; }
    d.x = e.clientX;
  });
  const pEnd = e => {
    const d = pdrag; if (!d || e.pointerId !== d.id) return; pdrag = null;
    if (d.moved) { fling = clamp(d.v, -14, 14); return; }
    const k = Math.floor((e.clientX - pr.x) / slotPx + scroll); if (k >= 0 && k < N) tapPantry(k);
  };
  shelf.addEventListener('pointerup', pEnd); shelf.addEventListener('pointercancel', e => { if (pdrag?.id === e.pointerId) pdrag = null; });
  function tapPantry(k) {
    const o = myOrder();
    if (!o) {   // no order of mine on: into the mortar, to prepare it (sim/prep.js)
      if (S0.bar?.order || S0.prep?.job || !(S0.cafe.pantry?.[k] > 0) || !jarRoom(S0, world, k)) return;
      send({ type: 'prepGarnish', k }); act('jump', 0.4); return;
    }
    if (o.sl) return;
    if (!(garnishLeft(S0, k) > 0) && o.g !== k) return;
    send({ type: 'barGarnish', k }); act('jump', 0.4); act('flare');
  }
  // bring slot k fully into view
  function showSlot(k) { const vis = pr.w / slotPx; if (k < scroll) scroll = k; else if (k + 1 > scroll + vis) scroll = k + 1 - vis; scroll = clamp(scroll, 0, maxScroll()); }
  function syncPantry(S, W, H, dt, time, on) {
    shelf.hidden = !on; if (!on) return;
    pr = pantryRect(W, H); slotPx = clamp(pr.h * 0.95, 80, 104);
    Object.assign(shelf.style, { left: pr.x + 'px', top: pr.y + 'px', width: pr.w + 'px', height: pr.h + 'px' });
    if (!pdrag) {   // coast after a fling, then settle inside the ends
      scroll += fling * dt; fling *= Math.exp(-dt * 4); if (Math.abs(fling) < 0.05) fling = 0;
      const lo = 0, hi = maxScroll(); if (scroll < lo) { scroll += (lo - scroll) * Math.min(1, dt * 10); fling = 0; } else if (scroll > hi) { scroll += (hi - scroll) * Math.min(1, dt * 10); fling = 0; }
    }
    const pan = S.cafe.pantry || [], o = myOrder(), sel = o ? o.g : -1;
    // the camera: one slot is slotPx wide on screen
    const hw = pr.w / slotPx / 2, hh = pr.h / slotPx / 2;
    pCam.left = -hw; pCam.right = hw; pCam.top = hh; pCam.bottom = -hh; pCam.updateProjectionMatrix();
    pCam.position.set(scroll + hw - 0.5, 1.45, 4); pCam.lookAt(scroll + hw - 0.5, 0.45, 0); pCam.updateMatrixWorld();
    const bench = !S.cafe.open && !o;   // the prep bench: the jars the road ahead wants are underlined
    items.forEach((it, k) => {
      const n = pan[k] || 0, pj = preparedLeft(S, k), key = n * 1000 + pj;
      if (key !== it.n) { it.n = key; badges[k].textContent = n; badges[k].classList.toggle('none', !n); preps[k].hidden = !pj; if (pj) preps[k].innerHTML = JAR_SVG + pj;
        for (const m of it.w.userData.mats) { if (m.flash) { m.flash.setRGB(0.32, 0.3, 0.36); m.flashK = n || pj ? 0 : 0.75; } } }
      preps[k].style.left = ((k - scroll + 0.5) * slotPx - 22) + 'px';
      wants[k].classList.toggle('on', bench && (n > 0 || pj > 0) && (wantSet.get(k) || 0) > 0); wants[k].style.left = ((k - scroll + 0.5) * slotPx) + 'px';   // (only what the shelf holds: prep these)
      const lift = k === sel ? 0.12 + 0.03 * Math.sin(time * 6) : 0;
      it.w.position.y = 0.38 + lift; it.w.rotation.y = Math.sin(time * 0.6 + k) * 0.25 + (k === sel ? time * 1.5 : 0);
      badges[k].style.left = ((k - scroll + 0.5) * slotPx + 24) + 'px'; hints[k].style.left = ((k - scroll + 0.5) * slotPx) + 'px';
    });
    selEl.hidden = sel < 0; if (sel >= 0) selEl.style.left = ((sel - scroll + 0.5) * slotPx) + 'px';
    edgeL.style.opacity = scroll > 0.05 ? 1 : 0; edgeR.style.opacity = scroll < maxScroll() - 0.05 ? 1 : 0;
  }

  // ---------------------------------------------------------------- patron bubbles + boss tickets
  const bubbles = new Map(), tickets = new Map();
  layer.addEventListener('click', e => {
    if (!S0 || mode !== 'bar') return;
    const free = (!S0.bar?.order && !S0.cafe.brew) || swappable(S0), o = myOrder();
    const b = e.target.closest('.bb');
    if (b) {
      const sid = +b.dataset.sid;
      if (o && o.sid === sid && o.q < 0) { goSpot('brew'); return; }   // tap the one you're making it for: off to brew it
      if (free) send({ type: 'barTake', sid });
      return;
    }
    const t = e.target.closest('.tk'); if (t && free) send({ type: 'barTake', bid: t.dataset.bid });
  });
  function syncBubbles(S, I, W, H, at) {
    const seen = new Set(), o = S.bar?.order, swap = swappable(S), up = upNext(S, world);
    if (at) {
      camera.updateMatrixWorld();
      const q = queue(S);
      for (const s of q) {
        const p = outside.spiritPos(S, I, s.id, v3); if (!p) continue;
        p.y += (ICON_Y[s.kind] ?? 1.5) * 0.75 + 0.2 - BAL.avatar.targetH; p.project(camera);
        if (p.z > 1 || Math.abs(p.x) > 1.05 || Math.abs(p.y) > 1.05) continue;
        const x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H;
        let b = bubbles.get(s.id);
        if (!b) { b = { el: layer.appendChild(mk('button', { className: 'bb' })), want: -1, x, y }; b.el.dataset.sid = s.id; bubbles.set(s.id, b); }
        const isUp = up?.id === s.id;
        // the one who's up with its group in line (or an Inchling): a round, a dot under its bubble for each bottle
        const rn = !isUp ? 1 : o?.sid === s.id && !o.boss ? o.n || 1 : bottlesOf(partyOf(S, world, s, s.want, q));
        if (b.want !== s.want || b.rn !== rn) {
          b.want = s.want; b.rn = rn; b.el.innerHTML = bottle(DRINKS[s.want]) + (rn > 1 ? `<span class="rd">${'<i></i>'.repeat(rn)}</span>` : ''); b.el.style.setProperty('--c', DRINKS[s.want].css);
          b.el.setAttribute('aria-label', rn > 1 ? `Take the order: a round of ${rn} ${DRINKS[s.want].name}` : `Take the order: ${DRINKS[s.want].name}`);
        }
        const cls = 'bb' + (s.state === 'impatient' ? ' sip' : '') + (isUp ? ' up' : '') + (o?.sid === s.id && o.by === me0?.id ? ' mine' : o && !swap ? ' busy' : '') + (!isUp && s.state === 'wait' && S.cafe.open ? ' back' : '');
        if (b.el.className !== cls) b.el.className = cls;
        const pat = world.patrons[s.kind]?.patience ?? BAL.spirits.patience;
        b.el.style.setProperty('--p', s.state === 'impatient' ? 0 : clamp(s.patience / pat, 0, 1).toFixed(3));
        const k = Math.hypot(x - b.x, y - b.y) > 120 ? 1 : 0.35; b.x += (x - b.x) * k; b.y += (y - b.y) * k;
        b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) translate(-50%,-100%)`; b.el.hidden = false; b.el.style.zIndex = isUp ? 2 : 1; seen.add(s.id);
      }
    }
    for (const [id, b] of bubbles) if (!seen.has(id)) { b.el.remove(); bubbles.delete(id); }
    // boss tickets: what each boss here wants, brewed at the Bar and sent to the launcher
    const bseen = new Set();
    if (at) bossTickets(S).forEach((t, n) => {
      let el = tickets.get(t.bid);
      if (!el) { el = layer.appendChild(mk('button', { className: 'tk' })); el.dataset.bid = t.bid; tickets.set(t.bid, el);
        el.innerHTML = `${icon('star')}${bottle(DRINKS[t.i])}<span class="g" style="--g:${ING[t.ing].css}">${icon(ING[t.ing].id)}</span>`;
        el.setAttribute('aria-label', `Brew the ${world.patrons[t.kind]?.name || t.name || 'boss'}'s special`); }
      el.style.left = `calc(50% + ${(n - 0.5) * 150}px)`; el.style.transform = 'translateX(-50%)';
      el.classList.toggle('mine', o?.boss === t.bid); bseen.add(t.bid);
    });
    for (const [id, el] of tickets) if (!bseen.has(id)) { el.remove(); tickets.delete(id); }
  }
  function bossTickets(S) {
    return (S.bosses?.list || []).filter(b => b.st !== 'leave' && (b.kind === 'thornback' ? !b.head?.ok : b.kind === 'matriarch')).map(b => {
      const w = bossWants(world, b.kind); return { bid: b.id, kind: b.kind, i: DRINKS.findIndex(d => d.id === w.want), ing: ING.findIndex(g => g.id === w.top) };
    }).filter(t => t.i >= 0 && t.ing >= 0).concat(kitTickets(S, world));   // and the boss kit's (sim/boss-kit.js)
  }

  // ---------------------------------------------------------------- the road ahead, in the round window (sim/prep.js roadAhead)
  // Over the window where the shutters meet, while they're shut: a row of the moods coming (each tell's picture, how many),
  // the chilly and toasty ones, and below, the next nest's pods by colour. Tap a pod: batch that colour at the cauldron.
  const road = document.body.appendChild(mk('div', { id: 'roadAhead' })); road.hidden = true; road.setAttribute('aria-label', 'The road ahead');
  let roadT = 0, roadKey = '', roadNow = null;
  road.addEventListener('click', e => {
    const b = e.target.closest('.pod'); if (!b || mode !== 'bar' || !S0) return;
    if (S0.bar?.order || S0.cafe.brew) return;
    send({ type: 'drink', i: +b.dataset.i }); goSpot('brew');
  });
  const winC = new THREE.Vector3(), winE = new THREE.Vector3();
  function syncRoad(S, W, H, dt, on) {
    road.hidden = !on; if (!on) { roadKey = ''; return; }
    if ((roadT -= dt) <= 0 || !roadNow) {   // (a few times a second: it reads every spirit about)
      roadT = PR.ahead.every; roadNow = roadAhead(S, world, me0?.id); wantSet = aheadWants(S, world, roadNow);
      const r = roadNow, key = JSON.stringify([r.tells, r.warm, r.cool, r.pods]);
      if (key !== roadKey) {
        roadKey = key;
        const sv = b => `<svg viewBox="0 0 16 16">${b}</svg>`, n = v => `<b class="n">${v}</b>`;
        const tells = r.tells.map(t => `<span class="t" data-mood="${t.mood}">${sv(TELL_SVG[t.mood] || '')}${n(t.n)}</span>`).join('')
          + (r.warm ? `<span class="t" data-temp="warm">${sv(TELL_SVG.chilly)}${n(r.warm)}</span>` : '') + (r.cool ? `<span class="t" data-temp="cool">${sv(TELL_SVG.toasty)}${n(r.cool)}</span>` : '');
        const pods = r.pods.map(p => `<button class="pod" data-i="${p.i}" style="--c:${DRINKS[p.i].css}" aria-label="Batch ${DRINKS[p.i].name}">${bottle(DRINKS[p.i])}${n(p.n)}</button>`).join('');
        road.innerHTML = (tells ? `<div class="row">${tells}</div>` : '') + (pods ? `<div class="row">${pods}</div>` : '');
      }
    }
    // over the window: its middle and its size on screen
    room.localToWorld(winC.set(R.wall + 0.22, ROAD_WIN.y, (R.open[0] + R.open[1]) / 2)); room.localToWorld(winE.set(R.wall + 0.22, ROAD_WIN.y + ROAD_WIN.r, (R.open[0] + R.open[1]) / 2));
    camera.updateMatrixWorld(); winC.project(camera); winE.project(camera);
    const x = (winC.x + 1) / 2 * W, y = (1 - winC.y) / 2 * H, d = Math.max(120, Math.abs(winE.y - winC.y) / 2 * H * 2 * 0.92);
    const count = (roadNow?.tells.length || 0) + (roadNow?.warm ? 1 : 0) + (roadNow?.cool ? 1 : 0), size = clamp(d / Math.max(4.2, count + 1.2), 34, 66);
    road.style.cssText = `width:${d.toFixed(0)}px;height:${d.toFixed(0)}px;transform:translate(${(x - d / 2).toFixed(1)}px,${(y - d / 2).toFixed(1)}px);--s:${size.toFixed(0)}px`;
  }

  // ---------------------------------------------------------------- the bottle to flick
  let drag = null, tokKey = '';
  tok.addEventListener('pointerdown', e => {
    e.preventDefault(); if (!myOrder() || myOrder().q < 0 || myOrder().sl) return;
    try { tok.setPointerCapture(e.pointerId); } catch { /* synthetic events in tests */ }
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, pts: [{ x: e.clientX, y: e.clientY, t: performance.now() }] };
  });
  tok.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) return; drag.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() }); while (drag.pts.length > 2 && drag.pts[drag.pts.length - 1].t - drag.pts[0].t > 120) drag.pts.shift(); drag.dx = e.clientX - drag.x0; drag.dy = e.clientY - drag.y0; });
  const endDrag = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null;
    const a = d.pts[0], b = d.pts[d.pts.length - 1], dt = Math.max(0.016, (b.t - a.t) / 1000);
    flick((b.x - a.x) / dt, (b.y - a.y) / dt);
  };
  tok.addEventListener('pointerup', endDrag); tok.addEventListener('pointercancel', endDrag);
  // a flick of (vx, vy) screen px a second: its part along the bar, in units a second
  let pxPerUnit = { x: -60, y: 0 };
  function flick(vx, vy) {
    const o = myOrder(); if (!o) return;
    const u = pxPerUnit, l2 = u.x * u.x + u.y * u.y || 1, v = (vx * u.x + vy * u.y) / l2;
    if (o.boss) { send({ type: 'barSlide', v: 1 }); return; }   // a special goes to the launcher
    if (Math.abs(v) > 0.3) { send({ type: 'barSlide', v: +v.toFixed(3) }); act('bow'); }
  }
  function syncControls(S, I, W, H, at) {
    const o = myOrder();
    tok.hidden = !at || !o || o.q < 0 || !!o.sl;
    if (tok.hidden) return;
    const n = o.n || 1, key = `${o.i}/${o.g}/${o.boss ? 1 : 0}/${n}`;
    if (key !== tokKey) {   // a round: its bottles in a row, the token as wide as the tray
      tokKey = key; tok.innerHTML = bottle(DRINKS[o.i]).repeat(n) + (o.g >= 0 ? `<span class="g" style="--g:${ING[o.g].css}">${icon(ING[o.g].id)}</span>` : ''); tok.style.setProperty('--c', DRINKS[o.i].css); tok.classList.toggle('boss', !!o.boss);
      tok.classList.toggle('tray', n > 1); const w = n > 1 ? 28 * n + 30 : 86; tok.style.width = `${w}px`; tok.style.marginLeft = `${-w / 2}px`;
      tok.setAttribute('aria-label', o.boss ? 'Send the special to the launcher' : n > 1 ? `Slide the round of ${n} down the bar` : 'Flick the bottle down the bar');
    }
    // over the bottle on the bar, following the finger while it's held
    const B = I.beetle, p = barPoint(B, o.at).clone().project(camera), q = barPoint(B, o.at + 1).clone().project(camera);
    pxPerUnit = { x: (q.x - p.x) / 2 * W, y: -(q.y - p.y) / 2 * H };
    let x = (p.x + 1) / 2 * W, y = (1 - p.y) / 2 * H - 50;
    if (p.z > 1 || x < 50 || x > W - 50) { x = W * 0.66; y = H * 0.55; }   // leaned away: keep it in reach
    if (drag) { x += clamp(drag.dx || 0, -140, 140); y += clamp(drag.dy || 0, -60, 60); }
    tok.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
  }
  // the spot button, and at the cauldron the ticket for the order you're brewing
  let spotKey = '', tkKey = '';
  function syncSpot(S) {
    const sp = spot(), on = mode === 'bar' && S.phase === 'play'; spotBtn.hidden = !on;
    const o = myOrder();
    if (on) {
      const key = sp; if (key !== spotKey) { spotKey = key; spotBtn.innerHTML = icon(sp === 'brew' ? 'counter' : 'brew'); spotBtn.className = 'btn' + (sp === 'serve' ? ' brew' : ''); spotBtn.setAttribute('aria-label', sp === 'brew' ? 'To the window' : 'To the cauldron'); }
      // it calls you over: to the cauldron when your order waits to be brewed, back to the window when the bottle's ready
      spotBtn.classList.toggle('call', !!o && !o.boss && (sp === 'serve' ? o.q < 0 && !!S.cafe.brew : o.q >= 0) || (!!o?.boss && sp === 'serve' && o.q < 0));
    }
    const showT = on && sp === 'brew' && !!o && o.q < 0; ticket.hidden = !showT; if (!showT) return;
    const s = o.sid != null ? S.spirits.find(q => q.id === o.sid) : null, k = `${o.i}/${o.boss ?? ''}`;
    if (k !== tkKey) { tkKey = k; ticket.innerHTML = bottle(DRINKS[o.i]); ticket.style.setProperty('--c', DRINKS[o.i].css); }
    const pat = s ? world.patrons[s.kind]?.patience ?? BAL.spirits.patience : 1;
    ticket.style.setProperty('--p', s ? clamp(s.patience / pat, 0, 1).toFixed(3) : 1);
  }

  // ---------------------------------------------------------------- stars, and what it wanted
  function starCard(S, I, e) {
    const s = S.spirits.find(o => o.id === e.sid), p = s && outside.spiritPos(S, I, s.id, new THREE.Vector3()); if (!p) return;
    p.y += 1.6; p.project(camera); if (p.z > 1) return;
    // kept on screen, under the pantry shelf (it floats up a little as it fades)
    const W = innerWidth, H = innerHeight, sh = pantryRect(W, H), x = clamp((p.x + 1) / 2 * W, 110, W - 110), y = clamp((1 - p.y) / 2 * H, sh.y + sh.h + 150, H - 160);
    const fits = ING.map((g, k) => k).filter(k => garnishFits(world, e.mood, k) && !P.fancy.includes(ING[k].trait)).slice(0, 3);
    const gl = fits.map(k => `<span class="${e.garnish && e.g === k ? 'ok' : ''}" style="color:${ING[k].css}">${icon(ING[k].id)}</span>`).join('');
    // a patron who was chilly wanted a warm garnish, a toasty one a cool one (none: no third mark, the star was free)
    const tp = e.temp ? `<span class="${e.nature ? 'ok' : ''}" style="color:${e.temp === 'warm' ? '#ffa060' : '#9fe2ff'}">${icon(e.temp === 'warm' ? 'hot' : 'iced')}</span>` : '';
    const el = layer.appendChild(mk('div', { className: 'star', innerHTML: `<b>${'★'.repeat(e.stars)}${'☆'.repeat(3 - e.stars)}</b><div class="row">${gl}${tp}</div>` }));
    el.style.left = x + 'px'; el.style.top = y + 'px';
    setTimeout(() => el.remove(), 3400);
  }

  let lastI = null;
  return {
    BAR_CAM, BAR_ROOM, layer, pantry: { scene: pScene, cam: pCam, rect: pantryRect },
    // how far the bar (and so the view from it) sits below the cafe's middle (main.js lowers the camera with it)
    get sink() { return sink; },
    // where I stand at the Bar: 'serve', 'brew', or null when not at the Bar
    get spot() { return spot(); }, goSpot,
    // a tap on the window view: while you grind (sim/prep.js), any tap is a tap on the mortar; nothing else in the room
    // takes taps (the bubbles, the bottle, the shelf and the road ahead are their own)
    tapAt() { if (S0?.prep?.job?.by === me0?.id) { send({ type: 'prepTap' }); return true; } return false; },
    // Space or A at the Bar's window while grinding (main.js brewPress): true if it was a grind
    press() { if (mode === 'bar' && spot() !== 'brew' && S0?.prep?.job?.by === me0?.id) { send({ type: 'prepTap' }); return true; } return false; },
    // every frame
    frame(S, me, I, m, W, H, dt) {
      if (m !== 'bar' && mode === 'bar') { want = null; lookAt = null; }
      S0 = S; me0 = me; mode = m; lastI = I;
      const sp = spot(), at = m === 'bar' && sp === 'serve' && S.phase === 'play';
      document.body.classList.toggle('atBar', m === 'bar'); document.body.classList.toggle('barBrew', m === 'bar' && sp === 'brew');
      if (!myOrder()?.sl && !(myOrder()?.q >= 0)) lookAt = null;
      syncWorld(S, I, dt, S.time, S.bar && (m === 'bar' || S.cafe.open || Object.values(S.players).some(p => p.mode === 'bar')), at);
      const open = at && shutK < 0.5;   // the shutters are open: the line and the bottle show
      syncBubbles(S, I, W, H, open); syncControls(S, I, W, H, open); syncSpecial(S, me); syncSpot(S); syncPantry(S, W, H, dt, S.time, at && !!S.bar);
      syncRoad(S, W, H, dt, at && !!S.prep && shutK > 0.85);
    },
    // the pantry strip is drawn this frame (main.js): only at the window
    get pantryOn() { return !shelf.hidden; },
    onEvent(e, me) {
      const mine = e.pid != null && e.pid === me?.id;
      if (e.type === 'served' && e.how === 'bar' && !e.plain && !e.k && e.by === me?.id && S0 && lastI) {   // (a round: one card, for its first bottle)
        starCard(S0, lastI, e);
        if (e.stars === 3) { act('jump', 1); act('flare'); } else if (e.stars === 2) act('sway'); else if (e.stars === 1) act('bow'); else act('sigh');
      }
      if (e.type === 'barSmash') { smash(e.at, S0?.bar?.order?.i ?? botKind); if (mine) act('startle'); }
      if (e.type === 'barStop' && mine) act('sigh');
      if (e.type === 'barOrder' && mine) act('flare');
      if (e.type === 'barBrewed' && mine && spot() === 'brew') goSpot('serve');   // brewed: back to the window to dress and slide it
      if (e.type === 'prepStep' && mine) { if (e.good) { plunge = 1; act('bow'); } mortarFlash = 1; mortarFlashGood = e.good; }
      if (e.type === 'prepDone' && mine) { if (e.ok) { act('jump', 0.8); act('flare'); } else act('sigh'); }
    },
    // tests
    get pxPerUnit() { return pxPerUnit; }, flick, get scroll() { return scroll; },
    get shut() { return shutK; }, get road() { return roadNow; },
    // the round window's pods and the mortar on screen (CSS px)
    podOnScreen(i) { const b = road.querySelector(`.pod[data-i="${i}"]`)?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; },
    mortarOnScreen() { const p = new THREE.Vector3(0, MR, 0); mortar.localToWorld(p); p.project(camera); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight }; },
    // where pantry slot k is on screen (CSS px), scrolled into view first
    pantryOnScreen(k) { showSlot(k); return { x: pr.x + (k - scroll + 0.5) * slotPx, y: pr.y + pr.h * 0.6, w: slotPx }; },
    get spirit() { return ink; },
  };
}
