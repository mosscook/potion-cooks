// The music (src/audio/music.js, src/content/music.js): every song is well-formed plain data, its arrangement
// is repeatable from a seed, and the intro, form and drop/sparse/up options do what the song says.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, place, formBars } from '../../src/audio/music.js';
import { generate } from '../../src/audio/sfx-gen.js';
import { validate } from '../../src/audio/sfx.js';
import { SONGS, MUSIC_FOR } from '../../src/content/music.js';

const INSTS = ['keys', 'bass', 'kick', 'snare', 'hat', 'tok', 'kalimba', 'lead'];

test('every song is well-formed and JSON-safe', () => {
  for (const [id, s] of Object.entries(SONGS)) {
    assert.deepEqual(JSON.parse(JSON.stringify(s)), s, id);
    assert.ok(s.bpm >= 50 && s.bpm <= 140 && s.swing >= 0.5 && s.swing < 0.75, `${id} tempo/swing`);
    for (const pats of Object.values(s.drums)) { assert.equal(pats.length, 2); for (const p of pats) assert.match(p, /^[.1-9]{16}$/); }
    for (const pats of [s.comp, s.bass]) assert.equal(pats.length, 2, `${id} comp/bass alternate two bars`);
    for (const [pid, P] of Object.entries(s.parts)) {
      assert.equal(P.chords.length, 8, `${id}.${pid} has 8 bars`);
      for (const c of P.chords) { assert.ok(c.bass >= 28 && c.bass <= 55, `${c.name} bass`); for (const n of c.keys) assert.ok(n >= 48 && n <= 76, `${c.name} voicing`); }
      for (const [st, n, len] of [...(P.melody || []), ...(P.lead || [])]) assert.ok(st >= 0 && st < 128 && n >= 55 && n <= 96 && len >= 1, `${id}.${pid} note ${st}`);
    }
    for (const e of [s.intro, ...s.form].filter(Boolean)) assert.ok(s.parts[e.part], `${id} form names part ${e.part}`);
    for (const c of s.critters?.sounds || []) assert.deepEqual(validate(generate(c.kind, c.seed, c.mood)), [], `${id} critter ${c.kind}`);
  }
  for (const [where, id] of Object.entries(MUSIC_FOR)) assert.ok(SONGS[id], `${where} plays a song that exists`);
  assert.equal(MUSIC_FOR.town, 'hollow');
});

test('the arrangement is repeatable, loops, and follows the form', () => {
  const s = SONGS.hollow, ib = s.intro.bars;
  assert.deepEqual(arrange(s, 5, 3), arrange(s, 5, 3));
  const a = arrange(s, ib + 3, 1), again = arrange(s, ib + 3 + formBars(s), 1);
  assert.deepEqual([again.part, again.chord], [a.part, a.chord], 'the form loops');
  assert.deepEqual(again.notes.filter(n => n.inst === 'bass'), a.notes.filter(n => n.inst === 'bass'), 'same bass line each pass');
  for (let b = 0; b < ib + formBars(s); b++) {
    const a = arrange(s, b, 1);
    for (const n of a.notes) { assert.ok(INSTS.includes(n.inst), n.inst); assert.ok(n.step >= 0 && n.step < 16 && n.vel > 0 && n.vel <= 1.3, `bar ${b} ${n.inst}`); }
    assert.ok(a.notes.some(n => n.inst === 'keys'), `bar ${b} has chords`);
  }
  const intro = arrange(s, 0, 1);
  assert.ok(intro.intro && !intro.notes.some(n => ['kick', 'bass', 'kalimba'].includes(n.inst)), 'the intro is just the piano');
  const inB = s.form.findIndex(e => e.part === 'B'), bB = ib + inB * 8;
  assert.ok(arrange(s, bB, 1).notes.some(n => n.inst === 'lead'), 'the saw plays in B');
  assert.ok(arrange(s, bB, 1).notes.some(n => n.inst === 'tok'), 'the woodblock plays where tok is on');
  const lastA = ib + (s.form.length - 1) * 8;
  assert.equal(place(s, lastA + 7).last, true);
  assert.ok(!arrange(s, lastA + 7, 1).notes.some(n => n.inst === 'kick'), 'the drums drop out for the last bar before the loop');
  assert.ok(arrange(s, lastA, 1).notes.filter(n => n.inst === 'kalimba').every(n => n.note >= 72 + 12 - 5), 'the last A plays the hook an octave up');
});
