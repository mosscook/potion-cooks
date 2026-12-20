// The spirit maker: a simple, touch-first character customiser for the player's own ink spirit. Pick a base look
// (the flame's silhouette, art/flame-forms.js), a wire accessory, how the fire moves, colours and moves from big picture
// tiles, fine-tune with a few sliders, and copy the style
// code to save or share a look (paste one to wear it). The look is kept on this device and the game uses it.
// openSpiritMaker() builds the whole thing (its own canvas and renderer) inside `parent`; src/spirit.html opens it
// full page, and the game opens it over the title card. Styles are content/spirit-style.js data.
import * as THREE from 'three';
import { makeInkSpirit, INK_DEFAULTS, restLift, moveReach } from '../art/ink.js';
import { ACCESSORIES, accessoryStrand } from '../art/accessories.js';
import { newFrame, genPrims } from '../art/flames.js';
import { FLAME_FORMS, FORM_IDS, genForm } from '../art/flame-forms.js';
import { postMat, polyline, circlePts, U, HAZE } from '../art/assets.js';
import { STYLE_FIELDS, STYLE_DEFAULT, ACC_IDS, NAME_MAX, cleanStyle, cleanName, encodeStyle, decodeStyle, styleInk } from '../content/spirit-style.js';
import { savedStyleCode, saveStyleCode, keptStyles, setKeptStyles, savedName, saveName } from './spirit-store.js';

// ---------------------------------------------------------------- the choices
const PALETTE = [0xff5a4a, 0xff8a3d, 0xffb43d, 0xffe066, 0xb6f05a, 0x5ce08a, 0x7fe0d0, 0x5cc8ff, 0x5a8cff, 0x8a7bff, 0xb070ff, 0xff7ad9, 0xff4f8b, 0xf2efe6, 0xa8b4b8, 0x7a5c48];
// how the fire moves: from a still, clean outline to a wild one
const FIRES = [
  { id: 'still', name: 'Still', patch: { flicker: 0.25, sway: 0.25, crackle: 0, licks: 0, blobs: 0 } },
  { id: 'calm', name: 'Calm', patch: { flicker: 0.6, sway: 0.6, crackle: 0.5, licks: 1, lickSize: 0.4, blobs: 0.3 } },
  { id: 'lively', name: 'Lively', patch: { flicker: 1, sway: 1, crackle: 1, licks: 2, lickSize: 0.5, blobs: 0.6 } },
  { id: 'crackling', name: 'Crackling', patch: { flicker: 1.2, sway: 0.8, crackle: 1.8, licks: 3, lickSize: 0.45, blobs: 1 } },
  { id: 'wild', name: 'Wild', patch: { flicker: 2, sway: 1.6, crackle: 1.4, licks: 5, lickSize: 0.7, blobs: 1.6 } },
];
const LEGS = [
  { id: 'long', name: 'Long legs', patch: { legs: true, move: 'legs', legLen: 0.6, stance: 0.04, knee: 0.2 } },
  { id: 'mid', name: 'Middling', patch: { legs: true, move: 'legs', legLen: 0.36, stance: 0.08, knee: 0.25 } },
  { id: 'short', name: 'Stubby', patch: { legs: true, move: 'legs', legLen: 0.16, stance: 0.12, knee: 0.1 } },
  { id: 'wide', name: 'Bandy', patch: { legs: true, move: 'legs', legLen: 0.42, stance: 0.22, knee: -0.5 } },
  { id: 'quad', name: 'Four legs', patch: { legs: true, move: 'quad', legLen: 0.4, stance: 0.12, knee: 0.3 } },
  { id: 'spider', name: 'Scuttler', patch: { legs: true, move: 'spider', legLen: 0.36, stance: 0.06, knee: 0.2 } },
  { id: 'cobra', name: 'Cobra', patch: { legs: true, move: 'slither', legLen: 0.5, stance: 0.1, knee: 0 } },
  { id: 'wheel', name: 'Wheel', patch: { legs: true, move: 'wheel', legLen: 0.5, stance: 0.04, knee: 0 } },
  { id: 'jelly', name: 'Jelly', patch: { legs: true, move: 'tentacles', legLen: 0.45, stance: 0.08, knee: 0 } },
  { id: 'float', name: 'Float', patch: { legs: false } },
];
const LABELS = { accSize: 'Size', accTilt: 'Tilt · side',
  height: 'Tall', width: 'Wide', side: 'Side size', spread: 'Spread', lean: 'Lean', hook: 'Tip curl', taper: 'Pointy',
  flicker: 'Flicker', sway: 'Sway', crackle: 'Crackle', licks: 'Climbing licks', lickSize: 'Lick size', blobs: 'Sparks',
  heat: 'Hot middle', core: 'Inner flame', glow: 'Glow', legLen: 'Leg length · height', stance: 'Stance · width', knee: 'Knees' };
const TABS = [
  { id: 'look', name: 'Look', title: 'Base look', tiles: FORM_IDS.map(id => ({ id, name: FLAME_FORMS[id].name, patch: { form: id } })), sliders: ['height', 'width', 'side', 'spread', 'lean', 'hook', 'taper'], az: 0, head: true },
  // wire accessories (Moss 2026-12-19: they replace hair cuts): one strand of wire each
  { id: 'wear', name: 'Wear', title: 'Wire accessory', tiles: ACC_IDS.map(id => ({ id, name: ACCESSORIES[id].name, patch: { acc: id } })), sliders: ['accSize', 'accTilt'], az: 0.9, head: true, swatches: ['wire'] },
  { id: 'fire', name: 'Fire', title: 'How it burns', tiles: FIRES, sliders: ['flicker', 'sway', 'crackle', 'licks', 'lickSize', 'blobs'], az: 0, head: true },
  // the flame's fill runs from the bottom colour up to the top colour (2026-12-20: two colour choices)
  { id: 'colour', name: 'Colour', swatches: ['color', 'color2', 'wire'], sliders: ['heat', 'core', 'glow'] },
  { id: 'legs', name: 'Moves', tiles: LEGS, swatches: ['legColor'], sliders: ['legLen', 'stance', 'knee'], az: 0.7 },
  { id: 'save', name: 'Save' },
];
// colour rows: [heading, the chip for -1 (none of its own: the flame decides)]
const SWATCH_ROWS = { color: ['Bottom colour'], color2: ['Top colour', 'Warm'], wire: ['Wire colour', 'Bright'], legColor: ['Leg colour', 'Match'] };
const hex = n => '#' + n.toString(16).padStart(6, '0');
const same = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-3 : a === b;

const CSS = `
#sm{position:fixed;inset:0;z-index:60;background:#000;color:#e9f3f1;font:16px/1.35 system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-user-select:none;user-select:none;overflow:hidden;
  --dim:#8ea3a6;--line:#2b3a40;--panel:rgba(6,10,12,.86);--glow:#ffcf6b;--teal:#7fe0d0;--pw:min(470px,44vw);
  --st:env(safe-area-inset-top,0px);--sb:env(safe-area-inset-bottom,0px);--sl:env(safe-area-inset-left,0px);--sr:env(safe-area-inset-right,0px)}
#sm *{box-sizing:border-box;touch-action:manipulation}
#sm canvas{position:absolute;inset:0;width:100%;height:100%;display:block;image-rendering:pixelated;touch-action:none}
#sm h1,#sm h3,#sm button{font-family:"Pixelify Sans",system-ui,sans-serif}
#sm button{font-size:16px;color:#e9f3f1;background:var(--panel);border:2px solid var(--line);border-radius:12px;min-height:44px;padding:0 14px;cursor:pointer}
#sm button:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
#sm button.on{border-color:var(--teal);box-shadow:0 0 12px rgba(127,224,208,.45)}
#sm .top{position:absolute;left:calc(16px + var(--sl));top:calc(12px + var(--st));right:calc(var(--pw) + 32px + var(--sr));display:flex;align-items:flex-start;gap:8px;pointer-events:none}
#sm .top>*{pointer-events:auto}
#sm .top h1{margin:0;font-size:30px;line-height:1;color:var(--glow);pointer-events:none}
#sm .who{flex:1;display:flex;flex-direction:column;gap:8px;align-items:flex-start;min-width:0}
#sm .who input{width:min(260px,100%);height:44px;font:20px "Pixelify Sans",system-ui,sans-serif;color:#e9f3f1;background:rgba(2,6,10,.8);border:2px solid var(--line);border-radius:12px;padding:0 12px;-webkit-user-select:text;user-select:text}
#sm .who input:focus{outline:none;border-color:var(--teal)}
#sm .who input::placeholder{color:var(--dim)}
#sm .acts{position:absolute;left:calc(16px + var(--sl));right:calc(var(--pw) + 32px + var(--sr));bottom:calc(14px + var(--sb));display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
#sm .panel{position:absolute;right:calc(12px + var(--sr));top:calc(12px + var(--st));bottom:calc(12px + var(--sb));width:var(--pw);background:var(--panel);border:2px solid var(--line);border-radius:18px;display:flex;flex-direction:column;overflow:hidden}
#sm .tabs{display:flex;gap:4px;padding:8px;border-bottom:2px solid var(--line);overflow-x:auto;flex:none}
#sm .tabs button{flex:1;min-width:64px;padding:0 6px;border-radius:10px}
#sm .tabs button.on{color:var(--glow);border-color:var(--glow);box-shadow:none}
#sm .body{flex:1;overflow-y:auto;padding:10px 12px 16px;-webkit-overflow-scrolling:touch;touch-action:pan-y}
#sm .body *{touch-action:pan-y}
#sm .body input[type=range]{touch-action:none}
#sm h3{margin:12px 2px 6px;font-size:15px;color:var(--dim);font-weight:400}
#sm h3:first-child{margin-top:2px}
#sm .tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(94px,1fr));gap:8px}
#sm .tile{display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding:4px 4px 6px;min-height:0;border-radius:14px;gap:2px;font-size:14px;line-height:1.1}
#sm .tile img,#sm .tile i{width:100%;aspect-ratio:1;display:block;border-radius:9px;background:#000;image-rendering:pixelated}
#sm .tile i{background:radial-gradient(circle at 50% 55%,#10181c,#000 70%)}
#sm .tile.on{color:var(--teal)}
/* swatch rows: not .sw, which the game page uses for its practice switches (index.html) */
#sm .swatches{display:flex;flex-direction:row;flex-wrap:wrap;gap:8px;width:auto;height:auto;opacity:1;border:0;background:none;box-shadow:none}
#sm .swatches button{width:46px;min-height:46px;padding:0;border-radius:50%;border-width:3px}
#sm .swatches button.on{border-color:#fff;box-shadow:0 0 10px rgba(255,255,255,.5)}
#sm .swatches button.same{width:auto;border-radius:23px;padding:0 12px;font-size:14px}
#sm .row{display:grid;grid-template-columns:104px 1fr;align-items:center;gap:8px;margin:2px 0;font-size:14px;color:var(--dim)}
#sm .row input{width:100%;height:40px;accent-color:var(--teal)}
#sm .code{display:flex;gap:6px}
#sm .code input,#sm textarea{flex:1;min-width:0;font:15px/1.3 ui-monospace,Menlo,monospace;color:#e9f3f1;background:#02060a;border:2px solid var(--line);border-radius:10px;padding:8px 10px;-webkit-user-select:text;user-select:text}
#sm textarea{width:100%;height:64px;resize:none;margin-top:6px}
#sm .note{font-size:13px;color:var(--dim);margin:6px 2px}
#sm .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
#sm .kept{display:grid;grid-template-columns:repeat(auto-fill,minmax(80px,1fr));gap:8px}
#sm .kept .tile{position:relative}
#sm .kept .x{position:absolute;right:-4px;top:-4px;width:30px;min-height:30px;padding:0;border-radius:50%;font-size:14px;line-height:1}
#sm .toast{position:absolute;left:calc((100% - var(--pw)) / 2);bottom:calc(76px + var(--sb));transform:translateX(-50%);background:var(--panel);border:2px solid var(--teal);border-radius:10px;padding:6px 12px;font-size:14px;pointer-events:none;opacity:0;transition:opacity .3s}
@media (max-aspect-ratio:1/1){
  #sm{--pw:auto;--ph:min(56vh,560px)}
  #sm .panel{left:calc(8px + var(--sl));right:calc(8px + var(--sr));top:auto;bottom:calc(8px + var(--sb));width:auto;height:var(--ph)}
  #sm .top{right:calc(16px + var(--sr))}
  #sm .acts{right:calc(16px + var(--sr));bottom:calc(var(--ph) + 16px + var(--sb))}
  #sm .toast{left:50%;bottom:calc(var(--ph) + 70px)}
}`;

// openSpiritMaker({ parent, code, name, onClose, closeLabel, playHref }) -> { close, el, ... }
// code: the style to start from (default: this device's saved style); name: the player's name (default: saved).
// onClose(code, name) runs when the player taps
// the close button (closeLabel, default 'Done'); without onClose there is no close button. playHref adds a Play link.
// onPoke(code): your spirit was poked (tapped, hopped, flared, bowed): the game has it say something in its own voice
export function openSpiritMaker({ parent = document.body, code = savedStyleCode(), name = savedName(), onClose = null, closeLabel = 'Done', playHref = null, onPoke = null } = {}) {
  if (!document.getElementById('sm-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'sm-css', textContent: CSS }));
  const el = document.createElement('div'); el.id = 'sm';
  el.innerHTML = `<canvas></canvas>
  <div class="top"><div class="who"><h1>Spirit maker</h1><input data-name maxlength="${NAME_MAX}" placeholder="Your name" aria-label="Your name" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" value="${cleanName(name)}"></div>
    <button data-a="undo" aria-label="Undo">↶ Undo</button><button data-a="random">Surprise me</button>
    ${playHref ? `<a href="${playHref}"><button>Play ▶</button></a>` : ''}${onClose ? `<button data-a="close" class="on">${closeLabel}</button>` : ''}</div>
  <div class="acts"><button data-a="hop">Hop</button><button data-a="flare">Flare</button><button data-a="bow">Bow</button><button data-a="strut">Strut</button><button data-a="turn" class="on">Turn</button><button data-a="shuffle">Shuffle licks</button></div>
  <div class="panel"><div class="tabs">${TABS.map(t => `<button data-tab="${t.id}">${t.name}</button>`).join('')}</div><div class="body"></div></div>
  <div class="toast"></div>`;
  parent.append(el);
  const $ = s => el.querySelector(s), body = $('.body'), canvas = $('canvas'), nameIn = $('[data-name]');
  // the name: kept on this device as it is typed; Return (iPad: Done) just puts the keyboard away
  const nameNow = () => cleanName(nameIn.value);
  nameIn.addEventListener('input', () => saveName(nameIn.value));
  nameIn.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') nameIn.blur(); });

  // ---------------------------------------------------------------- the look
  let style = decodeStyle(code) || cleanStyle(STYLE_DEFAULT), tab = 'look', saveT = 0;
  const history = [];
  const codeNow = () => encodeStyle(style);
  function apply(patch, { record = true } = {}) {
    if (record) { history.push(codeNow()); if (history.length > 50) history.shift(); }
    style = cleanStyle({ ...style, ...patch });
    spirit.set(styleInk(style)); saveT = 0.3; measureT = 0.35; refresh();
  }
  const toastEl = $('.toast'); let toastT = 0;
  const toast = msg => { toastEl.textContent = msg; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.opacity = 0; }, 1600); };

  // ---------------------------------------------------------------- renderer, stage, spirit
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setClearColor(HAZE, 1);
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const post = postMat(rt.texture, 0), postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false; postScene.add(quad);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  for (const [r, c] of [[0.55, 0x2b3a40], [0.95, 0x141c22], [1.5, 0x0c1216]]) scene.add(polyline(circlePts(r, 40), c, { loop: true }));
  let spirit = makeInkSpirit({ ...INK_DEFAULTS, ...styleInk(style) }); scene.add(spirit.root);

  // ---------------------------------------------------------------- picture tiles: each option drawn on your spirit
  const TS = 112, thumbRT = new THREE.WebGLRenderTarget(TS, TS), thumbScene = new THREE.Scene(), thumbCam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const pix = new Uint8Array(TS * TS * 4), tc = Object.assign(document.createElement('canvas'), { width: TS, height: TS }), tctx = tc.getContext('2d'), img = tctx.createImageData(TS, TS);
  const thumbCache = new Map(), thumbQueue = [];
  function drawThumb(st, az = 0.6, head = false) {
    const key = encodeStyle(st) + '@' + az + (head ? 'h' : ''); if (thumbCache.has(key)) return thumbCache.get(key);
    const e = makeInkSpirit({ ...INK_DEFAULTS, ...styleInk(st), glow: 0, blobs: 0 }); thumbScene.add(e.root);
    thumbCam.position.set(Math.sin(az) * 6, 1.4, Math.cos(az) * 6); thumbCam.lookAt(0, 0.7, 0); thumbScene.updateMatrixWorld(true);
    for (let k = 0; k < 8; k++) { e.body.heading = 0; e.tick(1.3 + k / 20, 1 / 20, thumbCam); }
    // frame the spirit: its outline box in its view plane, up on its legs (or just the flame, for head = true)
    const B = e.body, wp = B.wirePts() || [];
    const top = B.lift + Math.max(B.bounds[3] * B.s, ...wp.map(p => p[1])), wide = Math.max(B.bounds[2] * B.s, -B.bounds[0] * B.s, head ? 0 : moveReach(B.o) * Math.sin(az) * B.s, ...wp.map(p => Math.hypot(p[0], p[2]))), y0 = head ? B.lift + B.bounds[1] * B.s : 0;
    const h = Math.max(top - y0, wide * 1.8, head ? 0.9 : 1.2) * 1.06, d = h / (2 * Math.tan(15 * Math.PI / 180)), cy = (top + y0) / 2;
    thumbCam.position.set(Math.sin(az) * d, cy + d * 0.1, Math.cos(az) * d); thumbCam.lookAt(0, cy, 0); thumbScene.updateMatrixWorld(true);
    e.tick(1.6, 1 / 20, thumbCam);
    renderer.setRenderTarget(thumbRT); renderer.clear(); renderer.render(thumbScene, thumbCam); renderer.readRenderTargetPixels(thumbRT, 0, 0, TS, TS, pix); renderer.setRenderTarget(null);
    for (let y = 0; y < TS; y++) img.data.set(pix.subarray((TS - 1 - y) * TS * 4, (TS - y) * TS * 4), y * TS * 4);
    tctx.putImageData(img, 0, 0); const url = tc.toDataURL();
    thumbScene.remove(e.root); e.root.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
    if (thumbCache.size > 300) thumbCache.delete(thumbCache.keys().next().value);
    thumbCache.set(key, url); return url;
  }
  const queueThumb = (imgEl, st, az, head = false) => { const key = encodeStyle(st) + '@' + az + (head ? 'h' : ''); if (thumbCache.has(key)) { imgEl.src = thumbCache.get(key); return; } thumbQueue.push({ imgEl, st, az, head }); };

  // ---------------------------------------------------------------- panel
  function sliderRow(k) {
    const f = STYLE_FIELDS[k], [a, b] = f.int || f, step = f.int ? 1 : (b - a) / 34;
    return `<label class="row"><span>${LABELS[k] || k}</span><input type="range" data-k="${k}" min="${a}" max="${b}" step="${step}" value="${style[k]}"></label>`;
  }
  function render() {
    const T = TABS.find(t => t.id === tab);
    for (const b of el.querySelectorAll('.tabs button')) b.classList.toggle('on', b.dataset.tab === tab);
    thumbQueue.length = 0;
    if (T.id === 'save') return renderSave();
    let html = '';
    if (T.tiles) html += `<h3>${T.title || T.name}</h3><div class="tiles">${T.tiles.map(o => `<button class="tile" data-tile="${o.id}"><img alt=""><span>${o.name}</span></button>`).join('')}</div>`;
    for (const k of T.swatches || []) { const [title, auto] = SWATCH_ROWS[k];
      html += `<h3>${title}</h3><div class="swatches" data-sw="${k}">${auto ? `<button class="same" data-c="-1">${auto}</button>` : ''}${PALETTE.map(c => `<button style="background:${hex(c)}" data-c="${c}" aria-label="${hex(c)}"></button>`).join('')}</div>`; }
    if (T.sliders) html += `<h3>Fine tune</h3>${T.sliders.map(sliderRow).join('')}`;
    body.innerHTML = html; refresh(true);
  }
  function renderSave() {
    body.innerHTML = `<h3>Your style code</h3>
      <div class="code"><input readonly data-code><button data-a="copy">Copy</button></div>
      <p class="note">Copy the code to keep this look or send it to someone. Paste a code here to wear it.</p>
      <textarea data-paste placeholder="Paste a style code (PC1-…)"></textarea>
      <div class="btns">${navigator.clipboard?.readText ? '<button data-a="paste">Paste</button>' : ''}<button data-a="load">Wear it</button></div>
      <h3>Wardrobe</h3><p class="note">Looks you keep stay on this device. Tap one to wear it.</p>
      <div class="kept"></div>
      <div class="btns"><button data-a="keep">Keep this look</button><button data-a="reset">Start over</button></div>`;
    refresh(true);
  }
  function refresh(full = false) {
    const T = TABS.find(t => t.id === tab);
    const codeEl = body.querySelector('[data-code]'); if (codeEl) codeEl.value = codeNow();
    for (const b of body.querySelectorAll('[data-tile]')) {
      const o = T.tiles.find(x => x.id === b.dataset.tile);
      b.classList.toggle('on', Object.entries(o.patch).every(([k, v]) => same(style[k], cleanStyle({ ...style, [k]: v })[k])));
      if (full) queueThumb(b.querySelector('img'), { ...style, ...o.patch }, T.az, T.head);
    }
    for (const g of body.querySelectorAll('[data-sw]')) for (const b of g.children) b.classList.toggle('on', same(+b.dataset.c, style[g.dataset.sw]));
    for (const i of body.querySelectorAll('input[data-k]')) if (document.activeElement !== i) i.value = style[i.dataset.k];
    const kept = body.querySelector('.kept');
    if (kept && full) { kept.innerHTML = keptStyles().map((c, i) => `<div class="tile-wrap"><button class="tile" data-kept="${i}"><img alt=""><span>#${i + 1}</span></button></div>`).join('') || '<p class="note">Nothing kept yet.</p>';
      keptStyles().forEach((c, i) => { const im = kept.querySelector(`[data-kept="${i}"] img`); queueThumb(im, decodeStyle(c), 0.6); });
      for (const w of kept.querySelectorAll('.tile-wrap')) { w.style.position = 'relative'; const i = +w.firstChild.dataset.kept; w.insertAdjacentHTML('beforeend', `<button class="x" data-unkeep="${i}" aria-label="Remove">✕</button>`); } }
    el.querySelector('[data-a="undo"]').disabled = !history.length;
  }
  let thumbsDirty = 0;
  const markThumbs = () => { thumbsDirty = 0.25; };

  // ---------------------------------------------------------------- input
  let strut = false, turn = true, sliding = false;
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !el.contains(b)) return;
    if (b.dataset.tab) { tab = b.dataset.tab; render(); body.scrollTop = 0; return; }
    if (b.dataset.tile) { const o = TABS.find(t => t.id === tab).tiles.find(x => x.id === b.dataset.tile); apply(o.patch); markThumbs(); if (tab === 'wear') spirit.jump(0.6); return; }
    if (b.parentElement?.dataset.sw) { apply({ [b.parentElement.dataset.sw]: +b.dataset.c }); markThumbs(); spirit.act('flare'); return; }
    if (b.dataset.kept) { const s = decodeStyle(keptStyles()[+b.dataset.kept]); if (s) { apply(s); toast('Wearing it'); spirit.jump(0.8); } return; }
    if (b.dataset.unkeep) { const l = keptStyles(); l.splice(+b.dataset.unkeep, 1); setKeptStyles(l); refresh(true); return; }
    const a = b.dataset.a;
    if (a === 'hop' || a === 'flare' || a === 'bow' || a === 'random') onPoke?.(codeNow(), a);
    if (a === 'hop') spirit.jump(1);
    else if (a === 'flare') spirit.act('flare');
    else if (a === 'bow') spirit.act('bow');
    else if (a === 'strut') { strut = !strut; b.classList.toggle('on', strut); }
    else if (a === 'turn') { turn = !turn; b.classList.toggle('on', turn); }
    else if (a === 'shuffle') { apply({ seed: 1 + (style.seed % 36) }); markThumbs(); }
    else if (a === 'undo') { const c = history.pop(); if (c) { apply(decodeStyle(c), { record: false }); markThumbs(); render(); } }
    else if (a === 'random') { apply(surprise()); markThumbs(); render(); spirit.jump(1); spirit.act('flare'); }
    else if (a === 'copy') copyCode();
    else if (a === 'paste') navigator.clipboard.readText().then(t => { body.querySelector('[data-paste]').value = t; wear(t); }).catch(() => toast('Paste into the box, then tap Wear it'));
    else if (a === 'load') wear(body.querySelector('[data-paste]').value);
    else if (a === 'keep') { const l = keptStyles().filter(c => c !== codeNow()); l.unshift(codeNow()); setKeptStyles(l); toast('Kept in your wardrobe'); refresh(true); }
    else if (a === 'reset') { apply(STYLE_DEFAULT); markThumbs(); toast('Back to the starter spirit'); }
    else if (a === 'close') close(true);
  });
  body.addEventListener('pointerdown', e => { if (e.target.matches('input[type=range]')) { history.push(codeNow()); sliding = true; } });
  body.addEventListener('input', e => { const i = e.target; if (!i.dataset.k) return; apply({ [i.dataset.k]: +i.value }, { record: false }); });
  body.addEventListener('change', e => { if (e.target.dataset.k) { sliding = false; markThumbs(); } });
  function wear(text) {
    const s = decodeStyle(text || ''); if (!s) { toast("That isn't a style code"); return; }
    apply(s); markThumbs(); spirit.jump(0.8); spirit.act('flare'); toast('Wearing the pasted look');
  }
  function copyCode() {
    const c = codeNow(), inp = body.querySelector('[data-code]');
    const fallback = () => { inp.focus(); inp.select(); inp.setSelectionRange(0, c.length); let ok = false; try { ok = document.execCommand('copy'); } catch {} toast(ok ? 'Copied' : 'Code selected: copy it from the box'); };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(c).then(() => toast('Copied'), fallback); else fallback();
  }
  function surprise() {
    const pick = a => a[Math.floor(Math.random() * a.length)], r = (a, b) => a + Math.random() * (b - a);
    const col = pick(PALETTE), acc = Math.random() < 0.45 ? pick(ACC_IDS.slice(1)) : 'none';   // often bare: the base look is the silhouette
    return { form: pick(FORM_IDS), height: r(0.7, 1.4), width: r(0.85, 1.2), side: r(0.8, 1.25), spread: r(0.85, 1.2), lean: Math.random() < 0.7 ? 0 : r(-0.5, 0.5), hook: Math.random() < 0.6 ? 0 : r(-0.7, 0.7), taper: r(0.8, 1.3),
      ...pick(FIRES.slice(1)).patch, ...pick(LEGS).patch, acc, color: col,
      wire: Math.random() < 0.4 ? pick(PALETTE.filter(c => c !== col)) : -1, color2: Math.random() < 0.45 ? pick(PALETTE.filter(c => c !== col)) : -1,
      legColor: Math.random() < 0.3 ? pick(PALETTE) : -1, accSize: r(0.85, 1.25), accTilt: Math.random() < 0.5 ? 0 : r(-1, 1),
      seed: 1 + Math.floor(Math.random() * 36), heat: r(0.4, 0.9) };
  }
  // drag the stage to turn your spirit, tap it to make it hop
  let drag = null, baseHeading = 0, idleT = 0;
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, h: baseHeading, moved: false }; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 6) drag.moved = true; if (drag.moved) { baseHeading = drag.h + dx * 0.012; idleT = 3; } });
  const up = () => { if (drag && !drag.moved) { if (!spirit.jump(0.7)) spirit.act('flare'); onPoke?.(codeNow(), 'tap'); } drag = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', () => { drag = null; });

  // ---------------------------------------------------------------- loop
  let W = 1, H = 1, raf = 0, last = performance.now(), t = 0, strutA = 0, closed = false, view = null, measureT = 0.1;
  function resize() {
    W = el.clientWidth || innerWidth; H = el.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
    const sc = Math.min(1, 520 / H); rt.setSize(Math.max(4, Math.round(W * sc)), Math.max(4, Math.round(H * sc))); post.uniforms.res.value.set(rt.width, rt.height);
    cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(resize); ro.observe(el); resize();
  // how tall and wide the spirit stands at rest: its flame parts and wire accessory, still and unflared, up on its legs
  const restF = newFrame(80);
  function restSize() {
    const o = { ...INK_DEFAULTS, ...styleInk(style), flicker: 0, sway: 0, licks: 0 }, F = o.form ? genForm(o, 0, restF) : genPrims(o, 0, restF), P = F.P, lift = restLift(o); let top = 0, half = 0;
    for (let i = 0; i < F.n; i++) for (const q of [0, 4]) { const o = i * 8 + q, r = P[o + 3]; top = Math.max(top, P[o + 1] + r); half = Math.max(half, Math.hypot(P[o], P[o + 2]) + r); }
    for (const p of accessoryStrand(o, F, 0) || []) { top = Math.max(top, p[1]); half = Math.max(half, Math.hypot(p[0], p[2])); }
    return { top: Math.max(1.2, lift + top), half: Math.max(0.3, half, moveReach(o) * 0.75) };
  }
  function frame(now) {
    if (closed) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt; U.time.value = now / 1000;
    // where the stage is: left of the panel (landscape) or above it (portrait)
    const pr = $('.panel').getBoundingClientRect(), side = pr.top > H * 0.3 ? 'bottom' : 'right';
    const freeW = side === 'right' ? pr.left : W, freeH = side === 'right' ? H : pr.top;
    // framing: the spirit's resting size (body + wire accessory standing on its legs), never its hops, flares or sparks.
    // Measured a moment after the look changes, and only reframed when the size really changes.
    const B = spirit.body;
    if (measureT > 0 && (measureT -= dt) <= 0) { const m = restSize(), v = view?.want;
      if (!v || Math.abs(m.top - v.top) > v.top * 0.18 || Math.abs(m.half - v.half) > v.half * 0.25) view = { top: view?.top ?? m.top, half: view?.half ?? m.half, want: m }; }
    if (view) { const k = Math.min(1, dt * 2.5);   // about a second, then it holds still
      for (const key of ['top', 'half']) { const w = view.want[key]; view[key] = Math.abs(w - view[key]) < w * 0.004 ? w : view[key] + (w - view[key]) * k; } }
    const vt = view?.top ?? 1.6, vh = view?.half ?? 0.5;
    const tanH = Math.tan(15 * Math.PI / 180), Hw = Math.max(vt * 1.5 * H / freeH, (vh + 0.45) * 2.4 * H / freeW), d = Hw / (2 * tanH);
    cam.position.set(0, vt * 0.5 + d * 0.16, d); cam.lookAt(0, vt * 0.47, 0);
    cam.setViewOffset(W, H, side === 'right' ? (W - freeW) / 2 : 0, side === 'bottom' ? (H - freeH) / 2 : 0, W, H);
    // idle: turn to show off, strut in a ring, come back to the middle
    idleT = Math.max(0, idleT - dt);
    if (strut) { strutA += dt * 0.9; const tx = Math.sin(strutA) * 0.45, tz = Math.cos(strutA) * 0.45; spirit.drive((tx - B.pos.x) * 4, (tz - B.pos.z) * 4); }
    else { const d = Math.hypot(B.pos.x, B.pos.z); spirit.drive(d > 0.03 ? -B.pos.x * 3 : 0, d > 0.03 ? -B.pos.z * 3 : 0);
      if (d < 0.1) { const want = baseHeading + (turn && !idleT && !drag ? Math.sin(t * 0.45) * 0.9 : 0), a = Math.atan2(Math.sin(want - B.heading), Math.cos(want - B.heading)); B.heading += a * Math.min(1, dt * (drag ? 14 : 3)); } }
    spirit.tick(t, dt, cam);
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    renderer.setRenderTarget(null); renderer.setViewport(0, 0, W, H); renderer.render(postScene, postCam);
    // picture tiles: a few per frame, after the look settles
    if (saveT > 0 && (saveT -= dt) <= 0) saveStyleCode(codeNow());
    if (thumbsDirty > 0 && !sliding && (thumbsDirty -= dt) <= 0) refresh(true);
    for (let n = 0; n < 3 && thumbQueue.length; n++) { const q = thumbQueue.shift(); if (q.imgEl.isConnected) q.imgEl.src = drawThumb(q.st, q.az, q.head); }
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  function close(fromButton = false) {
    if (closed) return; closed = true; cancelAnimationFrame(raf); ro.disconnect(); saveStyleCode(codeNow()); saveName(nameNow());
    renderer.dispose(); rt.dispose(); thumbRT.dispose(); renderer.forceContextLoss?.(); el.remove();
    if (fromButton && onClose) onClose(codeNow(), nameNow());
  }
  render();
  const api = { el, close, get view() { return view && { top: view.top, half: view.half }; }, get style() { return style; }, get code() { return codeNow(); }, get name() { return nameNow(); }, apply, wear, setTab(id) { tab = id; render(); },
    turnTo(h) { baseHeading = h; turn = false; el.querySelector('[data-a="turn"]').classList.remove('on'); },
    get pendingThumbs() { return thumbQueue.length + (thumbsDirty > 0 ? 1 : 0); }, get spirit() { return spirit; } };
  return api;
}
