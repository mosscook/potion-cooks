// Player spirit styles (content/spirit-style.js): style codes round-trip, anything pasted is made safe, the sim
// keeps each player's look, and the hair cuts the code knows are the ones art/hair.js draws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { STYLE_DEFAULT, STYLE_FIELDS, HAIR_IDS, MOVES, NAME_MAX, cleanName, cleanStyle, encodeStyle, decodeStyle, isStyleCode } from '../../src/content/spirit-style.js';
import { HAIR_IDS as ART_HAIR, HAIR_STYLES, HAIR_DEFAULTS, addHair } from '../../src/art/hair.js';
import { setup } from './helpers.js';

test('the style code knows every hair cut the art draws, in the same order', () => {
  assert.deepEqual(HAIR_IDS, ART_HAIR);
});

test('style codes round-trip, and stay short', () => {
  const looks = [STYLE_DEFAULT, { ...STYLE_DEFAULT, hair: 'mohawk', color: 0x7fe0d0, hairColor: 0xffffff, legs: false, dark: false, lean: -1, seed: 36 }];
  for (const h of HAIR_IDS) looks.push({ ...STYLE_DEFAULT, hair: h, hairSide: 0.5, hairLen: 1.7 });
  for (const m of MOVES) looks.push({ ...STYLE_DEFAULT, move: m, legLen: 0.5 });
  for (const s of looks) {
    const code = encodeStyle(s), back = decodeStyle(code);
    assert.ok(isStyleCode(code), code); assert.ok(code.length < 60, code);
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
  const short = encodeStyle({ ...STYLE_DEFAULT, hair: 'braid' }).slice(0, 12);
  assert.equal(decodeStyle(short).hair, 'braid'); assert.equal(decodeStyle(short).seed, STYLE_DEFAULT.seed);
  assert.equal(decodeStyle(short).move, 'legs');
  assert.equal(decodeStyle('{"move":"hover-car"}').move, 'legs'); assert.equal(decodeStyle('{"move":"slither"}').move, 'slither');
  // codes are typed by hand too: spaces and capitals are fine
  const c = encodeStyle({ ...STYLE_DEFAULT, hair: 'puff' });
  assert.equal(decodeStyle(' ' + c.toUpperCase().replace('PC1-', 'PC1- ') + ' ').hair, 'puff');
});

test('the look command sets a player look at any time, and ignores bad codes', () => {
  const { S, cmd } = setup({ phase: 'title' }), code = encodeStyle({ ...STYLE_DEFAULT, hair: 'pigtails' });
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
