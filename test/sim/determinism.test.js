// Same seed + same commands = same game. This is what lets a server and its clients agree, and what makes
// bugs replayable from a recorded command log.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { tick } from '../../src/sim/index.js';

const script = [{ pid: 'p1', type: 'enter', station: 'automate' }, ...[0, 1, 2, 3].map(i => ({ pid: 'p1', type: 'drink', i }))];

test('two runs with the same seed and commands end identical', () => {
  const a = setup({ seed: 42 }), b = setup({ seed: 42 });
  a.run(3000, script); b.run(3000, script);
  assert.equal(JSON.stringify(a.S), JSON.stringify(b.S));
});

test('different seeds give different forests of patrons', () => {
  const a = setup({ seed: 1 }), b = setup({ seed: 2 });
  assert.notEqual(JSON.stringify(a.S.spirits), JSON.stringify(b.S.spirits));
});

test('a state copied through JSON mid-run carries on exactly the same', () => {
  const a = setup({ seed: 9 }); a.run(900, script);
  const copy = JSON.parse(JSON.stringify(a.S));
  for (let i = 0; i < 1500; i++) { tick(a.S, a.world); tick(copy, a.world); }
  assert.equal(JSON.stringify(copy), JSON.stringify(a.S));
});

test('state holds only plain data', () => {
  const a = setup(); a.run(300, script);
  const j = JSON.stringify(a.S); assert.equal(JSON.stringify(JSON.parse(j)), j);
  assert.ok(!/undefined|NaN|Infinity|function/.test(j));
});
