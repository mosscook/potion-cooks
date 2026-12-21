// The Room Durable Object: one per room code (potioncooks.com/play/?room=CODE). It holds the players'
// WebSockets and runs RoomCore at 30 Hz while anyone is connected; when the last player leaves it stops
// ticking, and Cloudflare can unload it. The family's save (sim/progress.js) is kept in the object's storage under
// 'save': read before the first player joins, written whenever a run changes it. The run on the road is kept beside it
// under 'run' (room-core.js snapshot), a copy every few seconds, because Cloudflare restarts this object whenever the
// game is updated: the new one plays on from the copy, and the pages reconnect to it by themselves.
// Each socket carries the page's TOKEN (?me= on the WebSocket URL) as its attachment, so a page that reconnects takes
// its own spirit back instead of leaving a copy behind, and one that dropped mid-run can return to its spot or the
// ship (worker/room-core.js join and comeBack).
// Watchers (spectators, src/game/watch.js) come in with ?watch=1 on the room's own address, or from another network
// through the room's watch link: /watch/ID/ws?key=KEY, where ID is this object's id and KEY a random key kept in its
// storage under 'watchKey' (a link with the wrong key is closed 4004). Players are told the link on joining.
// Players can come in by id too: /join/ID/ws?key=JOIN&me=TOKEN, with JOIN a second key kept under 'joinKey', from a family
// invite (/play/?join=ID.JOIN) or the family cafe a device remembers (src/game/net.js). That keeps an iPad with the family
// when its public address differs from theirs (iCloud Private Relay, IPv4 vs IPv6) and /room/here would put it alone.
// A wrong key closes 4004 too. Players hear JOIN with the watch link ({ t: 'link', id, key, join }).
import { DurableObject } from 'cloudflare:workers';
import { RoomCore, tokenOk } from './room-core.js';
import { TICK } from '../src/sim/index.js';

const TICK_MS = TICK * 1000;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.core = new RoomCore({
      // (both in one write; a delete right after a put goes in with it, as nothing is awaited in between)
      onSave: (save, run) => { if (run) this.ctx.storage.put({ save, run }).catch(() => {}); else { this.ctx.storage.put('save', save).catch(() => {}); this.ctx.storage.delete('run').catch(() => {}); } },
      onRun: run => { (run ? this.ctx.storage.put('run', run) : this.ctx.storage.delete('run')).catch(() => {}); },
    });
    this.watchKey = null; this.joinKey = null;
    ctx.blockConcurrencyWhile(async () => {
      try { this.core.useSave(await ctx.storage.get('save')); } catch { /* a fresh save */ }
      try { const run = await ctx.storage.get('run'); if (run && !this.core.resume(run)) await ctx.storage.delete('run'); } catch { /* no run to go back to */ }
      for (const k of ['watchKey', 'joinKey']) {
        try { this[k] = await ctx.storage.get(k); } catch { /* made below */ }
        if (!watchKeyOk(this[k])) { this[k] = newWatchKey(); ctx.storage.put(k, this[k]).catch(() => {}); }
      }
      // sockets that outlived an unload rejoin (as watchers, or as players: by their TOKEN, back in the run)
      for (const ws of ctx.getWebSockets()) this.admit(ws);
      this.run();
    });
    this.timer = null; this.last = 0; this.acc = 0;
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const url = new URL(request.url), token = url.searchParams.get('me');
    const viaLink = url.pathname.startsWith('/watch/'), viaJoin = url.pathname.startsWith('/join/');
    const watch = viaLink || url.searchParams.get('watch') === '1';
    if ((viaLink || viaJoin) && url.searchParams.get('key') !== (viaJoin ? this.joinKey : this.watchKey)) { server.serializeAttachment({ bad: true }); server.close(4004, 'bad link'); return new Response(null, { status: 101, webSocket: client }); }
    if (watch) server.serializeAttachment({ watch: true });
    else if (tokenOk(token)) server.serializeAttachment({ token });
    // new=1: a new tab borrowing the device's last token (only reclaims a dropped player; room-core.js join)
    if (!this.admit(server, url.searchParams.get('new') === '1') && !this.core.closed.has(server)) server.close(4000, 'room full');
    this.run();
    return new Response(null, { status: 101, webSocket: client });
  }
  // a socket in: as a watcher, or as a player (who hears the room's watch link and family invite)
  admit(ws, fresh = false) {
    const a = attachment(ws);
    if (a.bad) return false;
    if (a.watch) return this.core.watch(ws);
    const pid = this.core.join(ws, tokenOk(a.token) ? a.token : null, { fresh });
    if (pid) try { ws.send(JSON.stringify({ t: 'link', id: this.ctx.id.toString(), key: this.watchKey, join: this.joinKey })); } catch { /* closing */ }
    return pid;
  }
  webSocketMessage(ws, message) {
    if (!this.core.has(ws) && !this.admit(ws)) return;   // closed by the room, or full
    this.core.message(ws, typeof message === 'string' ? message : '');
  }
  webSocketClose(ws) { this.drop(ws); }
  webSocketError(ws) { this.drop(ws); }
  drop(ws) { this.core.leave(ws); try { ws.close(); } catch {} this.run(); }

  // tick while anyone is here; catch up after a late timer, but never more than 5 ticks at once
  run() {
    if (this.core.size && !this.timer) {
      this.last = Date.now(); this.acc = 0;
      this.timer = setInterval(() => {
        const now = Date.now(); this.acc += now - this.last; this.last = now;
        let n = 0; while (this.acc >= TICK_MS && n < 5) { this.core.step(); this.acc -= TICK_MS; n++; }
        if (n === 5) this.acc = 0;
        if (!this.core.size) this.run();   // the room dropped its last silent socket itself
      }, TICK_MS);
    } else if (!this.core.size && this.timer) { clearInterval(this.timer); this.timer = null; this.core.broadcast(); }
  }
}

function attachment(ws) { try { return ws.deserializeAttachment() || {}; } catch { return {}; } }
const watchKeyOk = k => typeof k === 'string' && /^[A-Za-z0-9_-]{12,40}$/.test(k);
const newWatchKey = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
