// Music: plays the songs in content/music.js live with Web Audio (no audio files), like the sound effects.
//
//   arrange(song, bar, seed) -> { part, chord, notes: [{ step, inst, note, len, vel }] }   pure: which notes a bar plays
//   createMusic({ ctx: () => AudioContext, dest? }) -> { play(song), stop(fade), playing, bar, volume, muted }
//   renderSongOffline(song, { bars }) -> AudioBuffer of one pass (tests, listening outside the game)
//
// The instruments are small synths: a dusty electric piano (FM), a plucky bass, a kalimba (FM with a bright,
// quick partial), a musical saw (a sine that glides and wobbles), soft drums and a woodblock, plus vinyl
// crackle. Everything runs through a gentle lowpass and tape "wow" (a slow pitch drift), the lofi part.
import { render } from './sfx.js';
import { generate, rng } from './sfx-gen.js';

const hz = m => 440 * 2 ** ((m - 69) / 12);
const PART_BARS = 8;
const introBars = song => song.intro?.bars || 0;
export const formBars = song => song.form.length * PART_BARS;

// where a bar sits: intro or a form entry, its part and bar within the part
export function place(song, bar) {
  const ib = introBars(song);
  if (bar < ib) return { entry: song.intro, part: song.intro.part, inPart: bar, intro: true, last: bar === ib - 1 };
  const k = (bar - ib) % formBars(song), entry = song.form[Math.floor(k / PART_BARS)];
  return { entry, part: entry.part, inPart: k % PART_BARS, intro: false, last: k % PART_BARS === PART_BARS - 1 };
}

const BASS_DEG = { R: 0, 5: 7, O: 12, b: 10 };
// the notes of one bar: pure, so tests can read the arrangement without audio
// mood (optional): one of song.moods ({ drop: [...], tok }) for adaptive songs: more layers drop out when it is calm
export function arrange(song, bar, seed = 1, mood = null) {
  const at = place(song, bar), P = song.parts[at.part], E = at.entry, chord = P.chords[at.inPart];
  const r = rng(seed * 9973 + bar * 131 + 7);
  const drop = new Set([...(E.drop || []), ...(at.last ? E.dropLast || [] : []), ...(mood?.drop || [])]);
  const alt = at.inPart % 2, notes = [];
  const add = (step, inst, note, len, vel) => notes.push({ step, inst, note, len, vel: Math.round(vel * 100) / 100 });
  if (!drop.has('keys')) for (const [s, len, vel] of song.comp[alt]) for (const n of chord.keys) add(s, 'keys', n, len, vel * (0.9 + r() * 0.2));
  if (!drop.has('bass')) {
    const next = P.chords[(at.inPart + 1) % PART_BARS] || chord;
    for (const [s, d, len, vel] of song.bass[alt]) add(s, 'bass', d === 'A' ? next.bass - 1 : chord.bass + BASS_DEG[d], len, vel);
  }
  if (!drop.has('drums')) for (const inst of ['kick', 'snare', 'hat', 'tok']) {
    if (inst === 'tok' && !E.tok && !mood?.tok) continue;
    if (drop.has(inst)) continue;
    const pat = song.drums[inst][alt];
    for (let s = 0; s < 16; s++) {
      const c = pat[s];
      if (c >= '1' && c <= '9') add(s, inst, 0, 1, (+c / 9) * (0.85 + r() * 0.3));
      else if (inst === 'hat' && r() < 0.06) add(s, inst, 0, 1, 0.2);   // a ghost tick now and then
    }
  }
  const within = list => (list || []).filter(([s]) => s >= at.inPart * 16 && s < at.inPart * 16 + 16);
  if (!drop.has('kalimba')) for (const [s, n, len] of within(P.melody)) {
    if (E.sparse && r() < E.sparse) continue;
    add(s - at.inPart * 16, 'kalimba', n + (E.up || 0), len, 0.7 + r() * 0.25);
  }
  if (!drop.has('lead')) for (const [s, n, len] of within(P.lead)) add(s - at.inPart * 16, 'lead', n, len, 0.8);
  return { part: at.part, chord: chord.name, intro: at.intro, notes };
}

// ---------------------------------------------------------------- instruments: (ctx, out, t, note, secs, vel, fx)
// start a note's sources, stop them at `end`, and unhook every node (and the shared wow) once it is over
function voiceEnd(nodes, end) {
  nodes[0].onended = () => { for (const n of nodes) { try { n.disconnect(); } catch {} if (n.__wow) try { n.__wow.disconnect(n.detune); } catch {} } };
  for (const n of nodes) if (n.start) { n.start(n.__t ?? 0, n.__off ?? 0); n.stop(end); }
}
function osc(ctx, type, f, t) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.__t = t; return o; }
function wowOn(fx, o) { if (fx.wow) { fx.wow.connect(o.detune); o.__wow = fx.wow; } }

const INST = {
  keys(ctx, out, t, note, secs, vel, fx) {   // electric piano: FM sine with a soft bark on the attack
    const f = hz(note), c = osc(ctx, 'sine', f, t), m = osc(ctx, 'sine', f, t), mg = ctx.createGain(), a = ctx.createGain();
    mg.gain.setValueAtTime(f * 1.6 * vel, t); mg.gain.exponentialRampToValueAtTime(f * 0.15, t + 0.5);
    m.connect(mg); mg.connect(c.frequency); wowOn(fx, c); wowOn(fx, m);
    const end = t + secs + 0.6, peak = 0.07 * vel;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(peak, t + 0.008);
    a.gain.setTargetAtTime(peak * 0.35, t + 0.01, 0.5); a.gain.setTargetAtTime(0, t + secs, 0.15);
    c.connect(a); a.connect(fx.keys);
    voiceEnd([c, m, mg, a], end);
  },
  bass(ctx, out, t, note, secs, vel) {   // round, plucky
    const f = hz(note), o = osc(ctx, 'triangle', f, t), s = osc(ctx, 'sine', f / 2, t), lp = ctx.createBiquadFilter(), a = ctx.createGain(), sg = ctx.createGain();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.exponentialRampToValueAtTime(260, t + 0.3);
    sg.gain.value = 0.5; s.connect(sg); sg.connect(lp); o.connect(lp); lp.connect(a); a.connect(out);
    const end = t + secs + 0.25;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.3 * vel, t + 0.012);
    a.gain.setTargetAtTime(0.12 * vel, t + 0.02, 0.25); a.gain.setTargetAtTime(0, t + secs, 0.06);
    voiceEnd([o, s, sg, lp, a], end);
  },
  kalimba(ctx, out, t, note, secs, vel, fx) {   // tine: sine body + a bright inharmonic ping that dies fast
    const f = hz(note), c = osc(ctx, 'sine', f, t), p = osc(ctx, 'sine', f * 5.4, t), a = ctx.createGain(), pa = ctx.createGain();
    wowOn(fx, c); wowOn(fx, p);
    const end = t + Math.max(1.2, secs) + 0.2;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.16 * vel, t + 0.003); a.gain.exponentialRampToValueAtTime(0.0008, end);
    pa.gain.setValueAtTime(0.07 * vel, t); pa.gain.exponentialRampToValueAtTime(0.0005, t + 0.09);
    c.connect(a); p.connect(pa); a.connect(fx.kal); pa.connect(fx.kal);
    voiceEnd([c, p, a, pa], end);
  },
  lead(ctx, out, t, note, secs, vel, fx) {   // musical saw: slides in from the last note, vibrato swells
    const f = hz(note), from = fx.lastLead ? hz(fx.lastLead) : f; fx.lastLead = note;
    const o = osc(ctx, 'sine', from, t), o2 = osc(ctx, 'triangle', from * 2, t), a = ctx.createGain(), g2 = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(f, t + 0.14); o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.14);
    const vib = osc(ctx, 'sine', 5.2, t), vg = ctx.createGain();
    vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(28, t + Math.min(0.6, secs));
    vib.connect(vg); vg.connect(o.detune); vg.connect(o2.detune); wowOn(fx, o);
    const end = t + secs + 0.45;
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.1 * vel, t + 0.09); a.gain.setTargetAtTime(0, t + secs, 0.12);
    g2.gain.value = 0.12; o2.connect(g2); g2.connect(a); o.connect(a); a.connect(fx.verb); a.connect(out);
    voiceEnd([o, o2, vib, vg, a, g2], end);
  },
  kick(ctx, out, t, n, s, vel) {
    const o = osc(ctx, 'sine', 115, t), a = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
    a.gain.setValueAtTime(0.55 * vel, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
    o.connect(a); a.connect(out); voiceEnd([o, a], t + 0.34);
  },
  snare(ctx, out, t, n, s, vel, fx) {   // soft, brushy
    const src = noise(ctx, fx, t), bp = ctx.createBiquadFilter(), a = ctx.createGain(), o = osc(ctx, 'triangle', 185, t), oa = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.7;
    a.gain.setValueAtTime(0.16 * vel, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    oa.gain.setValueAtTime(0.12 * vel, t); oa.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
    src.connect(bp); bp.connect(a); a.connect(out); a.connect(fx.verb); o.connect(oa); oa.connect(out);
    voiceEnd([src, o, bp, a, oa], t + 0.22);
  },
  hat(ctx, out, t, n, s, vel, fx) {
    const src = noise(ctx, fx, t), hp = ctx.createBiquadFilter(), a = ctx.createGain();
    hp.type = 'highpass'; hp.frequency.value = 7000;
    a.gain.setValueAtTime(0.07 * vel, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(hp); hp.connect(a); a.connect(out); voiceEnd([src, hp, a], t + 0.05);
  },
  tok(ctx, out, t, n, s, vel, fx) {   // woodblock, slightly off-kilter pitch: the odd bit
    const o = osc(ctx, 'sine', 1180, t), o2 = osc(ctx, 'sine', 1180 * 1.48, t), a = ctx.createGain();
    a.gain.setValueAtTime(0.07 * vel, t); a.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    o.connect(a); o2.connect(a); a.connect(out); a.connect(fx.verb); voiceEnd([o, o2, a], t + 0.07);
  },
};
function noise(ctx, fx, t) {
  if (!fx.noiseBuf) { const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0); const r = rng(3); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; fx.noiseBuf = b; }
  const s = ctx.createBufferSource(); s.buffer = fx.noiseBuf; s.__t = t; s.__off = (t * 7.3) % 0.9; return s;   // a different stretch each hit
}
function vinyl(ctx) {   // 4 s loop: soft hiss + sparse crackle pops
  const n = ctx.sampleRate * 4, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0), r = rng(17);
  let brown = 0;
  for (let i = 0; i < n; i++) { brown = brown * 0.97 + (r() * 2 - 1) * 0.03; d[i] = brown * 0.5 + (r() * 2 - 1) * 0.015; }
  for (let k = 0; k < 70; k++) { const at = Math.floor(r() * (n - 40)), amp = 0.15 + r() * 0.6; for (let j = 0; j < 30; j++) d[at + j] += amp * (r() * 2 - 1) * Math.exp(-j / 6); }
  const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; return s;
}
function impulse(ctx, secs) {
  const n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate), r = rng(29);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (r() * 2 - 1) * (1 - i / n) ** 3; }
  return b;
}

// ---------------------------------------------------------------- the player
// one song's mixer: bus -> lowpass -> soft saturation -> out (fades), with reverb, keys tremolo, kalimba echo, wow, vinyl
function build(ctx, song, dest = ctx.destination) {
  const out = ctx.createGain(); out.gain.value = 0; out.connect(dest);
  const sat = ctx.createWaveShaper(), curve = new Float32Array(1024);
  for (let i = 0; i < 1024; i++) { const x = i / 511.5 - 1; curve[i] = Math.tanh(x * 1.6) / Math.tanh(1.6); }
  sat.curve = curve; sat.connect(out);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4800; lp.Q.value = 0.5; lp.connect(sat);
  const bus = ctx.createGain(); bus.gain.value = song.gain ?? 0.5; bus.connect(lp);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx, 2.2); const vg = ctx.createGain(); vg.gain.value = 0.35; verb.connect(vg); vg.connect(bus);
  // keys: tremolo + a darker filter; kalimba: a dotted-eighth echo
  const keys = ctx.createGain(), klp = ctx.createBiquadFilter(); klp.type = 'lowpass'; klp.frequency.value = 2200; keys.connect(klp); klp.connect(bus);
  const trem = ctx.createOscillator(), tg = ctx.createGain(); trem.frequency.value = 4.2; tg.gain.value = 0.18; trem.connect(tg); tg.connect(keys.gain); trem.start();
  const kal = ctx.createGain(); kal.connect(bus); kal.connect(verb);
  const step = 60 / song.bpm / 4, dl = ctx.createDelay(2); dl.delayTime.value = step * 3; const fb = ctx.createGain(); fb.gain.value = 0.32;
  const dlp = ctx.createBiquadFilter(); dlp.type = 'lowpass'; dlp.frequency.value = 2400;
  kal.connect(dl); dl.connect(dlp); dlp.connect(fb); fb.connect(dl); const dmix = ctx.createGain(); dmix.gain.value = 0.35; dlp.connect(dmix); dmix.connect(bus);
  const wowO = ctx.createOscillator(), wow = ctx.createGain(); wowO.frequency.value = 0.33; wow.gain.value = 7; wowO.connect(wow); wowO.start();
  const vin = vinyl(ctx), vhp = ctx.createBiquadFilter(), vgn = ctx.createGain(); vhp.type = 'highpass'; vhp.frequency.value = 700; vgn.gain.value = 0.09;
  vin.connect(vhp); vhp.connect(vgn); vgn.connect(lp); vin.start();
  return { out, bus, fx: { keys, kal, verb, wow, lastLead: 0 }, osc: [trem, wowO, vin] };
}

function scheduleBar(c, bar, t0) {
  const { song, ctx, fx } = c, step = 60 / song.bpm / 4, swing = (song.swing - 0.5) * 2 * step;
  const { notes } = arrange(song, bar, c.seed, c.mood ? song.moods?.[c.mood] : null);
  for (const n of notes) {
    const t = t0 + n.step * step + (n.step % 2 ? swing : 0);
    INST[n.inst](ctx, c.bus, t, n.note, n.len * step, n.vel, fx);
  }
}
// a whole pass of a song (intro + form by default) rendered offline: for tests and for listening outside the game
// mood: an adaptive song's mood (song.moods), or a function bar -> mood to change it along the way
export async function renderSongOffline(song, { bars = introBars(song) + formBars(song), sampleRate = 44100, seed = 1, volume = 0.7, mood = null } = {}) {
  const barLen = 240 / song.bpm, secs = bars * barLen + 2.5;
  const ctx = new OfflineAudioContext(2, Math.ceil(secs * sampleRate), sampleRate);
  const chain = build(ctx, song); chain.out.gain.value = volume;
  const c = { ...chain, song, ctx, seed };
  for (let b = 0; b < bars; b++) { c.mood = typeof mood === 'function' ? mood(b) : mood; scheduleBar(c, b, 0.1 + b * barLen); }
  const C = song.critters, r = rng(seed);
  if (C) for (let t = 4; t < secs - 3; t += C.every[0] + r() * (C.every[1] - C.every[0])) {
    const s = C.sounds[Math.floor(r() * C.sounds.length)];
    render(ctx, generate(s.kind, s.seed, s.mood), chain.bus, t, { vol: C.level, pitch: Math.round(r() * 8 - 2), pan: r() * 1.6 - 0.8 });
  }
  for (const o of chain.osc) o.stop(secs);
  return ctx.startRendering();
}

export function createMusic({ ctx: getCtx, dest: getDest, volume = 0.7 } = {}) {
  let cur = null, vol = volume, muted = false, timer = null, moodWant = null;
  const level = () => (muted ? 0 : vol);

  function play(song, { seed = 1, fade = 1.5 } = {}) {
    const ctx = getCtx(); if (!ctx || ctx.state !== 'running') return false;
    if (cur && cur.song === song) { cur.out.gain.cancelScheduledValues(ctx.currentTime); cur.out.gain.setTargetAtTime(level(), ctx.currentTime, fade / 3); cur.stopping = false; return true; }
    if (cur) stop(0.6);
    const chain = build(ctx, song, getDest?.() || ctx.destination);
    cur = { ...chain, song, ctx, seed, mood: song.moods ? moodWant || 'calm' : null, bar: 0, next: ctx.currentTime + 0.15, stopping: false, critterAt: ctx.currentTime + 4, crit: (song.critters?.sounds || []).map(c => generate(c.kind, c.seed, c.mood)) };
    chain.out.gain.setTargetAtTime(level(), ctx.currentTime, fade / 3);
    tick(); timer ??= setInterval(tick, 200);
    return true;
  }
  function tick() {
    if (!cur) return;
    const { ctx, song } = cur, now = ctx.currentTime, barLen = 60 / song.bpm * 4;
    if (cur.next < now - 0.05) cur.next = now + 0.05;   // fell behind (tab hidden): pick up from now
    while (cur.next < now + 0.8) { scheduleBar(cur, cur.bar, cur.next); cur.bar++; cur.next += barLen; }
    const C = song.critters;
    if (C && cur.crit.length && now > cur.critterAt) {
      const r = rng(Math.floor(now * 1000));
      render(ctx, cur.crit[Math.floor(r() * cur.crit.length)], cur.bus, now + 0.05, { vol: C.level, pitch: Math.round(r() * 8 - 2), pan: r() * 1.6 - 0.8 });
      cur.critterAt = now + C.every[0] + r() * (C.every[1] - C.every[0]);
    }
  }
  function stop(fade = 1.2) {
    if (!cur) return;
    const c = cur; cur = null;
    clearInterval(timer); timer = null;
    const now = c.ctx.currentTime;
    c.out.gain.cancelScheduledValues(now); c.out.gain.setTargetAtTime(0, now, Math.max(0.01, fade / 4));
    setTimeout(() => { for (const o of c.osc) try { o.stop(); } catch {} try { c.out.disconnect(); } catch {} }, fade * 1000 + 200);
  }
  // adaptive songs (song.moods): the next bar scheduled plays in this mood
  function setMood(m) { moodWant = m; if (cur?.song.moods?.[m]) cur.mood = m; }
  // a short phrase over the top (song.stings[id]), from the next beat; false when the song has none
  function sting(id) {
    const S = cur?.song.stings?.[id]; if (!S) return false;
    const { ctx, song, fx } = cur, step = 60 / song.bpm / 4, beat = step * 4, now = ctx.currentTime;
    const t0 = Math.max(now + 0.05, cur.next - Math.floor((cur.next - now) / beat) * beat);   // the next beat on the bar grid
    for (const [st, inst, note, len, vel] of S) INST[inst](ctx, cur.bus, t0 + st * step, note, len * step, vel, fx);
    return true;
  }
  function setLevel() { if (cur) cur.out.gain.setTargetAtTime(level(), cur.ctx.currentTime, 0.2); }
  return {
    play, stop, setMood, sting, get mood() { return cur?.mood || null; },
    get playing() { return cur?.song || null; },
    get bar() { return cur ? cur.bar : 0; },
    // what is sounding now: { part, chord } (the scheduler runs a bar ahead)
    get now() { if (!cur) return null; const b = Math.max(0, cur.bar - 1 - Math.floor((cur.next - cur.ctx.currentTime) / (240 / cur.song.bpm))); const a = arrange(cur.song, b, cur.seed); return { bar: b, part: a.intro ? 'intro' : a.part, chord: a.chord }; },
    get volume() { return vol; }, set volume(v) { vol = Math.max(0, Math.min(1, v)); setLevel(); },
    get muted() { return muted; }, set muted(m) { muted = !!m; setLevel(); },
  };
}
