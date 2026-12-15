// Build the artifact folders: dist/<name>/index.html plus every module it imports (followed through
// relative imports), at the same relative paths as in src/. Nothing is bundled or rewritten except the
// entry's file name, so what you test from src/ is what gets published.
//   node scripts/build-artifacts.mjs            -> all artifacts in artifacts.json
//   node scripts/build-artifacts.mjs viewer     -> just one
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { dirname, join, relative, resolve, posix } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const IMPORT_RE = /(?:import|export)\s+(?:[^'"`;]*?\s+from\s+)?['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)|<script[^>]*\ssrc=["'](\.{1,2}\/[^"']+)["']/g;

// every local file an entry needs, as paths relative to the entry's folder
export async function collect(entry) {
  const base = dirname(resolve(ROOT, entry)), seen = new Set(), queue = [resolve(ROOT, entry)];
  while (queue.length) {
    const file = queue.shift(); if (seen.has(file)) continue; seen.add(file);
    const text = await readFile(file, 'utf8');
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[1] || m[2] || m[3];
      const dep = resolve(dirname(file), spec);
      if (!dep.startsWith(base)) throw new Error(`${relative(ROOT, file)} imports ${spec}, outside the artifact root ${relative(ROOT, base)}`);
      queue.push(dep);
    }
  }
  return [...seen].map(f => relative(base, f).split('\\').join(posix.sep));
}

export async function build(names) {
  const { artifacts } = JSON.parse(await readFile(join(ROOT, 'artifacts.json'), 'utf8'));
  const out = [];
  for (const a of artifacts.filter(a => !names.length || names.includes(a.name))) {
    const files = await collect(a.entry), entryName = files[0], dir = join(ROOT, 'dist', a.name), srcDir = dirname(join(ROOT, a.entry));
    await rm(dir, { recursive: true, force: true });
    const served = [];
    for (const f of files) {
      const as = f === entryName ? 'index.html' : f;
      await mkdir(dirname(join(dir, as)), { recursive: true });
      await writeFile(join(dir, as), await readFile(join(srcDir, f)));
      served.push(as);
    }
    served.sort((x, y) => (x === 'index.html' ? -1 : y === 'index.html' ? 1 : x.localeCompare(y)));
    await writeFile(join(ROOT, 'dist', `${a.name}.files.json`), JSON.stringify({ name: a.name, title: a.title, entry: a.entry, files: served }, null, 2) + '\n');
    out.push({ ...a, dir: relative(ROOT, dir), files: served });
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const a of await build(process.argv.slice(2))) console.log(`${a.name} (${a.title}) -> ${a.dir}/\n  ${a.files.join('\n  ')}`);
}
