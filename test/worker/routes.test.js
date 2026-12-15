// The Worker's routes (worker/index.js), run in Node with a fake asset layer.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../../worker/routes.js';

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

// online rooms: /room/here/ws is the cafe for the caller's network, /room/CODE/ws a named room
const roomsEnv = () => { const calls = []; return { calls, ...env, ROOMS: { getByName: name => ({ fetch: async () => { calls.push(name); return new Response('room ' + name); } }) } }; };
const ws = (path, ip) => new Request('https://potioncooks.com' + path, { headers: { Upgrade: 'websocket', ...(ip ? { 'CF-Connecting-IP': ip } : {}) } });

test('a room needs a WebSocket upgrade', async () => {
  assert.equal((await worker.fetch(new Request('https://potioncooks.com/room/here/ws'), roomsEnv())).status, 426);
});

test('devices on one network share a cafe, other networks get their own', async () => {
  const e = roomsEnv();
  await worker.fetch(ws('/room/here/ws', '203.0.113.7'), e);
  await worker.fetch(ws('/room/here/ws', '203.0.113.7'), e);
  await worker.fetch(ws('/room/here/ws', '198.51.100.2'), e);
  await worker.fetch(ws('/room/here/ws', '2001:db8:1:2::a'), e);
  await worker.fetch(ws('/room/here/ws', '2001:db8:1:2:ffff::b'), e);   // same home network (/64), another device
  const [a, b, c, d, f] = e.calls;
  assert.equal(a, b); assert.notEqual(a, c); assert.equal(d, f); assert.notEqual(a, d);
  assert.ok(e.calls.every(n => n.startsWith('home:') && !n.includes('203.0') && !n.includes('2001')), 'the address is not in the name');
});

test('named rooms ignore case; bad room paths are 404', async () => {
  const e = roomsEnv();
  await worker.fetch(ws('/room/abcd/ws'), e); await worker.fetch(ws('/room/ABCD/ws'), e);
  assert.deepEqual(e.calls, ['code:ABCD', 'code:ABCD']);
  assert.equal((await worker.fetch(ws('/room/a/ws'), e)).status, 404);
  assert.equal((await worker.fetch(ws('/room/../ws'), e)).status, 404);
});
