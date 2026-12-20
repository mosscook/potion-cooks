// Bosses (sim/bosses.js), in the client: Thornback and the Lantern Matriarch drawn where the sim has them (their rigs
// are in art/patrons.js, like every patron's), the Thornrose sprigs that sprout round a coiled Thornback, and the
// toasts: the rumour ahead, what each one wants, and how it ended. (Old Hollow is a patron: world-view.js draws it.)
import * as THREE from 'three';
import { makePatron } from '../../art/patrons.js';
import { makePlant } from '../../art/plants.js';
import { halo } from '../../art/assets.js';

const GOLD = '#ffd36b', THORN = '#ff5a8a';
const name = (ui, kind, e) => e?.name || ({ thornback: 'Thornback', matriarch: 'The Lantern Matriarch', hollow: 'Old Hollow' }[kind] || 'A boss');   // boss kit bosses carry their name (sim/boss-kit.js)
const drinkName = (ui, id) => ui.DRINKS.find(d => d.id === id)?.name || id;
const ingOf = (ui, k) => (typeof k === 'number' ? ui.ING[k] : ui.ING.find(g => g.id === k)) || null;

export const client = {
  id: 'bosses',
  // the dev panel (game/dev.js): call a boss now (sim/bosses.js bossCall)
  dev: [
    { id: 'thornback', group: 'Run', label: 'Call Thornback', icon: 'feral', color: '#ffd36b', kind: 'action', run: c => c.send({ type: 'bossCall', kind: 'thornback' }) },
    { id: 'matriarch', group: 'Run', label: 'Call the Matriarch', icon: 'feral', color: '#c49bff', kind: 'action', run: c => c.send({ type: 'bossCall', kind: 'matriarch' }) },
  ],
  toasts: {
    bossRumour: (e, me, ui) => ui.toast(`Rumour: ${name(ui, e.kind, e)} ahead${e.want ? ' · ' + drinkName(ui, e.want) : ''}${e.top ? ' + ' + (ingOf(ui, e.top)?.name || e.top) : ''}`, GOLD),
    bossCoil: (e, me, ui) => ui.toast('Thornback coiled round the cafe!', THORN),
    bossServed: (e, me, ui) => { if (e.by === me?.id) ui.toast(e.left > 0 ? `Boss served · ${e.left} to go` : 'Boss served!', GOLD); },
    bossNeeds: (e, me, ui) => { if (e.by === me?.id) { const g = ingOf(ui, e.ing); ui.toast(e.bar ? `Needs a ${g?.name || e.ing} special from the Bar` : `Needs ${g?.name || e.ing} in the pantry`, g?.css || ui.GREY); } },
    bossRefused: (e, me, ui) => { if (e.by === me?.id) ui.toast('Not that drink', ui.GREY); },
    bossWhite: (e, me, ui) => { if (e.by === me?.id) ui.toast(`White ${e.hits}/${e.of}`, ui.WHITE.css); },
    bossTrim: (e, me, ui) => { if (e.by === me?.id) ui.toast(e.sprig ? 'Trimmed · a Thornrose fell' : 'Trimmed', THORN); },
    sprigPicked: (e, me, ui) => ui.toast(`+1 ${ui.ING[e.ing]?.name || 'Thornrose'}`, ui.ING[e.ing]?.css || THORN),
    bossDive: (e, me, ui) => { if (me?.mode === 'launch') ui.toast('She dives!', '#5cc8ff'); },
    bossSettle: (e, me, ui) => ui.toast('The Matriarch settled on the shell!', '#ffc45a'),
    bossShoo: (e, me, ui) => { if (e.by === me?.id) ui.toast(`Shoo ${e.n}/${e.of}`, ui.WHITE.css); },
    riderDust: (e, me, ui) => { if (e.n) ui.toast(`Starmoth dust +${e.n}`, '#fff2a8'); },
    bossWon: (e, me, ui) => ui.toast(`${name(ui, e.kind, e)} is content! +${e.glow} · ${e.pebbles} pebbles`, GOLD),
    bossGone: (e, me, ui) => ui.toast({ split: 'Thornback split into thornlings!', shooed: 'The Matriarch flew off', lost: e.name ? `${e.name} gave up` : 'Thornback gave up', tired: `${e.name || 'The boss'} wandered off` }[e.why] || 'The boss left', ui.GREY),
  },
  positions(S, put) {
    for (const b of S.bosses?.list || []) {
      put('B', { id: b.id, x: b.x, y: b.y, z: b.z });
      if (b.segs) b.segs.forEach((s, i) => put('B', { id: b.id + ':' + (i + 1), x: s.x, y: 0, z: s.z }));
    }
  },
  view({ scene, world, hgt, looks, pop }) {
    const BK = world.content.balance.bosses; if (!BK) return {};
    const drinks = world.content.drinks, ING = world.content.ingredients || [], AVB = world.content.balance.avatar;
    const views = new Map(), sprigs = new Map(), K = looks.patrons.scale, SIZE = { thornback: 1.9, matriarch: 1.5 };
    function bossView(b) {
      const k = K * (SIZE[b.kind] || 1), p = makePatron(b.kind, { seed: 7, heading: b.h }), g = new THREE.Group();
      g.scale.setScalar(k); g.add(p.root); scene.add(g);
      const mats = new Set(); p.root.traverse(o => { if (o.material) mats.add(o.material); });
      const glow = b.kind === 'matriarch' ? halo(0xffc45a, 5, 0.18) : null; if (glow) scene.add(glow);
      return { p, g, k, mats: [...mats], glow, px: null, pz: null, headOk: false };
    }
    function drop(id, v) { scene.remove(v.g); if (v.glow) scene.remove(v.glow); views.delete(id); }
    function sync(S, I, dt, time, cam) {
      const B = I.beetle, seen = new Set();
      for (const b of S.bosses?.list || []) {
        seen.add(b.id);
        let v = views.get(b.id); if (!v) { v = bossView(b); views.set(b.id, v); }
        const q = I.pos('B', b), near = Math.abs(q.z - B.z) < 110;
        v.g.visible = near; if (!near) continue;
        const gy = hgt(q.x, q.z), vx = dt > 0 && v.px !== null ? (q.x - v.px) / dt : 0, vz = dt > 0 && v.pz !== null ? (q.z - v.pz) / dt : 0; v.px = q.x; v.pz = q.z;
        v.g.position.set(0, gy, 0);
        const o = { face: Math.atan2(B.x - q.x, B.z - q.z) };
        if (b.kind === 'thornback') {
          o.segs = b.segs.map((s, i) => { const r = I.pos('B', { id: b.id + ':' + (i + 1), x: s.x, y: 0, z: s.z }); return { x: r.x / v.k, z: r.z / v.k, y: (hgt(r.x, r.z) - gy) / v.k, ok: s.ok, trim: s.trim, col: drinks[s.want].color }; });
          if (b.head.ok !== v.headOk) { v.headOk = b.head.ok; const h = v.p.spirits[0]; h.base.color = b.head.ok ? 0xffd98a : drinks[0].color; h.e.set({ color: h.base.color }); }
          const mood = b.stun > 0 ? 'content' : 'crave'; if (v.p.mood !== mood) v.p.setMood(mood);
        } else { o.alt = 1; o.altitude = Math.max(0.3, (q.y - gy) / v.k); }
        v.p.place(q.x / v.k, q.z / v.k, vx / v.k, vz / v.k, o);
        v.p.tick(b.t, dt, cam);
        if (v.glow) { v.glow.position.set(q.x, q.y - 1.2, q.z); v.glow.material.opacity = 0.14 + 0.06 * Math.sin(time * 2.2); }
        const fade = b.st === 'leave' ? Math.max(0, 1 - b.t / (b.kind === 'thornback' ? 14 : 8)) : 1;
        for (const m of v.mats) { m.transparent = fade < 1; m.opacity = fade; }
      }
      for (const [id, v] of views) if (!seen.has(id)) drop(id, v);
      // Thornrose sprigs round a coiled Thornback
      const live = new Set();
      for (const sp of S.bosses?.sprigs || []) {
        const key = sp.x + ',' + sp.z; live.add(key);
        let m = sprigs.get(key);
        if (!m) { const g = ING.find(o => o.id === sp.ing); m = makePlant(sp.ing, g?.color ?? 0xff5a8a); m.root.position.set(sp.x, hgt(sp.x, sp.z), sp.z); m.root.scale.setScalar(1.3); scene.add(m.root); sprigs.set(key, m); }
        m.fruit.set?.({ grown: true, ripe: true, growth: 1 }, time);
      }
      for (const [key, m] of sprigs) if (!live.has(key)) { scene.remove(m.root); sprigs.delete(key); }
    }
    function onEvent(e) {
      const v = e.bid && views.get(e.bid);
      if (e.type === 'bossServed') { v?.p.spirits[e.part]?.e.act('flare'); return true; }
      if (e.type === 'bossTrim' || e.type === 'bossShoo' || e.type === 'bossRefused') { v?.p.act('startle'); return true; }
      if (e.type === 'bossCoil' || e.type === 'bossSettle') { if (v && e.type === 'bossCoil') v.p.act('move'); return true; }
      if (e.type === 'bossWon') { if (v) v.p.spirits.forEach(r => r.e.act('flare')); return true; }
      if (e.type === 'sprigPicked') { pop(0xff5a8a, e.x, hgt(e.x, e.z) + 0.4, e.z); return true; }
      return ['bossDive', 'bossGone', 'bossRumour', 'bossWhite', 'bossNeeds', 'riderDust'].includes(e.type);
    }
    // where a boss part the Waiter can lock on to is drawn ('B3:2'), null if it is gone, undefined if not ours
    function spiritAt(S, I, id, out) {
      if (typeof id !== 'string' || id[0] !== 'B') return undefined;
      const [bid, k] = id.split(':'), b = S.bosses?.list.find(o => o.id === bid); if (!b) return null;
      if (b.kind === 'matriarch') { const q = I ? I.pos('B', b) : b; return out.set(q.x, q.y - 0.6, q.z); }
      const part = +k || 0, s = part ? b.segs[part - 1] : b; if (!s) return null;
      const q = I ? I.pos('B', part ? { id, x: s.x, y: 0, z: s.z } : b) : s;
      return out.set(q.x, hgt(q.x, q.z) + AVB.targetH + 0.3, q.z);
    }
    return { sync, onEvent, spiritAt };
  },
};
