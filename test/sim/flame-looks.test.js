// Base looks for player spirits (art/flame-forms.js) and the edge tracer that outlines them (art/ink-edge.js):
// every look builds, its outline is one watertight silhouette with sharp tips that hold still, and style codes
// from before base looks still load.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLAME_FORMS, FORM_IDS as ART_FORMS, genForm, formSize } from '../../src/art/flame-forms.js';
import { traceEdges } from '../../src/art/ink-edge.js';
import { addHair, HAIR_IDS } from '../../src/art/hair.js';
import { STYLE_DEFAULT, STYLE_FIELDS, STYLE_CODE_MAX, FORM_IDS, cleanStyle, encodeStyle, decodeStyle, isStyleCode, styleInk } from '../../src/content/spirit-style.js';

const frame = () => ({ P: new Float32Array(80 * 8), G: new Float32Array(80), n: 0, spine: [] });
// the capsules as InkBody.shape hands them to the tracer, seen from the front
function flat(F) { const Q = new Float32Array(F.n * 6); for (let i = 0; i < F.n; i++) { const o = i * 8; Q.set([F.P[o], F.P[o + 1], F.P[o + 3], F.P[o + 4], F.P[o + 5], F.P[o + 7]], i * 6); } return Q; }
const trace = (s, T = 1, opts = {}) => { const F = genForm(s, T, frame()); if (s.hair) addHair(s, T, F); return { F, tr: traceEdges(flat(F), F.G, 0, F.n, { seg: 19, ...opts }) }; };
// every run end meets another run end: the outline has no loose ends
function looseEnds(runs) {
  const ends = []; for (const r of runs) { const a = r.pts[0], b = r.pts[r.pts.length - 1]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 1e-9) ends.push(a, b); }
  return ends.filter(p => !ends.some(q => q !== p && Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6)).length;
}

test('the style code knows every base look the art draws, in the same order', () => {
  assert.deepEqual(FORM_IDS, ART_FORMS);
  assert.ok(Object.values(FLAME_FORMS).every(f => f.name && f.desc && f.parts.length && f.body > 0));
  assert.ok(FORM_IDS.includes(STYLE_DEFAULT.form));
});

test('every base look builds inside the frame, about the same size, with somewhere for sparks to leave', () => {
  for (const id of FORM_IDS) {
    const s = { ...STYLE_DEFAULT, form: id, licks: 6, flicker: 2.5, sway: 2 }, F = genForm(s, 3.7, frame());
    assert.ok(F.n > 0 && F.n <= 40, `${id}: ${F.n} capsules`); assert.ok(F.form && F.coreTo > 0 && F.coreTo <= F.n && F.emit.length > 0, id);
    for (let i = 0; i < F.n * 8; i++) assert.ok(Number.isFinite(F.P[i]), id);
    const size = formSize({ ...STYLE_DEFAULT, form: id });
    assert.ok(size.top > 0.6 && size.top < 1.15 && size.half > 0.2 && size.half < 0.65, `${id}: ${JSON.stringify(size)}`);   // Wisp and Candle are slim on purpose
    assert.ok(F.rB > 0.2 && F.rB <= 0.31 && F.L > 0.2, id);
  }
});

test('a pill can run front to back: crossed pills make a cap that is round from every side', () => {
  const F = genForm({ ...STYLE_DEFAULT, form: 'toadstool', flicker: 0, sway: 0, licks: 0 }, 0, frame());
  let wideX = 0, wideZ = 0; for (let i = 0; i < F.n; i++) for (const q of [0, 4]) { const o = i * 8 + q, r = F.P[o + 3]; wideX = Math.max(wideX, Math.abs(F.P[o]) + r); wideZ = Math.max(wideZ, Math.abs(F.P[o + 2]) + r); }
  assert.ok(wideZ > wideX * 0.8 && wideZ <= wideX + 1e-6, `cap ${wideX} wide, ${wideZ} deep`);
  // looks made only in the plane stay flat
  const D = genForm({ ...STYLE_DEFAULT, form: 'crown', flicker: 0, sway: 0, licks: 0 }, 0, frame());
  for (let i = 0; i < D.n; i++) assert.ok(Math.abs(D.P[i * 8 + 2]) < 1e-9);
});

test('a ball traces as one closed ring and a petal keeps a vertex exactly on its tip', () => {
  const ring = traceEdges(new Float32Array([0, 0.3, 0.3, 0, 0.3, 0.3]), [1], 0, 1, { seg: 16 });
  assert.equal(ring.runs.length, 1); assert.equal(ring.runs[0].pts.length, 17); assert.equal(ring.runs[0].pts[0], ring.runs[0].pts[16]);
  for (const p of ring.runs[0].pts) assert.ok(Math.abs(Math.hypot(p[0], p[1] - 0.3) - 0.3) < 1e-6);
  const drop = traceEdges(new Float32Array([0, 0.3, 0.3, 0.1, 0.9, 0.004]), [1], 0, 1, { seg: 16 });
  assert.equal(drop.runs.length, 1);
  assert.ok(drop.runs[0].pts.some(p => p.tip && p[0] === Math.fround(0.1) && p[1] === Math.fround(0.9)), 'the tip is a vertex');
});

test('two parts join with a hard corner: each outline stops exactly where it meets the other', () => {
  // two overlapping circles: two arcs that share both end points
  const { runs } = traceEdges(new Float32Array([-0.2, 0, 0.3, -0.2, 0, 0.3, 0.2, 0, 0.3, 0.2, 0, 0.3]), [1, 1], 0, 2, { seg: 24 });
  assert.equal(runs.length, 2); assert.equal(looseEnds(runs), 0);
  for (const r of runs) for (const p of [r.pts[0], r.pts[r.pts.length - 1]]) assert.ok(Math.abs(p[0]) < 1e-6 && Math.abs(Math.abs(p[1]) - 0.22) < 0.02, `joins on the centre line: ${p}`);
  // nothing of either outline is left inside the other circle
  for (const r of runs) for (let i = 0; i < r.pts.length - 1; i++) { const mx = (r.pts[i][0] + r.pts[i + 1][0]) / 2, my = (r.pts[i][1] + r.pts[i + 1][1]) / 2, other = r.cap === 0 ? 0.2 : -0.2;
    assert.ok(Math.hypot(mx - other, my) > 0.3 - 0.004); }
  // a circle wholly inside another draws nothing
  assert.equal(traceEdges(new Float32Array([0, 0, 0.3, 0, 0, 0.3, 0.05, 0, 0.1, 0.05, 0, 0.1]), [1, 1], 0, 2, { seg: 16 }).runs.length, 1);
});

test('every base look is one watertight silhouette, with licks, crackle and hair on it too', () => {
  const fringe = (x, y) => Math.max(0, Math.sin(y * 41 + x * 13)) * 0.03;
  for (const id of FORM_IDS) for (const T of [0, 0.9, 2.3, 4.1]) {
    const s = { ...STYLE_DEFAULT, form: id, licks: 4, seed: 5 };
    for (const opts of [{}, { fringe, maxEdge: 0.075 }, { fill: true }]) { const { tr } = trace(s, T, opts);
      assert.ok(tr.runs.length >= 1, id); assert.equal(looseEnds(tr.runs), 0, `${id} at ${T} ${Object.keys(opts)}`);
      for (const r of tr.runs) for (const p of r.pts) assert.ok(Number.isFinite(p[0]) && Number.isFinite(p[1]), id);
      if (opts.fill) { assert.ok(tr.tris.length > 0 && tr.tris.length % 6 === 0, id); assert.ok(tr.tris.every(Number.isFinite), id); } }
  }
  for (const hair of HAIR_IDS) { const { F, tr } = trace({ ...STYLE_DEFAULT, form: 'ears', hair, hairSize: 1, hairLen: 1.4 }, 1.3);
    assert.ok(F.n <= 80, hair); assert.ok(tr.runs.length >= 1, hair);
    if (hair !== 'none') assert.ok(tr.runs.some(r => r.cap >= F.hairFrom), `${hair} shows in the outline`); }
});

test('the silhouette holds still: only the upper flame moves between frames', () => {
  // the lowest vertex and the widest point of a Drop barely move while its tip flickers
  const s = { ...STYLE_DEFAULT, form: 'drop', licks: 0 }, box = T => { let lo = 1e9, wide = 0, top = -1e9; for (const r of trace(s, T).tr.runs) for (const p of r.pts) { lo = Math.min(lo, p[1]); top = Math.max(top, p[1]); wide = Math.max(wide, Math.abs(p[0])); } return { lo, wide, top }; };
  const a = box(0.4), tops = new Set();
  for (let T = 0.5; T < 6; T += 0.37) { const b = box(T); assert.ok(Math.abs(b.lo - a.lo) < 0.006 && Math.abs(b.wide - a.wide) < 0.012, `base moved at ${T}`); tops.add(b.top.toFixed(3)); assert.ok(Math.abs(b.top - a.top) < 0.12); }
  assert.ok(tops.size > 3, 'the tip flickers');
  // with flicker and sway off nothing moves at all
  const still = T => JSON.stringify(trace({ ...s, flicker: 0, sway: 0 }, T).tr.runs.map(r => r.pts));
  assert.equal(still(0.4), still(3.3));
});

test('sliders reshape a look: taller tips, bigger and wider-set side parts', () => {
  const size = o => formSize({ ...STYLE_DEFAULT, form: 'crown', ...o }), base = size({});
  assert.ok(size({ height: 2 }).top > base.top * 1.25); assert.ok(size({ height: 0.3 }).top < base.top * 0.85);
  assert.ok(size({ width: 1.5 }).half > base.half * 1.4); assert.ok(size({ spread: 1.5 }).half > base.half * 1.2); assert.ok(size({ side: 1.5 }).half > base.half * 1.1);
  const ears = o => formSize({ ...STYLE_DEFAULT, form: 'ears', ...o });
  assert.ok(ears({ side: 1.5 }).top > ears({}).top && ears({ spread: 0.5 }).half < ears({}).half);
});

test('style codes carry the base look, stay short, and codes from before base looks still load', () => {
  for (const id of FORM_IDS) { const s = { ...STYLE_DEFAULT, form: id, side: 1.5, spread: 0.5, crackle: 2 }, code = encodeStyle(s);
    assert.ok(isStyleCode(code) && code.length <= STYLE_CODE_MAX && code.length < 70, code); assert.deepEqual(decodeStyle(code), cleanStyle(s)); }
  assert.equal(cleanStyle({ form: 'spaceship' }).form, STYLE_DEFAULT.form);
  assert.equal(cleanStyle({ side: 1 }).side, 1); assert.equal(cleanStyle({ spread: 1 }).spread, 1); assert.equal(cleanStyle({ crackle: 1 }).crackle, 1);
  // an old code: everything up to and including the move digit, with the squat gooey shape it used to have
  const KEYS = Object.keys(STYLE_FIELDS), old = { ...STYLE_DEFAULT, hair: 'ponytail', color: 0x5cc8ff, hairColor: 0xffe066, height: 0.3, width: 1.25, taper: 2.2, hook: 1, licks: 6, flicker: 2.5, sway: 2, blobs: 2, chunk: 4, passes: 3, legLen: 0.36, move: 'pogo', heat: 0.4 };
  const digits = k => (STYLE_FIELDS[k] === 'color' || STYLE_FIELDS[k] === 'color?' ? 5 : 1), full = encodeStyle(old);
  const before = full.slice(0, full.length - KEYS.slice(KEYS.indexOf('form')).reduce((n, k) => n + digits(k), 0));
  const s = decodeStyle(before);
  assert.ok(isStyleCode(before));
  // what made it this player's spirit is kept
  for (const k of ['color', 'hairColor', 'legLen', 'move', 'heat', 'seed', 'legs', 'dark']) assert.equal(s[k], cleanStyle(old)[k], k);
  // the shape is the starter base look, not the old blob's numbers read as a base look
  for (const k of ['form', 'height', 'width', 'taper', 'hook', 'licks', 'flicker', 'sway', 'blobs', 'chunk', 'passes', 'side', 'spread', 'crackle']) assert.equal(s[k], cleanStyle(STYLE_DEFAULT)[k], k);
  // a code made now keeps its own shape numbers
  assert.equal(decodeStyle(encodeStyle({ ...STYLE_DEFAULT, height: 2, licks: 5 })).height, 2);
  // every player style is a base look for the ink spirit
  assert.equal(styleInk(STYLE_DEFAULT).form, 'drop'); assert.ok(styleInk(STYLE_DEFAULT).blobSize < 1);
});
