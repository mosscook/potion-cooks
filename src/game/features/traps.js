// Boobytraps (sim/traps.js) in the client: the traps once someone has spotted them, a floating badge over each with
// the icon of the avatar that clears it (up close only, game/symbols.js), the burrs that stick to a caught Overseer,
// their marks on the Map and the minimap, and their toasts. A trap nobody has spotted yet is not drawn at all: that is
// the point of spotting.
import * as THREE from 'three';
import { makeTrap, makeBurrs, TRAP_LOOK } from '../../art/traps.js';
import { icon } from '../icons.js';
import { chartMark, chartStyle, badgeFade } from '../symbols.js';
import { trapsOf, trapHolder } from '../../sim/index.js';

const BADGE = 0.075;   // the badge's size on screen (a share of the view's height), the same near and far
const NAMES = { tangleroot: 'Tangleroot', tripsilk: 'Tripsilk', burrshot: 'Burrshot' };
const AV_NAMES = { beast: 'the Beast', waiter: 'the Waiter', overseer: 'the UFO' };
const css = hex => '#' + hex.toString(16).padStart(6, '0');

// the icon of an avatar on a dark paper disc ringed in the trap's colour: a texture for sprites (drawn once loaded)
const TEX = new Map();
export function badgeTexture(avatar, ring) {
  const key = avatar + ring; if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 96;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; TEX.set(key, tex);
  const g = c.getContext('2d'), col = css(ring);
  g.fillStyle = '#16122a'; g.beginPath(); g.arc(48, 48, 44, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6; g.strokeStyle = col; g.stroke();
  const svg = icon(avatar).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace(/currentColor/g, '#fff1cc')
    .replace('>', '><style>.f{fill:#fff1cc}.t{fill:#fff1cc;fill-opacity:.25}</style>');
  const img = new Image();
  img.onload = () => { g.drawImage(img, 20, 20, 56, 56); tex.needsUpdate = true; };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return tex;
}

export const client = {
  id: 'traps',
  toasts: {
    trapSpot: (e, me, ui) => ui.toast(`${NAMES[e.kind]} spotted`, css(TRAP_LOOK[e.kind].color)),
    trapCaught: (e, me, ui) => ui.toast(e.who === me?.id ? `${NAMES[e.kind]}! −${e.glow}` : `${NAMES[e.kind]} caught ${AV_NAMES[ui.BAL.traps?.kinds[e.kind]?.catches] || 'someone'}`, css(TRAP_LOOK[e.kind].color)),
    trapFree: (e, me, ui) => { if (e.who === me?.id) ui.toast('Free', ui.GREY); },
    trapCleared: (e, me, ui) => ui.toast(e.freed && e.freed === me?.id ? `Freed · +${e.glow}` : `${NAMES[e.kind]} cleared +${e.glow}`, '#ffcf6b'),
  },
  view({ scene, world, pop, avatarView }) {
    const L = trapsOf(world), TK = world.content.balance.traps; if (!L.length || !TK) return { sync() {}, onEvent: () => false };
    const views = L.map(t => {
      const m = makeTrap(t, TK.kinds[t.kind]); m.root.position.set(t.x, t.y, t.z); m.root.visible = false; scene.add(m.root);
      const badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(TK.kinds[t.kind].clearedBy, TRAP_LOOK[t.kind].color), transparent: true, depthWrite: false, sizeAttenuation: false }));
      badge.scale.setScalar(BADGE); badge.renderOrder = 3; badge.visible = false; badge.name = 'trapBadge'; scene.add(badge);
      return { m, badge, flash: 0, st: { armed: true, rearm: 1, gone: false, w: 0, held: null, lift: null } };
    });
    const OV = world.content.avatars.overseer, LIFT = 2.35 * (OV?.scale ?? 1);   // the envelope's middle above the carriage (art/overseer.js)
    const burrs = new Map();   // pid -> burrs stuck on that Overseer: { g, t (0..1 flying up from the pod), from }
    const v3 = new THREE.Vector3();
    function sync(S, I, dt, time) {
      const B = I.beetle, T = S.traps; if (!T) return;
      L.forEach((t, k) => {
        const V = views[k], s = T[k], near = Math.abs(t.z - B.z) < 75 && Math.abs(t.x - B.x) < 75;
        const holder = trapHolder(S, k), seen = !!s?.s || !!holder;
        // the clearer's badge only up close (or for the scouts, or while it holds someone: game/symbols.js)
        const fade = holder ? 1 : badgeFade(t.x, t.z);
        V.m.root.visible = near && seen; V.badge.visible = near && seen && s.t >= 0 && fade > 0.01;
        V.badge.material.opacity = fade;
        if (!V.m.root.visible) return;
        const st = V.st; st.armed = s.t === 0; st.gone = s.t < 0; st.w = s.w; st.rearm = s.t > 0 ? 1 - s.t / TK.rearm : 1;
        const hv = holder && avatarView(holder.id); st.held = hv ? { x: hv.x, y: hv.y, z: hv.z } : null;
        st.lift = null;
        if (t.kind === 'tripsilk' && s.w > 0) for (const p of Object.values(S.players)) if (p.mode === 'exit' && p.av?.kind === 'overseer') { const o = avatarView(p.id); if (o && Math.hypot(o.x - t.x, o.z - t.z) < TK.kinds.tripsilk.reach + 0.5) { st.lift = { x: o.x, y: o.y, z: o.z }; break; } }
        V.m.set(st, time, dt);
        // the badge bobs over the trap, and bounces when a wrong avatar's hit clanks off
        V.flash = Math.max(0, V.flash - dt * 2.5);
        V.badge.position.set(t.x, t.y + 0.95 + Math.sin(time * 1.6 + k) * 0.08 + V.flash * 0.25, t.z);
        V.badge.scale.setScalar(BADGE * (1 + V.flash * 0.5 + (holder ? 0.15 * Math.sin(time * 8) : 0)));
      });
      // burrs: fly up from the pod, then stick to the Overseer until it is free
      for (const [pid, b] of burrs) {
        const p = S.players[pid], o = avatarView(pid);
        if (!p || !p.av?.trap || !o) { scene.remove(b.g); burrs.delete(pid); continue; }
        b.t = Math.min(1, b.t + dt * 4); v3.set(o.x, o.y + LIFT, o.z);   // round the balloon
        b.g.position.lerpVectors(b.from, v3, b.t); b.g.scale.setScalar(0.4 + 0.6 * b.t); b.g.rotation.y += dt * 0.5;
      }
    }
    function onEvent(e) {
      if (!e.type.startsWith('trap')) return false;
      const t = L[e.k], V = views[e.k]; if (!t) return true;
      const col = TRAP_LOOK[t.kind].color;
      if (e.type === 'trapSpot') pop(col, t.x, t.y + 0.6, t.z, 1.4);
      if (e.type === 'trapClank') { V.flash = 1; pop(0xffffff, t.x, t.y + 0.4, t.z, 0.6); }
      if (e.type === 'trapCleared') { pop(0xffcf6b, e.x, e.y + 0.3, e.z, 1.6); }
      if (e.type === 'trapCaught') {
        pop(col, e.x, e.y + 0.4, e.z, 1.2);
        if (t.kind === 'burrshot' && !burrs.has(e.who)) { const g = makeBurrs(); scene.add(g); burrs.set(e.who, { g, t: 0, from: new THREE.Vector3(t.x, t.y + 0.5, t.z) }); }
      }
      return true;
    }
    return { sync, onEvent };
  },
  // marks on the Map station's chart and the local minimap (map-view.js), for each spotted trap still set: behind the
  // bag's Traps lens on the chart (the clearer's badge), a dot in the trap's colour on the minimap; one holding someone
  // shows on the chart anyway, pulsing (game/symbols.js)
  chart({ scene, world, over }) {
    const L = trapsOf(world), TK = world.content.balance.traps; if (!L.length || !TK) return { sync() {} };
    const marks = L.map(t => chartMark({ scene, over, lens: 'traps', color: TRAP_LOOK[t.kind].color, tex: badgeTexture(TK.kinds[t.kind].clearedBy, TRAP_LOOK[t.kind].color) }));
    const live = (T, k) => !!T[k]?.s && T[k].t >= 0;
    return {
      lens: 'traps',
      count: S => S.traps ? L.filter((t, k) => live(S.traps, k)).length : 0,
      sync(S, time, view) {
        const T = S.traps; if (!T) return;
        L.forEach((t, k) => {
          const held = !!trapHolder(S, k), style = live(T, k) ? chartStyle(view, 'traps', { alert: held }) : null;
          marks[k].set(style, t.x, t.z, held ? 1 + 0.2 * Math.sin(time * 8) : 1);
        });
      },
    };
  },
};
