// Player spirit styles: the look a player builds in the spirit maker (src/spirit.html), as plain data.
// A style is a small object of ink-spirit settings (art/ink.js INK_DEFAULTS keys, wire accessories from art/accessories.js).
// It travels as a short style code ("PC1-...") that players copy and paste to save and share looks, and that the
// game sends to the room so everyone sees everyone's own spirit. Every field is quantised to one base-36 digit
// (colours take five), so a code is short, and anything pasted is clamped to these ranges before use.
//
// The flame itself is a base look (form: art/flame-forms.js, after Moss's sketches of 2026-12-16): a few clear parts,
// balls and sharp-tipped petals, that the shape sliders reshape. Under a base look the older fields mean:
//   height  how far the tips stretch (and how far side buns sit from the head)      width  overall size
//   taper   how thin the tips run out      lean / hook  tips lean to a side / curl at the end
//   licks, lickSize, around   small teeth that climb the flanks: how many, how big, sides only or all round
//   side, spread   size of the side parts (side petals, buns) and how far out they sit
//   crackle        how jagged the upper outline is (small teeth sliding up it; 0 = a clean line)
// Codes from before base looks (no form digit) keep their colour, legs and moves and take the starter shape.
//
// Hair cuts are gone (Moss 2026-12-19): a spirit wears a single-strand wire accessory instead (acc, accSize, accTilt,
// wire = its colour, -1 a bright wire from the flame). The hair fields stay in the code order so old codes still
// read, but every style is cleaned to no hair. Pogo is gone too: a pogo style walks on two legs.
//
// Colours (2026-12-20): the flame's fill is a vertical gradient from `color` at the bottom up to `color2` at the
// top (-1: the tips just burn warmer, as before), and the legs (or tail, wheel, tentacles) have their own `legColor`
// (-1: a shade of the flame).

// how a spirit gets about (art/ink.js InkBody.legs); legs: false still means it floats
// ('pogo' stays in the list only so the codes keep their digits: cleanStyle turns it into legs)
export const MOVES = ['legs', 'quad', 'spider', 'pogo', 'slither', 'wheel', 'tentacles'];
export const FORM_IDS = ['drop', 'duo', 'tulip', 'crown', 'bun', 'puff', 'ears', 'cloud', 'horns', 'sprout', 'blaze',
  'wisp', 'dumpling', 'pigtails', 'ponytail', 'spiky', 'bunny', 'candle', 'stack', 'toadstool', 'fox'];   // = art/flame-forms.js FORM_IDS
export const HAIR_IDS = ['none', 'ponytail', 'pigtails', 'buns', 'topknot', 'mohawk', 'spikes', 'bob', 'long', 'puff', 'braid', 'quiff', 'swoop', 'curl'];   // = art/hair.js HAIR_IDS (old codes only)
export const ACC_IDS = ['none', 'crown', 'halo', 'tophat', 'witch', 'bow', 'flower', 'antenna', 'horns', 'wings', 'scarf',
  'bowtie', 'headphones', 'beanie', 'propeller', 'lantern', 'moon', 'star', 'catears', 'seedling', 'butterfly', 'shell', 'ring'];   // = art/accessories.js ACC_IDS

// field -> [min, max] (quantised to 35 levels, so a range's middle is exact), { int: [min, max] }, { enum: [...] }, 'color', 'color?' (-1 = none) or 'bool'.
// Order is the code order: only ever append new fields (old codes then still load, new fields keep their defaults).
export const STYLE_FIELDS = {
  hair: { enum: HAIR_IDS }, color: 'color', hairColor: 'color?',
  height: [0.3, 2], width: [0.6, 1.5], taper: [0.5, 2.2], lean: [-1, 1], hook: [-1, 1],
  licks: { int: [0, 6] }, lickSize: [0.15, 1], around: [0, 1], goo: [0.02, 0.3],
  hairSize: [0.5, 1.6], hairLen: [0.4, 2], hairDroop: [0, 1], hairSide: [-1, 1], hairSwing: [0, 2],
  legs: 'bool', legLen: [0.12, 0.6], stance: [0.03, 0.26], knee: [-0.6, 0.6],
  flicker: [0, 2.5], sway: [0, 2], blobs: [0, 2], core: [0, 0.8], heat: [0, 1], glow: [0, 1],
  chunk: { int: [1, 5] }, passes: { int: [1, 3] }, jitter: [0, 0.05], roil: [0, 1.5], gradient: [0, 1], dark: 'bool', seed: { int: [1, 36] },
  move: { enum: MOVES },
  form: { enum: FORM_IDS }, side: [0.5, 1.5], spread: [0.5, 1.5], crackle: [0, 2],
  acc: { enum: ACC_IDS }, accSize: [0.6, 1.6], accTilt: [-1, 1], wire: 'color?',
  color2: 'color?', legColor: 'color?',
};
const KEYS = Object.keys(STYLE_FIELDS);
const D36 = '0123456789abcdefghijklmnopqrstuvwxyz', Q = 34;

// the look a new player starts with: the Drop base look in Moss's ink colours (art/ink.js INK_DEFAULTS, 2026-12-15)
// on his long legs, with a calm flicker so the silhouette reads
export const STYLE_DEFAULT = {
  hair: 'none', color: 0xff5a4a, hairColor: -1, height: 1, width: 1, taper: 1, lean: 0, hook: 0, licks: 2, lickSize: 0.5, around: 0, goo: 0.1,
  hairSize: 1, hairLen: 1, hairDroop: 0.75, hairSide: 0, hairSwing: 1, legs: true, legLen: 0.6, stance: 0.04, knee: 0.2,
  flicker: 1, sway: 1, blobs: 0.6, core: 0.5, heat: 0.7, glow: 0, chunk: 3, passes: 1, jitter: 0, roil: 0, gradient: 1, dark: true, seed: 1, move: 'legs',
  form: 'drop', side: 1, spread: 1, crackle: 1,
  acc: 'none', accSize: 1, accTilt: 0, wire: -1,
  color2: -1, legColor: -1,
};
// the fields that shaped the flame before base looks: a style without a form takes the starter's values for these
const LEGACY_SHAPE = ['height', 'width', 'taper', 'lean', 'hook', 'licks', 'lickSize', 'around', 'goo', 'flicker', 'sway', 'blobs', 'core', 'chunk', 'passes'];
const upgrade = s => { const out = { ...s }; for (const k of LEGACY_SHAPE) out[k] = STYLE_DEFAULT[k]; return out; };

// the value a field can hold nearest to v (numbers snap to the code's 36 steps)
function snap(f, v, fallback) {
  if (f === 'bool') return typeof v === 'boolean' ? v : !!fallback;
  if (f === 'color' || f === 'color?') { const n = typeof v === 'string' ? parseInt(v.replace(/^#/, ''), 16) : v; if (f === 'color?' && (n === -1 || n === null)) return -1; return Number.isInteger(n) && n >= 0 && n <= 0xffffff ? n : fallback; }
  if (f.enum) return f.enum.includes(v) ? v : fallback;
  const n = Number(v); if (!Number.isFinite(n)) return fallback;
  if (f.int) return Math.max(f.int[0], Math.min(f.int[1], Math.round(n)));
  const [a, b] = f, q = Math.round((Math.max(a, Math.min(b, n)) - a) / (b - a) * Q);
  return +(a + (b - a) * q / Q).toFixed(4);
}
// a full, safe style from anything (missing or bad fields take the default)
export function cleanStyle(s = {}) {
  const out = {}; if (!s || typeof s !== 'object') s = {};
  for (const k of KEYS) out[k] = snap(STYLE_FIELDS[k], s[k], STYLE_DEFAULT[k]);
  out.hair = 'none';   // hair cuts are retired: wire accessories took their place
  if (out.move === 'pogo') out.move = 'legs';   // so is the pogo stick
  return out;
}
export function encodeStyle(s) {
  const c = cleanStyle(s); let code = '';
  for (const k of KEYS) {
    const f = STYLE_FIELDS[k], v = c[k];
    if (f === 'bool') code += v ? '1' : '0';
    else if (f === 'color' || f === 'color?') code += v < 0 ? 'zzzzz' : v.toString(36).padStart(5, '0');
    else if (f.enum) code += D36[f.enum.indexOf(v)];
    else if (f.int) code += D36[v - f.int[0]];
    else code += D36[Math.round((v - f[0]) / (f[1] - f[0]) * Q)];
  }
  return 'PC1-' + code;
}
// a style from a code (or from pasted JSON settings); null if it isn't one
export function decodeStyle(text) {
  if (typeof text !== 'string') return null;
  const t = text.trim();
  if (t.startsWith('{')) { try { const j = JSON.parse(t); return j && typeof j === 'object' ? cleanStyle(j.spirit || j) : null; } catch { return null; } }
  const m = /^PC1-([0-9a-z]+)$/i.exec(t.replace(/\s+/g, '')); if (!m) return null;
  const s = m[1].toLowerCase(), out = {}; let i = 0;
  for (const k of KEYS) {
    if (i >= s.length) break;   // shorter (older) code: the rest keep their defaults
    const f = STYLE_FIELDS[k];
    if (f === 'color' || f === 'color?') { const w = s.slice(i, i + 5); i += 5; out[k] = w === 'zzzzz' ? -1 : parseInt(w, 36); continue; }
    const d = D36.indexOf(s[i++]);
    if (f === 'bool') out[k] = d === 1;
    else if (f.enum) out[k] = f.enum[d];
    else if (f.int) out[k] = f.int[0] + d;
    else out[k] = f[0] + (f[1] - f[0]) * d / Q;
  }
  return cleanStyle('form' in out ? out : upgrade(out));
}
export const STYLE_CODE_MAX = 80;
export const isStyleCode = c => typeof c === 'string' && c.length <= STYLE_CODE_MAX && /^PC1-[0-9a-z]+$/.test(c) && decodeStyle(c) !== null;
// ink-spirit options for a style (spread over INK_DEFAULTS and the game's look tweaks)
// sparks under a base look are small sharp drops off the tips (the classic look spat big blobs)
const FORM_INK = { blobSize: 0.7, blobRise: 2.2 };
export function styleInk(s) { const c = cleanStyle(s); return { ...FORM_INK, ...c, legs: c.legs, dark: c.dark ? 1 : 0 }; }

// a player's name, shown over their spirit to everyone else in the cafe: plain text, at most NAME_MAX characters
export const NAME_MAX = 12;
export function cleanName(s) {
  if (typeof s !== 'string') return '';
  return [...s.replace(/[\u0000-\u001f\u007f<>&"'`]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();
}
