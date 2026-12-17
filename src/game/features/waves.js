// Swarm waves (sim/waves.js), in the client: the swarm nests along the route, and a pillar of light where a wave is
// about to hatch, from the warning until the last of it is out. (Wave toasts, the wave readout and the Glow ledger
// are in ui.js; the nests on the Map chart in map-view.js.)
//
// A nest is a low dark mound ringed with thorny stalks that curl in over it (art/nest.js). Every nest is drawn the
// same until it matters:
//   - the next one (the nest the coming wave will hatch from) stirs: its stalks light up a little, a violet halo over it
//     brightens as the wave gets close, and its pods show: one per spirit that will come out, in the colour of the
//     drink it will want, bigger for the tougher kinds. So a family that scouts it knows what to brew;
//   - ripe (the wave is due, waiting for the cafe to come near): the halo throbs;
//   - warned: the gold pillar stands on it and the pods swell;
//   - spent (hatched): the stalks splay out grey, the mound dark.
// Nobody lives in a nest: the pods are paint, not spirits, so a map full of nests costs a few draw calls and no state.
import * as THREE from 'three';
import { halo, polyline, circlePts } from '../../art/assets.js';
import { nestModel, podModel } from '../../art/nest.js';
import { clamp, nestsOf } from '../../sim/index.js';

const GOLD = '#ffd36b', VIOLET = 0xb48cff, VIOLET_CSS = '#c9a6ff';
// how far a nest is still drawn from the beetle (beyond the paper haze it is all one colour anyway)
const SHOW = 120;

export const client = {
  id: 'waves',
  toasts: {
    nestRipe: (e, me, ui) => ui.toast(`Wave ${e.n} waits in its nest`, VIOLET_CSS),
    nestPoked: (e, me, ui) => ui.toast(e.pid && me && e.pid === me.id ? `You woke wave ${e.n}!` : `Wave ${e.n} woken`, GOLD),
  },
  view({ scene, world, hgt }) {
    const route = world.route, W = world.content.balance.waves, nests = nestsOf(world), drinks = world.content.drinks;
    // the nests: one mesh each (its own material, to light the next one up and darken the spent ones)
    const root = new THREE.Group(); root.name = 'nests'; scene.add(root);
    const live = nests.map(o => { const m = nestModel(o.r, o.i + 1); m.position.set(o.x, hgt(o.x, o.z), o.z); root.add(m); return m; });
    const spentMesh = [];
    // the next nest: its pods, a halo that brightens as the wave gets close
    let pods = null, podKey = '';
    const glow = halo(VIOLET, 4, 0); root.add(glow);
    const beacon = new THREE.Group(); beacon.visible = false; scene.add(beacon);
    {
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, l = polyline([[Math.cos(a) * 1.4, 0, Math.sin(a) * 1.4], [Math.cos(a) * 0.4, 26, Math.sin(a) * 0.4]], 0xffd36b, { o: 0.55 }); beacon.add(l); }
      const ring = polyline(circlePts(4.5, 36), 0xffd36b, { loop: true, o: 0.7 }); ring.position.y = 0.3; beacon.add(ring); beacon.userData.ring = ring;
      const h = halo(0xffd36b, 9, 0.35); h.position.y = 6; beacon.add(h);
    }
    return {
      sync(S, I, dt, time) {
        const B = I.beetle, X = S.waves;
        // the nests near the beetle; spent ones swap to a splayed grey model (once)
        root.visible = !!X && W?.on;
        if (!root.visible) { beacon.visible = false; return; }
        nests.forEach((o, i) => {
          const near = Math.abs(o.z - B.z) < SHOW, spent = !!X.spent?.[i];
          if (spent && !spentMesh[i]) { const m = nestModel(o.r, o.i + 1, { spent: true }); m.position.copy(live[i].position); root.add(m); spentMesh[i] = m; }
          live[i].visible = near && !spent && !(X.active?.nest === i);
          if (spentMesh[i]) spentMesh[i].visible = near && (spent || X.active?.nest === i);
          live[i].material.glow = i === X.next && X.armed ? 0.12 + 0.1 * Math.sin(time * 2) : 0;
        });
        // the next nest: pods (what the next wave brings) and the halo
        const o = X.next >= 0 && X.armed ? nests[X.next] : null, P = X.preview;
        const key = o && P ? `${o.i}:${P.n}:${P.queue.length}` : '';
        if (key !== podKey) {
          podKey = key;
          if (pods) { root.remove(pods); pods.geometry.dispose(); pods.material.dispose?.(); pods = null; }
          if (key) { pods = podModel(o.r, P.queue.map((kind, k) => ({ kind, want: P.wants[k] })), drinks, W.cost); pods.position.copy(live[o.i].position); root.add(pods); }
        }
        if (pods) {
          // ripeness 0..1 as the clock runs down; ripe (waiting for the cafe) throbs; warned swells
          const k = X.warn ? 1 : clamp(1 - (X.t - W.warn) / 60, 0, 1), throb = X.ripe > 0 || X.warn ? 0.5 + 0.5 * Math.sin(time * (X.warn ? 9 : 5)) : 0;
          pods.scale.setScalar(0.8 + 0.25 * k + 0.08 * throb); pods.material.glow = 0.1 * k + 0.2 * throb;
          pods.visible = live[o.i].visible || (X.warn && Math.abs(o.z - B.z) < SHOW);
          glow.visible = true; glow.position.set(o.x, pods.position.y + o.r * 1.4, o.z);   // a wisp over the stalks, seen from afar
          glow.material.opacity = 0.06 + 0.16 * k + 0.14 * throb; glow.scale.setScalar(2.5 + 2 * k + 1 * throb);
        } else glow.visible = false;
        // the pillar of light where the wave hatches: from the warning until the last of it is out
        const A = X.active, at = X.warn ? X.warn : A && A.made < A.queue.length ? (A.nest >= 0 ? nests[A.nest] : null) : null;
        let x = at?.x, z = at?.z;
        if (A && !at && A.made < A.queue.length) {   // no nest left on this map: a wave gathering beside the cafe
          const half = route.halfWidth; x = clamp(B.x + Math.sin(A.a) * W.dist, -half + 4, half - 4); z = clamp(B.z + Math.cos(A.a) * W.dist, 4, route.length - 4);
        }
        beacon.visible = x != null;
        if (!beacon.visible) return;
        beacon.position.set(x, hgt(x, z), z); beacon.rotation.y = time * 0.3;
        beacon.userData.ring.scale.setScalar(1 + (time * 0.8) % 1 * 0.6);
      },
    };
  },
};
