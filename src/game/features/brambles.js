// Bramble mazes and their shadow spirits (sim/brambles.js), in the client: the thickets and hearts, the shadows with
// their sight fans, and their toasts.
import { addBrambleBody, makeBrambleHeart, makeShadowSpirit } from '../../art/brambles.js';
import { makeBatch } from '../../art/batch.js';
import { clamp, rayToWall, shadowAwake } from '../../sim/index.js';
import * as THREE from 'three';

export const client = {
  id: 'brambles',
  toasts: {
    sapped: (e, me, ui) => ui.toast(`Sapped −${e.glow}${e.lost ? ` · pack spilled` : ''}`, '#c08aff'),
    bramHeart: (e, me, ui) => ui.toast(`Bramble heart +${e.glow}`, '#ffcf6b'),
    shadowSpot: (e, me, ui) => ui.toast('Spotted!', '#ff3d7f'),
    shadowStun: (e, me, ui) => { if (e.by === me?.id) ui.toast('Dazzled', ui.WHITE.css); },
  },
  positions(S, put) { for (const P of S.brambles || []) for (const h of P.shadows) put('h', h); },
  view({ scene, world, hgt, looks, inkStep, pop }) {
    // one batch per thicket (two draw calls each), shown only while the beetle is near it; a heart each
    const hearts = [], thickets = new THREE.Group(); thickets.name = 'brambles'; scene.add(thickets);
    if (world.brambles?.length) {
      for (const b of world.brambles) { const BB = makeBatch(); addBrambleBody(BB, b, hgt); thickets.add(BB.build()); }
      for (const b of world.brambles) { const h = makeBrambleHeart(); h.root.position.set(b.heart.x, b.heart.y, b.heart.z); scene.add(h.root); hearts.push(h); }
    }
    // shadow spirits: made when they first rise, drawn only while up (and near the beetle)
    const shadowViews = new Map(), BK = world.content.balance.bramble, AVB = world.content.balance.avatar;
    function sync(S, I, dt, time, cam) {
      if (!world.brambles?.length) return;
      const B = I.beetle;
      if (!S.brambles) { world.brambles.forEach((b, i) => { hearts[i].root.visible = thickets.children[i].visible = Math.abs(b.z - B.z) < 95; }); return; }
      const seen = new Set();
      world.brambles.forEach((b, i) => {
        const P = S.brambles[i], near = Math.abs(b.z - B.z) < 95;
        hearts[i].root.visible = thickets.children[i].visible = near; if (near) hearts[i].set(P.heart <= 0, time, dt);
        for (const sh of P.shadows) {
          if (sh.st === 'hidden' || !near) continue;
          let v = shadowViews.get(sh.id);
          if (!v) { v = makeShadowSpirit(1 + ((-sh.id * 37) % 97), looks.patrons.scale * 1.2); scene.add(v.g, v.fan); v.k = 0; shadowViews.set(sh.id, v); }   // a touch bigger than a patron
          seen.add(sh.id);
          const q = I.pos('h', sh), K = sh.st === 'rise' ? clamp(sh.t / BK.rise, 0, 1) : sh.st === 'sink' ? 1 - clamp(sh.t / BK.sink, 0, 1) : 1;
          v.rise(K); v.set(sh.st); v.g.position.set(q.x, q.y, q.z);
          // its body faces where it looks (the sim's heading), smoothly
          v.e.body.heading += Math.atan2(Math.sin(sh.h - v.e.body.heading), Math.cos(sh.h - v.e.body.heading)) * Math.min(1, dt * 10);
          inkStep(v, q.x, q.z, dt, time + sh.id, undefined, cam);
          const up = shadowAwake(sh) && sh.st !== 'stun';
          v.fanAt(q.x, q.z, sh.h, BK.sight.half, a => rayToWall(b, q.x, q.z, Math.sin(a), Math.cos(a), BK.sight.range), hgt, up);
          if (sh.st === 'stun') v.flame.rotation.y += dt * 6; else v.flame.rotation.y = 0;
        }
      });
      for (const [id, v] of shadowViews) if (!seen.has(id)) { scene.remove(v.g, v.fan); v.dispose(); shadowViews.delete(id); }
    }
    function onEvent(e) {
      if (e.type === 'shadowStun' || e.type === 'sapped') {
        shadowViews.get(e.sid)?.e.act('flare');
        if (e.type === 'sapped' && e.x != null) pop(0xc08aff, e.x, e.y + 0.5, e.z);   // a violet puff at the entrance it was thrown out of
        return true;
      }
      if (e.type === 'bramHeart') { const b = world.brambles[e.patch]; if (b) pop(0xffcf6b, b.heart.x, b.heart.y + 0.8, b.heart.z); return true; }   // the plant-pick flash, in gold
      return false;
    }
    // shadow spirits have negative ids (the Waiter can lock on to them)
    function spiritAt(S, I, id, out) {
      if (typeof id !== 'number' || id >= 0) return undefined;
      for (const P of S.brambles || []) for (const sh of P.shadows) if (sh.id === id) { const q = I ? I.pos('h', sh) : sh; return out.set(q.x, q.y + AVB.targetH, q.z); }
      return null;
    }
    return { sync, onEvent, spiritAt };
  },
};
