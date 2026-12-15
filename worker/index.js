// The potion-cooks Worker. Static files in src/ are served by Cloudflare's asset layer; this script only
// handles the paths listed in wrangler.jsonc `assets.run_worker_first`, plus any path with no matching file.
//
//   /            the diorama in landing mode (no panels, slow orbit)
//   /play/...    the game: /play/ is src/index.html, /play/game/main.js is src/game/main.js, and so on,
//                so the page's relative imports work unchanged
//   /play        redirects to /play/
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
