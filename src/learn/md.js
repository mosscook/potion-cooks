// A small Markdown renderer for the Learn guide (src/learn/pages/*.md). Pure: no DOM, so Node tests run it too.
//
//   parsePage(text)              -> { meta, body }        front matter between --- lines, then the Markdown
//   renderMarkdown(body, opts)   -> { html, headings }    headings = [{ level, id, text }] for "On this page"
//
// What it understands (see the guide's "Editing this guide" page):
//   ## / ### headings (ids from their text), paragraphs, **bold**, *italic*, `code`, [links](slug), ![images](img/x.jpg "caption"),
//   - and 1. lists (indent two spaces to nest), > quotes and > [!tip] / [!note] / [!plan] / [!kids] / [!warn] callouts,
//   | tables |, ``` code fences ```, --- rules, [[E]] keys, :icon-name: game icons, and {{block args}} data blocks
//   on a line of their own (rendered by opts.block(name, args) from the game's own content, see data.js).
//
// Links: a bare slug like [Glow](glow) or [waves](swarm-waves#cleared) goes to that article through opts.link(slug, hash);
// anything with a scheme or a slash is left as written.

export function parsePage(text) {
  const meta = {}; let body = text.replace(/\r\n?/g, '\n');
  const m = body.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    for (const line of m[1].split('\n')) {
      const kv = line.match(/^([a-zA-Z]+):\s*(.*)$/);
      if (kv) meta[kv[1]] = kv[2].trim();
    }
    body = body.slice(m[0].length);
  }
  return { meta, body };
}

export const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slugify = s => String(s).toLowerCase().replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const CALLOUTS = { tip: 'Tip', note: 'Note', plan: 'Planned', kids: 'For young players', warn: 'Watch out', build: 'For builders' };

// inline: escape first, then code spans (kept away from the other rules), keys, icons, images, links, bold, italic
export function inline(src, opts = {}) {
  const codes = [];
  let s = esc(src).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_, k) => `<kbd>${k}</kbd>`);
  s = s.replace(/:([a-z][a-z0-9]*):/g, (all, n) => { const svg = opts.icon?.(n); return svg ? `<span class="i">${svg}</span>` : all; });
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;([^&]*)&quot;)?\)/g, (_, alt, src) => `<img src="${opts.asset ? opts.asset(src) : src}" alt="${alt}" loading="lazy" decoding="async">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, text, href) => {
    const ext = /^[a-z]+:/.test(href) || href.startsWith('/') || href.startsWith('./') || href.startsWith('../');
    if (ext) return `<a href="${href}"${/^https?:/.test(href) ? ' rel="noopener"' : ''}>${text}</a>`;
    if (href.startsWith('#')) return `<a href="${href}">${text}</a>`;
    const [slug, hash] = href.split('#');
    opts.links?.push(slug);
    return `<a href="${opts.link ? opts.link(slug, hash) : href}">${text}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
}

export function renderMarkdown(body, opts = {}) {
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  const out = [], headings = [], ids = new Set();
  const inl = s => inline(s, opts);
  let i = 0;

  const isBlank = l => !l.trim();
  const isList = l => /^\s*(?:[-*]|\d+\.)\s+/.test(l);
  const isTable = l => /^\s*\|.*\|\s*$/.test(l);
  const startsBlock = l => /^(#{1,4})\s/.test(l) || /^```/.test(l) || /^>/.test(l) || isList(l) || isTable(l) || /^-{3,}\s*$/.test(l) || /^\{\{.*\}\}\s*$/.test(l.trim()) || /^!\[.*\]\(.*\)\s*$/.test(l.trim());

  function list(indent) {
    const ordered = /^\s*\d+\./.test(lines[i]);
    const items = [];
    while (i < lines.length) {
      const l = lines[i], m = l.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/);
      if (m && m[1].length === indent) { items.push({ text: m[2], sub: '' }); i++; continue; }
      if (m && m[1].length > indent && items.length) { items[items.length - 1].sub += list(m[1].length); continue; }
      // a wrapped line of the item above (indented, not a new item)
      if (!m && items.length && /^\s+\S/.test(l) && !isBlank(l)) { items[items.length - 1].text += ' ' + l.trim(); i++; continue; }
      break;
    }
    const tag = ordered ? 'ol' : 'ul';
    return `<${tag}>${items.map(it => `<li>${inl(it.text)}${it.sub}</li>`).join('')}</${tag}>`;
  }

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i++; continue; }

    const h = line.match(/^(#{1,4})\s+(.*?)\s*#*$/);
    if (h) {
      const level = h[1].length, text = h[2];
      let id = slugify(text) || 'section', n = 2; while (ids.has(id)) id = slugify(text) + '-' + n++;
      ids.add(id); headings.push({ level, id, text: inl(text).replace(/<[^>]+>/g, '') });
      out.push(`<h${level} id="${id}"><a class="anchor" href="#${id}" aria-label="Link to this section">#</a>${inl(text)}</h${level}>`);
      i++; continue;
    }

    if (/^```/.test(line)) {
      const lang = line.slice(3).trim(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre${lang ? ` data-lang="${esc(lang)}"` : ''}><code>${esc(buf.join('\n'))}</code></pre>`);
      continue;
    }

    const blk = line.trim().match(/^\{\{\s*([a-z][\w-]*)\s*(.*?)\s*\}\}$/);
    if (blk) {
      opts.blocks?.push(blk[1]);
      out.push(opts.block ? opts.block(blk[1], blk[2]) : `<div class="block-missing">${esc(blk[1])}</div>`);
      i++; continue;
    }

    if (/^-{3,}\s*$/.test(line)) { out.push('<hr>'); i++; continue; }

    const fig = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (fig) {
      const src = opts.asset ? opts.asset(fig[2]) : fig[2];
      opts.images?.push(fig[2]);
      out.push(`<figure><img src="${esc(src)}" alt="${esc(fig[1])}" loading="lazy" decoding="async">${fig[3] ? `<figcaption>${inl(fig[3])}</figcaption>` : ''}</figure>`);
      i++; continue;
    }

    if (/^>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ''));
      const c = buf[0].match(/^\[!([a-z]+)\]\s*(.*)$/i);
      if (c && CALLOUTS[c[1].toLowerCase()]) {
        const kind = c[1].toLowerCase(), title = c[2] || CALLOUTS[kind];
        const inner = renderMarkdown(buf.slice(1).join('\n'), { ...opts, nested: true }).html;
        out.push(`<aside class="callout ${kind}"><p class="callout-title">${inl(title)}</p>${inner}</aside>`);
      } else out.push(`<blockquote>${renderMarkdown(buf.join('\n'), { ...opts, nested: true }).html}</blockquote>`);
      continue;
    }

    if (isList(line)) { out.push(list(line.match(/^\s*/)[0].length)); continue; }

    if (isTable(line)) {
      const rows = [];
      while (i < lines.length && isTable(lines[i])) rows.push(lines[i++].trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim()));
      const head = rows[0], sep = rows[1] && rows[1].every(c => /^:?-+:?$/.test(c));
      const align = sep ? rows[1].map(c => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : '')) : [];
      const body = rows.slice(sep ? 2 : 1);
      const cell = (tag, c, k) => `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ''}>${inl(c)}</${tag}>`;
      out.push(`<div class="table"><table>${sep ? `<thead><tr>${head.map((c, k) => cell('th', c, k)).join('')}</tr></thead>` : ''}<tbody>${(sep ? body : rows).map(r => `<tr>${r.map((c, k) => cell('td', c, k)).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }

    const buf = [line.trim()]; i++;
    while (i < lines.length && !isBlank(lines[i]) && !startsBlock(lines[i])) buf.push(lines[i++].trim());
    out.push(`<p>${inl(buf.join(' '))}</p>`);
  }
  return { html: out.join('\n'), headings };
}

// plain text of a page for the search index: no markup, data blocks dropped
export function plainText(body) {
  return body.replace(/```[\s\S]*?```/g, ' ').replace(/\{\{[^}]*\}\}/g, ' ').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\[\[([^\]]+)\]\]/g, '$1').replace(/:([a-z0-9]+):/g, ' ')
    .replace(/^>\s?\[![a-z]+\]/gim, ' ').replace(/[#>*`|_-]+/g, ' ').replace(/\s+/g, ' ').trim();
}
