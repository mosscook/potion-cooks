// One online cafe: the same sim the game runs locally (src/sim), shared by up to MAX_PLAYERS players.
// No Cloudflare APIs here, so Node tests drive it with fake connections; worker/room.js wires it to
// WebSockets in a Durable Object.
//
// Messages are JSON text.
//   connecting      /room/CODE/ws?me=TOKEN            TOKEN (8-40 of A-Z a-z 0-9 _ -) is the page's own random id, kept
//                                                     for the tab's life (src/game/net.js); a connection with the TOKEN of
//                                                     a player still here takes that player over (see join)
//   client -> room  { t: 'cmd', n, c: [command, ...] } commands as in src/sim COMMANDS, without pid (the room adds it);
//                                                     n counts up with each message
//                   { t: 'start' }                    start a run (from the title or end card)
//                   { t: 'town' }                     go into town (from the end card; src/sim/town.js): everyone walks
//                                                     round Mushroom Hollow until all have boarded the cafe, which sets
//                                                     off on the next run (the sim's setOff event)
//                   { t: 'ping', n }                  -> { t: 'pong', n }; a client with a TOKEN pings every PING_MS, and
//                                                     one silent for SILENT_TICKS is dropped
//   room -> client  { t: 'hello', pid, max, hz, S }   your player id and the whole state, on joining
//                   { t: 's', S, ev, ack }            state + the events since the last one, `hz` times a second;
//                                                     ack[pid] = { n, tick }: the last message with movement (stick,
//                                                     avatar) from that player, and S.tick just before it applied,
//                                                     so a client can replay what the room hasn't seen (src/game/predict.js)
//                   { t: 'full', max }                the room already has MAX_PLAYERS players
//                   { t: 'link', id, key }            to players: the room's watch link (worker/room.js), for a grandparent
//                                                     on another network (potioncooks.com/play/?watch=ID.KEY)
//   watching        /room/CODE/ws?watch=1             a spectator (src/game/watch.js): no spirit, not counted in
//                   /watch/ID/ws?key=KEY              MAX_PLAYERS, its commands are ignored. It gets hello with pid null
//                                                     and watch: true, then every state message like a player; `w` in each
//                                                     state message counts the watchers (players see someone is watching).
//                                                     { t: 'full', watch: true } past MAX_WATCHERS.
//   watcher -> room { t: 'kite', on }                 fly a kite (Moss 2026-12-16: watchers play as a kite, by default) or
//                                                     land it. Flying, the watcher has a player of its own, id 'w1'...,
//                                                     marked watcher: true and held at the Kite station (sim/kite.js:
//                                                     nothing out there can touch it, and it touches nothing). The room
//                                                     answers with hello again (pid: its kite's id, or null once landed).
//                   { t: 'cmd', n, c }                from a kite: only WATCHER_COMMANDS count (drift, look, name)
//   room closes     4001 'replaced'                   the same TOKEN connected again (another tab copied it: make a new one)
//                   4002 'silent'                     nothing heard for SILENT_TICKS (the client reconnects and takes its
//                                                     player back if it is still here)
// Extra events the room adds to the sim's own: joined { pid, players }, left { pid, station, players }, roomStart, roomTown,
// watching { n } (a watcher came or went).
//
// The family's save (sim/progress.js) lives with the room: every run starts from it, and when the run changes it
// (a molt, a win, a loss) the room folds the run back in and hands the new save to onSave (worker/room.js stores it).
import { CONTENT } from '../src/content/index.js';
import { makeWorld, newGame, addPlayer, removePlayer, newKite, kiteAnchor, tick, TICK_HZ, COMMANDS, MOVE_COMMANDS, cleanSave, saveAfter, saveMoment, newProgress, applyStats } from '../src/sim/index.js';

export const MAX_PLAYERS = 5;                      // family on separate iPads (Moss, 2026-12-15)
export const SEND_EVERY = 3;                       // ticks per state message: 30 Hz sim, 10 updates a second
export const MAX_CMDS = 40;                        // commands taken from one message
export const PING_MS = 5000;                       // a client with a TOKEN says something at least this often
export const SILENT_TICKS = 30 * TICK_HZ;          // ...or is dropped after 30 s: a socket that died without closing
                                                   // (iPad asleep, Wi-Fi change) no longer leaves its spirit behind
export const MAX_WATCHERS = 8;                     // spectators (grandparents following along), on top of the players
export const WATCHER_COMMANDS = ['avatar', 'look', 'name'];   // what a watcher's kite may send
export const tokenOk = t => typeof t === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(t);
let sharedWorld = null;

export class RoomCore {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, world = (sharedWorld ??= makeWorld(CONTENT)), save = null, onSave = null } = {}) {
    this.world = world; this.seed = seed;
    this.save = cleanSave(save, world); this.onSave = onSave;
    this.S = newGame(world, { seed: this.seed++, phase: 'title', progress: this.save });
    this.conns = new Map();     // connection -> pid
    this.cmds = []; this.events = []; this.ticks = 0;
    this.acks = {}; this.moveSeq = new Map();   // pid -> n of a movement message waiting for the next tick
    this.tokens = new Map();    // connection -> TOKEN it connected with
    this.heard = new Map();     // connection with a TOKEN, or a watcher -> this.ticks when it last sent anything
    this.closed = new WeakSet();   // connections the room closed itself: they never join again
    this.watchers = new Set();  // spectators: they get the state, and nothing they send changes the game
    this.kites = new Map();     // watcher connection -> the id of the kite it flies ('w1'...)
  }
  get size() { return this.conns.size; }   // players only: the room ticks while someone plays
  has(conn) { return this.conns.has(conn) || this.watchers.has(conn); }
  // the save arrived from storage (after the room was made): the title card shows it, the next run starts from it
  useSave(raw) {
    this.save = cleanSave(raw, this.world);
    if (this.S.phase !== 'play') { this.S.prog = newProgress(this.world, this.save); applyStats(this.S, this.world); }
  }
  pidOf(conn) { return this.conns.get(conn) || null; }

  // a connection arrives: give it the lowest free player id, or tell it the room is full. A TOKEN already held by
  // a connection here means the same page came back on a new socket while the room still thought the old one was
  // open (before, the old spirit stayed behind at its station with the player's name): the new connection takes
  // over that player where it stands, and the old socket is closed.
  join(conn, token = null) {
    if (this.closed.has(conn) || this.conns.has(conn)) return this.conns.get(conn) || null;
    if (!tokenOk(token)) token = null;
    const old = token && [...this.tokens].find(([c, t]) => t === token && this.conns.has(c))?.[0];
    if (old) {
      const pid = this.conns.get(old);
      this.forget(old); this.close(old, 4001, 'replaced');
      this.conns.set(conn, pid); this.tokens.set(conn, token); this.heard.set(conn, this.ticks);
      this.moveSeq.delete(pid); delete this.acks[pid];   // a reloaded page counts its messages from 1 again
      send(conn, { t: 'hello', pid, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
      return pid;
    }
    if (this.conns.size >= MAX_PLAYERS) { send(conn, { t: 'full', max: MAX_PLAYERS }); return null; }
    const used = new Set(this.conns.values());
    let n = 1; while (used.has('p' + n)) n++;
    const pid = 'p' + n;
    this.conns.set(conn, pid);
    if (token) { this.tokens.set(conn, token); this.heard.set(conn, this.ticks); }
    addPlayer(this.S, this.world, pid);
    this.events.push({ type: 'joined', pid, players: this.conns.size });
    send(conn, { t: 'hello', pid, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
    return pid;
  }
  // a spectator arrives: it sees what the players see, but has no spirit and sends nothing that counts
  watch(conn) {
    if (this.closed.has(conn) || this.conns.has(conn)) return false;
    if (this.watchers.has(conn)) return true;
    if (this.watchers.size >= MAX_WATCHERS) { send(conn, { t: 'full', max: MAX_WATCHERS, watch: true }); return false; }
    this.watchers.add(conn); this.heard.set(conn, this.ticks);
    this.events.push({ type: 'watching', n: this.watchers.size });
    send(conn, { t: 'hello', pid: null, watch: true, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
    return true;
  }
  // a watcher may ping, fly or land a kite, and steer the kite it flies; anything else it sends is dropped
  watcherSays(conn, raw) {
    if (typeof raw !== 'string' || raw.length > 4096) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (m?.t === 'ping') send(conn, { t: 'pong', n: m.n });
    else if (m?.t === 'kite') { if (m.on) this.fly(conn); else this.land(conn, true); }
    else if (m?.t === 'cmd' && this.kites.has(conn)) {
      const pid = this.kites.get(conn), list = Array.isArray(m.c) ? m.c.slice(0, MAX_CMDS) : [m.c];
      let moved = false;
      for (const c of list) if (c && typeof c === 'object' && WATCHER_COMMANDS.includes(c.type)) { this.cmds.push({ ...c, pid }); moved ||= MOVE_COMMANDS.includes(c.type); }
      if (moved && Number.isSafeInteger(m.n)) this.moveSeq.set(pid, m.n);
    }
  }
  // a watcher's kite goes up (only during a run): a player of its own, up on the string from the cafe's back
  fly(conn) {
    if (this.kites.has(conn) || this.S.phase !== 'play') return;
    const used = new Set(this.kites.values());
    let n = 1; while (used.has('w' + n)) n++;
    const pid = 'w' + n; this.kites.set(conn, pid); this.raiseKite(pid);
    send(conn, { t: 'hello', pid, watch: true, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
  }
  raiseKite(pid, keep = null) {
    const p = addPlayer(this.S, this.world, pid), B = this.S.beetle, K = this.world.content.balance.kite;
    p.watcher = true; if (keep?.look) p.look = keep.look; if (keep?.name) p.name = keep.name;
    p.mode = 'kite'; p.av = newKite({ ...kiteAnchor(this.S, this.world), heading: B.h + Math.PI, vx: -Math.sin(B.h) * K.launch, vz: -Math.cos(B.h) * K.launch }); p.avIn = { x: 0, z: 0 };
  }
  // reeled in: back to just watching (tell = answer the watcher with hello pid null)
  land(conn, tell) {
    const pid = this.kites.get(conn); if (!pid) return;
    this.kites.delete(conn); removePlayer(this.S, pid); delete this.acks[pid]; this.moveSeq.delete(pid);
    if (tell) send(conn, { t: 'hello', pid: null, watch: true, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
  }
  forget(conn) { this.conns.delete(conn); this.tokens.delete(conn); this.heard.delete(conn); }
  close(conn, code, why) { this.closed.add(conn); try { conn.close?.(code, why); } catch { /* already closed */ } }
  leave(conn) {
    if (this.watchers.has(conn)) this.land(conn, false);
    if (this.watchers.delete(conn)) { this.heard.delete(conn); this.events.push({ type: 'watching', n: this.watchers.size }); return; }
    const pid = this.conns.get(conn); if (!pid) return;
    this.forget(conn);
    const station = this.S.players[pid]?.mode || null;
    removePlayer(this.S, pid);   // their station is simply left empty (Moss, 2026-12-15)
    delete this.acks[pid]; this.moveSeq.delete(pid);
    this.events.push({ type: 'left', pid, station, players: this.conns.size });
  }
  message(conn, raw) {
    if (this.watchers.has(conn)) { this.heard.set(conn, this.ticks); this.watcherSays(conn, raw); return; }
    const pid = this.conns.get(conn); if (!pid) return;
    if (this.heard.has(conn)) this.heard.set(conn, this.ticks);
    if (typeof raw !== 'string' || raw.length > 16384) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'cmd') {
      const list = Array.isArray(m.c) ? m.c.slice(0, MAX_CMDS) : [m.c];
      let moved = false;
      for (const c of list) if (c && typeof c === 'object' && Object.hasOwn(COMMANDS, c.type)) { this.cmds.push({ ...c, pid }); moved ||= MOVE_COMMANDS.includes(c.type); }
      if (moved && Number.isSafeInteger(m.n)) this.moveSeq.set(pid, m.n);
    } else if (m.t === 'start') { if (this.S.phase !== 'play' && this.S.phase !== 'town') this.start(); }
    else if (m.t === 'town') { if (this.S.phase === 'won' || this.S.phase === 'lost') this.start('town'); }
    else if (m.t === 'ping') send(conn, { t: 'pong', n: m.n });
  }
  // a new run for everyone in the room (phase 'town': a visit to the town between runs)
  start(phase = 'play') {
    const keep = Object.fromEntries(Object.values(this.S.players).map(p => [p.id, { look: p.look, name: p.name }]));
    this.S = newGame(this.world, { seed: this.seed++, phase, progress: this.save });
    for (const pid of this.conns.values()) { const p = addPlayer(this.S, this.world, pid), k = keep[pid]; if (k?.look) p.look = k.look; if (k?.name) p.name = k.name; }   // spirits keep their looks and names
    if (phase === 'play') for (const pid of this.kites.values()) this.raiseKite(pid, keep[pid]);   // watchers' kites go straight back up
    else for (const conn of [...this.kites.keys()]) { this.kites.delete(conn); send(conn, { t: 'hello', pid: null, watch: true, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S }); }   // no kites in town: just watch, up again next run
    this.cmds = []; this.acks = {}; this.moveSeq.clear(); this.events.push({ type: phase === 'town' ? 'roomTown' : 'roomStart' });
    this.broadcast();
  }
  // one 30 Hz tick; every SEND_EVERY ticks everyone gets the state
  step() {
    const before = this.S.tick;
    const ev = tick(this.S, this.world, this.cmds.splice(0));
    for (const [pid, n] of this.moveSeq) this.acks[pid] = { n, tick: before };
    this.moveSeq.clear();
    if (ev.length) {
      this.events.push(...ev);
      const why = saveMoment(ev);
      if (why) { this.save = saveAfter(this.save, this.S, why, this.world); try { this.onSave?.(this.save); } catch { /* storage hiccup: kept in memory */ } }
    }
    if (++this.ticks % SEND_EVERY === 0) this.broadcast();
    if (this.ticks % TICK_HZ === 0) for (const [conn, at] of this.heard) if (this.ticks - at > SILENT_TICKS) { this.leave(conn); this.close(conn, 4002, 'silent'); }
    if (ev.some(e => e.type === 'setOff')) this.start();   // everyone boarded the cafe in town: off on the next run
  }
  broadcast() {
    const msg = JSON.stringify({ t: 's', S: this.S, ev: this.events.splice(0), ack: this.acks, w: this.watchers.size });
    for (const conn of this.conns.keys()) send(conn, msg);
    for (const conn of this.watchers) send(conn, msg);
  }
}
function send(conn, m) { try { conn.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* closing */ } }
