// The boss kit (sim/boss-kit.js) in the client: each boss drawn on its body plan (art/boss-kit.js) with its focus
// points glowing in the colour of the seat that opens them, the stomp rings it drops on the cafe, and the toasts for
// its phases. Rumours, arrivals, wins and leaving share the older bosses' toasts (game/features/bosses.js, ui.js),
// which read the boss's name from the event.
import * as THREE from 'three';
import { makeKitBoss } from '../../art/boss-kit.js';
import { ClayBuf } from '../../art/claymesh.js';
import { defOf, focusOf, focusAt, phaseOf } from '../../sim/index.js';

const GOLD = '#ffd98a', RED = '#ff7a6a';
const TAU = Math.PI * 2;
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const LOOK_NAME = { candle: 'candle', pod: 'poppy pod', root: 'root', burr: 'burr', lantern: 'heart lantern', maw: 'maw' };

export const client = {
  id: 'bosskit',
  // the dev panel (game/dev.js): call Old Wickhorn, or roll a brand-new boss from a random seed
  dev: [
    { id: 'wickhorn', group: 'Run', label: 'Call Old Wickhorn', icon: 'feral', color: GOLD, kind: 'action', run: c => c.send({ type: 'devBossKit', id: 'wickhorn' }) },
    { id: 'rollboss', group: 'Run', label: 'Roll a new boss', icon: 'feral', color: '#c49bff', kind: 'action', run: c => c.send({ type: 'devBossKit', seed: 1 + Math.floor(Math.random() * 1e6), at: 0.8 }) },
  ],
  toasts: {
    kitPhase: (e, me, ui) => ui.toast(e.ph === 0 ? e.name : `Next: ${e.name}`, GOLD),
    kitOpen: (e, me, ui) => { if (e.by === me?.id) ui.toast(`${cap(LOOK_NAME[e.look] || 'Part')} done`, GOLD); },
    kitWork: (e, me, ui) => { if (e.by === me?.id) ui.toast(`${Math.round(e.p / e.need * 100)}%`, ui.GREY); },
    kitSpotted: (e, me, ui) => ui.toast('Spotted its heart lantern', GOLD),
    kitRelit: (e, me, ui) => ui.toast('Relit!', RED),
    kitStompWarn: (e, me, ui) => { if (me?.mode === 'steer') ui.toast('Stomp!', RED); },
    kitStomp: (e, me, ui) => ui.toast(e.hit ? 'Stomped!' : 'Dodged! It staggers', e.hit ? RED : GOLD),
    kitPaid: (e, me, ui) => ui.toast(`+${e.glow} · ${e.pebbles} pebbles`, GOLD),
  },
  positions(S, put) { for (const b of S.bosskit?.list || []) put('K', { id: b.id, x: b.x, y: b.y, z: b.z }); },
  view({ scene, world, hgt, pop }) {
    const KIT = world.content.balance.bosskit; if (!KIT) return {};
    const drinks = world.content.drinks, ING = world.content.ingredients || [];
    const views = new Map(), tmp = {};
    // the stomp rings, all in one clay mesh: a ring on the ground and a disc filling it as the stomp comes
    const rings = new ClayBuf(1200, { glow: 0.5 }); rings.mesh.renderOrder = 3; scene.add(rings.mesh);
    function ring(cx, cz, r, w, col, g) {
      const n = 28; rings.flat(col, g); rings.open(4);
      const pts = []; for (let i = 0; i <= n; i++) { const a = i / n * TAU, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; pts.push([x, hgt(x, z) + 0.08, z]); }
      rings.tube(pts, w, 4, 'open');
    }
    function viewOf(b) {
      const def = defOf(world, b); if (!def) return null;
      const m = makeKitBoss(def, KIT); scene.add(m.root);
      return { m, def, h: b.h, walk: 0, px: null, pz: null };
    }
    function sync(S, I, dt, time) {
      const B = I.beetle, seen = new Set();
      rings.begin();
      for (const b of S.bosskit?.list || []) {
        let v = views.get(b.id); if (!v) { v = viewOf(b); if (!v) continue; views.set(b.id, v); }
        seen.add(b.id);
        const q = I.pos('K', b), near = Math.abs(q.z - B.z) < 120; v.m.root.visible = near; if (!near) continue;
        const moved = v.px === null ? 0 : Math.hypot(q.x - v.px, q.z - v.pz); v.px = q.x; v.pz = q.z;
        v.walk += moved * 1.3; v.h += angDiff(v.h, b.h) * Math.min(1, dt * 6);
        const s = v.def.size || 1;
        v.m.root.position.set(q.x, hgt(q.x, q.z), q.z); v.m.root.rotation.y = v.h; v.m.root.scale.setScalar(s);
        const ph = b.st === 'come' ? v.def.phases[0] : phaseOf(world, b);
        const foci = (ph?.foci || []).map((fd, k) => {
          const F = focusOf(world, fd), st = b.st === 'fight' ? b.f[k] : null;
          const state = b.st === 'leave' || (st && st.p >= F.need) ? 'open' : st && !st.seen ? 'hidden' : 'closed';
          return { look: F.look, slot: F.slot, i: fd.i, seat: F.seat, state, k: st ? st.p / F.need : 0 };
        });
        const hold = ph?.pressure?.hold && b.st === 'fight';
        let roots = null;
        if (hold) { const dx = B.x - q.x, dz = B.z - q.z, d = Math.hypot(dx, dz) || 1, k = Math.max(0, d - 3) / d, c = Math.cos(v.h), sn = Math.sin(v.h);
          roots = { x: (dx * k * c - dz * k * sn) / s, z: (dx * k * sn + dz * k * c) / s }; }
        v.m.update({ t: time, dt, walk: v.walk, kneel: ph?.stance?.mode === 'kneel' && b.st === 'fight', foci, roots, stag: b.stag,
          drink: drinks.find(d => d.id === v.def.drink)?.color, top: ING.find(g => g.id === v.def.topping)?.color });
        const fade = b.st === 'leave' ? Math.max(0, 1 - b.t / KIT.leave) : 1, mat = v.m.mesh.material;
        mat.transparent = fade < 1; mat.opacity = fade;
        if (b.stomp) {   // the ring it will stomp: the line, and a disc that fills as the foot comes down
          const wt = ph?.pressure?.stomp?.warn || 2.5, u = Math.min(1, Math.max(0, 1 - b.stomp.t / wt));
          ring(b.stomp.x, b.stomp.z, b.stomp.r, 0.13, 0xff6f6f, 0.9);
          ring(b.stomp.x, b.stomp.z, Math.max(0.3, b.stomp.r * u), 0.07, 0xffb36b, 0.6 + 0.3 * Math.sin(time * 12));
        }
      }
      rings.end();
      for (const [id, v] of views) if (!seen.has(id)) { scene.remove(v.m.root); views.delete(id); }
    }
    const at = (bid, k) => { const b = sLast?.bosskit?.list.find(o => o.id === bid); return b && b.st === 'fight' ? focusAt(world, b, k, tmp) : null; };
    let sLast = null;
    function onEvent(e) {
      if (e.type === 'kitStomp') { pop(e.hit ? 0xff6f6f : 0xffd98a, e.x, hgt(e.x, e.z) + 0.3, e.z, 2); return true; }
      if (e.type === 'kitOpen' || e.type === 'kitSpotted' || e.type === 'kitRelit') { const p = at(e.bid, e.k); if (p) pop(e.type === 'kitRelit' ? 0xff6f6f : 0xffd98a, p.x, p.y, p.z); return true; }
      if (e.type === 'kitDrop') { pop(ING.find(g => g.id === e.ing)?.color ?? 0xffffff, e.x, hgt(e.x, e.z) + 0.4, e.z); return true; }
      return ['kitPhase', 'kitWork', 'kitStompWarn', 'kitPaid'].includes(e.type);
    }
    // where a focus point the Waiter can lock on to is drawn ('K2:3'), null if it is gone, undefined if not ours
    function spiritAt(S, I, id, out) {
      sLast = S;
      if (typeof id !== 'string' || id[0] !== 'K') return undefined;
      const [bid, k] = id.split(':'), b = S.bosskit?.list.find(o => o.id === bid); if (!b || b.st !== 'fight') return null;
      const p = focusAt(world, b, +k, tmp); return p ? out.set(p.x, p.y - 0.35, p.z) : null;
    }
    return { sync: (S, I, dt, time, cam) => { sLast = S; sync(S, I, dt, time, cam); }, onEvent, spiritAt };
  },
};
const cap = s => s[0].toUpperCase() + s.slice(1);
