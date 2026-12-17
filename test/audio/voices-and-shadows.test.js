// A voice for each spirit (game/spirit-voice.js) and the bramble shadows you can hear coming (game/sound-tells.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validate } from '../../src/audio/sfx.js';
import { voiceOf, say } from '../../src/game/spirit-voice.js';
import { encodeStyle, STYLE_DEFAULT, FORM_IDS } from '../../src/content/spirit-style.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newGame, addPlayer } from '../../src/sim/index.js';
import { newBrambles } from '../../src/sim/brambles.js';
import { makeTells } from '../../src/game/sound-tells.js';
import { TELLS, AMBIENT_SOUNDS } from '../../src/content/ambience.js';

test('each look has its own voice: big flames are lower, base looks change the vowels; every line is a valid recipe', () => {
  const code = o => encodeStyle({ ...STYLE_DEFAULT, ...o });
  const small = voiceOf(code({ width: 0.6, height: 0.4 })), big = voiceOf(code({ width: 1.5, height: 2 }));
  assert.ok(big.pitch < small.pitch - 8, `${big.pitch} vs ${small.pitch}`);
  assert.notEqual(voiceOf(code({ form: FORM_IDS[0] })).vowels, voiceOf(code({ form: FORM_IDS[2] })).vowels);
  assert.deepEqual(voiceOf(code({})), voiceOf(code({})), 'the same look always sounds the same');
  const def = voiceOf(null), enc = voiceOf(encodeStyle(STYLE_DEFAULT));   // no look yet: the default look's voice (codes are quantised)
  assert.ok(Math.abs(def.pitch - enc.pitch) <= 1 && def.vowels === enc.vowels && def.wave === enc.wave);
  for (const v of [small, big, voiceOf(code({ move: 'spider', flicker: 2.5 }))]) for (let s = 1; s < 30; s++) for (const ask of [false, true]) {
    const r = say(v, s, { words: 2 + (s % 5), ask });
    assert.deepEqual(validate(r), [], JSON.stringify(r));
    const n = r.layers[0].notes; assert.ok(ask ? n.at(-1) > n.at(-2) : n.at(-1) < n.at(-2), 'questions rise, statements fall');
  }
});

test('near an awake bramble shadow on foot your heart thumps faster the closer it is, and it whispers from its side', () => {
  for (const id of ['heartbeat', 'shadowWhisper']) assert.deepEqual(validate(AMBIENT_SOUNDS[id]), [], id);
  const world = makeWorld(CONTENT), S = newGame(world, { seed: 2 }); addPlayer(S, world, 'me');
  S.brambles = newBrambles(world); S.sky = null;
  const sh = S.brambles[0].shadows[0];
  const beats = (d, L = {}) => {
    const tells = makeTells(TELLS), at = { x: sh.x + d, y: 0, z: sh.z, fx: 0, fz: 1, inside: false, aboard: false, ...L }, got = [];
    for (let t = 0; t < 10; t += 0.05) got.push(...tells.step(S, world, 0.05, at));
    return got;
  };
  assert.equal(beats(3).length, 0, 'asleep: nothing');
  sh.st = 'chase';
  const far = beats(TELLS.shadow.near - 2).filter(o => o.id === 'heartbeat'), close = beats(2).filter(o => o.id === 'heartbeat');
  assert.ok(far.length >= 5 && close.length > far.length * 1.6, `${far.length} far, ${close.length} close`);
  assert.equal(close[0].src, null, 'your own heart: in your head');
  const w = beats(4).find(o => o.id === 'shadowWhisper'); assert.ok(w && w.src.x === sh.x, 'the whisper comes from the shadow');
  assert.equal(beats(2, { aboard: true }).length, 0, 'aboard you are safe');
  assert.equal(beats(2, { kite: true, aboard: false }).length, 0, 'so is the kite');
});
