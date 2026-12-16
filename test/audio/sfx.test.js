// The sound generator and the game's sound bank: every recipe is valid plain data, the generator is
// repeatable from a seed, and every sim event that has a sound in the bank is one the sim really sends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { validate, length, reshape } from '../../src/audio/sfx.js';
import { KIND_IDS, generate, mutate } from '../../src/audio/sfx-gen.js';
import { SOUNDS, SOUND_EVENTS } from '../../src/content/sounds.js';

test('every kind makes valid recipes across seeds and moods', () => {
  for (const k of KIND_IDS) for (let seed = 1; seed <= 120; seed++) for (const mood of [0, 0.5, 1]) {
    const r = generate(k, seed, mood);
    assert.deepEqual(validate(r), [], `${k} seed ${seed} mood ${mood}`);
    assert.ok(length(r) < 8, `${k} ${seed} is ${length(r)} s long`);
    assert.deepEqual(validate(mutate(r, 0.9, seed)), [], `mutated ${k} ${seed}`);
  }
});

test('same kind, seed and mood give the same sound; recipes are JSON-safe', () => {
  for (const k of KIND_IDS) {
    const a = generate(k, 42, 0.3);
    assert.deepEqual(a, generate(k, 42, 0.3));
    assert.deepEqual(JSON.parse(JSON.stringify(a)), a);
    assert.notDeepEqual(a, generate(k, 43, 0.3));
  }
});

test('pitch and length tweaks keep a recipe valid', () => {
  for (const k of KIND_IDS) {
    const r = generate(k, 5, 0.5);
    for (const o of [{ pitch: 12 }, { pitch: -12 }, { rate: 0.5 }, { rate: 2 }]) assert.deepEqual(validate(JSON.parse(JSON.stringify(reshape(r, o)))), [], `${k} ${JSON.stringify(o)}`);
  }
});

test('the bank has one valid sound per listed event, and each is an event the sim sends', async () => {
  const ids = SOUND_EVENTS.map(e => e.id);
  assert.deepEqual([...ids].sort(), Object.keys(SOUNDS).sort());
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.deepEqual(validate(SOUNDS[id]), [], id);
  const dir = new URL('../../src/sim/', import.meta.url);
  let src = '';
  for (const f of await readdir(dir)) if (f.endsWith('.js')) src += await readFile(new URL(f, dir), 'utf8');
  for (const e of SOUND_EVENTS) for (const t of e.also || [e.id]) assert.ok(src.includes(`{ type: '${t}'`), `the sim never sends a '${t}' event`);
});
