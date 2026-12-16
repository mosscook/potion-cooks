// The site's icons (made by npm run icons): every file the pages and the web app manifest name exists at its
// stated size, and every page links them. A test of the files, not of the art (see the brand assets canvas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pixelIcon } from '../../scripts/icons/pixel.js';
import { ico } from '../../scripts/make-icons.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
const pngSize = buf => { assert.equal(buf.toString('latin1', 1, 4), 'PNG'); return [buf.readUInt32BE(16), buf.readUInt32BE(20)]; };
const file = p => readFile(join(SRC, p.replace(/^\//, '')));

test('the manifest names icons that exist at their sizes, and the app starts in the game', async () => {
  const m = JSON.parse(await file('site.webmanifest'));
  assert.equal(m.name, 'Potion Cooks'); assert.equal(m.start_url, '/play/');
  assert.ok(m.icons.some(i => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of m.icons) { const [w, h] = pngSize(await file(i.src)); assert.equal(`${w}x${h}`, i.sizes, i.src); }
});

test('favicon.ico holds the 16, 32 and 48 px pixel icons; the touch icon is 180 px', async () => {
  const b = await file('favicon.ico');
  assert.equal(b.readUInt16LE(2), 1); assert.equal(b.readUInt16LE(4), 3);
  const sizes = [0, 1, 2].map(i => { const e = 6 + 16 * i, at = b.readUInt32LE(e + 12); return pngSize(b.subarray(at, at + b.readUInt32LE(e + 8)))[0]; });
  assert.deepEqual(sizes, [16, 32, 48]);
  assert.deepEqual(pngSize(await file('apple-touch-icon.png')), [180, 180]);
  for (const n of [16, 32, 48]) assert.deepEqual(pngSize(await file(`icons/favicon-${n}.png`)), [n, n]);
});

test('every page links the icons; the site pages link the manifest too', async () => {
  for (const [page, site] of [['index.html', true], ['diorama.html', true], ['learn/index.html', true], ['viewer.html', false], ['spirit.html', false], ['sfx.html', false]]) {
    const html = (await file(page)).toString();
    for (const href of ['/favicon.ico', '/icons/favicon-32.png', '/apple-touch-icon.png']) assert.ok(html.includes(`href="${href}"`), `${page} links ${href}`);
    assert.equal(html.includes('href="/site.webmanifest"'), site, `${page} manifest`);
  }
});

test('pixel icons: hand-placed 16 px grids are square, sampled ones show the orb and the drink', () => {
  for (const kind of ['emblem', 'eye']) {
    const g = pixelIcon(16, { kind }); assert.equal(g.length, 16); assert.ok(g.every(r => r.length === 16));
    assert.ok(g.flat().includes('white'), `${kind} 16 has its orb`);
  }
  const g = pixelIcon(32).flat();
  for (const c of ['white', 'ember', 'mint', 'ink', 'wood']) assert.ok(g.includes(c), `32 px emblem has ${c}`);
  assert.equal(ico([Buffer.from('\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x10\0\0\0\x10', 'latin1')]).readUInt8(6), 16);
});
