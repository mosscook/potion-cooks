// The Learn guide (src/learn): every article in the table of contents exists and renders, every link goes to a real
// article or heading, every data block, icon and image is there, and the Worker serves article addresses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS, PAGES } from '../../src/learn/toc.js';
import { parsePage, renderMarkdown, inline } from '../../src/learn/md.js';
import { BLOCKS, renderBlock } from '../../src/learn/data.js';
import { ICON_NAMES, icon } from '../../src/game/icons.js';
import { MODEL_NAMES } from '../../src/learn/model-list.js';
import { learnPage } from '../../worker/routes.js';

const LEARN = fileURLToPath(new URL('../../src/learn/', import.meta.url));
const STATUSES = ['live', 'building', 'planned', 'mixed', 'reference'];
const read = slug => readFile(join(LEARN, 'pages', `${slug}.md`), 'utf8');

// render a page the way the reader does, recording links, blocks and images
async function rendered(slug) {
  const { meta, body } = parsePage(await read(slug));
  const links = [], blocks = [], images = [], icons = [];
  const out = renderMarkdown(body, {
    icon: n => { icons.push(n); return icon(n); }, link: (s, h) => `/learn/${s}${h ? '#' + h : ''}`, links, blocks, images,
    block: (name, args) => renderBlock(name, args, { sections: SECTIONS, link: s => `/learn/${s}` }),
  });
  return { meta, body, ...out, links, blocks, images, icons };
}

test('the table of contents and the pages folder match', async () => {
  const files = (await readdir(join(LEARN, 'pages'))).filter(f => f.endsWith('.md')).map(f => f.slice(0, -3)).sort();
  const slugs = PAGES.map(p => p.slug);
  assert.equal(new Set(slugs).size, slugs.length, 'a slug is listed twice');
  assert.deepEqual(files, [...slugs, 'home'].sort());
  for (const p of PAGES) {
    assert.match(p.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/, p.slug);
    assert.ok(ICON_NAMES.includes(p.icon), `${p.slug}: unknown icon ${p.icon}`);
  }
  for (const s of SECTIONS) assert.ok(ICON_NAMES.includes(s.icon), `section ${s.id}: unknown icon ${s.icon}`);
});

test('every article has a summary, a known status and a date, and its code links point at real files', async () => {
  for (const { slug } of PAGES) {
    const { meta } = parsePage(await read(slug));
    assert.ok(meta.summary && meta.summary.length < 200, `${slug}: summary`);
    assert.ok(STATUSES.includes(meta.status), `${slug}: status "${meta.status}"`);
    assert.match(meta.updated || '', /^\d{4}-\d\d-\d\d$/, `${slug}: updated`);
    for (const f of (meta.code || '').split(',').map(s => s.trim()).filter(Boolean)) {
      assert.ok(await stat(fileURLToPath(new URL('../../' + f, import.meta.url))).catch(() => null), `${slug}: code file ${f} is missing`);
    }
  }
});

test('every page renders, with known blocks and icons, links to real articles and headings, and images that exist', async () => {
  const headings = {};
  const all = {};
  for (const slug of ['home', ...PAGES.map(p => p.slug)]) {
    const r = all[slug] = await rendered(slug);
    headings[slug] = new Set(r.headings.map(h => h.id));
    assert.ok(!r.html.includes('block-missing'), `${slug}: unknown data block`);
    for (const b of r.blocks) assert.ok(b in BLOCKS, `${slug}: block ${b}`);
    for (const n of r.icons) assert.ok(ICON_NAMES.includes(n), `${slug}: icon ${n}`);
    for (const img of r.images.concat([...r.html.matchAll(/<img src="([^"]+)"/g)].map(m => m[1]))) {
      assert.ok(await stat(join(LEARN, img)).catch(() => null), `${slug}: image ${img} is missing`);
    }
    assert.ok(!/:[a-z]+:/.test(r.html.replace(/<(code|pre)[^>]*>[\s\S]*?<\/\1>/g, '').replace(/<[^>]+>/g, '').replace(/https?:\/\/\S+/g, '')), `${slug}: an :icon: that didn't render`);
  }
  for (const [slug, r] of Object.entries(all)) {
    for (const m of r.body.matchAll(/\]\(([a-z0-9-]+)(?:#([a-z0-9-]+))?\)/g)) {
      assert.ok(PAGES.some(p => p.slug === m[1]), `${slug}: link to unknown article ${m[1]}`);
      if (m[2]) assert.ok(headings[m[1]]?.has(m[2]), `${slug}: link to unknown heading ${m[1]}#${m[2]}`);
    }
  }
});

test('every data block renders', () => {
  for (const name of Object.keys(BLOCKS)) {
    const html = renderBlock(name, name === 'model' ? 'beetle A caption' : '', { sections: SECTIONS, link: s => '/learn/' + s });
    assert.ok(html.length > 100 && !html.includes('undefined') && !html.includes('NaN') && !html.includes('block-missing'), name);
  }
});

test('model boxes name known models, and pages use them', async () => {
  assert.match(renderBlock('model', 'nope', {}), /block-missing/);
  const used = new Set();
  for (const f of await readdir(join(LEARN, 'pages'))) {
    const text = await readFile(join(LEARN, 'pages', f), 'utf8');
    for (const m of text.matchAll(/^\{\{model (\S+)/gm)) { assert.ok(MODEL_NAMES[m[1]], `${f}: unknown model ${m[1]}`); used.add(m[1]); }
  }
  for (const name of ['drinks', 'bots', 'patrons', 'ingredients', 'towers'])
    for (const m of renderBlock(name, '', {}).matchAll(/data-model="([^"]+)"/g)) { assert.ok(MODEL_NAMES[m[1]], `${name}: unknown model ${m[1]}`); used.add(m[1]); }
  assert.ok(used.size >= 30, `only ${used.size} models in use`);
});

test('the renderer escapes HTML and handles links, keys and code', () => {
  assert.equal(inline('<b>&'), '&lt;b&gt;&amp;');
  assert.equal(inline('[Glow](glow)', { link: s => '/learn/' + s }), '<a href="/learn/glow">Glow</a>');
  assert.equal(inline('[[E]] `a*b*c`'), '<kbd>E</kbd> <code>a*b*c</code>');
  assert.equal(inline('**bold** and *it*'), '<strong>bold</strong> and <em>it</em>');
  const { html, headings } = renderMarkdown('## One\n\n- a\n  - b\n- c\n\n> [!tip] Hey\n> there\n\n| x | y |\n| - | - |\n| 1 | 2 |');
  assert.deepEqual(headings.map(h => h.id), ['one']);
  assert.match(html, /<ul><li>a<ul><li>b<\/li><\/ul><\/li><li>c<\/li><\/ul>/);
  assert.match(html, /<aside class="callout tip"><p class="callout-title">Hey<\/p><p>there<\/p><\/aside>/);
  assert.match(html, /<thead><tr><th>x<\/th><th>y<\/th><\/tr><\/thead><tbody><tr><td>1<\/td><td>2<\/td><\/tr><\/tbody>/);
});

test('the Worker serves /learn/<slug> as the guide page, titled, and 404s unknown slugs', async () => {
  globalThis.HTMLRewriter = class {
    on(sel, h) { this.sel = sel; this.h = h; return this; }
    transform(res) { const t = {}; this.h.element({ setInnerContent: v => { t.title = v; } }); return new Response(`${this.sel}:${t.title}`, res); }
  };
  const env = { ASSETS: { fetch: async req => (new URL(req.url).pathname === '/learn/' ? new Response('shell') : new Response('nope', { status: 404 })) } };
  const url = new URL('https://potioncooks.com/learn/glow');
  const ok = await learnPage(new Request(url), env, url, 'glow');
  assert.equal(ok.status, 200);
  assert.equal(await ok.text(), 'title:Glow · Potion Cooks Learn');
  const missing = await learnPage(new Request(url), env, url, 'nope');
  assert.equal(missing.status, 404);
});
