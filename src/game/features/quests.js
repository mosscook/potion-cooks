// Trinket quests (sim/quests.js), in the client: the travellers at their camps beside the path (patron rigs, turned to
// whoever comes near, ducking from a Beast), the trinket each is after turning over their head, the trinkets glinting
// on the ground near an avatar on foot (from further off once someone is looking for them), what a traveller says in a
// bubble over their head (only to the player they talk to), and the family's trinket bag in the HUD's second row while
// you are outside, and on the Map and the minimap every traveller you have met (glowing while they wait for something).
// Words only where they can't be helped: what the travellers say and what a trinket is called.
import * as THREE from 'three';
import { questsOf, wantOf } from '../../sim/quests.js';
import { makePatron } from '../../art/patrons.js';
import { makeTrinket, makeCamp, makeWish } from '../../art/quests.js';
import { badgeTexture } from './traps.js';
import { chartMark, chartStyle } from '../symbols.js';

const css = c => '#' + (c >>> 0).toString(16).padStart(6, '0');
// small line drawings of the trinkets (24 x 24, currentColor), for the bag and the bubbles
const GLYPH = {
  marble: '<circle cx="12" cy="12" r="7"/><path d="M9 9.5l2-1.5"/>',
  button: '<circle cx="12" cy="12" r="8"/><circle cx="10" cy="10" r=".9" class="f"/><circle cx="14" cy="10" r=".9" class="f"/><circle cx="10" cy="14" r=".9" class="f"/><circle cx="14" cy="14" r=".9" class="f"/>',
  specs: '<circle cx="7" cy="13" r="4"/><circle cx="17" cy="13" r="4"/><path d="M11 12.5q1-1.5 2 0M3 13L2 9M21 13l1-4"/>',
  bobber: '<circle cx="12" cy="14" r="5.5"/><path d="M6.5 14h11M12 8.5V3"/>',
  bell: '<path d="M5 18h14l-2-3V10a5 5 0 0 0-10 0v5z"/><path d="M10.5 20.5a1.5 1.5 0 0 0 3 0M12 5V3.5"/>',
  horn: '<path d="M4 16c0-5 4-8 8-8s5 3 3 5-5 1-4-1"/><path d="M4 16l-1 4 5-2"/>',
  key: '<circle cx="7" cy="12" r="3.5"/><path d="M10.5 12H21M17 12v3M20 12v3"/>',
  scarf: '<path d="M4 6q8 4 16 0M6 7.5l-1 11 3-1 1 2.5 1-12"/>',
  seed: '<polygon points="12,3 14.4,9.3 21,9.6 15.8,13.8 17.6,20.2 12,16.5 6.4,20.2 8.2,13.8 3,9.6 9.6,9.3"/>',
};
export const trinketGlyph = (t, color) => `<svg viewBox="0 0 24 24" class="ic" style="color:${color}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${GLYPH[t] || GLYPH.marble}</svg>`;

// a traveller's line with the directions filled in (a sentence that starts with them gets its capital)
export function fillLine(text, f) {
  return (text || '').replace(/(^|[.!?]\s+)?\{(way|where)\}/g, (m, lead, k) => { const w = f?.[k] || ''; return lead !== undefined ? lead + w.charAt(0).toUpperCase() + w.slice(1) : w; });
}
// what traveller k says for `say` (after lines take turns)
const turns = {};
function lineFor(Q, k, say, f) {
  const L = Q.folk[k]?.lines; if (!L) return '';
  if (say === 'after') { const n = turns[k] = (turns[k] ?? -1) + 1; return L.after[n % L.after.length]; }
  return fillLine(L[say] || '', f);
}

// ---------------------------------------------------------------- the speech bubble (DOM, over the traveller's head)
let bubble = null, bubbleEl = null, bagEl = null, bagKey = '', layout = null;   // layout: questsOf(world), kept by the view for the toasts
const BUBBLE_CSS = `#questBubble{position:fixed;left:0;top:0;max-width:min(340px,70vw);padding:8px 14px 10px;border-radius:14px;background:rgba(6,10,12,.9);border:2px solid var(--c,#8ea3a6);
  font:500 17px/1.35 system-ui,-apple-system,sans-serif;color:#e9f3f1;pointer-events:none;z-index:3;transform-origin:50% 100%}
#questBubble b{display:flex;align-items:center;gap:6px;font:600 14px "Pixelify Sans",system-ui;color:var(--c,#8ea3a6);margin-bottom:2px}
#questBubble b .ic{width:20px;height:20px}
#questBubble::after{content:"";position:absolute;left:50%;bottom:-11px;margin-left:-9px;border:9px solid transparent;border-top:10px solid var(--c,#8ea3a6);border-bottom:0}
#trinketBox{color:#fff1cc}#trinketBox .ic{width:24px;height:24px}
body.watching #questBubble{display:none}`;
function ensureDom() {
  if (bubbleEl || typeof document === 'undefined') return;
  const st = document.createElement('style'); st.textContent = BUBBLE_CSS; document.head.append(st);
  bubbleEl = Object.assign(document.createElement('div'), { id: 'questBubble', hidden: true }); bubbleEl.innerHTML = '<b></b><span></span>'; document.body.append(bubbleEl);
  const row = document.getElementById('hudRow2');
  if (row) { bagEl = Object.assign(document.createElement('div'), { id: 'trinketBox', className: 'pill', hidden: true }); bagEl.setAttribute('aria-label', 'Trinkets'); row.append(bagEl); }
}
function say(Q, k, text, want = null) {
  const d = Q.folk[k]; if (!d || !text) return;
  bubble = { k, name: d.name, text, color: css(d.color ?? 0xe9f3f1), want: want && Q.trinkets[want] ? want : null, t: 0, life: 2.4 + text.length * 0.05 };
}

export const client = {
  id: 'quests',
  toasts: {
    questTalk(e, me, ui) {
      const Q = ui.BAL.quests; if (!Q) return;
      const f = layout?.folk[e.k], q = Q.folk[e.k]?.quest;
      say(Q, e.k, lineFor(Q, e.k, e.say, f), e.say === 'ask' || e.say === 'remind' ? (q?.trinket || q?.wants) : null);
    },
    questDone(e, me, ui) {
      const Q = ui.BAL.quests; if (!Q) return;
      say(Q, e.k, lineFor(Q, e.k, 'thanks'), e.gave);
      ui.toast(`+${Math.round(e.glow || 0)}${e.pebbles ? ` · ${e.pebbles} pebble${e.pebbles > 1 ? 's' : ''}` : ''}${e.gave ? ' · ' + (Q.trinkets[e.gave]?.name || e.gave) : ''}`, css(Q.trinkets[e.gave || e.took]?.color ?? 0xfff1cc));
    },
    questSold(e, me, ui) {
      const Q = ui.BAL.quests; if (!Q) return;
      say(Q, e.k, lineFor(Q, e.k, 'thanks'));
      ui.toast(`${e.items.length} trinket${e.items.length > 1 ? 's' : ''} · ${e.pebbles} pebble${e.pebbles > 1 ? 's' : ''}`, '#d9c9a8');
    },
    trinketFound(e, me, ui) { const t = ui.BAL.quests?.trinkets[e.t]; ui.toast(t?.name || e.t, css(t?.color ?? 0xfff1cc)); },
    trinketFull(e, me, ui) { ui.toast('Trinket bag full', ui.GREY); },
  },
  view({ scene, world, hgt, near: NEAR, looks, avatarView }) {
    const Q = world.content.balance.quests, L = layout = questsOf(world);
    if (!Q || !L.folk.length) return { sync() {}, onEvent: () => false };
    const scale = looks.patrons?.scale ?? 0.75, folk = new Map(), items = new Map(), feet = [];
    const head = { strider: 2.3, duskwing: 1.9, hopper: 1.35, inchling: 1.4, pillbug: 1.3, drifter: 1.55 };
    const v3 = new THREE.Vector3(), box = new THREE.Box3();
    function folkView(k) {
      let v = folk.get(k); if (v) return v;
      const d = Q.folk[k], f = L.folk[k], g = new THREE.Group(); g.position.set(f.x, hgt(f.x, f.z), f.z); scene.add(g);
      const rig = makePatron(d.kind, { seed: 31 + k * 17, color: d.color, heading: f.h, ink: looks.patrons?.ink });
      const holder = new THREE.Group(); holder.scale.setScalar(scale); holder.add(rig.root); g.add(holder);
      // the camp sits behind the traveller, away from the path
      const camp = makeCamp(d.color); camp.root.scale.setScalar(0.75); camp.root.position.set(-Math.sin(f.h) * 0.8, 0, -Math.cos(f.h) * 0.8); camp.root.rotation.y = f.h; g.add(camp.root);
      const want = wantOf(world, k), wish = want ? makeWish(want, Q.trinkets[want].color) : null;
      if (wish) { wish.root.position.y = (head[d.kind] ?? 1.4) * scale + 0.3; g.add(wish.root); }
      v = { g, rig, holder, camp, wish, face: f.h, duck: 0, top: 0 }; folk.set(k, v); return v;
    }
    function dropFolk(k) { const v = folk.get(k); if (!v) return; scene.remove(v.g); v.camp.dispose(); v.wish?.dispose(); folk.delete(k); }
    function itemView(i) {
      let v = items.get(i); if (v) return v;
      const it = L.items[i]; v = makeTrinket(it.t, Q.trinkets[it.t]?.color ?? 0xffffff); v.root.position.set(it.x, hgt(it.x, it.z), it.z); scene.add(v.root); items.set(i, v); return v;
    }
    function dropItem(i) { const v = items.get(i); if (!v) return; scene.remove(v.root); v.dispose(); items.delete(i); }

    function sync(S, I, dt, time, cam) {
      const QS = S.quests, B = I.beetle;
      ensureDom();
      // where the avatars on foot are: [x, z, kind]
      feet.length = 0;
      for (const p of Object.values(S.players)) {
        if (p.mode !== 'exit' || !p.av || (p.av.kind !== 'waiter' && p.av.kind !== 'beast')) continue;
        const a = avatarView(p.id) || p.av; feet.push([a.x, a.z, p.av.kind]);
      }
      // travellers near the cafe
      for (let k = 0; k < L.folk.length; k++) {
        const f = L.folk[k], close = Math.abs(f.z - B.z) < NEAR && Math.abs(f.x - B.x) < NEAR;
        if (!close) { dropFolk(k); continue; }
        const v = folkView(k);
        // turn to the nearest Waiter close by (else back to the path); duck while a Beast is near
        let face = f.h, best = Q.talk * 2.4, beast = 0;
        for (const [x, z, kind] of feet) {
          const d = Math.hypot(x - f.x, z - f.z);
          if (kind === 'beast') beast = Math.max(beast, d < Q.shy ? 1 : 0);
          else if (d < best) { best = d; face = Math.atan2(x - f.x, z - f.z); }
        }
        v.duck += (beast - v.duck) * Math.min(1, dt * 6);
        v.face += Math.atan2(Math.sin(face - v.face), Math.cos(face - v.face)) * Math.min(1, dt * 4);
        const o = { face: v.face };
        if (Q.folk[k].kind === 'pillbug') o.curl = v.duck > 0.5;
        if (Q.folk[k].kind === 'duskwing') { o.alt = 0.15; o.altitude = 0.6; }
        v.rig.place(0, 0, 0, 0, o); v.rig.tick(time, dt, cam);
        // how tall the traveller stands (measured once it has drawn): the wish and the bubble go just over it
        if (!v.top) { box.setFromObject(v.holder); if (Number.isFinite(box.max.y)) { v.top = Math.max(0.3, box.max.y - v.g.position.y); if (v.wish) v.wish.root.position.y = v.top + 0.3; } }
        // ducking: squash down and tremble (a pillbug curls instead)
        const sq = Q.folk[k].kind === 'pillbug' ? 0 : v.duck;
        v.holder.scale.set(scale * (1 + sq * 0.12), scale * (1 - sq * 0.45), scale * (1 + sq * 0.12));
        v.holder.position.x = sq > 0.1 ? Math.sin(time * 40) * 0.02 * sq : 0;
        v.camp.set({ lit: true, hush: v.duck }, time, dt);
        const st = QS?.st[k] ?? 0;
        v.wish?.set({ show: st === 1 && v.duck < 0.5, done: st === 2 }, time, dt);
      }
      // trinkets on the ground: glint near an avatar on foot, from further off once someone is looking for them
      for (let i = 0; i < L.items.length; i++) {
        const it = L.items[i], close = Math.abs(it.z - B.z) < NEAR && Math.abs(it.x - B.x) < NEAR;
        const gone = !!QS?.got[i], v = items.get(i);
        if (!close || (gone && !(v && v.root.visible))) { if (v && (!close || gone)) dropItem(i); continue; }
        if (gone) { v?.set({ reveal: 0 }, time, dt); continue; }
        const sought = it.owner >= 0 && (QS?.st[it.owner] ?? 0) === 1, reach = sought ? Q.seek : Q.see;
        let reveal = 0;
        for (const [x, z] of feet) { const d = Math.hypot(x - it.x, z - it.z); reveal = Math.max(reveal, d >= reach ? 0 : Math.min(1, (reach - d) / 2)); }
        if (!v && reveal <= 0) continue;
        itemView(i).set({ reveal }, time, dt);
      }
      // the bubble over whoever is talking to you
      if (bubbleEl) {
        if (bubble) {
          bubble.t += dt;
          const v = folk.get(bubble.k), r = bubbleEl;
          if (!v || bubble.t > bubble.life || !cam) { bubble = null; r.hidden = true; }
          else {
            if (r.dataset.key !== bubble.k + bubble.text) {
              r.dataset.key = bubble.k + bubble.text; r.style.setProperty('--c', bubble.color);
              r.querySelector('b').innerHTML = `<span></span>${bubble.want ? trinketGlyph(bubble.want, css(Q.trinkets[bubble.want].color)) : ''}`;
              r.querySelector('b span').textContent = bubble.name; r.querySelector('span:last-child').textContent = bubble.text;
            }
            v3.set(v.g.position.x, v.g.position.y + (v.top || (head[Q.folk[bubble.k].kind] ?? 1.4) * scale) + (v.wish ? 0.7 : 0.25), v.g.position.z).project(cam);
            const c = document.getElementById('c'), rc = c ? c.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
            if (v3.z > 1) r.hidden = true;   // behind the camera; otherwise kept on screen, at its edge if need be
            else {
              r.hidden = false;
              const w = r.offsetWidth, h = r.offsetHeight, px = rc.left + (v3.x + 1) / 2 * rc.width, py = rc.top + (1 - v3.y) / 2 * rc.height;
              r.style.transform = `translate(${Math.max(8, Math.min(innerWidth - w - 8, px - w / 2)).toFixed(0)}px,${Math.max(128, Math.min(innerHeight - h - 160, py - h - 14)).toFixed(0)}px)`;
            }
          }
        } else bubbleEl.hidden = true;
      }
      // the family's trinket bag, while you are outside
      if (bagEl) {
        const bag = QS?.bag || [], key = document.body.dataset.m === 'exit' ? bag.join(',') : '';
        if (key !== bagKey) { bagKey = key; bagEl.hidden = !key; bagEl.innerHTML = bag.map(t => trinketGlyph(t, css(Q.trinkets[t]?.color ?? 0xfff1cc))).join(''); }
      }
    }
    function onEvent(e) {
      if (e.type === 'trinketFound') { items.get(e.i)?.take(); return true; }
      return e.type === 'questTalk' || e.type === 'questDone' || e.type === 'questSold' || e.type === 'trinketFull';
    }
    return { sync, onEvent };
  },
  // marks on the Map station's chart and the local minimap (map-view.js), for each traveller you have met: behind the
  // bag's Travellers lens on the chart (a talk badge ringed in their colour), a dot on the minimap; pulsing while they
  // wait for a trinket, dim once helped (game/symbols.js)
  chart({ scene, world, over }) {
    const Q = world.content.balance.quests, L = questsOf(world); if (!Q || !L.folk.length) return { sync() {} };
    const marks = L.folk.map((f, k) => { const col = Q.folk[k].color ?? 0xffd98a; return chartMark({ scene, over, lens: 'folk', color: col, tex: badgeTexture('talk', col), size: 3.4 }); });
    return {
      lens: 'folk',
      count: S => (S.quests?.st || []).filter(v => v > 0).length,
      sync(S, time, view) {
        const st = S.quests?.st; if (!st) return;
        marks.forEach((m, k) => {
          const wait = st[k] === 1, f = L.folk[k];
          m.set(st[k] > 0 ? chartStyle(view, 'folk') : null, f.x, f.z, wait ? 1 + 0.2 * Math.sin(time * 4 + k) : 0.8);
          m.dot.material.opacity = m.badge.children[0].material.opacity = wait ? 1 : 0.5;
        });
      },
    };
  },
};
