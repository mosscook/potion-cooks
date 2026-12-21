// Forage pins (sim/calls.js) on the maps and in the forest: what the Bar's shelf lacks, where to find it.
//   the Map station's chart   a jar badge in the ingredient's colour over the plant: it needs doing now, so it shows
//                             without a lens (game/symbols.js)
//   the minimap round an avatar   a dot in its colour, pulsing (minimaps are always dots)
//   out in the forest          a soft column of light in its colour over the plant, and a ring at its foot: a thing,
//                             not an icon, so foragers see it from afar
// The bubbles every iPad sees when a pin goes up or is met are game/calls.js.
import * as THREE from 'three';
import { icon } from '../icons.js';
import { chartMark, chartStyle } from '../symbols.js';

const css = hex => '#' + hex.toString(16).padStart(6, '0');
// a pin's badge: a little jar in the ingredient's colour with its icon on it, dark
const TEX = new Map();
function jarTexture(g) {
  if (TEX.has(g.id)) return TEX.get(g.id);
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; TEX.set(g.id, tex);
  const x = c.getContext('2d');
  x.fillStyle = '#6a4a30'; x.fillRect(30, 6, 36, 14);   // the lid
  x.fillStyle = css(g.color); x.beginPath(); x.roundRect(14, 18, 68, 72, 18); x.fill();
  x.lineWidth = 5; x.strokeStyle = '#16122a'; x.beginPath(); x.roundRect(20, 24, 56, 60, 13); x.stroke();
  const svg = icon(g.id).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace(/currentColor/g, '#16122a')
    .replace('>', '><style>.f{fill:#16122a}.t{fill:#16122a;fill-opacity:.3}</style>');
  const img = new Image();
  img.onload = () => { x.drawImage(img, 26, 30, 44, 48); tex.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return tex;
}

export const client = {
  id: 'calls',
  chart({ scene, world, over }) {
    const ING = world.content.ingredients || [], marks = new Map();   // ingredient -> its mark
    const markOf = k => { if (!marks.has(k)) marks.set(k, chartMark({ scene, over, color: ING[k].color, tex: jarTexture(ING[k]), size: 5.5, y: 3.4, lens: 'pins' })); return marks.get(k); };
    // (the marks' lens 'pins' is only a name for tests to count them by, game/symbols.js chartShown: no lens hides them)
    return {
      lens: null,
      sync(S, time, view) {
        const on = new Set();
        for (const q of S.calls?.pins || []) {
          if (!(q.p >= 0) || !ING[q.k]) continue;
          const p = world.plants[q.p], m = markOf(q.k), st = chartStyle(view, null);
          m.set(st, p.x, p.z, st === 'dot' ? 1.6 + 0.5 * Math.sin(time * 5) : 1 + 0.1 * Math.sin(time * 4)); on.add(q.k);
        }
        for (const [k, m] of marks) if (!on.has(k)) m.set(null);
      },
      count: S => (S.calls?.pins || []).filter(q => q.p >= 0).length,
    };
  },
  view({ scene, world, hgt }) {
    const ING = world.content.ingredients || [], beams = [];
    const glow = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const COL = new THREE.CylinderGeometry(0.22, 0.5, 9, 10, 1, true).translate(0, 4.5, 0), RING = new THREE.RingGeometry(0.9, 1.15, 28).rotateX(-Math.PI / 2);
    function beam(j) {
      if (beams[j]) return beams[j];
      const g = new THREE.Group(), col = new THREE.Mesh(COL, glow(0xffffff, 0.28)), ring = new THREE.Mesh(RING, glow(0xffffff, 0.7));
      ring.position.y = 0.06; g.add(col, ring); g.visible = false; scene.add(g);
      return (beams[j] = { g, col, ring });
    }
    return {
      sync(S, I, dt, time) {
        const pins = (S.calls?.pins || []).filter(q => q.p >= 0 && ING[q.k]);
        pins.forEach((q, j) => {
          const b = beam(j), p = world.plants[q.p], c = ING[q.k].color;
          b.g.visible = true; b.g.position.set(p.x, p.y ?? hgt(p.x, p.z), p.z);
          b.col.material.color.setHex(c); b.ring.material.color.setHex(c);
          b.col.material.opacity = 0.2 + 0.08 * Math.sin(time * 3 + j); b.ring.scale.setScalar(1 + 0.15 * Math.sin(time * 4 + j));
        });
        for (let j = pins.length; j < beams.length; j++) beams[j].g.visible = false;
      },
      onEvent: () => false,
    };
  },
};
