// The sim must stay runnable on a server: no three.js, no DOM, no wall clock, no unseeded randomness.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';

const DIRS = ['src/sim', 'src/content'];
const BANNED = [[/from\s+'three'/, 'three.js'], [/\b(window|document|navigator|localStorage|globalThis)\s*\.|requestAnimationFrame/, 'browser globals'],
  [/\bperformance\.now|Date\.now|new Date\b/, 'wall clock'], [/Math\.random/, 'unseeded random (use rand(S) from rng.js)'], [/from\s+'\.\.\/(art|game)\//, 'art or client code']];

test('sim and content have no browser, three.js, clock or Math.random dependencies', async () => {
  for (const dir of DIRS) for (const f of await readdir(dir)) {
    const src = (await readFile(`${dir}/${f}`, 'utf8')).replace(/\/\/.*$/gm, '');
    const code = src.replace(/'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g, "''");   // ignore text inside strings
    for (const [re, what] of BANNED) assert.ok(!re.test(what === 'three.js' || what === 'art or client code' ? src : code), `${dir}/${f} uses ${what}`);
  }
});
