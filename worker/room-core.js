// One online cafe: the same sim the game runs locally (src/sim), shared by up to MAX_PLAYERS players.
// No Cloudflare APIs here, so Node tests drive it with fake connections; worker/room.js wires it to
// WebSockets in a Durable Object.
//
// Messages are JSON text.
//   client -> room  { t: 'cmd', n, c: [command, ...] } commands as in src/sim COMMANDS, without pid (the room adds it);
//                                                     n counts up with each message
//                   { t: 'start' }                    start a run (from the title or end card)
//                   { t: 'ping', n }                  -> { t: 'pong', n }
//   room -> client  { t: 'hello', pid, max, hz, S }   your player id and the whole state, on joining
//                   { t: 's', S, ev, ack }            state + the events since the last one, `hz` times a second;
//                                                     ack[pid] = { n, tick }: the last message with movement (stick,
//                                                     avatar) from that player, and S.tick just before it applied,
//                                                     so a client can replay what the room hasn't seen (src/game/predict.js)
//                   { t: 'full', max }                the room already has MAX_PLAYERS players
// Extra events the room adds to the sim's own: joined { pid, players }, left { pid, station, players }, roomStart.
//
// The family's save (sim/progress.js) lives with the room: every run starts from it, and when the run changes it
// (a molt, a win, a loss) the room folds the run back in and hands the new save to onSave (worker/room.js stores it).
import { CONTENT } from '../src/content/index.js';
import { makeWorld, newGame, addPlayer, removePlayer, tick, TICK_HZ, COMMANDS, MOVE_COMMANDS, cleanSave, saveAfter, saveMoment, newProgress, applyStats } from '../src/sim/index.js';

export const MAX_PLAYERS = 5;                      // family on separate iPads (Moss, 2026-12-15)
export const SEND_EVERY = 3;                       // ticks per state message: 30 Hz sim, 10 updates a second
export const MAX_CMDS = 40;                        // commands taken from one message
let sharedWorld = null;

export class RoomCore {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, world = (sharedWorld ??= makeWorld(CONTENT)), save = null, onSave = null } = {}) {
    this.world = world; this.seed = seed;
    this.save = cleanSave(save, world); this.onSave = onSave;
    this.S = newGame(world, { seed: this.seed++, phase: 'title', progress: this.save });
    this.conns = new Map();     // connection -> pid
    this.cmds = []; this.events = []; this.ticks = 0;
    this.acks = {}; this.moveSeq = new Map();   // pid -> n of a movement message waiting for the next tick
  }
  get size() { return this.conns.size; }
  // the save arrived from storage (after the room was made): the title card shows it, the next run starts from it
  useSave(raw) {
    this.save = cleanSave(raw, this.world);
    if (this.S.phase !== 'play') { this.S.prog = newProgress(this.world, this.save); applyStats(this.S, this.world); }
  }
  pidOf(conn) { return this.conns.get(conn) || null; }

  // a connection arrives: give it the lowest free player id, or tell it the room is full
  join(conn) {
    if (this.conns.size >= MAX_PLAYERS) { send(conn, { t: 'full', max: MAX_PLAYERS }); return null; }
    const used = new Set(this.conns.values());
    let n = 1; while (used.has('p' + n)) n++;
    const pid = 'p' + n;
    this.conns.set(conn, pid);
    addPlayer(this.S, this.world, pid);
    this.events.push({ type: 'joined', pid, players: this.conns.size });
    send(conn, { t: 'hello', pid, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S });
    return pid;
  }
  leave(conn) {
    const pid = this.conns.get(conn); if (!pid) return;
    this.conns.delete(conn);
    const station = this.S.players[pid]?.mode || null;
    removePlayer(this.S, pid);   // their station is simply left empty (Moss, 2026-12-15)
    delete this.acks[pid]; this.moveSeq.delete(pid);
    this.events.push({ type: 'left', pid, station, players: this.conns.size });
  }
  message(conn, raw) {
    const pid = this.conns.get(conn); if (!pid || typeof raw !== 'string' || raw.length > 16384) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (m.t === 'cmd') {
      const list = Array.isArray(m.c) ? m.c.slice(0, MAX_CMDS) : [m.c];
      let moved = false;
      for (const c of list) if (c && typeof c === 'object' && Object.hasOwn(COMMANDS, c.type)) { this.cmds.push({ ...c, pid }); moved ||= MOVE_COMMANDS.includes(c.type); }
      if (moved && Number.isSafeInteger(m.n)) this.moveSeq.set(pid, m.n);
    } else if (m.t === 'start') { if (this.S.phase !== 'play') this.start(); }
    else if (m.t === 'ping') send(conn, { t: 'pong', n: m.n });
  }
  // a new run for everyone in the room
  start() {
    const keep = Object.fromEntries(Object.values(this.S.players).map(p => [p.id, { look: p.look, name: p.name }]));
    this.S = newGame(this.world, { seed: this.seed++, phase: 'play', progress: this.save });
    for (const pid of this.conns.values()) { const p = addPlayer(this.S, this.world, pid), k = keep[pid]; if (k?.look) p.look = k.look; if (k?.name) p.name = k.name; }   // spirits keep their looks and names
    this.cmds = []; this.acks = {}; this.moveSeq.clear(); this.events.push({ type: 'roomStart' });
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
  }
  broadcast() {
    const msg = JSON.stringify({ t: 's', S: this.S, ev: this.events.splice(0), ack: this.acks });
    for (const conn of this.conns.keys()) send(conn, msg);
  }
}
function send(conn, m) { try { conn.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* closing */ } }
