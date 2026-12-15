// The potion-cooks Worker. Static files in src/ are served by Cloudflare's asset layer; this script only
// handles the paths listed in wrangler.jsonc `assets.run_worker_first`, plus any path with no matching file.
//
//   /            the diorama in landing mode (no panels, slow orbit)
//   /play/...    the game: /play/ is src/index.html, /play/game/main.js is src/game/main.js, and so on,
//                so the page's relative imports work unchanged
//   /play        redirects to /play/
//   /room/here/ws a WebSocket into the cafe for the player's own network: every device behind the same
//                 public IP (one home Wi-Fi) lands in the same Room Durable Object (worker/room.js)
//   /room/CODE/ws a WebSocket into the room named CODE (for testing, or a family split across networks)
//   anything else is a plain file from src/ (e.g. /diorama, /viewer, /art/assets.js)

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/') {
      // the asset layer serves diorama.html at /diorama (auto-trailing-slash drops .html)
      const page = await env.ASSETS.fetch(new URL('/diorama', url), request);
      if (!page.ok) return page;
      return new HTMLRewriter()
        .on('html', { element(el) { el.setAttribute('data-landing', ''); } })
        .transform(page);
    }

    const room = path.match(/^\/room\/([A-Za-z0-9]{4,8})\/ws$/);
    if (room) {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
      const name = room[1].toLowerCase() === 'here' ? await householdRoom(request) : 'code:' + room[1].toUpperCase();
      return env.ROOMS.getByName(name).fetch(request);
    }
    if (path.startsWith('/room/')) return new Response('No such room', { status: 404 });

    if (path === '/play') return Response.redirect(new URL('/play/' + url.search, url), 308);

    if (path.startsWith('/play/')) {
      const inner = new URL(path.slice('/play'.length) + url.search, url);
      const res = await env.ASSETS.fetch(new Request(inner, request));
      // keep the asset layer's tidy-up redirects (e.g. /index.html -> /) inside /play
      const to = res.status >= 300 && res.status < 400 && res.headers.get('location');
      if (to) { const dest = new URL(to, inner); if (dest.origin === url.origin) return Response.redirect(new URL('/play' + dest.pathname + dest.search, url), res.status); }
      return res;
    }

    return env.ASSETS.fetch(request);
  },
};

// The room for everyone on one network: a hash of the public IP (IPv6: its /64, which a home network shares),
// so the address itself is never stored or used as a name.
export async function householdRoom(request) {
  const ip = request.headers.get('CF-Connecting-IP') || '127.0.0.1';
  const net = ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('potion-cooks household ' + net));
  return 'home:' + [...new Uint8Array(hash).slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
}
