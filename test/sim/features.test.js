// The feature registry (src/sim/features.js, src/content/features.js): features plug into the sim without editing
// sim.js, and the lists stay one line per feature, sorted, so parallel work touches different lines.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import * as FEATURES from '../../src/sim/features.js';
import { COMMANDS } from '../../src/sim/index.js';
import { BALANCE } from '../../src/content/balance.js';
import * as TUNING from '../../src/content/features.js';
import { setup } from './helpers.js';

const list = Object.values(FEATURES);
const HOOKS = ['beetleMoved', 'avatarMoved', 'airMoved', 'avatarStepped', 'targets', 'hit', 'leftOutside', 'hold', 'notice', 'canServe', 'serveBonus', 'landed', 'freeze', 'brewDone', 'tipScale', 'patience'];
const KNOWN = new Set(['id', 'version', 'order', 'live', 'init', 'step', 'commands', ...HOOKS]);

test('every feature names itself, has a unique id and order, and uses only known fields', () => {
  const ids = new Set(), orders = new Set([10, 20, 30, 40, 50, 60, 70]);   // the core steps' orders (sim.js STEPS)
  for (const [name, f] of Object.entries(FEATURES)) {
    assert.equal(f.id, name, `features.js exports ${name} as the feature with id ${f.id}`);
    assert.ok(!ids.has(f.id)); ids.add(f.id);
    if (f.step) { assert.ok(Number.isFinite(f.order), `${f.id} has a step but no order`); assert.ok(!orders.has(f.order), `${f.id}: order ${f.order} is taken`); orders.add(f.order); }
    for (const k of Object.keys(f)) assert.ok(KNOWN.has(k), `${f.id}.${k} is not a feature field (see src/sim/features.js)`);
    for (const [c, d] of Object.entries(f.commands || {})) { assert.equal(typeof d.run, 'function', `${f.id} command ${c}`); assert.ok(d.doc, `${f.id} command ${c} has a doc`); }
  }
});

test("feature commands are listed in COMMANDS and don't clash with each other", () => {
  const seen = new Set();
  for (const f of list) for (const c of Object.keys(f.commands || {})) { assert.ok(!seen.has(c), `command ${c} is defined twice`); seen.add(c); assert.ok(COMMANDS[c], `${c} in COMMANDS`); }
});

test('a new game holds every feature state and records its version', () => {
  const { S } = setup();
  for (const f of list) if (f.init) { assert.ok(S[f.id] !== undefined, `S.${f.id}`); assert.equal(S.fv[f.id], f.version || 1); }
});

test('each feature content file is merged into BALANCE under its key', () => {
  for (const [k, v] of Object.entries(TUNING)) assert.equal(BALANCE[k], v, `balance.${k}`);
});

test('registry and index lists are one line per entry, sorted, and cover every sim module', async () => {
  for (const file of ['src/sim/features.js', 'src/content/features.js', 'src/sim/index.js', 'src/game/features/index.js']) {
    const lines = (await readFile(file, 'utf8')).split('\n').filter(l => l.startsWith('export '));
    const froms = lines.map(l => l.match(/from '(.+)'/)[1]);
    assert.deepEqual(froms, [...froms].sort(), `${file}: keep the lines sorted by file name`);
  }
  const mods = (await readdir('src/sim')).filter(f => f.endsWith('.js') && !['index.js', 'features.js'].includes(f)).map(f => `./${f}`).sort();
  const index = [...(await readFile('src/sim/index.js', 'utf8')).matchAll(/^export \* from '(.+)'/gm)].map(m => m[1]);
  assert.deepEqual(index, mods, 'src/sim/index.js re-exports every sim module');
});

test('only sim.js imports the feature list, and no sim module imports sim.js (no import cycles)', async () => {
  for (const f of await readdir('src/sim')) {
    const src = await readFile(`src/sim/${f}`, 'utf8');
    if (f !== 'index.js') assert.ok(!/from '\.\/sim\.js'/.test(src), `${f} imports sim.js: use the api a feature is given instead`);
    if (f !== 'sim.js') assert.ok(!/from '\.\/features\.js'/.test(src), `${f} imports features.js`);
  }
});

test('every client feature file is listed in game/features/index.js under its own id', async () => {
  const index = await readFile('src/game/features/index.js', 'utf8');
  const listed = [...index.matchAll(/^export \{ client as (\w+) \} from '\.\/(.+)\.js'/gm)].map(m => [m[1], m[2]]);
  const files = (await readdir('src/game/features')).filter(f => f.endsWith('.js') && f !== 'index.js').map(f => f.slice(0, -3)).sort();
  assert.deepEqual(listed.map(([, f]) => f), files, 'each file in src/game/features/ has a line in its index');
  for (const [id, f] of listed) assert.match(await readFile(`src/game/features/${f}.js`, 'utf8'), new RegExp(`id: '${id}'`), `${f}.js's client id is ${id}`);
});
