// The sound generator: makes a random recipe (see sfx.js) of a given kind from a seed, and mutates recipes.
// Same kind + seed + mood always gives the same recipe. `mood` runs from 0 (whimsical: bright, major-ish,
// bouncy) to 1 (eerie: hollow scales, slow wobble, detune, more reverb and grit).
import { validate } from './sfx.js';

export function rng(seed) {   // mulberry32
  let a = (seed >>> 0) || 1;
  const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.range = (lo, hi) => lo + (hi - lo) * r();
  r.int = (lo, hi) => Math.floor(r.range(lo, hi + 1));
  r.pick = arr => arr[Math.floor(r() * arr.length)];
  r.chance = p => r() < p;
  return r;
}
const round = (v, d = 3) => Math.round(v * 10 ** d) / 10 ** d;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// scales from bright to hollow; mood picks from the matching end
export const SCALES = {
  major: [0, 2, 4, 7, 9],           // major pentatonic: music-box bright
  lydian: [0, 2, 4, 6, 7, 9, 11],   // dreamy, floating
  wholetone: [0, 2, 4, 6, 8, 10],   // fairy dust, unresolved
  minor: [0, 3, 5, 7, 10],          // minor pentatonic
  hira: [0, 2, 3, 7, 8],            // hirajoshi: haunted shrine
  dim: [0, 3, 6, 9],                // diminished: spooky
};
const BRIGHT = ['major', 'lydian', 'wholetone'], DARK = ['wholetone', 'hira', 'dim', 'minor'];
const scaleFor = (r, mood) => SCALES[r.pick(r() < mood ? DARK : BRIGHT)];
const deg = (scale, i) => scale[((i % scale.length) + scale.length) % scale.length] + 12 * Math.floor(i / scale.length);
// n notes walking the scale: dir 1 climbs, -1 falls, 0 wanders (kept within about an octave and a half)
const melody = (r, scale, n, dir) => {
  const top = Math.round(scale.length * 1.5), big = n * 2 <= top ? 2 : 1;
  let i = dir < 0 ? r.int(scale.length, top) : r.int(0, 2); const out = [];
  for (let k = 0; k < n; k++) {
    out.push(deg(scale, i));
    i += dir === 0 ? r.pick([-2, -1, 1, 2]) : dir * r.int(1, big);
    if (dir === 0 && (i < -1 || i > top)) i = clamp(i, -1, top) - Math.sign(i) * 2;
  }
  return out;
};

// shared finishing: reverb, echo, wobble and grit grow with mood
function finish(r, mood, rec, { verb = 0.25, echo = 0.2, grit = 0.15, wobble = 0.2 } = {}) {
  rec.verb = r.chance(0.35 + mood * 0.6) ? { size: round(r.range(0.6, 1.4 + mood * 2.2), 2), mix: round(r.range(0.08, verb + mood * 0.3), 2) } : undefined;
  rec.echo = r.chance(echo + mood * 0.25) ? { time: round(r.range(0.07, 0.32), 3), fb: round(r.range(0.2, 0.55), 2), mix: round(r.range(0.12, 0.38), 2) } : undefined;
  rec.crush = r.chance(grit + mood * 0.2) ? round(r.range(0.25, 0.75), 2) : 0;
  rec.wobble = r.chance(wobble + mood * 0.3) ? { rate: round(r.range(mood > 0.5 ? 3 : 6, mood > 0.5 ? 9 : 16), 2), depth: round(r.range(0.2, 0.7), 2) } : undefined;
  for (const k of ['verb', 'echo', 'wobble']) if (!rec[k]) delete rec[k];
  return rec;
}
const envOf = (r, a, hold) => ({ a: round(a, 3), hold: round(clamp(hold, 0, 1), 2) });
const vibOf = (r, mood, p = 0.4) => r.chance(p + mood * 0.4) ? { rate: round(r.range(3, 8), 2), depth: round(r.range(0.05, 0.25 + mood * 0.5), 2) } : undefined;
const clean = L => { for (const k of Object.keys(L)) if (L[k] === undefined) delete L[k]; return L; };

// each kind: (rng, mood) -> recipe. Names say what they are for in the game.
export const KINDS = {
  chime: { label: 'Chime', hint: 'served, calmed, pickups', make(r, mood) {
    const sc = scaleFor(r, mood), n = r.int(2, 4), dur = r.range(0.45, 0.9);
    return finish(r, mood, { dur, gain: 0.7, vary: 0.4, layers: [
      clean({ type: 'tone', wave: r.pick(['sine', 'triangle']), pitch: r.int(76, 88), notes: melody(r, sc, n, 1), step: round(r.range(0.05, 0.1)), env: envOf(r, 0.004, 0), level: 0.6,
        fm: r.chance(0.7) ? { ratio: r.pick([2, 3, 3.5, 4.2, 5.4]), index: round(r.range(0.5, 2.5), 2), decay: round(r.range(0.05, 0.25)) } : undefined, vib: vibOf(r, mood, 0.1) }),
    ] }, { echo: 0.5 });
  } },
  sparkle: { label: 'Sparkle', hint: 'Glow, magic, brew done', make(r, mood) {
    const sc = scaleFor(r, mood), n = r.int(5, 10);
    return finish(r, mood, { dur: r.range(0.5, 1), gain: 0.55, vary: 0.5, layers: [
      clean({ type: 'tone', wave: 'sine', pitch: r.int(84, 96), notes: melody(r, sc, n, 0), step: round(r.range(0.03, 0.06)), env: envOf(r, 0.002, 0), level: 0.5,
        fm: { ratio: r.pick([3.01, 4.2, 6.7]), index: round(r.range(0.3, 1.5), 2), decay: 0.04 } }),
      { type: 'noise', color: 'white', filter: 'highpass', freq: 6000, freqEnd: 9000, q: 1, env: envOf(r, 0.01, 0.1), level: round(r.range(0.03, 0.08)), dur: 0.3 },
    ] }, { echo: 0.6, verb: 0.3 });
  } },
  bubble: { label: 'Bubble', hint: 'brewing, stirring, pouring', make(r, mood) {
    const n = r.int(3, 7), sc = scaleFor(r, mood);
    return finish(r, mood, { dur: r.range(0.3, 0.7), gain: 0.75, vary: 1, layers: [
      clean({ type: 'tone', wave: 'sine', pitch: r.int(60, 74), notes: melody(r, sc, n, 0).map(v => v + r.int(-1, 1)), step: round(r.range(0.04, 0.09)), glide: round(r.range(5, 14), 1), glideEach: true,
        env: envOf(r, 0.003, 0.1), level: 0.7 }),
    ] }, { echo: 0.1, verb: 0.15, grit: 0.05, wobble: 0 });
  } },
  pop: { label: 'Pop', hint: 'splash, hit, uncork', make(r, mood) {
    const p = r.int(62, 80);
    return finish(r, mood, { dur: r.range(0.12, 0.3), gain: 0.8, vary: 1.5, layers: [
      { type: 'tone', wave: r.pick(['sine', 'triangle']), pitch: p, glide: round(r.range(-18, 12), 1), env: envOf(r, 0.002, 0), level: 0.7 },
      { type: 'noise', color: r.pick(['white', 'pink']), filter: 'bandpass', freq: round(r.range(900, 3500)), freqEnd: round(r.range(300, 1200)), q: round(r.range(1, 5), 1), env: envOf(r, 0.002, 0), level: round(r.range(0.2, 0.5), 2), dur: round(r.range(0.05, 0.18)) },
    ] }, { echo: 0.1, verb: 0.15, wobble: 0 });
  } },
  whoosh: { label: 'Whoosh', hint: 'launch, roll, swing', make(r, mood) {
    const up = r.chance(0.6), lo = r.range(250, 900), hi = r.range(1800, 6000), dur = r.range(0.25, 0.7);
    const layers = [{ type: 'noise', color: r.pick(['white', 'pink']), filter: 'bandpass', freq: round(up ? lo : hi), freqEnd: round(up ? hi : lo), q: round(r.range(0.8, 4), 1), env: envOf(r, dur * r.range(0.2, 0.6), 0.1), level: 0.7 }];
    if (r.chance(0.4 + mood * 0.3)) layers.push(clean({ type: 'tone', wave: 'sine', pitch: r.int(60, 76), glide: round(up ? r.range(5, 14) : r.range(-14, -5), 1), env: envOf(r, dur * 0.3, 0.2), level: 0.2, vib: vibOf(r, mood, 0.2) }));
    return finish(r, mood, { dur, gain: 0.7, vary: 1, layers }, { echo: 0.05, grit: 0.05, wobble: 0.1 });
  } },
  thud: { label: 'Thud', hint: 'stomp, land, golem steps', make(r, mood) {
    const dur = r.range(0.18, 0.45);
    return finish(r, mood, { dur, gain: 0.95, vary: 1, layers: [
      { type: 'tone', wave: r.pick(['sine', 'triangle']), pitch: r.int(28, 42), glide: round(r.range(-12, -4), 1), env: envOf(r, 0.003, 0.05), level: 0.9 },
      { type: 'noise', color: 'brown', filter: 'lowpass', freq: round(r.range(300, 900)), freqEnd: round(r.range(80, 200)), q: 1, env: envOf(r, 0.002, 0), level: round(r.range(0.3, 0.6), 2), dur: round(dur * 0.6, 3) },
    ] }, { verb: 0.2, echo: 0, grit: 0.35, wobble: 0 });
  } },
  blip: { label: 'Blip', hint: 'buttons, mode, lock-on', make(r, mood) {
    const sc = scaleFor(r, mood), n = r.int(1, 3);
    return finish(r, mood, { dur: r.range(0.06, 0.16), gain: 0.5, vary: 0, cooldown: 0.03, layers: [
      clean({ type: 'tone', wave: r.pick(['square', 'triangle', 'sine']), pitch: r.int(70, 86), notes: n > 1 ? melody(r, sc, n, r.pick([1, -1])) : undefined, step: n > 1 ? round(r.range(0.03, 0.05)) : undefined,
        glide: r.chance(0.4) ? round(r.range(-5, 7), 1) : undefined, env: envOf(r, 0.002, 0.4), level: 0.45 }),
    ] }, { verb: 0.05, echo: 0.1, grit: 0.3, wobble: 0 });
  } },
  murmur: { label: 'Murmur', hint: 'spirit voices, orders', make(r, mood) {
    const n = r.int(3, 7), sc = scaleFor(r, mood);
    return finish(r, mood, { dur: r.range(0.35, 0.8), gain: 0.75, vary: 2, layers: [
      clean({ type: 'voice', wave: r.pick(['sawtooth', 'square', 'triangle']), pitch: r.int(56 + Math.round((1 - mood) * 8), 76), notes: melody(r, sc, n, 0), step: round(r.range(0.06, 0.11)),
        vowels: Array.from({ length: r.int(2, 4) }, () => r.pick(['a', 'e', 'i', 'o', 'u', 'y'])).join(''), glide: r.chance(0.5) ? round(r.range(-4, 5), 1) : undefined,
        env: envOf(r, 0.01, r.range(0.2, 0.6)), level: 0.6, vib: vibOf(r, mood, 0.3) }),
    ] }, { echo: 0.1, verb: 0.25, wobble: 0.1 });
  } },
  wail: { label: 'Wail', hint: 'impatient, ghosts, wind', make(r, mood) {
    const dur = r.range(0.9, 2), p = r.int(62, 80);
    return finish(r, mood, { dur, gain: 0.6, vary: 1.5, layers: [
      clean({ type: 'tone', wave: r.pick(['sine', 'triangle']), pitch: p, glide: round(r.range(-9, 5), 1), detune: round(r.range(4, 18 + mood * 20), 1), env: envOf(r, dur * r.range(0.25, 0.5), r.range(0.2, 0.5)), level: 0.5,
        vib: { rate: round(r.range(3, 6.5), 2), depth: round(r.range(0.2, 0.6 + mood * 0.4), 2) } }),
      { type: 'noise', color: 'pink', filter: 'bandpass', freq: round(r.range(500, 1400)), freqEnd: round(r.range(300, 900)), q: round(r.range(4, 12), 1), env: envOf(r, dur * 0.4, 0.3), level: round(r.range(0.15, 0.35), 2) },
    ] }, { verb: 0.45, echo: 0.2, grit: 0, wobble: 0.15 });
  } },
  moan: { label: 'Moan', hint: 'feral spirits, bosses', make(r, mood) {
    const dur = r.range(0.7, 1.6);
    return finish(r, mood, { dur, gain: 0.75, vary: 1.5, layers: [
      clean({ type: 'voice', wave: 'sawtooth', pitch: r.int(36, 50), notes: [0, r.int(-3, 2), r.int(-6, -1)], step: round(dur / 3), glide: round(r.range(-7, -2), 1), vowels: r.pick(['ou', 'ao', 'uo', 'oa', 'aou']),
        env: envOf(r, dur * 0.2, 0.5), level: 0.7, vib: { rate: round(r.range(4, 7), 2), depth: round(r.range(0.15, 0.5), 2) } }),
      clean({ type: 'tone', wave: 'sawtooth', pitch: r.int(30, 40), glide: round(r.range(-5, -1), 1), detune: round(r.range(10, 30), 1), env: envOf(r, dur * 0.3, 0.4), level: 0.18 }),
    ] }, { verb: 0.45, echo: 0.1, grit: 0.35, wobble: 0.2 });
  } },
  jingle: { label: 'Jingle', hint: 'won, crowd arrives, rush', make(r, mood) {
    const sc = scaleFor(r, mood * 0.6), n = r.int(4, 7), step = r.range(0.08, 0.14), notes = melody(r, sc, n, 1);
    return finish(r, mood, { dur: step * (n - 1) + r.range(0.5, 0.9), gain: 0.6, vary: 0, layers: [
      clean({ type: 'tone', wave: r.pick(['triangle', 'square', 'sine']), pitch: r.int(67, 76), notes, step: round(step), env: envOf(r, 0.004, 0.2), level: 0.45,
        fm: r.chance(0.5) ? { ratio: r.pick([2, 3.5, 4]), index: round(r.range(0.3, 1.2), 2), decay: 0.15 } : undefined }),
      { type: 'tone', wave: 'sine', pitch: r.int(48, 55), notes: [0, 7, 12].slice(0, r.int(1, 3)), step: round(step * 2), env: envOf(r, 0.01, 0.3), level: 0.3 },
    ] }, { echo: 0.45, verb: 0.25, grit: 0.15, wobble: 0.05 });
  } },
  dirge: { label: 'Dirge', hint: 'lost, refused, empty', make(r, mood) {
    const sc = scaleFor(r, 0.5 + mood * 0.5), n = r.int(3, 5), step = r.range(0.14, 0.24);
    return finish(r, mood, { dur: step * (n - 1) + r.range(0.5, 1), gain: 0.65, vary: 0, layers: [
      clean({ type: 'tone', wave: r.pick(['triangle', 'sawtooth', 'square']), pitch: r.int(60, 70), notes: melody(r, sc, n, -1), step: round(step), glide: r.chance(0.5) ? round(r.range(-3, -0.5), 1) : undefined,
        detune: round(r.range(5, 20), 1), env: envOf(r, 0.01, 0.4), level: 0.4, vib: vibOf(r, mood, 0.5) }),
    ] }, { verb: 0.4, echo: 0.2, grit: 0.25, wobble: 0.3 });
  } },
};
export const KIND_IDS = Object.keys(KINDS);

export function generate(kind, seed = 1, mood = 0.5) {
  const K = KINDS[kind]; if (!K) throw new Error(`unknown sound kind ${kind}`);
  const r = rng(seed * 7919 + KIND_IDS.indexOf(kind) * 104729 + Math.round(mood * 100));
  const rec = K.make(r, clamp(mood, 0, 1));
  rec.dur = round(rec.dur);
  return { kind, seed, mood: round(mood, 2), ...rec };
}

// nudge every number a little (amount 0..1); keeps the recipe valid
const LIMITS = { pitch: [24, 108], level: [0, 1], q: [0.3, 20], freq: [40, 16000], freqEnd: [40, 16000], step: [0.02, 0.5], dur: [0.04, 4], glide: [-36, 36], detune: [0, 50],
  a: [0, 1.5], hold: [0, 1], rate: [0.5, 30], depth: [0, 1], ratio: [0.5, 8], index: [0, 6], decay: [0.01, 1], time: [0.03, 0.8], fb: [0, 0.8], mix: [0, 0.8], size: [0.2, 4], crush: [0, 0.9], at: [0, 1] };
export function mutate(rec, amount = 0.3, seed = 1) {
  const r = rng(seed * 2654435761), out = JSON.parse(JSON.stringify(rec));
  const walk = o => {
    for (const k of Object.keys(o)) {
      const v = o[k];
      if (Array.isArray(v)) { if (k === 'notes' && r.chance(amount)) o[k] = v.map(n => (r.chance(amount * 0.5) ? n + r.pick([-2, -1, 1, 2]) : n)); }
      else if (v && typeof v === 'object') walk(v);
      else if (typeof v === 'number' && LIMITS[k] && r.chance(0.3 + amount * 0.5)) {
        const [lo, hi] = LIMITS[k];
        const nv = k === 'pitch' || k === 'glide' ? v + Math.round(r.range(-6, 6) * amount) : v * (1 + r.range(-0.6, 0.6) * amount);
        o[k] = round(clamp(nv, lo, hi), k === 'pitch' ? 0 : 3);
      }
    }
  };
  walk(out);
  if (r.chance(amount * 0.3)) out.layers.filter(L => L.type !== 'noise').forEach(L => { L.wave = r.pick(['sine', 'triangle', 'square', 'sawtooth']); });
  for (const L of out.layers) if (L.freqEnd !== undefined && L.freq === undefined) delete L.freqEnd;
  out.dur = Math.max(out.dur, 0.04);
  return validate(out).length ? rec : out;
}
