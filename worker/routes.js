// The potion-cooks Worker. Static files in src/ are served by Cloudflare's asset layer; this script only
// handles the paths listed in wrangler.jsonc `assets.run_worker_first`, plus any path with no matching file.
//
//   /            the practice lobby (Moss 2026-12-17; it replaced the landing diorama): the game (src/index.html) marked
//                data-lobby, so it opens on a practice run in the glade and starts the run from its start pad
//                (src/sim/lobby.js, src/game/lobby.js). It joins the family cafe like /play/ does
//   /play/...    the game: /play/ is src/index.html, /play/game/main.js is src/game/main.js, and so on,
//                so the page's relative imports work unchanged
//   /play        redirects to /play/
//   /room/here/ws a WebSocket into the cafe for the player's own network: every device behind the same
//                 public IP (one home Wi-Fi) lands in the same Room Durable Object (worker/room.js)
//   /room/CODE/ws a WebSocket into the room named CODE (for testing, or a family split across networks)
//   /watch/ID/ws  a watcher's WebSocket into the room whose Durable Object id is ID (64 hex), from a watch link
//                 (/play/?watch=ID.KEY); the room checks ?key= itself (worker/room.js)
//   /join/ID/ws   a player's WebSocket into the room whose id is ID, from a family invite (/play/?join=ID.KEY) or the
//                 family cafe this device remembers (src/game/net.js); the room checks ?key= against its join key.
//                 One home Wi-Fi does not always show one public address (iCloud Private Relay gives each iPad its
//                 own; IPv4 and IPv6 differ), so /room/here alone can put an iPad in a cafe by itself
//   /learn/SLUG    the Learn guide's article SLUG: the guide's one page (src/learn/index.html) with that article's
//                 title, which then fetches src/learn/pages/SLUG.md itself; 404 for a slug the guide doesn't have
//   anything else is a plain file from src/ (e.g. /diorama, /viewer, /art/assets.js, /learn/)
import { PAGES, SITE } from '../src/learn/toc.js';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/') {
      // the asset layer serves index.html (the game) at /; the game's relative imports (./game/main.js) work from / as well
      const page = await env.ASSETS.fetch(new Request(new URL('/', url), request));
      if (!page.ok) return page;
      return new HTMLRewriter()
        .on('html', { element(el) { el.setAttribute('data-lobby', ''); } })
        .on('title', { element(el) { el.setInnerContent('Potion Cooks'); } })
        .transform(page);
    }

    const room = path.match(/^\/room\/([A-Za-z0-9]{4,8})\/ws$/);
    if (room) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const name = room[1].toLowerCase() === 'here' ? await householdRoom(request) : 'code:' + room[1].toUpperCase();
      return env.ROOMS.getByName(name).fetch(request);
    }
    if (path.startsWith('/room/')) return new Response('No such room', { status: 404 });
    const byId = path.match(/^\/(watch|join)\/([0-9a-f]{64})\/ws$/);
    if (byId) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      let id; try { id = env.ROOMS.idFromString(byId[2]); } catch { return new Response('No such room', { status: 404 }); }
      return env.ROOMS.get(id).fetch(request);
    }

    if (path === '/play') return Response.redirect(new URL('/play/' + url.search, url), 308);

    if (path.startsWith('/play/')) {
      const inner = new URL(path.slice('/play'.length) + url.search, url);
      const res = await env.ASSETS.fetch(new Request(inner, request));
      // keep the asset layer's tidy-up redirects (e.g. /index.html -> /) inside /play
      const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
      if (to) { const dest = new URL(to, inner); if (dest.origin === url.origin) return Response.redirect(new URL('/play' + dest.pathname + dest.search, url), res.status); }
      return res;
    }

    // only paths with no file of their own reach the Worker, so this is an article address like /learn/glow
    const learn = path.match(/^\/learn\/([a-z0-9-]+)\/?$/);
    if (learn) return learnPage(request, env, url, learn[1]);

    return env.ASSETS.fetch(request);
  },
};

// The Learn guide's page for one article, titled for link previews; the script in it renders the article.
export async function learnPage(request, env, url, slug) {
  const page = PAGES.find(p => p.slug === slug);
  const shell = await env.ASSETS.fetch(new Request(new URL('/learn/', url), request));
  if (!shell.ok) return shell;
  const title = page ? `${page.title} · ${SITE.title}` : `Not found · ${SITE.title}`;
  const res = new HTMLRewriter().on('title', { element(el) { el.setInnerContent(title); } }).transform(shell);
  return page ? res : new Response(res.body, { status: 404, headers: res.headers });
}

// The room for everyone on one network: a hash of the public IP (IPv6: its /64, which a home network shares),
// so the address itself is never stored or used as a name.
export async function householdRoom(request) {
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const net = ip.includes(':') ? v6Net(ip) : ip;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('potion-cooks household ' + net));
  return 'home:' + [...new Uint8Array(hash).slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}

// an IPv6 address's /64 (its first four groups), the same however the address is written: '2001:db8::5' and
// '2001:db8:0:0:1::5' are one network, though cutting the text at its fourth ':' would make them two
export function v6Net(ip) {
  const [head, tail] = ip.toLowerCase().split('%')[0].split('::');
  const a = head ? head.split(':') : [], b = tail === undefined ? [] : tail ? tail.split(':') : [];
  if (b.at(-1)?.includes('.') || a.at(-1)?.includes('.')) (tail === undefined ? a : b).splice(-1, 1, '0', '0');   // ::ffff:1.2.3.4
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return all.slice(0, 4).map(g => (parseInt(g, 16) || 0).toString(16)).join(':');
}
