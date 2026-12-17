// Family invites end to end (Moss 2026-12-17: "someone joins the game but they're by themselves and not with the group").
// /play/ groups iPads by public address, which one home Wi-Fi doesn't always share (iCloud Private Relay, IPv4 vs IPv6).
// A player in the cafe sends an invite (/play/?join=ID.KEY); the iPad that opens it lands in that very cafe, and keeps
// it, so /play/ on that iPad goes back there from then on. A stale invite falls back to the cafe for this network.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { openBrowser, openUrl } from '../browser/harness.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const PORT = 8990 + Math.floor(Math.random() * 100);
let dev, browser;
before(async () => {
  dev = spawn(join(ROOT, 'node_modules/.bin/wrangler'), ['dev', '--port', String(PORT), '--ip', '127.0.0.1'], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  await new Promise((ok, fail) => {
    const t = setTimeout(() => fail(new Error('wrangler dev did not start:\n' + log)), 60000);
    const on = d => { log += d; if (/Ready on/.test(log)) { clearTimeout(t); ok(); } };
    dev.stdout.on('data', on); dev.stderr.on('data', on);
    dev.on('exit', c => fail(new Error(`wrangler dev exited (${c}):\n${log}`)));
  });
  browser = await openBrowser();
});
after(async () => { await browser?.close(); dev?.kill(); });
const g = (o, f, a) => o.page.evaluate(f, a);
const open = o => o.page.waitForFunction(() => window.__game?.online?.status === 'open' && !!window.__game.S.players[window.__game.pid], null, { timeout: 30000 });
const ROOM = 'FAM' + Math.floor(Math.random() * 90000 + 10000);
const base = `http://127.0.0.1:${PORT}/play/`;

test('an invite brings another iPad into this cafe, and that iPad keeps it', async () => {
  // A plays in a room of its own (so the count is exact); its invite buttons appear once the room says its key
  const A = await openUrl(browser, `${base}?room=${ROOM}`); await open(A);
  const B = await openUrl(browser, base);   // B starts out somewhere else: the cafe for this network
  try {
    await A.page.waitForFunction(() => !!__game.invite?.link && !document.getElementById('bInviteCard').hidden && !document.getElementById('bInvite').hidden, null, { timeout: 5000 });
    // the button hands the invite to the share sheet
    const url = await g(A, async () => { let got = null; navigator.share = async d => { got = d.url; }; document.getElementById('bInviteCard').click(); await new Promise(r => setTimeout(r, 50)); return got; });
    assert.match(url, /\/play\/\?join=[0-9a-f]{64}\.[A-Za-z0-9_-]{12,40}$/);
    // a room joined by code is not kept as the family cafe
    assert.equal(await g(A, () => localStorage.getItem('potion-cooks.family')), null);

    await open(B);
    assert.equal(await g(A, () => Object.values(__game.S.players).filter(p => !p.watcher).length), 1, 'B is not in A\'s cafe yet');
    await B.page.goto(url); await open(B);
    await A.page.waitForFunction(() => Object.values(__game.S.players).filter(p => !p.watcher).length === 2, null, { timeout: 8000 });
    const id = url.match(/join=([0-9a-f]{64})/)[1];
    assert.equal(await g(B, () => __game.online.family?.id), id);
    assert.equal(await g(B, () => localStorage.getItem('potion-cooks.family')?.split('.')[0]), id, 'B keeps the family cafe');
    assert.ok(!(await g(B, () => location.search)).includes('join='), 'the invite is taken out of the address');

    // B opens /play/ again: straight back into A's cafe (by the family it keeps), as the same spirit
    const pb = await g(B, () => __game.pid);
    await B.page.goto(base); await open(B);
    assert.equal(await g(B, () => __game.online.family?.id), id);
    assert.equal(await g(B, () => __game.pid), pb);
    await A.page.waitForFunction(() => Object.values(__game.S.players).filter(p => !p.watcher).length === 2, null, { timeout: 8000 });

    // a stale invite (the key is wrong) falls back to the cafe for this network, and is forgotten
    await g(B, id => localStorage.setItem('potion-cooks.family', id + '.notTheRightKey00'), id);
    await B.page.goto(base);
    await B.page.waitForFunction(() => __game.online?.status === 'open' && __game.online.family === null && !!__game.S.players[__game.pid], null, { timeout: 30000 });
    assert.equal(await g(B, () => localStorage.getItem('potion-cooks.family')), null);
    await A.page.waitForFunction(() => Object.values(__game.S.players).filter(p => !p.watcher).length === 1, null, { timeout: 40000 });
    assert.deepEqual([...A.errors, ...B.errors].filter(e => !/WebSocket/.test(e)), []);
  } finally { await A.close(); await B.close(); }
});

test('two iPads that meet in the cafe for this network both keep it', async () => {
  const A = await openUrl(browser, base), B = await openUrl(browser, base);
  try {
    await open(A); await open(B);
    for (const o of [A, B]) await o.page.waitForFunction(() => /^[0-9a-f]{64}\./.test(localStorage.getItem('potion-cooks.family') || ''), null, { timeout: 8000 });
    const [fa, fb] = [await g(A, () => localStorage.getItem('potion-cooks.family')), await g(B, () => localStorage.getItem('potion-cooks.family'))];
    assert.equal(fa, fb);
  } finally { await A.close(); await B.close(); }
});
