// The site's icons (made by npm run icons): every file the pages and the web app manifest name exists at its
// stated size, and every page links them. A test of the files, not of the art (see the brand assets canvas).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pixelIcon } from '../../scripts/icons/pixel.js';
import { ico, faviconSvg, maskSvg } from '../../scripts/make-icons.mjs';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '../../src');
const pngSize = buf => { assert.equal(buf.toString('latin1', 1, 4), 'PNG'); return [buf.readUInt32BE(16), buf.readUInt32BE(20)]; };
const file = p => readFile(join(SRC, p.replace(/^\//, '')));

test('the manifest names icons that exist at their sizes, and the app starts in the lobby, fullscreen', async () => {
  const m = JSON.parse(await file('site.webmanifest'));
  assert.equal(m.name, 'Potion Cooks'); assert.equal(m.start_url, '/'); assert.equal(m.scope, '/');
  assert.equal(m.display, 'fullscreen'); // iPad falls back to standalone: no Safari bars either way
  for (const purpose of ['any', 'maskable', 'monochrome']) assert.ok(m.icons.some(i => i.sizes === '512x512' && i.purpose === purpose), purpose);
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

test('every page links every icon, each at the size it says; the site pages link the manifest too', async () => {
  for (const [page, site] of [['index.html', true], ['diorama.html', true], ['learn/index.html', true], ['viewer.html', false], ['spirit.html', false], ['sfx.html', false], ['styles.html', false]]) {
    const html = (await file(page)).toString();
    for (const href of ['/favicon.ico', '/favicon.svg', '/icons/favicon-32.png', '/apple-touch-icon.png', '/icons/apple-touch-icon-167.png', '/safari-pinned-tab.svg'])
      assert.ok(html.includes(`href="${href}"`), `${page} links ${href}`);
    assert.ok(html.includes('<meta name="msapplication-config" content="/browserconfig.xml">'), `${page}: Windows tiles`);
    for (const [, sizes, href] of [...html.matchAll(/<link rel="(?:icon|apple-touch-icon)" type="image\/png" sizes="(\d+x\d+)" href="([^"]+)">|<link rel="apple-touch-icon" sizes="(\d+x\d+)" href="([^"]+)">/g)].map(m => [m[0], m[1] || m[3], m[2] || m[4]])) {
      const [w, h] = pngSize(await file(href)); assert.equal(`${w}x${h}`, sizes, `${page}: ${href}`);
    }
    assert.equal(html.includes('href="/site.webmanifest"'), site, `${page} manifest`);
  }
});

test('Safari, Windows and the iOS fallbacks: the SVG icons, the mask icon, browserconfig tiles, the precomposed touch icon', async () => {
  const svg = (await file('favicon.svg')).toString(), mask = (await file('safari-pinned-tab.svg')).toString();
  assert.equal(svg, faviconSvg(), 'favicon.svg is up to date (npm run icons)'); assert.equal(mask, maskSvg(), 'safari-pinned-tab.svg is up to date');
  assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 32 32"/);
  assert.equal(mask.match(/<path /g).length, 1, 'the mask icon is one black shape');
  const xml = (await file('browserconfig.xml')).toString();
  const tiles = { square70x70logo: '128x128', square150x150logo: '270x270', wide310x150logo: '558x270', square310x310logo: '558x558' };
  for (const [tile, size] of Object.entries(tiles)) {
    const src = xml.match(new RegExp(`<${tile} src="([^"]+)"`))?.[1]; assert.ok(src, tile);
    const [w, h] = pngSize(await file(src)); assert.equal(`${w}x${h}`, size, tile);
  }
  assert.deepEqual(pngSize(await file('apple-touch-icon-precomposed.png')), [180, 180]);
});

test('the site pages open as a Home Screen web app: no Safari bars, status bar over the page, edge to edge', async () => {
  for (const page of ['index.html', 'diorama.html', 'learn/index.html']) {
    const html = (await file(page)).toString();
    for (const meta of ['<meta name="apple-mobile-web-app-capable" content="yes">', '<meta name="mobile-web-app-capable" content="yes">',
      '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">']) assert.ok(html.includes(meta), `${page}: ${meta}`);
    assert.match(html.match(/<meta name="viewport" content="([^"]+)"/)[1], /viewport-fit=cover/, `${page}: viewport-fit=cover, so safe-area insets work`);
  }
});

test('pixel icons: the hand-placed 16 px grid is square; every size shows the White potion, its cap and the spirit\'s eye', () => {
  for (const n of [16, 32, 60]) {
    const g = pixelIcon(n); assert.equal(g.length, n); assert.ok(g.every(r => r.length === n));
    for (const c of ['milk', 'milkSh', 'cork', 'mint', 'eye']) assert.ok(g.flat().includes(c), `${n} px emblem has ${c}`);
  }
  assert.equal(ico([Buffer.from('\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\0\x10\0\0\0\x10', 'latin1')]).readUInt8(6), 16);
});
