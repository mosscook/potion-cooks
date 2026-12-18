// The Overseer's waymarks (sim/waymarks.js) in the client: stars, warnings and trails on the ground out in the forest
// (so the steerer and anyone outside can see them), the same marks on the Map station's chart and the local minimap,
// and their toasts. A pin the Overseer drops is an ordinary navigation marker: the gold beacon (game/nav-marker.js)
// and the chart's numbered pins draw it.
//
// On the ground: a trail is a line of paper arrows lying along it, pointing the way it was flown; a star is a badge
// floating over a small ring; a warning is a badge over a spiky ring. Badges keep their size on screen, so a star far
// off still catches the eye.
import * as THREE from 'three';
import { halo, polyline, PAPER } from '../../art/assets.js';
import { paperMat } from '../../art/paper.js';
import { icon } from '../icons.js';

export const WAYMARK_LOOK = { star: 0xffe27a, warn: 0xff6a4a, trail: 0x8fe8ff };
const BADGE = 0.07;          // a badge's size on screen (a share of the view's height)
const SEE = 110;             // marks farther than this from the beetle are not drawn outside
const ARROW_GAP = 2.4;       // an arrow every this far along a trail
const css = hex => '#' + hex.toString(16).padStart(6, '0');
const NAMES = { star: 'Star', warn: 'Warning' };

// a waymark's badge: its icon, dark, on a disc of its colour (a trap's badge is the other way round, so the two read apart)
const TEX = new Map();
function badgeTexture(name, color) {
  const key = name + color; if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; TEX.set(key, tex);
  const g = c.getContext('2d');
  g.fillStyle = css(color); g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
  g.lineWidth = 5; g.strokeStyle = '#16122a'; g.beginPath(); g.arc(48, 48, 38, 0, Math.PI * 2); g.stroke();
  const svg = icon(name).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace(/currentColor/g, '#16122a')
    .replace('>', '><style>.f{fill:#16122a}.t{fill:#16122a;fill-opacity:.3}</style>');
  const img = new Image();
  img.onload = () => { g.drawImage(img, 22, 20, 52, 52); tex.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return tex;
}

// a flat material for marks lying on the ground: cut paper that glows a little, or plain colour in the line look
const groundMat = (color, glow = 0.45) => PAPER.on ? paperMat({ color, glow }) : new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });

// the arrows along a trail (flat x, z pairs), as triangles lying on the ground: positions for a BufferGeometry
function trailArrows(pts, y, size = 1) {
  const out = []; let carry = ARROW_GAP * 0.5;
  for (let k = 0; k + 3 < pts.length; k += 2) {
    const ax = pts[k], az = pts[k + 1], bx = pts[k + 2], bz = pts[k + 3], len = Math.hypot(bx - ax, bz - az); if (len < 1e-3) continue;
    const fx = (bx - ax) / len, fz = (bz - az) / len, rx = fz, rz = -fx;
    for (let d = carry; d < len; d += ARROW_GAP) {
      const cx = ax + fx * d, cz = az + fz * d, P = (f, r) => { const x = cx + (fx * f + rx * r) * size, z = cz + (fz * f + rz * r) * size; return [x, y(x, z), z]; };
      const tip = P(0.7, 0), R = P(-0.35, 0.6), N = P(-0.05, 0), L = P(-0.35, -0.6);
      out.push(...tip, ...R, ...N, ...tip, ...N, ...L);
    }
    carry = ((carry - len) % ARROW_GAP + ARROW_GAP) % ARROW_GAP;
  }
  return new Float32Array(out);
}
// a spiky ring lying on the ground round (x, z): the warning's mark (triangles pointing out)
function spikyRing(r, y, n = 12) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2;
    const p = (ang, rr) => [Math.sin(ang) * rr, 0, Math.cos(ang) * rr];
    out.push(...p(a, r * 0.8), ...p(m, r * 1.15), ...p(b, r * 0.8));   // a spike
    out.push(...p(a, r * 0.8), ...p(b, r * 0.8), ...p(b, r * 0.68), ...p(a, r * 0.8), ...p(b, r * 0.68), ...p(a, r * 0.68));   // the band
  }
  return new Float32Array(out);
}
function plainRing(r, n = 24) {
  const out = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, p = (ang, rr) => [Math.sin(ang) * rr, 0, Math.cos(ang) * rr];
    out.push(...p(a, r), ...p(b, r), ...p(b, r * 0.78), ...p(a, r), ...p(b, r * 0.78), ...p(a, r * 0.78)); }
  return new Float32Array(out);
}
const mesh = (pos, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m; };
const trailKey = t => t.pts.length + ':' + t.pts[0] + ',' + t.pts[1];
const spotKey = s => s.k + s.x + ',' + s.z;

export const client = {
  id: 'waymarks',
  toasts: {
    waymarked: (e, me, ui) => ui.toast(`${NAMES[e.k]} marked`, css(WAYMARK_LOOK[e.k])),
    waymarkGone: (e, me, ui) => ui.toast(`${NAMES[e.k]} taken away`, ui.GREY),
    trailStart: (e, me, ui) => ui.toast('Laying a trail', css(WAYMARK_LOOK.trail)),
    trailDone: (e, me, ui) => ui.toast('Trail marked', css(WAYMARK_LOOK.trail)),
    trailGone: (e, me, ui) => ui.toast('Trail taken away', ui.GREY),
  },
  // out in the forest
  view({ scene, world, hgt }) {
    const trailMat = groundMat(WAYMARK_LOOK.trail, 0.6), y = (x, z) => hgt(x, z) + 0.09;
    const trails = new Map(), spots = new Map();
    const starRing = plainRing(1.3), warnRing = spikyRing(2.4, 10);
    function spotView(s) {
      const g = new THREE.Group(), col = WAYMARK_LOOK[s.k];
      const ring = mesh(s.k === 'warn' ? warnRing : starRing, groundMat(col)); ring.position.y = 0.1; g.add(ring);
      g.add(polyline([[0, 0.2, 0], [0, 3.1, 0]], col, { o: 0.8 }));
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(s.k, col), transparent: true, depthWrite: false, sizeAttenuation: false, fog: false }));
      badge.scale.setScalar(BADGE); badge.position.y = 3.6; badge.renderOrder = 3; g.add(badge);
      const glow = halo(col, 4, 0.35); glow.position.y = 0.6; g.add(glow);
      g.position.set(s.x, hgt(s.x, s.z), s.z); scene.add(g);
      return { g, badge, ring };
    }
    function sync(S, I, dt, time) {
      const W = S.waymarks, B = I.beetle; if (!W) return;
      // trails: rebuilt when they change (a point laid or walked)
      const live = new Set();
      W.trails.forEach(t => {
        const k = trailKey(t); live.add(k); if (trails.has(k)) return;
        const m = mesh(trailArrows(t.pts, y, 1.25), trailMat); m.renderOrder = 1; scene.add(m); trails.set(k, m);
      });
      for (const [k, m] of trails) if (!live.has(k)) { scene.remove(m); m.geometry.dispose(); trails.delete(k); }
      // stars and warnings
      const here = new Set();
      for (const s of W.spots) {
        const k = spotKey(s); here.add(k); let v = spots.get(k); if (!v) { v = spotView(s); spots.set(k, v); }
        v.g.visible = Math.abs(s.z - B.z) < SEE && Math.abs(s.x - B.x) < SEE;
        v.badge.position.y = 3.6 + Math.sin(time * 2 + s.x) * 0.15;
        v.ring.rotation.y = s.k === 'warn' ? time * 0.3 : 0;
      }
      for (const [k, v] of spots) if (!here.has(k)) { scene.remove(v.g); v.ring.geometry.dispose(); spots.delete(k); }
    }
    return { sync, onEvent: () => false };
  },
  // on the Map station's chart and the local minimap (map-view.js)
  chart({ scene, world, over }) {
    const trails = new Map(), spots = new Map();
    function trailView(t) {
      const g = new THREE.Group(), P = [];
      for (let k = 0; k < t.pts.length; k += 2) P.push(new THREE.Vector3(t.pts[k], 0, t.pts[k + 1]));
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(P), new THREE.LineDashedMaterial({ color: WAYMARK_LOOK.trail, dashSize: 1.2, gapSize: 0.9 }));
      line.computeLineDistances(); g.add(line);
      const arrows = mesh(trailArrows(t.pts, () => 0, 1.4), new THREE.MeshBasicMaterial({ color: WAYMARK_LOOK.trail, side: THREE.DoubleSide })); g.add(arrows);
      g.position.y = 2.6; scene.add(over(g)); return g;
    }
    function spotView(s) {
      const g = new THREE.Group(), col = WAYMARK_LOOK[s.k];
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(s.k, col), transparent: true, depthWrite: false }));
      sp.scale.setScalar(4); g.add(sp); g.add(halo(col, 6, 0.3));
      if (s.k === 'warn') g.add(mesh(spikyRing(3.6), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, transparent: true, opacity: 0.6 })));
      g.position.set(s.x, 3.2, s.z); scene.add(over(g)); return g;
    }
    const drop = (map, keep) => { for (const [k, g] of map) if (!keep.has(k)) { scene.remove(g); g.traverse(c => c.geometry?.dispose()); map.delete(k); } };
    return {
      sync(S) {
        const W = S.waymarks; if (!W) return;
        const tk = new Set(), sk = new Set();
        for (const t of W.trails) { if (t.pts.length < 4) continue; const k = trailKey(t); tk.add(k); if (!trails.has(k)) trails.set(k, trailView(t)); }
        for (const s of W.spots) { const k = spotKey(s); sk.add(k); if (!spots.has(k)) spots.set(k, spotView(s)); }
        drop(trails, tk); drop(spots, sk);
      },
    };
  },
};
