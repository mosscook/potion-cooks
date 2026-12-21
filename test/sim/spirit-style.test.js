// Player spirit styles (content/spirit-style.js): style codes round-trip, anything pasted is made safe, the sim
// keeps each player's look, and the wire accessories the code knows are the ones art/accessories.js draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLE_DEFAULT, STYLE_FIELDS, HAIR_IDS, ACC_IDS, MOVES, NAME_MAX, cleanName, cleanStyle, encodeStyle, decodeStyle, isStyleCode } from '../../src/content/spirit-style.js';
import { HAIR_IDS as ART_HAIR, HAIR_STYLES, HAIR_DEFAULTS, addHair } from '../../src/art/hair.js';
import { ACC_IDS as ART_ACC, ACCESSORIES, accessoryStrand } from '../../src/art/accessories.js';
import { setup } from './helpers.js';
import * as THREE from 'three';
import { legColor } from '../../src/art/clay-spirit.js';

test('the style code knows every hair cut the art draws (for old codes), and every wire accessory, in the same order', () => {
  assert.deepEqual(HAIR_IDS, ART_HAIR); assert.deepEqual(ACC_IDS, ART_ACC);
});

test('hair cuts and the pogo stick are retired: every style is cleaned to no hair, and a pogo walks on legs', () => {
  assert.equal(cleanStyle({ hair: 'mohawk' }).hair, 'none');
  assert.equal(cleanStyle({ move: 'pogo' }).move, 'legs');
  const old = encodeStyle({ ...STYLE_DEFAULT, move: 'slither' }).replace(/^PC1-./, 'PC1-5');   // an old code with a mohawk
  assert.equal(decodeStyle(old).hair, 'none'); assert.equal(decodeStyle(old).move, 'slither');
  // codes from before accessories wear none
  const KEYS = Object.keys(STYLE_FIELDS), full = encodeStyle({ ...STYLE_DEFAULT, color: 0x5cc8ff });
  const before = decodeStyle(full.slice(0, full.length - (KEYS.length - KEYS.indexOf('acc')) - 4));
  assert.equal(before.acc, 'none'); assert.equal(before.wire, -1); assert.equal(before.color, 0x5cc8ff);
  // codes from before the two-colour fill and leg colours: the tips burn warm and the legs match the flame
  const older = decodeStyle(full.slice(0, full.length - 10));
  assert.equal(older.color2, -1); assert.equal(older.legColor, -1); assert.equal(older.color, 0x5cc8ff);
  const both = { ...STYLE_DEFAULT, color2: 0xffe066, legColor: 0xff7ad9 };
  assert.deepEqual(decodeStyle(encodeStyle(both)), cleanStyle(both));
});

test('legs take their own colour, or a shade of the flame', () => {
  const pal = { outer: new THREE.Color(0x5cc8ff) };
  assert.equal(legColor({ legColor: 0xff7ad9 }, pal).getHex(), 0xff7ad9);
  assert.equal(legColor({ legColor: -1 }, pal).getHex(), new THREE.Color(0x5cc8ff).multiplyScalar(0.8).getHex());
  assert.equal(legColor({}, pal).getHex(), legColor({ legColor: -1 }, pal).getHex());
});

test('every wire accessory is one strand of wire, round the head', () => {
  // a frame like a Drop base look's: the belly, then the flame up to its tip
  const rB = 0.3, F = { P: new Float32Array(80 * 8), G: new Float32Array(80), n: 2, rB, L: 0.56, tip: [0, 0.86, 0, 0.004] };
  F.P.set([0, rB, 0, rB, 0, 0.5, 0, 0.2, 0, 0.5, 0, 0.2, 0, 0.86, 0, 0.004]);
  for (const id of ACC_IDS) {
    for (const k of [0.6, 1, 1.6]) for (const tilt of [-1, 0, 1]) {
      const pts = accessoryStrand({ acc: id, accSize: k, accTilt: tilt }, F, 1.3, { sx: 0.2, sz: -0.3, vy: -2, walk: 1 });
      if (id === 'none') { assert.equal(pts, null); continue; }
      assert.ok(Array.isArray(pts) && pts.length >= 8, id);
      for (const p of pts) { assert.equal(p.length, 3, id); assert.ok(p.every(Number.isFinite), id); assert.ok(Math.hypot(p[0], p[1] - rB * 2, p[2]) < rB * 5, `${id} stays near the head`); }
      // one strand: no jump between neighbours longer than a hat is wide
      for (let i = 1; i < pts.length; i++) assert.ok(Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]) < rB * 1.6, `${id} has no gap at ${i}`);
    }
  }
  assert.ok(Object.values(ACCESSORIES).every(a => a.name && a.desc));
});

test('style codes round-trip, and stay short', () => {
  const looks = [STYLE_DEFAULT, { ...STYLE_DEFAULT, acc: 'flower', color: 0x7fe0d0, wire: 0xffffff, legs: false, dark: false, lean: -1, seed: 36 }];
  for (const h of HAIR_IDS) looks.push({ ...STYLE_DEFAULT, hair: h, hairSide: 0.5, hairLen: 1.7 });
  for (const a of ACC_IDS) looks.push({ ...STYLE_DEFAULT, acc: a, accSize: 1.3, accTilt: -0.5, wire: 0xffe066 });
  for (const m of MOVES) looks.push({ ...STYLE_DEFAULT, move: m, legLen: 0.5 });
  for (const s of looks) {
    const code = encodeStyle(s), back = decodeStyle(code);
    assert.ok(isStyleCode(code), code); assert.ok(code.length < 70, code);
    assert.deepEqual(back, cleanStyle(s)); assert.equal(encodeStyle(back), code);
  }
  // the middle of a symmetric range survives (lean 0, side 0)
  assert.equal(cleanStyle({ lean: 0 }).lean, 0); assert.equal(cleanStyle({ hairSide: 0 }).hairSide, 0);
});

test('pasted junk is refused or clamped', () => {
  for (const bad of ['', 'hello', 'PC1-', 'PC2-abc', '{nope', 42, null]) assert.equal(decodeStyle(bad), null, String(bad));
  const s = decodeStyle('{"hair":"afro?","height":99,"color":"#00ff00","licks":-3,"legs":"yes"}');
  assert.equal(s.hair, 'none'); assert.equal(s.height, STYLE_FIELDS.height[1]); assert.equal(s.color, 0x00ff00); assert.equal(s.licks, 0); assert.equal(s.legs, STYLE_DEFAULT.legs);
  // a shorter (older) code still loads: missing fields keep their defaults
  const short = encodeStyle({ ...STYLE_DEFAULT, color: 0xb070ff }).slice(0, 12);
  assert.equal(decodeStyle(short).color, 0xb070ff); assert.equal(decodeStyle(short).seed, STYLE_DEFAULT.seed);
  assert.equal(decodeStyle(short).move, 'legs');
  assert.equal(decodeStyle('{"move":"hover-car"}').move, 'legs'); assert.equal(decodeStyle('{"move":"slither"}').move, 'slither');
  // codes are typed by hand too: spaces and capitals are fine
  const c = encodeStyle({ ...STYLE_DEFAULT, acc: 'horns' });
  assert.equal(decodeStyle(' ' + c.toUpperCase().replace('PC1-', 'PC1- ') + ' ').acc, 'horns');
});

test('the look command sets a player look at any time, and ignores bad codes', () => {
  const { S, cmd } = setup({ phase: 'title' }), code = encodeStyle({ ...STYLE_DEFAULT, acc: 'wings' });
  cmd('look', { code }); assert.equal(S.players.p1.look, code);
  cmd('look', { code: 'PC1-!!' }); cmd('look', { code: { evil: true } }); cmd('look', { code: 'x'.repeat(5000) });
  assert.equal(S.players.p1.look, code);
  assert.deepEqual(JSON.parse(JSON.stringify(S.players.p1)), S.players.p1);
});

test('every hair cut adds parts on the spirit, inside the frame, near the head', () => {
  for (const id of HAIR_IDS) {
    // a frame as genPrims (art/flames.js) leaves it: the belly part, then room for 80 parts
    const o = { ...STYLE_DEFAULT, hair: id, flicker: 2.5, sway: 2 }, F = { P: new Float32Array(80 * 8), G: new Float32Array(80), n: 1, rB: 0.37, L: 0.46 };
    F.P.set([0, 0.37, 0, 0.37, 0, 0.37, 0, 0.37]); F.G[0] = 1; addHair(o, 1, F, { sx: 0.3, sz: -0.4, vy: 1 });
    if (id === 'none') { assert.equal(F.hairTo, F.hairFrom); continue; }
    assert.ok(F.hairTo > F.hairFrom, id); assert.ok(F.n <= 80, id); assert.equal(F.G[F.hairFrom], 1, `${id} starts a new part`);
    for (let i = F.hairFrom * 8; i < F.n * 8; i++) assert.ok(Number.isFinite(F.P[i]), id);
    for (let i = F.hairFrom; i < F.n; i++) for (const q of [0, 4]) { const x = F.P[i * 8 + q], y = F.P[i * 8 + q + 1], z = F.P[i * 8 + q + 2];
      assert.ok(Math.hypot(x, y - F.rB, z) < F.rB * 4.5, `${id} part ${i} stays near the head`); }
  }
  assert.equal(HAIR_DEFAULTS.hair, 'none'); assert.ok(Object.values(HAIR_STYLES).every(h => h.name && h.desc));
});

test('names are short plain text, and the room keeps them', () => {
  assert.equal(cleanName('  Fern  the   Bold '), 'Fern the Bol');
  assert.equal(cleanName('<script>'), 'script'); assert.equal(cleanName(42), ''); assert.equal(cleanName('🔥'.repeat(20)), '🔥'.repeat(NAME_MAX));
  const { S, cmd } = setup({ phase: 'title' });
  cmd('name', { name: '  Moth\n ' }); assert.equal(S.players.p1.name, 'Moth');
  cmd('name', { name: { evil: true } }); assert.equal(S.players.p1.name, '');
});
