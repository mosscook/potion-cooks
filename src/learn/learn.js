// The Learn guide (potioncooks.com/learn): a small reader for the Markdown pages in ./pages, laid out for phones first.
// No build step: the Worker serves /learn/<slug> as this page (worker/routes.js), and this script fetches
// pages/<slug>.md and renders it. Data blocks come from the game's content files (data.js), so numbers stay true.
// Opened from somewhere that isn't /learn/ (a local file server at another path, an artifact), links use #/slug instead.
import { SECTIONS, PAGES, SITE, pageOf, sectionOf } from './toc.js';
import { parsePage, renderMarkdown, plainText, esc } from './md.js';
import { renderBlock } from './data.js';
import { icon } from '../game/icons.js';

const ROOT = new URL('./', import.meta.url);                       // .../learn/
const PATH_MODE = location.pathname.startsWith(ROOT.pathname) && ROOT.origin === location.origin && !location.hash.startsWith('#/');
const $ = id => document.getElementById(id);
const cache = new Map();

export const link = (slug, hash) => (PATH_MODE ? ROOT.pathname + (slug || '') : '#/' + (slug || '')) + (hash ? (PATH_MODE ? '#' : '/') + hash : '');
function current() {
  if (!PATH_MODE) { const [, slug = '', hash = ''] = location.hash.match(/^#\/([^/]*)\/?(.*)$/) || []; return { slug, hash }; }
  return { slug: decodeURIComponent(location.pathname.slice(ROOT.pathname.length)).replace(/\/$/, '').replace(/\.html$/, '').replace(/^index$/, ''), hash: location.hash.slice(1) };
}

async function load(slug) {
  const key = slug || 'home';
  if (!cache.has(key)) cache.set(key, fetch(new URL(`pages/${key}.md`, ROOT)).then(r => (r.ok ? r.text() : null)).catch(() => null));
  return cache.get(key);
}

const ctx = { sections: SECTIONS, link };
function render(text) {
  const { meta, body } = parsePage(text);
  const out = renderMarkdown(body, { icon: n => icon(n), link, block: (name, args) => renderBlock(name, args, ctx), asset: src => (/^[a-z]+:|^\//.test(src) ? src : new URL(src, ROOT).href) });
  return { meta, ...out };
}

const STATUS = { live: ['In the game', 'live'], building: ['Being built', 'building'], planned: ['Planned', 'planned'], mixed: ['Partly built', 'mixed'], reference: ['Reference', 'reference'] };

// ---------------------------------------------------------------- navigation drawer
function buildNav() {
  $('nav').innerHTML = `<a class="nav-home" href="${link('')}">${icon('mushroom')}<span>Guide home</span></a>` + SECTIONS.map(s => `<section><h2>${icon(s.icon)}${esc(s.title)}</h2><ul>${s.pages.map(([slug, title]) => `<li><a href="${link(slug)}" data-slug="${slug}">${esc(title)}</a></li>`).join('')}</ul></section>`).join('') +
    `<p class="nav-foot"><a href="/play/">${icon('play')}Play the game</a><a href="${SITE.repo}" rel="noopener">${icon('automate')}Source on GitHub</a></p>`;
}
function markNav(slug) {
  for (const a of $('nav').querySelectorAll('a[data-slug]')) { const on = a.dataset.slug === slug; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
}
const openNav = on => { document.body.classList.toggle('nav-open', on); $('menu').setAttribute('aria-expanded', on); if (on) $('nav').querySelector('.on')?.scrollIntoView({ block: 'center' }); };

// ---------------------------------------------------------------- pages
async function show(scrollTo) {
  const { slug, hash } = current();
  const page = slug ? pageOf(slug) : { slug: '', title: 'Learn', icon: 'mushroom' };
  const main = $('main');
  openNav(false); closeSearch();
  markNav(slug);
  if (!page) return notFound(slug);
  main.setAttribute('aria-busy', 'true');
  const text = await load(slug);
  if (current().slug !== slug) return;                                       // the reader moved on meanwhile
  main.removeAttribute('aria-busy');
  if (text == null) return notFound(slug);
  const { meta, html, headings } = render(text);
  const sec = sectionOf(page.section), i = PAGES.indexOf(page), prev = PAGES[i - 1], next = PAGES[i + 1];
  const st = STATUS[meta.status];
  const h2s = headings.filter(h => h.level === 2);
  const toc = h2s.length >= 3 ? `<nav class="on-page" aria-label="On this page"><details${matchMedia('(min-width: 1240px)').matches ? ' open' : ''}><summary>On this page</summary><ol>${h2s.map(h => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ol></details></nav>` : '';
  const code = (meta.code || '').split(',').map(s => s.trim()).filter(Boolean);
  document.title = slug ? `${page.title} · ${SITE.title}` : SITE.title;
  document.querySelector('meta[name=description]')?.setAttribute('content', meta.summary || 'A guide to Potion Cooks');
  document.body.dataset.page = slug || 'home';
  main.innerHTML = slug ? `
    <article class="doc">
      <header class="doc-head">
        <p class="crumb"><a href="${link(sec.pages[0][0])}">${icon(sec.icon)}${esc(sec.title)}</a></p>
        <h1>${esc(page.title)}</h1>
        ${meta.summary ? `<p class="lede">${esc(meta.summary)}</p>` : ''}
        ${st ? `<p class="meta"><span class="status ${st[1]}">${st[0]}</span>${meta.updated ? `<span>Updated ${esc(meta.updated)}</span>` : ''}</p>` : ''}
      </header>
      ${toc}
      <div class="prose">${html}</div>
      <footer class="doc-foot">
        ${code.length ? `<p class="code-links"><b>Code</b>${code.map(c => `<a href="${SITE.repo}/blob/${SITE.branch}/${encodeURI(c)}" rel="noopener"><code>${esc(c)}</code></a>`).join('')}</p>` : ''}
        <p><a class="edit" href="${SITE.repo}/edit/${SITE.branch}/src/learn/pages/${slug}.md" rel="noopener">${icon('pin')}Edit this page</a></p>
        <nav class="pager" aria-label="Next and previous">
          ${prev ? `<a class="prev" href="${link(prev.slug)}"><small>Previous</small>${icon(prev.icon)}<b>${esc(prev.title)}</b></a>` : '<span></span>'}
          ${next ? `<a class="next" href="${link(next.slug)}"><small>Next</small>${icon(next.icon)}<b>${esc(next.title)}</b></a>` : ''}
        </nav>
      </footer>
    </article>` : `<article class="doc home"><div class="prose">${html}</div></article>`;
  const target = (scrollTo ?? hash) && document.getElementById(scrollTo ?? hash);
  if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
  main.focus({ preventScroll: true });
  models(main);
  prefetch(next?.slug);
}

// live 3D models: three.js and the game's art load only once a page has a model box (models.js); a page without
// any still frees the last page's models
let modelsMod = null;
function models(root) {
  if (!root.querySelector('.model[data-model]') && !modelsMod) return;
  (modelsMod ||= import('./models.js')).then(m => m.mountModels(root)).catch(err => {
    console.warn('Learn: 3D models unavailable', err);
    root.querySelectorAll('.model[data-model]').forEach(el => el.classList.add('off'));
  });
}

function notFound(slug) {
  document.title = `Not found · ${SITE.title}`;
  $('main').removeAttribute('aria-busy');
  $('main').innerHTML = `<article class="doc"><header class="doc-head"><h1>No page here</h1><p class="lede">There is no article called <code>${esc(slug)}</code> yet.</p></header>
    <div class="prose"><p><a href="${link('')}">Back to the guide's home</a>, or search for what you were after.</p></div></article>`;
}
const prefetch = slug => { if (slug != null && 'requestIdleCallback' in window) requestIdleCallback(() => load(slug)); };

// ---------------------------------------------------------------- search
let index = null;
async function buildIndex() {
  if (index) return index;
  const texts = await Promise.all(PAGES.map(p => load(p.slug)));
  index = PAGES.map((p, k) => {
    const { meta, body } = parsePage(texts[k] || '');
    const heads = [...body.matchAll(/^#{2,3}\s+(.*)$/gm)].map(m => m[1]);
    return { ...p, summary: meta.summary || '', heads, text: plainText(body), sec: sectionOf(p.section).title };
  });
  return index;
}
const norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function search(q) {
  const words = norm(q).split(/\s+/).filter(w => w.length > 1 || /\d/.test(w));
  if (!words.length) return [];
  const hits = [];
  for (const p of index) {
    const t = norm(p.title), s = norm(p.summary), h = norm(p.heads.join(' · ')), x = norm(p.text);
    let score = 0, ok = true;
    for (const w of words) {
      const sc = (t.includes(w) ? 12 : 0) + (h.includes(w) ? 5 : 0) + (s.includes(w) ? 4 : 0) + Math.min(6, x.split(w).length - 1);
      if (!sc) { ok = false; break; }
      score += sc + (t.startsWith(w) ? 4 : 0);
    }
    if (ok) hits.push({ p, score, at: x.indexOf(words[0]) });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 20);
}
function snippet(text, at, words) {
  const from = Math.max(0, at - 50), cut = text.slice(from, from + 160);
  let s = esc((from ? '…' : '') + cut + (from + 160 < text.length ? '…' : ''));
  for (const w of words) s = s.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'ig'), '<mark>$1</mark>');
  return s;
}
async function runSearch() {
  const q = $('q').value.trim(), list = $('results');
  if (!q) { list.innerHTML = `<li class="hint">Try <button type="button" data-q="glow">glow</button> <button type="button" data-q="feral">feral</button> <button type="button" data-q="molt">molt</button> <button type="button" data-q="harvest">harvest</button></li>`; return; }
  await buildIndex();
  if ($('q').value.trim() !== q) return;
  const words = norm(q).split(/\s+/).filter(Boolean), hits = search(q);
  list.innerHTML = hits.length ? hits.map(({ p, at }) => `<li><a href="${link(p.slug)}">${icon(p.icon)}<span><b>${esc(p.title)}</b><small class="sec">${esc(p.sec)}</small><small>${at >= 0 ? snippet(p.text, at, words) : esc(p.summary)}</small></span></a></li>`).join('')
    : `<li class="hint">Nothing for “${esc(q)}”.</li>`;
}
function openSearch() {
  document.body.classList.add('search-open'); $('search').hidden = false;
  $('q').focus(); $('q').select(); runSearch(); buildIndex();
}
function closeSearch() { if (!document.body.classList.contains('search-open')) return; document.body.classList.remove('search-open'); $('search').hidden = true; }

// ---------------------------------------------------------------- wiring
function go(href) {
  const url = new URL(href, location.href);
  if (PATH_MODE) {
    const same = url.pathname === location.pathname;
    history.pushState(null, '', url.pathname + url.hash);
    if (same && url.hash) { document.getElementById(url.hash.slice(1))?.scrollIntoView(); closeSearch(); openNav(false); return; }
    show();
  } else { location.hash = url.hash; }
}

function boot() {
  buildNav();
  $('menu').addEventListener('click', () => openNav(!document.body.classList.contains('nav-open')));
  $('scrim').addEventListener('click', () => openNav(false));
  $('find').addEventListener('click', openSearch);
  $('closeSearch').addEventListener('click', closeSearch);
  $('q').addEventListener('input', runSearch);
  $('q').addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $('results').querySelector('a'); if (a) go(a.href); } });
  $('results').addEventListener('click', e => { const b = e.target.closest('button[data-q]'); if (b) { $('q').value = b.dataset.q; runSearch(); } });
  $('search').addEventListener('click', e => { if (e.target === $('search')) closeSearch(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeSearch(); openNav(false); }
    if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/input|textarea/i.test(document.activeElement?.tagName)) { e.preventDefault(); openSearch(); }
  });
  // internal links render in place, without a page load
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;
    const inGuide = PATH_MODE ? url.pathname.startsWith(ROOT.pathname) : url.pathname === location.pathname && url.hash.startsWith('#/');
    if (!inGuide) {
      // an in-page anchor in hash mode: scroll without changing the route
      if (!PATH_MODE && url.pathname === location.pathname && url.hash && !url.hash.startsWith('#/')) { e.preventDefault(); document.getElementById(url.hash.slice(1))?.scrollIntoView(); }
      return;
    }
    e.preventDefault(); go(a.href);
  });
  if (PATH_MODE) addEventListener('popstate', () => show()); else addEventListener('hashchange', () => show());
  show();
}

window.__learn = { show, models: () => modelsMod, search: q => buildIndex().then(() => search(q).map(h => h.p.slug)), link, PATH_MODE };
boot();
