// Towers (sim/towers.js), in the client: sprinklers, snares, lures and glowcaps on the ground, set down by the Overseer's claw, their
// mists, and their toasts. (The Overseer's buttons are in ui.js, its view in overseer-out.js.)
import * as THREE from 'three';
import { halo } from '../../art/assets.js';
import { makeTower, makeMists } from '../../art/towers.js';

const NAMES = { sprinkler: 'Sprinkler', snare: 'Snare', lure: 'Lure', glowcap: 'Glowcap' }, name = kind => NAMES[kind] || 'Tower';
export const client = {
  id: 'towers',
  toasts: {
    towerBuilt(e, me, ui) { if (e.pid === me?.id) ui.toast(e.kit ? `${name(e.kind)} ${'◆'.repeat(e.lvl)}` : `−${ui.BAL.towers.kinds[e.kind].cost}`, '#ffe9a8'); },
    towerPour(e, me, ui) { if (e.pid === me?.id) ui.toast(e.what === 'up' ? `Level ${e.lvl}!` : e.what === 'repair' ? 'Repaired' : e.what === 'refill' ? 'Refilled' : `${'◆'.repeat(e.xp)}${'◇'.repeat(ui.BAL.towers.ups[e.lvl - 1] - e.xp)}`, '#ffffff'); },
    towerSalvaged(e, me, ui) { if (e.pid === me?.id) ui.toast(`+${e.back}`, '#ffcf6b'); },
    towerBroken: (e, me, ui) => ui.toast(`${name(e.kind)} broken`, '#c08aff'),
    towerNo: (e, me, ui) => ui.toast({ glow: 'Low Glow', spot: 'Not here', max: 'No more towers', full: 'Full', none: '' }[e.why] || '', e.why === 'glow' ? '#ff7a7a' : ui.GREY),
  },
  view({ scene, world, hgt, pop, avatarArt, spiritPoint }) {
    const TW = world.content.balance.towers, towerViews = new Map(), mists = makeMists(scene), dropping = new Map();
    const towerStats = t => { const K = TW?.kinds[t.kind] || {}; const at = a => Array.isArray(a) ? a[t.lvl - 1] : a; return { range: at(K.range), radius: at(K.radius), tank: at(K.tank), pull: at(K.pull), every: at(K.every) }; };
    function sync(S, I, dt, time) {
      const seen = new Set();
      for (const t of S.towers || []) {
        let v = towerViews.get(t.id);
        if (!v) { v = makeTower(t.kind); scene.add(v.root); towerViews.set(t.id, v); }
        const gy = hgt(t.x, t.z), d = dropping.get(t.id);
        let y = gy; if (d) { d.t += dt; const k = Math.min(1, d.t / 0.5); y = gy + (1 - k * k * (3 - 2 * k)) * d.h; if (k >= 1) dropping.delete(t.id); }
        v.root.position.set(t.x, y, t.z); v.update(t, dt, time, towerStats(t)); seen.add(t.id);
      }
      for (const [id, v] of towerViews) if (!seen.has(id)) { scene.remove(v.root); v.dispose(); towerViews.delete(id); }
      mists.step(dt);
    }
    const mistTo = new THREE.Vector3(), mistFrom = new THREE.Vector3();
    function onEvent(e) {
      if (e.type === 'glowcapRipe') {   // a bead of Glow pops up out of the cap
        towerViews.get(e.id)?.ripe(); pop(0xffcf6b, e.x, hgt(e.x, e.z) + 0.9, e.z, 0.9, 0.6); return true;
      }
      if (!e.type.startsWith('tower')) return false;
      const v = towerViews.get(e.id);
      if (e.pid && (e.type === 'towerBuilt' || e.type === 'towerPour' || e.type === 'towerSalvaged')) avatarArt(e.pid)?.reach?.();   // the balloon's claw reaches down
      if (e.type === 'towerBuilt') { dropping.set(e.id, { t: 0, h: 2.5 }); return true; }   // set down by the claw
      if (e.type === 'towerHit') { v?.hit(); return true; }
      if (e.type === 'towerMist' && v) {
        const tos = []; for (const sid of e.sids) { const p = spiritPoint(sid, mistTo); if (p) tos.push({ x: p.x, y: p.y, z: p.z }); }
        if (tos.length) { v.aim(tos[0].x, tos[0].z); mistFrom.set(e.x, hgt(e.x, e.z) + 1.7, e.z); mists.add(mistFrom, tos); }
        return true;
      }
      if (e.type === 'towerSalvaged' || e.type === 'towerPacked' || e.type === 'towerPour')   // a little flash where it happened
        pop(e.type === 'towerPour' ? 0xffffff : 0xffcf6b, e.x, hgt(e.x, e.z) + 0.6, e.z, 1.4, 0.8);
      return true;
    }
    return { sync, onEvent };
  },
};
