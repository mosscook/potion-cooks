// A voice for each spirit (Moss, 2026-12-17): the little gibberish voice of the sound engine (audio/sfx.js voice layers),
// shaped by how the spirit looks, so every player's spirit sounds like itself. Bigger, taller flames are lower; the
// base look picks the vowels; how it gets about picks the timbre; a flickery fire wobbles. Pure: a style code in, a
// recipe out (game/sound.js plays it when a spirit joins, pings the map, rings the bell, pauses or boards, and the
// spirit maker plays it when you poke your spirit).
//
//   voiceOf(code) -> { pitch, vowels, wave, vib, step }        say(voice, seed, { words, ask }) -> recipe
import { decodeStyle, STYLE_DEFAULT, FORM_IDS } from '../content/spirit-style.js';

const VOWEL_SETS = ['aeo', 'iea', 'oua', 'eio', 'uoa', 'aiy', 'eya', 'ouo', 'aoi', 'iye', 'uae'];
const WAVE_FOR = { legs: 'triangle', quad: 'sine', spider: 'square', pogo: 'triangle', slither: 'sawtooth', wheel: 'square', tentacles: 'sawtooth' };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function lcg(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function voiceOf(code) {
  const st = (typeof code === 'string' && decodeStyle(code)) || STYLE_DEFAULT;
  const width = st.width ?? 1, height = st.height ?? 1, form = Math.max(0, FORM_IDS.indexOf(st.form ?? 'drop'));
  const move = st.legs === false ? 'float' : st.move || 'legs';
  return {
    pitch: Math.round(clamp(80 - (width - 0.6) / 0.9 * 11 - (height - 0.3) / 1.7 * 5, 62, 82)),
    vowels: VOWEL_SETS[form % VOWEL_SETS.length],
    wave: WAVE_FOR[move] || 'sine',
    vib: { rate: +(6 + (st.sway ?? 1) * 3).toFixed(2), depth: +clamp((st.flicker ?? 1) / 2.5 * 0.45, 0.02, 0.45).toFixed(2) },
    step: +clamp(0.075 + (st.goo ?? 0.1) * 0.15, 0.07, 0.12).toFixed(3),
  };
}

// a few syllables in that voice; ask: ends going up (a hello, a question), else it falls (done, there)
export function say(v, seed = 1, { words = 3, ask = false } = {}) {
  const r = lcg(seed * 7919 + v.pitch), n = clamp(words, 2, 6), notes = [];
  let at = 0; for (let i = 0; i < n; i++) { at += Math.round(r() * 6 - 3); notes.push(clamp(at, -7, 9)); }
  notes[n - 1] = notes[n - 2] + (ask ? 4 : -3);
  return { dur: +(v.step * n + 0.12).toFixed(3), gain: 0.55, vary: 0.4, cooldown: 0.25,
    layers: [{ type: 'voice', wave: v.wave, pitch: v.pitch, notes, step: v.step, vowels: v.vowels, glide: ask ? 1.5 : -1.5, env: { a: 0.012, hold: 0.55 }, level: 0.32, vib: v.vib }] };
}
