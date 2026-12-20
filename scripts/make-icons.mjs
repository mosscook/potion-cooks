// Make the site's icon files: the game's White potion bottle alone (makeBottle in src/art/assets.js), rendered in 3D in
// the paper look on the night background (Moss 2026-12-20, replacing the pixel-art emblem of style B).   npm run icons
// Renders scripts/icons/icons.html in headless Chromium for the PNGs, and the Safari mask icon from the same render's
// silhouette, into src/ (served at the site root). src/site.webmanifest, src/browserconfig.xml and every page's <head>
// name them (test/worker/icons.test.js checks they all exist at their sizes). Re-run after the White bottle changes.
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from './serve.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
export const MASK_COLOR = '#9ff5e6';   // Safari's pinned tab / Touch Bar colour for the mask icon (the logo's mint)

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
// safari-pinned-tab.svg: the bottle's silhouette (grid rows of 0/1) as one black shape, each row's runs as 1-high
// rectangles: the shape Safari's mask-icon wants (it fills it with MASK_COLOR)
export function maskSvg(grid) {
  let d = '';
  grid.forEach((row, y) => { for (let x = 0; x < row.length;) { let e = x; while (e < row.length && row[e] === row[x]) e++; if (row[x]) d += `M${x} ${y}h${e - x}v1h${x - e}z`; x = e; } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${grid.length} ${grid.length}"><path d="${d}"/></svg>\n`;
}

export async function makeIcons() {
  const { chromium } = require('playwright');
  const opts = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] };
  const browser = await chromium.launch(opts).catch(() => chromium.launch({ ...opts, executablePath: '/opt/pw-browsers/chromium' }));
  const srv = await serve(ROOT);
  try {
    const page = await browser.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${srv.port}/scripts/icons/icons.html`);
    await page.waitForFunction(() => window.ready, null, { timeout: 20000 }).catch(() => { throw new Error(`icons page did not load: ${errors.join('; ')}`); });
    const { files, mask } = await page.evaluate(() => window.makeIcons());
    const out = {}, write = async (path, data) => { await mkdir(dirname(join(ROOT, 'src', path)), { recursive: true }); await writeFile(join(ROOT, 'src', path), data); };
    for (const [path, url] of Object.entries(files)) { out[path] = Buffer.from(url.split(',')[1], 'base64'); await write(path, out[path]); }
    await write('favicon.ico', ico(['icons/favicon-16.png', 'icons/favicon-32.png', 'icons/favicon-48.png'].map(p => out[p])));
    await write('safari-pinned-tab.svg', maskSvg(mask));
    return [...Object.keys(out), 'favicon.ico', 'safari-pinned-tab.svg'];
  } finally { await srv.close(); await browser.close(); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) for (const f of await makeIcons()) console.log(`src/${f}`);
