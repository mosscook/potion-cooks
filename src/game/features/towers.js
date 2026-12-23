// The Bird's towers (sim/towers.js), in the client: the winged seeds flying round each Bird, the towers they open into
// (spinning down first), the kettle's squirts, a beacon's beam out in the forest and its star on the maps, and their
// toasts. The buttons are in game/bird-ui.js, the models in art/towers.js.
import * as THREE from 'three';
import { makeTower, makeSeeds, makeMists, TOWER_TINT } from '../../art/towers.js';
import { TOWER_KINDS, seedOf, towerStat, isBird } from '../../sim/index.js';

const NAMES = { kettle: 'Kettle', net: 'Net', beacon: 'Beacon', scout: 'Scout' }, css = hex => '#' + hex.toString(16).padStart(6, '0');
export const towerName = kind => NAMES[kind] || 'Tower';
const mineOnly = fn => (e, me, ui) => { if (e.pid === me?.id) fn(e, me, ui); };

export const client = {
  id: 'towers',
  toasts: {
    towerBroken: (e, me, ui) => ui.toast(`${NAMES[e.kind]} broken`, '#c08aff'),
    towerBack: mineOnly((e, me, ui) => { if (e.why === 'far') ui.toast(`${NAMES[e.kind]} flew home`, css(TOWER_TINT[e.kind])); }),
    towerSoaked: (e, me, ui) => { if (e.by === me?.id) ui.toast(`${NAMES[e.kind]} mended`, '#ffffff'); },
    towerNo: mineOnly((e, me, ui) => { const m = { spot: 'Not here', out: 'Already out', mend: 'Still mending' }[e.why]; if (m) ui.toast(m, ui.GREY); }),
    beaconMet: (e, me, ui) => ui.toast('At the beacon', css(TOWER_TINT.beacon)),
    scoutDone: mineOnly((e, me, ui) => ui.toast('The scout is waiting', css(TOWER_TINT.scout))),
  },
  positions(S, put) { for (const t of S.towers || []) if (t.kind === 'scout') put('T', t); },
  view({ scene, world, inkOf: lookInk, hgt, pop, avatarArt, avatarView, spiritPoint }) {
    const TW = world.content.balance.towers, views = new Map(), flocks = new Map(), mists = makeMists(scene), falls = new Map(), gone = [];
    const inkOf = (S, pid) => lookInk(S.players[pid]?.look), v3 = new THREE.Vector3(), from = new THREE.Vector3();
    const stats = t => ({ radius: t.kind === 'net' ? towerStat(world, t, 'radius') : 0, tank: t.kind === 'kettle' ? towerStat(world, t, 'tank') : 0, open: TW.open });
    function sync(S, I, dt, time) {
      const seen = new Set();
      for (const t of S.towers || []) {
        let v = views.get(t.id); seen.add(t.id);
        if (!v) { v = makeTower(t.kind, { color: inkOf(S, t.by) }); scene.add(v.root); views.set(t.id, v); if (t.fall > 0) falls.set(t.id, { t: 0, T: t.fall }); }
        let y = t.y, s = t;
        if (t.kind === 'scout') s = { ...t, ...I.pos('T', t) };
        else if (t.fall > 0) {   // spinning down, on a clock of its own so it glides between states; drifting round a little as it comes
          const f = falls.get(t.id) || { t: 0, T: Math.max(0.1, t.fall) }; falls.set(t.id, f); f.t = Math.min(f.T, f.t + dt);
          const k = f.t / f.T, r = (1 - k) * 0.35; y = t.y0 + (t.y - t.y0) * (k * 0.75 + k * k * 0.25); s = { ...t, x: t.x + Math.cos(time * 5) * r, z: t.z + Math.sin(time * 5) * r };
        } else if (falls.has(t.id)) falls.delete(t.id);
        v.update(s, dt, time, stats(t), t.kind === 'scout' ? s.y : y);
      }
      for (const [id, v] of views) if (!seen.has(id)) { scene.remove(v.root); v.dispose(); views.delete(id); falls.delete(id); }
      // the seeds each Bird has with it
      const flying = new Set();
      for (const p of Object.values(S.players)) {
        const art = isBird(p) && avatarArt(p.id), w = art && avatarView(p.id); if (!art?.body || !w) continue;
        flying.add(p.id); let f = flocks.get(p.id); if (!f) { f = makeSeeds({ color: inkOf(S, p.id) }); scene.add(f.root); flocks.set(p.id, f); }
        f.update(TOWER_KINDS.map(kind => ({ kind, ...seedOf(S, p.id, kind) })), art.body, { x: w.vx || 0, y: w.vy || 0, z: w.vz || 0 }, dt, time);
      }
      for (const [pid, f] of flocks) if (!flying.has(pid)) { scene.remove(f.root); f.dispose(); flocks.delete(pid); }
      mists.step(dt);
    }
    function onEvent(e) {
      const v = views.get(e.id);
      switch (e.type) {
        case 'towerMist': {
          const tos = []; for (const sid of e.sids) { const p = spiritPoint(sid, v3); if (p) tos.push({ x: p.x, y: p.y, z: p.z }); }
          if (v && tos.length) { v.aim(tos[0].x, tos[0].z); const a = Math.atan2(tos[0].x - e.x, tos[0].z - e.z); from.set(e.x + Math.sin(a) * 1.2, hgt(e.x, e.z) + 1.5, e.z + Math.cos(a) * 1.2); mists.add(from, tos); }
          return true;
        }
        case 'towerHit': v?.hit(); return true;
        case 'netCaught': v?.hit(0.6); return true;
        case 'towerRooted': pop(TOWER_TINT[e.kind], e.x, hgt(e.x, e.z) + 0.3, e.z, 1.6, 0.6); return true;
        case 'towerSoaked': pop(0xffffff, e.x, hgt(e.x, e.z) + 0.8, e.z, 2, 0.8); return true;
        case 'towerBack': pop(TOWER_TINT[e.kind], e.x, e.y + 0.6, e.z, 1.6, 0.8); return true;
        case 'towerBroken': pop(0xc08aff, e.x, hgt(e.x, e.z) + 0.8, e.z, 1.8, 0.8); return true;
        case 'towerDrop': case 'towerNo': case 'scoutDone': case 'beaconMet': return true;
      }
      return false;
    }
    return { sync, onEvent, get towers() { return views; }, get flocks() { return flocks; } };
  },
  // on the Map and the minimap: a beacon is a star in its light with a ring opening round it, for everyone; the others
  // plain dots in their colour (game/symbols.js)
  chart({ scene, world, over }) {
    const marks = new Map(), flat = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); return g; };
    const star = [], ring = [], p = (a, r) => [Math.sin(a) * r, 0, Math.cos(a) * r], TAU = Math.PI * 2;
    for (let k = 0; k < 8; k++) star.push(0, 0, 0, ...p(k / 8 * TAU, k % 2 ? 0.7 : 2.4), ...p((k + 1) / 8 * TAU, k % 2 ? 2.4 : 0.7));
    for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, b = (k + 1) / 20 * TAU; ring.push(...p(a, 1), ...p(b, 1), ...p(b, 0.86), ...p(a, 1), ...p(b, 0.86), ...p(a, 0.86)); }
    const GEO = { star: flat(star), ring: flat(ring), dot: new THREE.CircleGeometry(1, 6).rotateX(-Math.PI / 2) };
    const mesh = (geo, color) => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true }));
    function mark(kind) {
      const g = new THREE.Group(), col = TOWER_TINT[kind], ring = kind === 'beacon' ? mesh(GEO.ring, col) : null;
      g.add(mesh(kind === 'beacon' ? GEO.star : GEO.dot, col)); if (ring) g.add(ring); g.userData.ring = ring; g.position.y = 3.2; scene.add(over(g)); return g;
    }
    return {
      sync(S, time = 0) {
        const live = new Set();
        for (const t of S.towers || []) {
          live.add(t.id); let g = marks.get(t.id); if (!g) { g = mark(t.kind); marks.set(t.id, g); }
          g.position.x = t.x; g.position.z = t.z; g.children[0].material.opacity = t.broken || t.fall > 0 ? 0.35 : t.met ? 0.6 : 1;
          const r = g.userData.ring; if (r) { const u = (time * 0.6) % 1; r.visible = !t.broken && !t.met && !(t.fall > 0); r.scale.setScalar(2.4 + u * 3.6); r.material.opacity = 0.9 * (1 - u); }
        }
        for (const [id, g] of marks) if (!live.has(id)) { scene.remove(g); for (const c of g.children) c.material.dispose(); marks.delete(id); }
      },
    };
  },
};
