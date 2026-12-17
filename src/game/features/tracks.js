// Burrower tracks (sim/tracks.js), in the client: the prints show only close to an avatar on foot, fade slowly once
// you move on (so the bit you just followed stays faintly behind you), and vanish once their stash is dug. The
// stash's mound shows when you are close too; it shakes and throws earth while it is dug and bursts when it comes up.
import { tracksOf, printsOf } from '../../sim/tracks.js';
import { makePrintField, makeStash, TRACK_LOOK } from '../../art/tracks.js';

const names = (items, ING) => items.map(g => ING[g]?.name).filter(Boolean).join(', ');
export const client = {
  id: 'tracks',
  toasts: {
    trackDug(e, me, ui) { ui.toast(`Dug up +${Math.round(e.glow || 0)}${e.items?.length ? ' · ' + names(e.items, ui.ING) : ''}${e.left ? ' · pack full' : ''}`, '#ffcf6b'); },
    trackLoot(e, me, ui) { if (e.items?.length) ui.toast(names(e.items, ui.ING), '#ffcf6b'); },
  },
  view({ scene, world, hgt, near: NEAR, avatarView, pop }) {
    const C = world.content.balance.tracks, list = tracksOf(world), prints = printsOf(world);
    if (!C || !list.length) return { sync() {}, onEvent: () => false };
    const ys = prints.map(p => hgt(p.x, p.z) + 0.035);
    // prints sorted by z, so the ones near a foot are a short scan away
    const order = prints.map((p, i) => i).sort((a, b) => prints[a].z - prints[b].z), zs = order.map(i => prints[i].z);
    const firstAt = z => { let lo = 0, hi = zs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (zs[m] < z) lo = m + 1; else hi = m; } return lo; };
    const rev = new Float32Array(prints.length), aim = new Float32Array(prints.length), shown = new Set();
    const field = makePrintField(900); scene.add(field.mesh);
    const stashes = new Map(), feet = [], DIGS = Object.keys(C.dig || {});
    const strength = d => d <= C.fade ? 1 : d >= C.see ? 0 : 1 - (d - C.fade) / (C.see - C.fade);

    function sync(S, I, dt, time) {
      const T = S.tracks, B = I.beetle;
      // where the avatars on foot are (their drawn spots)
      feet.length = 0;
      for (const p of Object.values(S.players)) {
        if (p.mode !== 'exit' || !p.av || !DIGS.includes(p.av.kind)) continue;
        const v = avatarView(p.id) || p.av; feet.push(v.x, v.z);
      }
      // each print's strength: how near the nearest foot is; a print you have seen fades over `linger` seconds
      for (let f = 0; f < feet.length; f += 2) {
        const fx = feet[f], fz = feet[f + 1];
        for (let j = firstAt(fz - C.see); j < order.length && zs[j] <= fz + C.see; j++) {
          const i = order[j], p = prints[i]; if (T && T.cold[p.k] > 0) continue;
          const k = strength(Math.hypot(p.x - fx, p.z - fz)); if (k > aim[i]) { aim[i] = k; shown.add(i); }
        }
      }
      field.begin();
      for (const i of shown) {
        const p = prints[i];
        if (T && T.cold[p.k] > 0) rev[i] = Math.max(0, rev[i] - dt * 0.8);   // dug: the trail goes cold
        else rev[i] = aim[i] >= rev[i] ? aim[i] : Math.max(aim[i], rev[i] - dt / C.linger);
        aim[i] = 0;
        if (rev[i] <= 0) { shown.delete(i); continue; }
        // a soft shimmer runs along the trail, the way it goes, so the prints catch the eye
        const sh = 0.82 + 0.18 * Math.sin(time * 3 - p.d * 0.9);
        field.add(p.x, ys[i], p.z, p.h, p.side, rev[i] * sh);
      }
      field.end();
      // the stashes near the beetle: shown as you come close, dug, open
      for (let k = 0; k < list.length; k++) {
        const t = list[k], near = Math.abs(t.z - B.z) < NEAR && Math.abs(t.x - B.x) < NEAR; let v = stashes.get(k);
        if (!near) { if (v) { scene.remove(v.root); v.dispose(); stashes.delete(k); } continue; }
        let reveal = 0;
        for (let f = 0; f < feet.length; f += 2) reveal = Math.max(reveal, strength(Math.hypot(t.x - feet[f], t.z - feet[f + 1])));
        const open = !!(T && T.cold[k] > 0), dig = T ? T.dig[k] : 0;
        if (!v && reveal <= 0 && !dig) continue;
        if (!v) { v = makeStash(); v.root.position.set(t.x, hgt(t.x, t.z), t.z); scene.add(v.root); stashes.set(k, v); }
        v.set({ reveal: Math.max(reveal, dig > 0 ? 1 : 0), dig, open }, time, dt);
      }
    }
    function onEvent(e) {
      if (e.type === 'trackDug') { stashes.get(e.k)?.burst(); pop(TRACK_LOOK.glint, e.x, e.y + 0.6, e.z, 2.4, 0.9); return true; }
      if (e.type === 'trackLoot') { const t = list[e.k]; if (t) pop(TRACK_LOOK.glint, t.x, t.y + 0.4, t.z, 1.2, 0.7); return true; }
      return false;
    }
    return { sync, onEvent };
  },
};
