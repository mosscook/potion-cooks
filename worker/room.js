// The Room Durable Object: one per room code (potioncooks.com/play/?room=CODE). It holds the players'
// WebSockets and runs RoomCore at 30 Hz while anyone is connected; when the last player leaves it stops
// ticking, and Cloudflare can unload it. The game is kept while it stays loaded, so a player who drops
// and reconnects quickly comes back to the same run. The family's save (sim/progress.js) is kept in the object's
// storage under 'save': read before the first player joins, written whenever a run changes it.
// Each socket carries the page's TOKEN (?me= on the WebSocket URL) as its attachment, so a page that reconnects takes
// its own spirit back instead of leaving a copy behind, and one that dropped mid-run can return to its spot or the
// ship (worker/room-core.js join and comeBack).
import { DurableObject } from 'cloudflare:workers';
import { RoomCore, tokenOk } from './room-core.js';
import { TICK } from '../src/sim/index.js';

const TICK_MS = TICK * 1000;

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.core = new RoomCore({ onSave: save => { this.ctx.storage.put('save', save).catch(() => {}); } });
    ctx.blockConcurrencyWhile(async () => { try { this.core.useSave(await ctx.storage.get('save')); } catch { /* a fresh save */ } });
    this.timer = null; this.last = 0; this.acc = 0;
    // sockets that outlived an unload rejoin as new players
    for (const ws of ctx.getWebSockets()) this.core.join(ws, tokenOf(ws));
    this.run();
  }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const q = new URL(request.url).searchParams, token = q.get('me');
    if (tokenOk(token)) server.serializeAttachment({ token });
    if (!this.core.join(server, tokenOk(token) ? token : null, { fresh: q.get('new') === '1' }) && !this.core.closed.has(server)) server.close(4000, 'room full');
    this.run();
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, message) {
    if (!this.core.pidOf(ws) && !this.core.join(ws, tokenOf(ws))) return;   // closed by the room, or full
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

function tokenOf(ws) { try { return ws.deserializeAttachment()?.token ?? null; } catch { return null; } }
