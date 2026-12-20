// The paper look's spirit: the same flame parts ink.js outlines (InkBody: base looks, hair cuts, sparks, the springs
// that stream, stretch and squash the flame), built as one solid faceted mass instead of a traced outline. One mesh
// and one draw call per spirit: the flame, its hair, its sparks, its stick legs, its wire accessory and its mind eye.
// The mind eye is a plain dark spot on the front of the belly (Moss 2026-12-17: "just black spot, not inner white
// spot"), so a spirit now has a front: you see the spot when it faces you.
// Rebuilt at the spirit's own frame rate (on twos, like stop-motion); ink-lod.js lowers sides and rate far away.
import * as THREE from 'three';
import { ClayBuf } from './claymesh.js';
import { Halo } from './halos.js';

export const EYE_DARK = 0x1d1426;
const HOT = new THREE.Color(0xffc46b), PALE = new THREE.Color(0xf2fff4), _top = new THREE.Color(), _leg = new THREE.Color(), _wire = new THREE.Color(), _hot = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
// the colour a flame burns up to at its tips: warm hues go toward yellow, cool ones go pale
const tipOf = (c, heat, out) => { c.getHSL(_hsl); return out.copy(c).lerp(_hsl.h < 0.17 || _hsl.h > 0.9 ? HOT : PALE, 0.25 + 0.45 * heat); };

// the colour of a spirit's wire accessory (accessories.js): its own wire colour, or (wire -1) a bright wire from the
// flame's colour
const PALE_WIRE = new THREE.Color(0xfff6dc);
export function wireColor(o, pal, out = new THREE.Color()) { return o.wire != null && o.wire >= 0 ? out.set(o.wire) : out.copy(pal.outer).lerp(PALE_WIRE, 0.6); }
// the colour of a spirit's legs (or tail, wheel, tentacles): its own leg colour, or (legColor -1) a shade of the flame
export function legColor(o, pal, out = new THREE.Color()) { return o.legColor != null && o.legColor >= 0 ? out.set(o.legColor) : out.copy(pal.outer).multiplyScalar(0.8); }

// o: the spirit's options (INK_DEFAULTS + overrides), B: its InkBody, lod: { INK_LOD, inkLodFor } from ink-lod.js
export function makeClaySpirit(o, B, lod) {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const buf = new ClayBuf(1536); body.add(buf.mesh);
  const glow = new Halo(0xffffff, 1, 0.3); glow.material.color = B.pal.outer; body.add(glow);
  // what other code recolours: e.eye.material.color (feral red, a shadow spirit's ember)
  const eye = { material: { color: new THREE.Color(o.eyeColor ?? EYE_DARK) }, glow: o.eyeGlow ?? 0 };
  const tmpV = new THREE.Vector3();
  function rebuild() {
    const S = B.S3, SK = B.SK, SG = B.SG, n = B.ns, res = B.res3, far = res < 9, sides = res >= 18 ? 7 : res >= 13 ? 6 : far ? 4 : 5;
    // the fill runs up from the flame's colour to its top colour: its own second colour (color2, 2026-12-20: a
    // vertical gradient with two colour choices), blended over the whole height, or else (-1) the tips burning warmer
    const two = o.color2 != null && o.color2 >= 0, tinted = o.hairColor != null && o.hairColor >= 0, g0 = 0.06 + o.glow * 0.3;
    const p = B.pal, y0 = two ? B.yb + B.ht * 0.12 : B.yb + B.F.rB * 1.3, y1 = two ? B.yb + B.ht * 0.92 : B.yb + B.ht;
    if (o.tip != null) _top.set(o.tip); else if (two) _top.set(o.color2); else tipOf(p.outer, o.heat, _top); _hot.copy(_top).lerp(PALE, 0.25);
    buf.begin();
    for (let i = 0; i < n; i++) {
      const j = i * 8, k = SK[i];
      if (k === 2) buf.flat(_hot, 0.6); else if (k === 1 && tinted) buf.grad(y0, B.hpal.outer, y1, B.hpal.hot, g0, 0.3); else buf.grad(y0, p.outer, y1, _top, g0, 0.36);
      const ball = Math.abs(S[j] - S[j + 4]) + Math.abs(S[j + 1] - S[j + 5]) + Math.abs(S[j + 2] - S[j + 6]) < 1e-4;
      if (ball) buf.ball(S[j], S[j + 1], S[j + 2], S[j + 3], i === 0 && !far ? sides + 2 : sides, S[j + 3], S[j + 3], far ? 3 : 4);
      else buf.capsule(S[j], S[j + 1], S[j + 2], S[j + 3], S[j + 4], S[j + 5], S[j + 6], S[j + 7], k === 2 ? 4 : sides, !!SG[i], !far);
    }
    // the mind eye: a dark spot, a little taller than wide and narrower at the top, pressed onto the front of the belly
    if (o.eye) { const E = B.eye3, R = E[3] * 1.035, k = o.eyeSize ?? 1, w = E[3] * 0.36 * k, h = E[3] * 0.46 * k, N = far ? 6 : 9;
      const on = (x, y) => { const z = Math.sqrt(Math.max(0, R * R - x * x - y * y)); return [E[0] + x, E[1] + y, E[2] + z]; };
      buf.flat(eye.material.color, eye.glow); const c = on(0, 0); let prev = null, first = null;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, sy = Math.sin(a), q = on(Math.cos(a) * w * (1 - 0.3 * Math.max(0, sy)), sy * h - h * 0.08);
        if (prev) buf.tri(c, prev, q); else first = q; prev = q; }
      buf.tri(c, prev, first); }
    // legs (or a tail, a wheel, tentacles): thin three-sided sticks, no feet
    // their colour: the spirit's own leg colour (legColor), or (-1) a shade of the flame's
    if (o.legs) { const lift = B.lift, lr = 0.018 * (o.legThick ?? 1); buf.flat(legColor(o, p, _leg));
      B.legs((a, b) => buf.stick([a[0], a[1] - lift, a[2]], [b[0], b[1] - lift, b[2]], lr)); }
    // the wire accessory (accessories.js): one strand, a thin tube a little finer than the legs
    const wp = B.wirePts(); if (wp && wp.length > 1) { buf.flat(wireColor(o, p, _wire), 0.15); buf.wire(wp, 0.011 * (o.wireThick ?? 1), far ? 3 : 4); }
    buf.end();
  }
  const e = { root, body: B, opts: o, eye, mesh: buf.mesh,
    drive(vx, vz) { B.want.set(vx, vz); },
    jump(p) { return B.jump(p); }, act(n) { B.act(n); },
    set(patch = {}) { Object.assign(o, patch); if ('color' in patch || 'color2' in patch || 'heat' in patch || 'hairColor' in patch) B.setColor(o.color); B.lastQ = -1; return true; },
    tick(t, dt = 1 / 60, camera = null) {
      B.step(dt, t);
      root.position.set(B.pos.x, 0, B.pos.z); root.rotation.y = B.heading; body.position.y = B.lift;
      const L = lod.INK_LOD;
      if (L.on && o.lod !== 'full') { root.updateMatrixWorld(true); const cam = camera ? body.worldToLocal(camera.getWorldPosition(tmpV)) : null, r = lod.inkLodFor(B, o, cam ? cam.length() : null);
        if (r.res !== B.resE || r.fps !== B.fpsE) { B.resE = r.res; B.fpsE = r.fps; if (B.lastQ !== -1 && r.fps < 60) B.lastQ = Math.floor(t * r.fps + B.lodPh) / r.fps; } }
      else if (B.fpsE !== undefined) { B.resE = B.fpsE = undefined; B.lastQ = -1; }
      if (B.solid(t)) rebuild();
      const rB = B.F.rB; glow.position.set(0, rB * B.s, 0); glow.scale.setScalar(rB * 5.4 * (1 + o.glow * 0.5) * (1 + B.flare * 0.4)); glow.material.opacity = (o.halo ?? 0.26) + o.glow * 0.4 + B.flare * 0.3;
    },
    get sockets() { return { top: new THREE.Vector3(0, B.lift + B.F.tip[1] * B.s, 0), belly: new THREE.Vector3(0, B.lift + B.F.rB * B.s, 0), base: new THREE.Vector3() }; },
  };
  e.tick(0, 0);
  return e;
}
