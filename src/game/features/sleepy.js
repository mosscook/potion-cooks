// The Bird's potion drop (sim/sleepy.js) in the client: a ring on the ground where a bottle let go right now would land,
// as wide as it would splash (your own Bird only; it turns gold while a patron stands right in the middle), the bottles
// tumbling down, the white splash spreading where one bursts, a few drifting z's over every dozing patron, and the toasts.
import * as THREE from 'three';
import { polyline, circlePts } from '../../art/assets.js';
import { dropAim, splashRadius, sleepyCarry, isBird } from '../../sim/index.js';
import { makeSleepyBottle, makeSplashRing, zTexture, MINE_LOOK } from '../../art/mines.js';

export const client = {
  id: 'sleepy',
  toasts: {
    sleepySplash: (e, me, ui) => { if (e.by !== me?.id || !(e.n || e.eye != null)) return; ui.toast([e.eye != null ? 'Bullseye!' : '', e.n ? `Zz ${e.n}` : '', e.streak > 1 ? `×${e.streak}` : ''].filter(Boolean).join('  '), e.eye != null ? '#ffcf6b' : '#eaf6ff'); },
  },
  positions(S, put) { for (const d of S.sleepy?.drops || []) put('Z', d); },
  view({ scene, world, pop, spiritPoint, mine, avatarView }) {
    const C = world.content.balance.sleepy, WHITE = 0xeaf6ff, GOLD = 0xffcf6b;
    // the bombsight: the splash's edge, and a small ring in the middle for a bullseye
    const sight = new THREE.Group(); sight.name = 'bombsight'; sight.visible = false; scene.add(sight);
    const edge = polyline(circlePts(1, 32), WHITE, { loop: true, o: 0.75 }), eye = polyline(circlePts(1, 16), WHITE, { loop: true, o: 0.95 }); sight.add(edge, eye);
    function aim(S) {
      const me = S.players[mine()], w = isBird(me) && !me.av.perch && !me.av.trap && avatarView(me.id); sight.visible = !!w; if (!w) return;
      const at = dropAim(world, w), c = sleepyCarry(S, world, me.id), R = splashRadius(C, at.h, c.s);
      const on = S.spirits.some(s => !s.decor && s.state !== 'content' && s.state !== 'leave' && Math.hypot(s.x - at.x, s.z - at.z) < C.bullseye.r);
      sight.position.set(at.x, at.y + 0.14, at.z); edge.scale.set(R, 1, R); eye.scale.setScalar(C.bullseye.r * (on ? 1.15 : 0.6));
      eye.material.color.setHex(on ? GOLD : WHITE); edge.material.color.setHex(on ? GOLD : WHITE);
      edge.material.opacity = c.n ? 0.75 : 0.25; eye.material.opacity = c.n ? 0.95 : 0.3;
    }
    const bottles = new Map(), spare = [], rings = [], zs = [], v3 = new THREE.Vector3();
    const zMat = new THREE.SpriteMaterial({ map: zTexture(), transparent: true, depthWrite: false });
    function sync(S, I, dt, time) {
      aim(S);
      // bottles falling: one per drop, tumbling, eased between ticks
      const live = new Set();
      for (const d of S.sleepy?.drops || []) {
        live.add(d.id); let b = bottles.get(d.id);
        if (!b) { b = spare.pop() || makeSleepyBottle(); b.visible = true; b.rotation.set(0, 0, 0); scene.add(b); bottles.set(d.id, b); }
        const q = I.pos('Z', d); b.position.set(q.x, q.y, q.z); b.rotation.x += dt * 5; b.rotation.z += dt * 3;
      }
      for (const [id, b] of bottles) if (!live.has(id)) { scene.remove(b); bottles.delete(id); spare.push(b); }
      // splashes spreading
      for (const r of rings) if (r.root.visible && !r.update(dt)) r.root.visible = false;
      // z's over dozing patrons: two each, drifting up and fading in turn
      let n = 0;
      for (const s of S.spirits) {
        if (!(s.sleep > 0) || !spiritPoint(s.id, v3)) continue;
        for (let j = 0; j < 2; j++) {
          let z = zs[n]; if (!z) { z = new THREE.Sprite(zMat.clone()); z.renderOrder = 3; scene.add(z); zs[n] = z; }
          const u = (time * 0.6 + j * 0.5 + (s.id % 7) * 0.13) % 1;
          z.visible = true; z.position.set(v3.x + 0.15 + u * 0.25, v3.y + 0.35 + u * 0.7, v3.z);
          z.scale.setScalar(0.18 + u * 0.16); z.material.opacity = Math.sin(u * Math.PI) * 0.95; n++;
        }
      }
      for (let i = n; i < zs.length; i++) zs[i].visible = false;
    }
    function onEvent(e) {
      if (e.type === 'sleepySplash') {
        let r = rings.find(o => !o.root.visible); if (!r) { r = makeSplashRing(1); scene.add(r.root); rings.push(r); }
        r.restart(e.r); r.root.visible = true; r.root.position.set(e.x, e.y, e.z);
        pop(e.eye != null ? GOLD : MINE_LOOK.sleepy, e.x, e.y + 0.4, e.z, e.r * 0.8, 0.9);
        return true;
      }
      return e.type === 'sleepyDrop' || e.type === 'sleepyWake' || e.type === 'sleepyNo';
    }
    return { sync, onEvent };
  },
};
