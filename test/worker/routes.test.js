// The Worker's routes (worker/index.js), run in Node with a fake asset layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/index.js';

// stand-in for Cloudflare's HTMLRewriter: records the attributes set on <html>
globalThis.HTMLRewriter = class {
  on(sel, h) { this.sel = sel; this.h = h; return this; }
  transform(res) { const attrs = {}; this.h.element({ setAttribute: (k, v) => { attrs[k] = v; } }); res.attrs = attrs; return res; }
};

// mimics the asset layer: files served by path, /index.html and /diorama.html tidied up by redirect
const FILES = { '/': 'game page', '/diorama': 'diorama page', '/game/main.js': 'main', '/art/assets.js': 'assets' };
const TIDY = { '/index.html': '/', '/diorama.html': '/diorama' };
const env = { ASSETS: { fetch: async (req) => {
  const { pathname } = new URL(req.url ?? req);
  if (TIDY[pathname]) return new Response(null, { status: 307, headers: { location: TIDY[pathname] } });
  return pathname in FILES ? new Response(FILES[pathname]) : new Response('nope', { status: 404 });
} } };
const get = path => worker.fetch(new Request('https://potioncooks.com' + path), env);

test('/ is the diorama, marked as the landing page', async () => {
  const res = await get('/');
  assert.equal(await res.text(), 'diorama page');
  assert.deepEqual(res.attrs, { 'data-landing': '' });
});

test('/play redirects to /play/', async () => {
  const res = await get('/play?seed=3');
  assert.equal(res.status, 308);
  assert.equal(res.headers.get('location'), 'https://potioncooks.com/play/?seed=3');
});

test('/play/... serves the game and its modules', async () => {
  assert.equal(await (await get('/play/')).text(), 'game page');
  assert.equal(await (await get('/play/game/main.js')).text(), 'main');
  assert.equal(await (await get('/play/art/assets.js')).text(), 'assets');
});

test('tidy-up redirects stay inside /play', async () => {
  const res = await get('/play/index.html');
  assert.equal(res.headers.get('location'), 'https://potioncooks.com/play/');
});

test('other paths are plain files', async () => {
  assert.equal(await (await get('/diorama')).text(), 'diorama page');
  assert.equal((await get('/nothing-here')).status, 404);
});
