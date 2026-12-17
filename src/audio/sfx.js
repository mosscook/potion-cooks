// Procedural sound effects: every sound is a small plain-data recipe, rendered live with Web Audio.
// No sample files. The same render works on a live AudioContext (the game, the generator page) and on an
// OfflineAudioContext (tests, waveform previews), and noise is seeded, so a recipe always sounds the same.
//
// A recipe:
//   { kind, dur, gain, vary, layers: [layer...], wobble: {rate, depth}, crush, echo: {time, fb, mix}, verb: {size, mix} }
// A layer (times in seconds, pitch in MIDI notes, glide in semitones):
//   tone  { type:'tone', wave, pitch, notes:[semis], step, glide, glideEach, vib:{rate,depth}, fm:{ratio,index,decay}, detune, env:{a,hold}, level, pan, at, dur }
//   noise { type:'noise', color:'white'|'pink'|'brown', filter, freq, freqEnd, q, env, level, pan, at, dur }
//   voice { type:'voice', wave, pitch, notes:[semis], step, vowels:'aeiou', vib, env, level, pan, at, dur }
// `notes` plays one note per `step`; the last note rings to the layer's `dur`.

export const WAVES = ['sine', 'triangle', 'square', 'sawtooth'];
export const NOISES = ['white', 'pink', 'brown'];
export const FILTERS = ['bandpass', 'lowpass', 'highpass'];
export const LAYER_TYPES = ['tone', 'noise', 'voice'];
// formants (F1, F2 in Hz) for the gibberish spirit voice
export const VOWELS = { a: [800, 1150], e: [400, 1900], i: [300, 2300], o: [450, 800], u: [330, 650], y: [380, 1500] };

export const hz = m => 440 * 2 ** ((m - 69) / 12);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d);

// how long a recipe sounds, tails included (seconds)
export function length(r) {
  let end = 0;
  for (const L of r.layers || []) end = Math.max(end, num(L.at, 0) + layerDur(L, r));
  const echo = r.echo && r.echo.mix > 0 ? r.echo.time * Math.log(0.01) / Math.log(clamp(r.echo.fb, 0.01, 0.9)) : 0;
  const verb = r.verb && r.verb.mix > 0 ? r.verb.size : 0;
  return end + Math.max(echo, verb) + 0.05;
}
const layerDur = (L, r) => num(L.dur, num(r.dur, 0.5));

// check a recipe: returns a list of problems (empty when fine)
export function validate(r) {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  need(r && typeof r === 'object', 'not an object');
  if (!r || typeof r !== 'object') return bad;
  need(Array.isArray(r.layers) && r.layers.length >= 1 && r.layers.length <= 4, 'layers: 1 to 4');
  need(num(r.dur, -1) > 0 && r.dur <= 6, 'dur: 0 to 6 s');
  need(r.gain === undefined || (r.gain >= 0 && r.gain <= 1.5), 'gain: 0 to 1.5');
  for (const [i, L] of (r.layers || []).entries()) {
    const p = `layers[${i}]`;
    need(LAYER_TYPES.includes(L.type), `${p}.type`);
    need(num(L.level, -1) >= 0 && L.level <= 1.5, `${p}.level`);
    need(L.dur === undefined || (L.dur > 0 && L.dur <= 6), `${p}.dur`);
    need(L.at === undefined || (L.at >= 0 && L.at <= 4), `${p}.at`);
    need(L.env && L.env.a >= 0 && L.env.a <= 3 && L.env.hold >= 0 && L.env.hold <= 1, `${p}.env`);
    if (L.type === 'noise') {
      need(NOISES.includes(L.color), `${p}.color`); need(FILTERS.includes(L.filter), `${p}.filter`);
      need(L.freq >= 20 && L.freq <= 20000 && (L.freqEnd === undefined || (L.freqEnd >= 20 && L.freqEnd <= 20000)), `${p}.freq`);
    } else {
      need(WAVES.includes(L.wave), `${p}.wave`);
      need(L.pitch >= 12 && L.pitch <= 120, `${p}.pitch`);
      need(L.notes === undefined || (Array.isArray(L.notes) && L.notes.length <= 32 && L.notes.every(n => Math.abs(n) <= 48)), `${p}.notes`);
      need(!(L.notes?.length > 1) || (L.step > 0.005 && L.step <= 2), `${p}.step`);
      if (L.type === 'voice') need(typeof L.vowels === 'string' && L.vowels.length > 0 && [...L.vowels].every(v => VOWELS[v]), `${p}.vowels`);
    }
  }
  if (r.echo) need(r.echo.time > 0 && r.echo.time <= 1 && r.echo.fb >= 0 && r.echo.fb <= 0.9 && r.echo.mix >= 0 && r.echo.mix <= 1, 'echo');
  if (r.verb) need(r.verb.size > 0 && r.verb.size <= 5 && r.verb.mix >= 0 && r.verb.mix <= 1, 'verb');
  if (r.crush !== undefined) need(r.crush >= 0 && r.crush <= 1, 'crush');
  if (r.wobble) need(r.wobble.rate >= 0 && r.wobble.rate <= 40 && r.wobble.depth >= 0 && r.wobble.depth <= 1, 'wobble');
  return bad;
}

// ------------------------------------------------------------------ shared buffers (per context)
const caches = new WeakMap();
function cache(ctx) { let c = caches.get(ctx); if (!c) caches.set(ctx, c = { noise: {}, verb: {}, crush: {} }); return c; }
function seeded(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function noiseBuffer(ctx, color) {
  const c = cache(ctx); if (c.noise[color]) return c.noise[color];
  const n = Math.floor(ctx.sampleRate * 2), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0), rnd = seeded(7 + color.length);
  let b0 = 0, b1 = 0, b2 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd() * 2 - 1;
    if (color === 'white') d[i] = w * 0.5;
    else if (color === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11; }
    else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
  }
  return (c.noise[color] = buf);
}
function verbBuffer(ctx, size) {
  const key = size.toFixed(2), c = cache(ctx); if (c.verb[key]) return c.verb[key];
  const n = Math.max(1, Math.floor(ctx.sampleRate * size)), buf = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch), rnd = seeded(31 + ch);
    for (let i = 0; i < n; i++) d[i] = (rnd() * 2 - 1) * (1 - i / n) ** 2.6 * 0.6;
  }
  return (c.verb[key] = buf);
}
function crushCurve(ctx, amt) {
  const bits = Math.round(16 - amt * 13), c = cache(ctx); if (c.crush[bits]) return c.crush[bits];
  const n = 2048, curve = new Float32Array(n), steps = 2 ** (bits - 1);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; curve[i] = Math.round(x * steps) / steps; }
  return (c.crush[bits] = curve);
}

// ------------------------------------------------------------------ render
// Envelope on `param` for one note from t over len: rise to `peak` in a, hold for hold*(len-a), then decay to silence.
function env(param, t, len, peak, e) {
  const a = Math.min(e.a, len * 0.9), hold = (len - a) * e.hold, rest = Math.max(0.01, len - a - hold);
  param.setValueAtTime(0.0001, t);
  param.linearRampToValueAtTime(peak, t + a + 0.002);
  param.setValueAtTime(peak, t + a + hold + 0.002);
  param.setTargetAtTime(0.0001, t + a + hold + 0.002, rest / 4.5);
  param.setValueAtTime(0, t + len + 0.004);
}
// the note grid of a pitched layer: [{t, len, m}] relative to the layer start
function grid(L, dur) {
  const notes = L.notes?.length ? L.notes : [0];
  const step = notes.length > 1 ? L.step : dur;
  return notes.map((n, i) => ({ t: i * step, len: i === notes.length - 1 ? Math.max(step, dur - i * step) : step, m: L.pitch + n }));
}
function glideTo(param, t0, notes, L, scale = 1) {
  const g = num(L.glide, 0);
  for (const n of notes) {
    param.setValueAtTime(hz(n.m) * scale, t0 + n.t);
    if (g && (L.glideEach || notes.length === 1)) param.exponentialRampToValueAtTime(clamp(hz(n.m + g) * scale, 10, 22000), t0 + n.t + n.len);
  }
  if (g && !L.glideEach && notes.length > 1) {
    const last = notes[notes.length - 1];
    param.exponentialRampToValueAtTime(clamp(hz(last.m + g) * scale, 10, 22000), t0 + last.t + last.len);
  }
}
function vibrato(ctx, L, targets, t0, t1, N) {
  if (!L.vib || !(L.vib.depth > 0) || !(L.vib.rate > 0)) return;
  const lfo = ctx.createOscillator(), g = ctx.createGain(); N.push(lfo, g);
  lfo.frequency.value = L.vib.rate; g.gain.value = L.vib.depth * 100;   // depth in semitones -> cents
  lfo.connect(g); for (const p of targets) g.connect(p);
  lfo.start(t0); lfo.stop(t1);
}

// Each layer renderer pushes every node it makes onto N, so the sound can be unhooked once it is over.
function renderTone(ctx, L, r, out, t0, N) {
  const dur = layerDur(L, r), notes = grid(L, dur), end = t0 + dur + 0.05;
  const amp = ctx.createGain(); amp.gain.value = 0; amp.connect(out); N.push(amp);
  for (const n of notes) env(amp.gain, t0 + n.t, n.len, L.level, L.env);
  const spread = num(L.detune, 0), oscs = spread > 0 ? [-spread, spread] : [0];
  for (const d of oscs) {
    const o = ctx.createOscillator(); o.type = L.wave; o.detune.value = d; N.push(o);
    glideTo(o.frequency, t0, notes, L);
    vibrato(ctx, L, [o.detune], t0, end, N);
    if (L.fm && L.fm.index > 0) {   // a sine modulator a ratio above: bells, glass, warble
      const m = ctx.createOscillator(), mg = ctx.createGain(); N.push(m, mg);
      glideTo(m.frequency, t0, notes, L, L.fm.ratio);
      const base = hz(L.pitch) * L.fm.index;
      for (const n of notes) { mg.gain.setValueAtTime(base, t0 + n.t); mg.gain.setTargetAtTime(base * 0.02, t0 + n.t, Math.max(0.005, num(L.fm.decay, 0.2))); }
      m.connect(mg); mg.connect(o.frequency); m.start(t0); m.stop(end);
    }
    const g = ctx.createGain(); g.gain.value = 1 / oscs.length; o.connect(g); g.connect(amp); N.push(g);
    o.start(t0); o.stop(end);
  }
  return end;
}
function renderNoise(ctx, L, r, out, t0, N) {
  const dur = layerDur(L, r), end = t0 + dur + 0.05;
  const src = ctx.createBufferSource(); src.buffer = noiseBuffer(ctx, L.color); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = L.filter; f.Q.value = num(L.q, 1);
  f.frequency.setValueAtTime(L.freq, t0);
  if (L.freqEnd && L.freqEnd !== L.freq) f.frequency.exponentialRampToValueAtTime(L.freqEnd, t0 + dur);
  // a band of noise is much quieter than the whole: make it up, more for narrower bands
  const makeup = L.filter === 'bandpass' ? 1.5 + num(L.q, 1) * 0.6 : 1;
  const amp = ctx.createGain(); amp.gain.value = 0; env(amp.gain, t0, dur, L.level * makeup, L.env);
  src.connect(f); f.connect(amp); amp.connect(out); N.push(src, f, amp);
  src.start(t0, (L.freq * 0.37) % 1.5); src.stop(end);   // a different stretch of the noise per sound
  return end;
}
function renderVoice(ctx, L, r, out, t0, N) {
  const dur = layerDur(L, r), notes = grid(L, dur), end = t0 + dur + 0.05;
  const o = ctx.createOscillator(); o.type = L.wave; N.push(o);
  glideTo(o.frequency, t0, notes, L);
  vibrato(ctx, L, [o.detune], t0, end, N);
  const amp = ctx.createGain(); amp.gain.value = 0; N.push(amp);
  for (const n of notes) env(amp.gain, t0 + n.t, n.len, L.level, L.env);
  const bands = [0, 1].map(k => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = k ? 9 : 6; o.connect(b); b.connect(amp); N.push(b); return b; });
  notes.forEach((n, i) => {
    const v = VOWELS[L.vowels[i % L.vowels.length]];
    bands.forEach((b, k) => b.frequency.setTargetAtTime(v[k] * (1 + (L.pitch - 60) / 120), t0 + n.t, 0.02));
  });
  const lift = ctx.createGain(); lift.gain.value = 3.2; amp.connect(lift); lift.connect(out); N.push(lift);
  o.start(t0); o.stop(end);
  return end;
}
const RENDER = { tone: renderTone, noise: renderNoise, voice: renderVoice };

// Schedule a recipe on ctx into `dest` at time `when`. opts: { pitch (semitones), vol, pan, rate (time stretch),
// fx (shared reverb/echo from sharedFx(): one convolver per room size instead of one per sound) }.
// Returns { end, out, nodes, free }: end is the context time when it falls silent, out its output node, and free()
// unhooks every node it made. On a live context free() runs by itself once the sound is over: a sound left
// hooked up (worse, an echo's feedback loop) keeps costing the audio thread forever, which is how a long
// session slowly began to stutter.
export function render(ctx, recipe, dest = ctx.destination, when = ctx.currentTime, opts = {}) {
  const r = opts.pitch || opts.rate ? reshape(recipe, opts) : recipe;
  const t0 = when + 0.005, N = [], fx = opts.fx;
  const sum = ctx.createGain(); N.push(sum);
  let node = sum;
  if (r.wobble && r.wobble.depth > 0 && r.wobble.rate > 0) {   // tremolo
    const w = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); N.push(w, lfo, lg);
    w.gain.value = 1 - r.wobble.depth / 2; lfo.frequency.value = r.wobble.rate; lg.gain.value = r.wobble.depth / 2;
    lfo.connect(lg); lg.connect(w.gain); lfo.start(t0); lfo.stop(t0 + length(r));
    node.connect(w); node = w;
  }
  if (r.crush > 0.02) { const s = ctx.createWaveShaper(); s.curve = crushCurve(ctx, r.crush); node.connect(s); node = s; N.push(s); }
  const master = ctx.createGain(); master.gain.value = num(r.gain, 0.8) * num(opts.vol, 1); N.push(master);
  node.connect(master);
  let out = master;
  if (opts.pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(opts.pan, -1, 1); master.connect(p); out = p; N.push(p); }
  out.connect(dest);
  if (r.echo && r.echo.mix > 0) {
    const wet = ctx.createGain(); wet.gain.value = r.echo.mix; N.push(wet);
    if (fx) { out.connect(wet); wet.connect(fx.echo(r.echo.time, r.echo.fb)); }   // the mix is linear, so sending it first sounds the same
    else {
      const d = ctx.createDelay(1.5), fb = ctx.createGain(), tone = ctx.createBiquadFilter(); N.push(d, fb, tone);
      d.delayTime.value = r.echo.time; fb.gain.value = r.echo.fb; tone.type = 'lowpass'; tone.frequency.value = 3200;
      out.connect(d); d.connect(tone); tone.connect(fb); fb.connect(d); tone.connect(wet); wet.connect(dest);
    }
  }
  if (r.verb && r.verb.mix > 0) {
    const wet = ctx.createGain(); wet.gain.value = r.verb.mix; N.push(wet);
    if (fx) { out.connect(wet); wet.connect(fx.verb(r.verb.size)); }
    else {
      const cv = ctx.createConvolver(); N.push(cv);
      cv.buffer = verbBuffer(ctx, r.verb.size);
      out.connect(cv); cv.connect(wet); wet.connect(dest);
    }
  }
  for (const L of r.layers) {
    const p = L.pan ? (() => { const s = ctx.createStereoPanner(); s.pan.value = L.pan; s.connect(sum); N.push(s); return s; })() : sum;
    RENDER[L.type](ctx, L, r, p, t0 + num(L.at, 0), N);
  }
  // with shared fx nothing of this sound's own has a tail: it is over when its layers are
  const end = fx ? t0 + Math.max(...r.layers.map(L => num(L.at, 0) + layerDur(L, r))) + 0.06 : t0 + length(r);
  let freed = false;
  const free = () => { if (freed) return; freed = true; for (const n of N) { try { n.disconnect(); } catch {} } N.length = 0; };
  if (!ctx.startRendering && opts.autoFree !== false) {   // live context: unhook once the tail has rung out
    const later = () => { if (freed) return; if (ctx.state === 'closed' || ctx.currentTime >= end) free(); else setTimeout(later, Math.max(50, (end - ctx.currentTime) * 1000 + 50)); };
    setTimeout(later, Math.max(50, (end - ctx.currentTime) * 1000 + 50));
  }
  return { end, out, nodes: N, free };
}

// Shared reverb and echo for a live player: render(..., { fx }) sends into these instead of building a
// convolver (and its impulse-response FFT, done on the main thread) and an echo feedback loop for every sound.
// Room sizes snap to quarter seconds, so a whole bank needs only a handful of convolvers; echoes (cheap) keep
// their own time and feedback, one loop per setting.
export function sharedFx(ctx, dest) {
  const verbs = new Map(), echoes = new Map();
  return {
    verb(size) {
      const s = clamp(Math.round(size * 4) / 4, 0.25, 5), key = s.toFixed(2);
      let cv = verbs.get(key);
      if (!cv) { cv = ctx.createConvolver(); cv.buffer = verbBuffer(ctx, s); cv.connect(dest); verbs.set(key, cv); }
      return cv;
    },
    echo(time, fb) {
      const t = clamp(Math.round(time * 1000) / 1000, 0.01, 1), f = clamp(Math.round(fb * 100) / 100, 0, 0.9), key = `${t}|${f}`;
      let e = echoes.get(key);
      if (!e) {
        const d = ctx.createDelay(1.5), g = ctx.createGain(), tone = ctx.createBiquadFilter();
        d.delayTime.value = t; g.gain.value = f; tone.type = 'lowpass'; tone.frequency.value = 3200;
        d.connect(tone); tone.connect(g); g.connect(d); tone.connect(dest);
        echoes.set(key, e = d);
      }
      return e;
    },
    get size() { return verbs.size + echoes.size; },
  };
}

// a copy shifted in pitch (semitones) and stretched in time (rate > 1 = slower)
export function reshape(r, { pitch = 0, rate = 1 } = {}) {
  const k = rate || 1, t = v => (v === undefined ? v : v * k);
  return {
    ...r, dur: r.dur * k,
    echo: r.echo && { ...r.echo, time: clamp(r.echo.time * k, 0.01, 1) },
    layers: r.layers.map(L => ({
      ...L, at: t(L.at), dur: t(L.dur), step: t(L.step), env: { ...L.env, a: L.env.a * k },
      ...(L.type === 'noise' ? { freq: clamp(L.freq * 2 ** (pitch / 12), 20, 20000), freqEnd: L.freqEnd && clamp(L.freqEnd * 2 ** (pitch / 12), 20, 20000) } : { pitch: clamp(L.pitch + pitch, 12, 120) }),
    })),
  };
}

// Render to a mono Float32Array (for previews and tests). Needs OfflineAudioContext (browsers).
export async function renderOffline(recipe, sampleRate = 22050, opts) {
  const n = Math.ceil(length(recipe) * sampleRate);
  const ctx = new OfflineAudioContext(1, Math.max(1, n), sampleRate);
  render(ctx, recipe, ctx.destination, 0, opts);
  return (await ctx.startRendering()).getChannelData(0);
}

// ------------------------------------------------------------------ a player for the game
// createSfx({ bank }) -> { unlock, play(name|recipe, opts), volume, muted, ctx, outside, setMuffle(0..1) }
// play opts: render()'s (pitch, vol, pan) plus outside: true to send it through the outside bus, which a lowpass
// muffles while you are in the cabin (setMuffle(1)); the forest ambience plays into `outside` too.
// iPad Safari starts audio only from a touch: call unlock() from the first pointerdown/touchend (it is
// also hooked automatically on the first pointerdown, touchend and keydown). Voices are capped and each
// name has a short cooldown, so a rush-hour crowd does not stack 14 copies of the same chirp.
export function createSfx({ bank = {}, maxVoices = 12, cooldown = 0.05, volume = 0.8 } = {}) {
  let ctx = null, bus = null, fx = null, out = null, outLp = null, fxOut = null, small = null, musicBus = null, muffle = 0, muted = false, vol = volume;
  const live = [], lastAt = {};
  function ensure() {
    if (ctx) return ctx;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); bus = ctx.createGain(); bus.gain.value = muted ? 0 : vol;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -10; comp.ratio.value = 6;
    bus.connect(comp); comp.connect(ctx.destination);
    // everyday sounds go through `small`, which duck() turns down for a moment so a big one cuts through;
    // big ones (play opts big: true) go straight to the bus. The music has its own bus, ducked the same way.
    small = ctx.createGain(); small.connect(bus);
    musicBus = ctx.createGain(); musicBus.connect(ctx.destination);
    fx = sharedFx(ctx, small);
    // the outside world: through a lowpass that closes while you are in the cabin
    outLp = ctx.createBiquadFilter(); outLp.type = 'lowpass'; outLp.Q.value = 0.4; outLp.connect(small);
    out = ctx.createGain(); out.connect(outLp); fxOut = sharedFx(ctx, outLp);
    applyMuffle(0);
    return ctx;
  }
  const MUFFLE_HZ = [18000, 620];
  function applyMuffle(tc) {
    if (!out) return;
    const hz = MUFFLE_HZ[0] * (MUFFLE_HZ[1] / MUFFLE_HZ[0]) ** muffle, t = ctx.currentTime;
    if (tc > 0) { outLp.frequency.setTargetAtTime(hz, t, tc); out.gain.setTargetAtTime(1 - muffle * 0.45, t, tc); }
    else { outLp.frequency.value = hz; out.gain.value = 1 - muffle * 0.45; }
  }
  let fxBig = null; const bigFx = () => (fxBig ??= sharedFx(ctx, bus));
  // turn everything but the big sounds down to `depth` for `hold` seconds, then ease back
  function duck(depth = 0.45, hold = 0.6) {
    if (!small) return;
    const t = ctx.currentTime;
    for (const g of [small.gain, musicBus.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(depth, t, 0.03); g.setTargetAtTime(1, t + hold, 0.35); }
  }
  function unlock() {
    const c = ensure(); if (!c) return;
    if (c.state !== 'running') c.resume().catch(() => {});
    const b = c.createBufferSource(); b.buffer = c.createBuffer(1, 1, 22050); b.connect(c.destination); b.start(0);
  }
  if (globalThis.addEventListener) {
    const once = () => { unlock(); if (ctx?.state === 'running') for (const t of ['pointerdown', 'touchend', 'keydown']) removeEventListener(t, once, true); };
    for (const t of ['pointerdown', 'touchend', 'keydown']) addEventListener(t, once, true);
  }
  function play(what, opts = {}) {
    const r = typeof what === 'string' ? bank[what] : what;
    const c = ctx; if (!r || !c || c.state !== 'running' || muted) return null;
    const key = typeof what === 'string' ? what : '';
    if (key && c.currentTime - (lastAt[key] ?? -9) < num(r.cooldown, cooldown)) return null;
    if (key) lastAt[key] = c.currentTime;
    for (let i = live.length - 1; i >= 0; i--) if (live[i].end < c.currentTime) live.splice(i, 1);
    if (live.length >= maxVoices) live.shift().free();   // the oldest makes way
    const vary = num(r.vary, 0), pitch = num(opts.pitch, 0) + (vary ? (Math.random() * 2 - 1) * vary : 0);
    const dest = opts.big ? bus : opts.outside ? out : small;
    const v = render(c, r, dest, c.currentTime, { ...opts, pitch, fx: opts.big ? bigFx() : opts.outside ? fxOut : fx });
    live.push(v);
    return v;
  }
  return {
    unlock, play, duck, get ctx() { return ctx; }, get bus() { return bus; }, get outside() { return out; }, get musicBus() { return musicBus; }, bank,
    get ducked() { return small ? small.gain.value : 1; },
    // 0 = out in the open, 1 = inside the cabin (outside sounds dull and quieter); eases over ~0.25 s
    setMuffle(m) { m = clamp(+m || 0, 0, 1); if (Math.abs(m - muffle) < 0.005) return; muffle = m; applyMuffle(0.08); },
    get muffle() { return muffle; }, get fx() { return fx; }, get voices() { return live.filter(v => v.nodes.length).length; },
    get volume() { return vol; }, set volume(v) { vol = clamp(v, 0, 1); if (bus) bus.gain.value = muted ? 0 : vol; },
    get muted() { return muted; }, set muted(m) { muted = !!m; if (bus) bus.gain.value = muted ? 0 : vol; },
  };
}
