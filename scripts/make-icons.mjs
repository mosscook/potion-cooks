// Make the site's icon files from the logo (designs: the "Potion Cooks brand assets" canvas).
//   npm run icons            -> style B (Moss's pick, 2026-12-16): the pixel emblem at every size
//   npm run icons -- A | C   -> A: the 3D emblem on home screens, pixel emblem in tabs; C: the spirit alone (the mind eye)
// Renders scripts/icons/icons.html in headless Chromium and writes into src/ (served at the site root):
// favicon.ico (16, 32, 48), icons/favicon-16|32|48.png, apple-touch-icon.png (180), icons/icon-192|512.png,
// icons/icon-maskable-512.png. src/site.webmanifest lists them. Re-run after the logo emblem changes.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

// a .ico holding PNG images (every current browser reads PNG entries)
export function ico(pngs) {
  const head = Buffer.alloc(6 + 16 * pngs.length); head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
  let offset = head.length;
  pngs.forEach((png, i) => {
    const w = png.readUInt32BE(16), h = png.readUInt32BE(20), e = 6 + 16 * i;
    head.writeUInt8(w >= 256 ? 0 : w, e); head.writeUInt8(h >= 256 ? 0 : h, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(offset, e + 12); offset += png.length;
  });
  return Buffer.concat([head, ...pngs]);
}

export async function makeIcons(style = 'B') {
  const { chromium } = require('playwright');
  const opts = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
  const browser = await chromium.launch(opts).catch(() => chromium.launch({ ...opts, executablePath: '/opt/pw-browsers/chromium' }));
  const srv = await serve(ROOT);
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.port}/scripts/icons/icons.html`);
    await page.waitForFunction(() => window.ready, null, { timeout: 20000 }).catch(() => { throw new Error(`icons page did not load: ${errors.join('; ')}`); });
    const files = await page.evaluate(s => window.makeIcons(s), style);
    const out = {};
    for (const [path, url] of Object.entries(files)) {
      const png = Buffer.from(url.split(',')[1], 'base64'); out[path] = png;
      await mkdir(dirname(join(ROOT, 'src', path)), { recursive: true }); await writeFile(join(ROOT, 'src', path), png);
    }
    await writeFile(join(ROOT, 'src/favicon.ico'), ico(['icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png'].map(p => out[p])));
    return [...Object.keys(out), 'favicon.ico'];
  } finally { await srv.close(); await browser.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const style = (process.argv[2] || 'B').toUpperCase();
  if (!'ABC'.includes(style) || style.length !== 1) { console.error('style is A, B or C'); process.exit(1); }
  for (const f of await makeIcons(style)) console.log(`src/${f}`);
}
