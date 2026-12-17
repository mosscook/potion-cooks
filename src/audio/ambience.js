// The night forest, live (Moss, 2026-12-17): a few always-running beds (wind, leaves, crickets, the creek, the
// brambles' drone, the glade's tinkle) whose levels follow where you are, plus one-off calls (owls, frogs, twigs,
// chimes) now and then from around you. Nothing is loaded: the loops are baked once into short buffers.
//
//   const amb = createAmbience({ ctx: () => AudioContext, dest: () => node, sounds: AMBIENT_SOUNDS, config: AMBIENCE })
//   amb.update({ levels, dirs, listener, zone, master }, dt)   every frame (cheap: params move a few times a second)
//   amb.stop()
//
// The beds cost the audio thread the same whether you hear them or not, so it is a fixed, small graph: 6 sources,
// one filter or two, a gain and a panner each. They start on the first update after audio is unlocked.
import { render } from './sfx.js';

const TAU = Math.PI * 2;
function lcg(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- baked loops (made once per context)
function loop(ctx, secs, fill, ch = 1) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(ch, n, ctx.sampleRate);
  for (let c = 0; c < ch; c++) fill(b.getChannelData(c), ctx.sampleRate, c);
  return b;
}
const fade = (d, sr) => { const k = Math.min(d.length >> 2, Math.floor(sr * 0.05)); for (let i = 0; i < k; i++) { const g = i / k; d[i] *= g; d[d.length - 1 - i] *= g; } };
const BAKE = {
  // pink-ish noise: wind and leaves are shaped from it by filters
  noise(ctx) {
    return loop(ctx, 4, (d, sr, c) => {
      const r = lcg(41 + c); let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
      fade(d, sr);
    }, 2);
  },
  // two crickets out of step: bursts of a high trill, a short rest, again; one per channel
  crickets(ctx) {
    return loop(ctx, 5, (d, sr, c) => {
      const r = lcg(7 + c * 13), f = c ? 4650 : 4180, trill = c ? 31 : 27;
      let t = r() * 0.4;
      while (t < 4.8) {
        const len = 0.12 + r() * 0.16, i0 = Math.floor(t * sr), n = Math.floor(len * sr), amp = 0.25 + r() * 0.2;
        for (let i = 0; i < n && i0 + i < d.length; i++) {
          const s = i / sr, gate = Math.max(0, Math.sin(TAU * trill * s)) ** 2, env = Math.min(1, s / 0.01, (len - s) / 0.02);
          d[i0 + i] += Math.sin(TAU * f * s) * gate * env * amp;
        }
        t += len + 0.18 + r() * (r() < 0.2 ? 0.9 : 0.35);
      }
      fade(d, sr);
    }, 2);
  },
  // the creek: low burble (filtered noise) with small bubbles popping up
  water(ctx) {
    return loop(ctx, 6, (d, sr, c) => {
      const r = lcg(97 + c); let lp = 0, lp2 = 0;
      for (let i = 0; i < d.length; i++) { const w = r() * 2 - 1; lp += (w - lp) * 0.08; lp2 += (lp - lp2) * 0.3; d[i] = (lp - lp2) * 2.4 + lp * 0.35; }
      for (let k = 0; k < 38; k++) {
        const t0 = r() * 5.7, f0 = 500 + r() * 900, len = 0.03 + r() * 0.05, i0 = Math.floor(t0 * sr), amp = 0.05 + r() * 0.12;
        for (let i = 0, n = Math.floor(len * sr); i < n && i0 + i < d.length; i++) { const s = i / sr; d[i0 + i] += Math.sin(TAU * f0 * s * (1 + s * 18)) * amp * (1 - s / len); }
      }
      fade(d, sr);
    }, 2);
  },
  // the glade: slow tinkles from a pentatonic set, long soft tails
  shimmer(ctx) {
    return loop(ctx, 8, (d, sr, c) => {
      const r = lcg(311 + c * 7), notes = [84, 86, 89, 91, 93, 96, 98];
      for (let k = 0; k < 9; k++) {
        const t0 = 0.2 + r() * 7.2, f = 440 * 2 ** ((notes[Math.floor(r() * notes.length)] - 69) / 12), i0 = Math.floor(t0 * sr), len = 1.4, amp = 0.05 + r() * 0.06;
        for (let i = 0, n = Math.floor(len * sr); i < n && i0 + i < d.length; i++) { const s = i / sr; d[i0 + i] += (Math.sin(TAU * f * s) + 0.3 * Math.sin(TAU * f * 2.76 * s) * Math.exp(-s * 9)) * amp * Math.exp(-s * 3.2) * Math.min(1, s / 0.004); }
      }
      fade(d, sr);
    }, 2);
  },
};
const bakes = new WeakMap();
function baked(ctx, k) { let c = bakes.get(ctx); if (!c) bakes.set(ctx, c = {}); return c[k] ??= BAKE[k](ctx); }

// ---------------------------------------------------------------- the player
export function createAmbience({ ctx: getCtx, dest: getDest, sounds = {}, config }) {
  let A = null, ctx = null, nextCall = 0, lastSet = -1;
  const rnd = lcg(Date.now() % 100000 + 1);

  function src(buf, rate = 1, offset = 0) { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.start(ctx.currentTime + 0.05, offset); return s; }
  function bed(chain, { pan = true } = {}) {
    const g = ctx.createGain(); g.gain.value = 0; chain.connect(g);
    let out = g, p = null;
    if (pan && ctx.createStereoPanner) { p = ctx.createStereoPanner(); g.connect(p); out = p; }
    out.connect(A.out);
    return { g, p };
  }
  function build() {
    ctx = getCtx(); const dest = getDest?.(); if (!ctx || !dest || ctx.state !== 'running') return false;
    A = { out: ctx.createGain(), beds: {}, nodes: [] };
    A.out.gain.value = 0; A.out.connect(dest);
    const noise = baked(ctx, 'noise'), keep = (...n) => A.nodes.push(...n);
    // wind: noise through a lowpass that breathes, and gusts on the level
    { const s = src(noise, 0.5), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 520; f.Q.value = 0.7;
      const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 0.07; lg.gain.value = 260; l.connect(lg); lg.connect(f.frequency); l.start();
      const gust = ctx.createGain(), gl = ctx.createOscillator(), gg = ctx.createGain(); gust.gain.value = 0.75; gl.frequency.value = 0.11; gg.gain.value = 0.25; gl.connect(gg); gg.connect(gust.gain); gl.start();
      s.connect(f); f.connect(gust); A.beds.wind = bed(gust, { pan: false }); keep(s, f, l, lg, gust, gl, gg); }
    // leaves: the same noise, high and airy, with its own slower gusts
    { const s = src(noise, 1, 1.7), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3600; f.Q.value = 0.5;
      const gust = ctx.createGain(), gl = ctx.createOscillator(), gg = ctx.createGain(); gust.gain.value = 0.6; gl.frequency.value = 0.17; gg.gain.value = 0.4; gl.connect(gg); gg.connect(gust.gain); gl.start();
      s.connect(f); f.connect(gust); A.beds.leaves = bed(gust, { pan: false }); keep(s, f, gust, gl, gg); }
    { const s = src(baked(ctx, 'crickets')); A.beds.crickets = bed(s, { pan: false }); keep(s); }
    { const s = src(baked(ctx, 'water')); A.beds.water = bed(s); keep(s); }
    // the brambles: two low detuned tones and a slow swell, felt more than heard
    { const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), sw = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
      o1.type = 'sawtooth'; o1.frequency.value = 55; o2.type = 'triangle'; o2.frequency.value = 82.9; f.type = 'lowpass'; f.frequency.value = 240;
      sw.gain.value = 0.6; l.frequency.value = 0.09; lg.gain.value = 0.35; l.connect(lg); lg.connect(sw.gain);
      o1.connect(f); o2.connect(f); f.connect(sw); o1.start(); o2.start(); l.start();
      A.beds.drone = bed(sw); keep(o1, o2, f, sw, l, lg); }
    { const s = src(baked(ctx, 'shimmer')); A.beds.shimmer = bed(s); keep(s); }
    for (const b of Object.values(A.beds)) keep(b.g, ...(b.p ? [b.p] : []));
    nextCall = ctx.currentTime + 2;
    return true;
  }

  // levels: { bed: 0..1 }, dirs: { water|drone|shimmer: {x, z} | null }, listener, zone (whose calls), master (0..1)
  function update({ levels, dirs = {}, listener: L, zone = 'forest', master = 1 }) {
    if (!A && !build()) return;
    const now = ctx.currentTime;
    if (now - lastSet >= 0.15) {   // ease every param a few times a second, not every frame
      lastSet = now;
      A.out.gain.setTargetAtTime(config.level * master, now, 0.5);
      for (const k of config.beds) {
        const b = A.beds[k]; if (!b) continue;
        b.g.gain.setTargetAtTime((levels[k] || 0) * (k === 'drone' ? 0.25 : 1), now, 0.7);
        if (b.p) { const d = dirs[k]; b.p.pan.setTargetAtTime(d && L ? panTo(d, L) : 0, now, 0.4); }
      }
    }
    if (now >= nextCall) {
      const [a, b] = config.calls.every; nextCall = now + a + rnd() * (b - a);
      const list = config.calls[zone] || config.calls.forest, id = list[Math.floor(rnd() * list.length)], r = sounds[id];
      if (r && master > 0) render(ctx, r, A.out, now, { vol: 0.35 + rnd() * 0.5, pan: rnd() * 1.6 - 0.8, pitch: r.vary ? (rnd() * 2 - 1) * r.vary : 0 });
      return id;
    }
    return null;
  }
  function stop() {
    if (!A) return;
    const a = A; A = null;
    a.out.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    setTimeout(() => { for (const n of a.nodes) { try { n.stop?.(); } catch {} try { n.disconnect(); } catch {} } try { a.out.disconnect(); } catch {} }, 900);
  }
  return { update, stop, get running() { return !!A; }, get levels() { return A ? Object.fromEntries(Object.entries(A.beds).map(([k, b]) => [k, b.g.gain.value])) : null; } };
}

// pan for a place: -1 left .. 1 right of the way you face
export function panTo(d, L) {
  const dx = d.x - L.x, dz = d.z - L.z, n = Math.hypot(dx, dz); if (n < 0.5) return 0;
  return Math.max(-0.85, Math.min(0.85, ((-dx * L.fz + dz * L.fx) / n) * 0.85));
}
