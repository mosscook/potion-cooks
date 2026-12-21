// Symbols on the maps and in the forest (asked 2026-12-20: "too many icons on the map in general. Remove the symbols that
// litter the map, and maybe show them only when you get closer or in special view modes"; keep things in a little
// bag and a menu, as Zelda does). One rule for every feature, so the clutter doesn't creep back:
//
//   - The forest shows things, not icons. An icon badge floating over something (a trap's clearer, a waymark's star)
//     shows only up close (looks.symbols.near). Farther off you see its colour: the thing itself, its ring, its glow.
//     The UFO and the Kite are the scouts: they see badges from much farther (looks.symbols.scout).
//   - The Map station's chart shows the route, the cafe, the avatars, the family's own pins and waymarks, and what is
//     urgent right now (a wave about to hatch, a trap holding someone). Everything else is behind a lens in the Map's
//     bag (game/map-bag.js): forage, traps, mines, nests, travellers. A lens that is on shows its layer with icons.
//   - The minimap round an avatar is always quiet: plain dots in a thing's colour, never icons. It only covers the ground
//     round you, so it is already the "closer" view.
//   - Colours, not icons, tell what a mark is for (no seat icons on boss focus points, colours only).
//
// For a feature's chart(): sync(S, time, view) gets view = { local, lens(id) } and asks chartStyle() how to draw each
// mark: 'badge' (its icon), 'dot' (a plain colour) or null (hidden). chartMark() makes a mark that can be either.
// For a feature's view(): badgeFade(x, z) says how much of a floating badge to show (0..1) for whoever is looking.
import * as THREE from 'three';
import { halo } from '../art/assets.js';
import { LOOKS } from '../content/looks.js';

const SYM = { near: [8, 14], scout: [40, 55], dot: 0.9, ...(LOOKS.symbols || {}) };
export const SYMBOLS = SYM;

// ---------------------------------------------------------------- the Map's lenses (what the bag can show)
// id: the layer a feature's chart marks belong to; icon: game/icons.js; name: for screen readers (the card is icons only)
export const LENSES = [
  { id: 'forage', icon: 'emberberry', name: 'Forage', color: '#8be36b' },
  { id: 'traps', icon: 'trap', name: 'Traps', color: '#fff1cc' },   // (each trap kind has its own colour: the lens is neutral)
  { id: 'mines', icon: 'mine', name: 'Mines', color: '#ff5a4a' },   // MINE_LOOK.core
  { id: 'nests', icon: 'wave', name: 'Nests', color: '#c9a6ff' },   // the nests' violet (features/waves.js)
  { id: 'folk', icon: 'talk', name: 'Travellers', color: '#ffd98a' },
];
const KEY = 'potionCooks.lenses';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const on = new Set(read().filter(id => LENSES.some(l => l.id === id)));
export const lenses = {
  has: id => on.has(id),
  set(id, v = !on.has(id)) {
    if (!LENSES.some(l => l.id === id)) return;
    if (v) on.add(id); else on.delete(id);
    try { localStorage.setItem(KEY, JSON.stringify([...on])); } catch { /* storage blocked */ }
  },
  get list() { return [...on]; },
};

// how a chart mark in layer `lens` draws: on the minimap a dot, on the Map chart its badge if the lens is on, else
// nothing, unless it is urgent (alert), which shows on the chart as a dot even with its lens off
// the view a chart's sync gets when nobody says: the Map chart with the remembered lenses
export const CHART_VIEW = { local: false, lens: id => on.has(id) };
export function chartStyle(view = CHART_VIEW, lens, { alert = false } = {}) {
  if (view.local) return 'dot';
  if (!lens || view.lens?.(lens)) return 'badge';
  return alert ? 'dot' : null;
}

// one mark on a chart that can be a badge (a sprite with the icon texture `tex`, and a soft halo) or a plain dot in
// `color`; `over` is map-view's (drawn over the fog). m.set(style, x, z, scale) places it; style null hides it.
// lens: the layer it belongs to, only so tests can count what shows (chartShown)
const DOT_GEO = new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2), MARKS = [];
export function chartShown(lens) {
  const n = { badge: 0, dot: 0 };
  for (const m of MARKS) if (m.lens === lens && m.style) n[m.style]++;
  return n;
}
export function chartMark({ scene, over, color, tex, size = 4, y = 3, lens = null }) {
  const g = new THREE.Group();
  const badge = new THREE.Group();
  if (tex) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.scale.setScalar(size); badge.add(s); }
  badge.add(halo(color, size * 1.5, 0.3));
  const dot = new THREE.Mesh(DOT_GEO, new THREE.MeshBasicMaterial({ color, transparent: true })); dot.scale.setScalar(SYM.dot);
  g.add(badge, dot); g.visible = false; g.position.y = y; scene.add(over ? over(g) : g);
  const m = {
    g, badge, dot, lens, style: null,
    set(style, x, z, k = 1) {
      m.style = style || null; g.visible = !!style; if (!style) return;
      g.position.set(x, y, z); badge.visible = style === 'badge'; dot.visible = style === 'dot';
      (style === 'badge' ? badge : dot).scale.setScalar(k * (style === 'dot' ? SYM.dot : 1));
    },
  };
  MARKS.push(m); return m;
}

// ---------------------------------------------------------------- floating badges in the forest
// who is looking, set by main.js every frame: where (my avatar out in the forest, else the cafe) and whether it is a
// scout's view (the UFO, the Kite)
const sight = { x: 0, z: 0, scout: false };
export function setSight(x, z, scout = false) { sight.x = x; sight.z = z; sight.scout = !!scout; }
export const getSight = () => ({ ...sight });
// how much of a badge over (x, z) shows: 1 within the near distance, fading to 0 at the far one
export function badgeFade(x, z) {
  const [n, f] = sight.scout ? SYM.scout : SYM.near, d = Math.hypot(x - sight.x, z - sight.z);
  return d <= n ? 1 : d >= f ? 0 : 1 - (d - n) / (f - n);
}
