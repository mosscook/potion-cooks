// One online cafe: the same sim the game runs locally (src/sim), shared by up to MAX_PLAYERS players.
// No Cloudflare APIs here, so Node tests drive it with fake connections; worker/room.js wires it to
// WebSockets in a Durable Object.
//
// Messages are JSON text.
//   connecting      /room/CODE/ws?me=TOKEN[&new=1]    TOKEN (8-40 of A-Z a-z 0-9 _ -) is the page's own random id, kept
//                                                     for the tab's life and on the device (src/game/net.js). A connection
//                                                     with the TOKEN of a player still here takes that player over; one
//                                                     whose player dropped earlier in this run gets its spirit back (see
//                                                     join). new=1: a new tab reusing the device's last TOKEN, which only
//                                                     reclaims a dropped player, never a live one (4003 'in use')
//   client -> room  { t: 'cmd', n, c: [command, ...] } commands as in src/sim COMMANDS, without pid (the room adds it);
//                                                     n counts up with each message
//                   { t: 'start' }                    start a run (from the title or end card)
//                   { t: 'lobby' }                    open the practice lobby (potioncooks.com/, src/sim/lobby.js) when no
//                                                     run or town visit is on; the run starts when everyone stands on its
//                                                     start pad (the sim's lobbyGo event)
//                   { t: 'town' }                     go into town (from the end card; src/sim/town.js): everyone walks
//                                                     round the town the cafe is parked in until all have boarded the
//                                                     cafe, which sets off down the road picked at the signpost (the
//                                                     sim's setOff event; src/sim/travel.js). The first town is the
//                                                     practice lobby. Every message that starts something picks the
//                                                     road's world (src/content/roads.js) by src/sim/travel.js whereNext
//                   { t: 'goto', place | road }       a tester's jump (?dev): park the cafe in town `place` and go there,
//                                                     or start a run on road `road` (content/roads.js)
//                   { t: 'back', spot }               answer to hello's `back`: true = back where you were, false = on the ship
//                   { t: 'ping', n }                  -> { t: 'pong', n }; a client with a TOKEN pings every PING_MS, and
//                                                     one silent for SILENT_TICKS is dropped
//   room -> client  { t: 'hello', pid, max, hz, S, back? } your player id and the whole state, on joining. back = { mode, kind }:
//                                                     you were at station `mode` (or outside as avatar `kind`) when you
//                                                     dropped; you wait on the ship until you answer with 'back'
//                   { t: 's', S, ev, ack }            state + the events since the last one, `hz` times a second;
//                                                     ack[pid] = { n, tick }: the last message with movement (stick,
//                                                     avatar) from that player, and S.tick just before it applied,
//                                                     so a client can replay what the room hasn't seen (src/game/predict.js)
//                   { t: 'full', max }                the room already has MAX_PLAYERS players
//                   { t: 'link', id, key, join }      to players: the room's watch link (worker/room.js), for a grandparent
//                                                     on another network (potioncooks.com/play/?watch=ID.KEY), and its
//                                                     family invite (potioncooks.com/play/?join=ID.JOIN), which joins as a
//                                                     player through /join/ID/ws?key=JOIN&me=TOKEN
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
//                   4003 'in use'                     new=1 with the TOKEN of a player who is here (make a new one)
//                   4002 'silent'                     nothing heard for SILENT_TICKS (the client reconnects and takes its
//                                                     player back if it is still here)
// Extra events the room adds to the sim's own: joined { pid, players, again? }, left { pid, station, players }, roomStart { lobby? }, roomTown,
// entered { pid, station, again: true } (back at the spot it dropped from), sentHome { pid } (back on the ship),
// watching { n } (a watcher came or went).
//
// The family's save (sim/progress.js) lives with the room: every run starts from it, and when the run changes it
// (a molt, a win, a loss) the room folds the run back in and hands the new save to onSave (worker/room.js stores it).
//
// The run itself outlives the room too: Cloudflare restarts a room when the game is updated (and now and then on its
// own), with no warning. So a run on the road is copied out (snapshot) every RUN_SAVE_TICKS, and a new room picks it up
// (resume) if the copy is under RUN_KEEP_MS old. onRun(run) hands the copy over to be stored, null when there is nothing
// to come back to (the run ended, the lobby, a town visit). A new save comes with its run, onSave(save, run), to be
// stored in one write: a save with a run's pebbles in it must never sit beside a copy of that run from before they were
// banked.
import { CONTENT } from '../src/content/index.js';
import { contentFor } from '../src/content/places.js';
import { isRoad } from '../src/content/roads.js';
import { STATE_VERSION, makeWorld, newGame, addPlayer, removePlayer, sendHome, stationOf, workerAt, newKite, kiteAnchor, tick, TICK_HZ, COMMANDS, MOVE_COMMANDS, cleanSave, saveAfter, saveMoment, newProgress, applyStats, makeLobby, whereNext, ownsPet } from '../src/sim/index.js';

export const MAX_PLAYERS = 8;                      // family on separate iPads: 5 at first, 8 from 2026-12-16 (the state
                                                   // is the same size for everyone; the iPad's drawing is the limit)
export const SEND_EVERY = 3;                       // ticks per state message: 30 Hz sim, 10 updates a second
export const MAX_CMDS = 40;                        // commands taken from one message
export const PING_MS = 5000;                       // a client with a TOKEN says something at least this often
export const SILENT_TICKS = 30 * TICK_HZ;          // ...or is dropped after 30 s: a socket that died without closing
                                                   // (iPad asleep, Wi-Fi change) no longer leaves its spirit behind
export const AWAY_TICKS = 10 * 60 * TICK_HZ;       // a dropped player's spot is kept for 10 minutes of play, so they can
                                                   // come back to it or to the ship
export const RUN_SAVE_TICKS = 5 * TICK_HZ;         // the run is copied out this often: at most this much is played again
export const RUN_KEEP_MS = 30 * 60 * 1000;         // a copy older than this is a run the family has walked away from
export const MAX_WATCHERS = 8;                     // spectators (grandparents following along), on top of the players
export const WATCHER_COMMANDS = ['avatar', 'look', 'name'];   // what a watcher's kite may send
const RUN_VERSION = 1;                             // the shape of snapshot()
export const tokenOk = t => typeof t === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(t);
// a player's `who` (src/sim/purses.js: whose purse is whose, from run to run): a hash of its device's TOKEN, so the
// state every player gets never carries anyone's TOKEN (which would let one page take over another's spirit)
export function whoFromToken(t) {
  if (!tokenOk(t)) return null;
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;   // cyrb53
  for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 't' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
let sharedWorld = null;
// a world per road (content/roads.js), made once and shared by every room (the first road's is the default world)
const worlds = new Map();
export function worldFor(key) { let w = worlds.get(key); if (!w) { w = makeWorld(contentFor(key)); worlds.set(key, w); } return w; }

export class RoomCore {
  constructor({ seed = (Math.random() * 2 ** 31) | 0, world = (sharedWorld ??= makeWorld(CONTENT)), save = null, onSave = null, onRun = null, now = Date.now } = {}) {
    this.world = world; this.seed = seed;
    this.save = cleanSave(save, world); this.onSave = onSave; this.onRun = onRun; this.now = now;
    this.resumed = false;       // this run came from a copy (resume): if it can't be played on, the room starts afresh
    this.S = newGame(world, { seed: this.seed++, phase: 'title', progress: this.save });
    this.conns = new Map();     // connection -> pid
    this.cmds = []; this.events = []; this.ticks = 0;
    this.acks = {}; this.moveSeq = new Map();   // pid -> n of a movement message waiting for the next tick
    this.tokens = new Map();    // connection -> TOKEN it connected with
    this.heard = new Map();     // connection with a TOKEN, or a watcher -> this.ticks when it last sent anything
    this.closed = new WeakSet();   // connections the room closed itself: they never join again
    this.away = new Map();      // TOKEN -> { pid, p, at, run }: a player who dropped mid-run, as they were
    this.offers = new Map();    // pid -> { p } (came back after a drop) | { live: true } (took over its own spirit)
    this.run = 0;               // counts runs: a spot from an earlier run is no use
    this.watchers = new Set();  // spectators: they get the state, and nothing they send changes the game
    this.kites = new Map();     // watcher connection -> the id of the kite it flies ('w1'...)
  }
  get size() { return this.conns.size; }   // players only: the room ticks while someone plays
  has(conn) { return this.conns.has(conn) || this.watchers.has(conn); }
  // the save arrived from storage (after the room was made): the title card shows it, the next run starts from it
  useSave(raw) {
    this.save = cleanSave(raw, this.world);
    if (this.S.phase !== 'play' || this.S.lobby) { this.S.prog = newProgress(this.world, this.save); applyStats(this.S, this.world); }   // (the lobby practises with the family's own cafe)
  }
  // the run as it stands, to play on from in another room (plain data, a copy); null when no run is on the road
  snapshot() {
    if (this.S.phase !== 'play' || this.S.lobby) return null;
    return structuredClone({ v: RUN_VERSION, at: this.now(), S: this.S, ticks: this.ticks,
      tokens: Object.fromEntries([...this.tokens].filter(([c]) => this.conns.has(c)).map(([c, t]) => [this.conns.get(c), t])),
      away: [...this.away].filter(([, r]) => r.run === this.run).map(([token, r]) => ({ token, pid: r.pid, p: r.p, at: r.at })) });
  }
  storeSave() { try { this.onSave?.(this.save, this.snapshot()); } catch { /* storage hiccup: kept in memory */ } }
  storeRun() { try { this.onRun?.(this.snapshot()); } catch { /* the same */ } }
  // play on from a copy of a run (the room is new, nobody is in it yet; call useSave first). Everyone who was playing has
  // dropped, as far as this room knows, so each page that reconnects gets its spirit back by its TOKEN (join) and picks
  // its spot or the ship. False, and the room as it was: no copy, an old one, or one this version of the game can't play.
  resume(run) {
    if (!run || typeof run !== 'object' || this.conns.size) return false;
    const age = this.now() - run.at, S = run.S, was = { world: this.world, S: this.S };
    if (run.v !== RUN_VERSION || !(age < RUN_KEEP_MS) || S?.v !== STATE_VERSION || S.phase !== 'play' || S.lobby || !isRoad(S.route)) return false;
    try {
      const world = this.worldFor(S.route), fresh = newGame(world, { progress: this.save }), next = structuredClone(S);
      // the update may have brought a feature (it starts now) or changed what one keeps (then the copy is no use)
      for (const [id, v] of Object.entries(fresh.fv)) { if (next.fv[id] === undefined) { next[id] = fresh[id]; next.fv[id] = v; } else if (next.fv[id] !== v) return false; }
      const trial = structuredClone(next); for (let i = 0; i < TICK_HZ; i++) tick(trial, world, []);   // does it play at all?
      this.world = world; this.S = next; this.ticks = run.ticks;
      const away = new Map((run.away || []).map(r => [r.token, { pid: r.pid, p: r.p, at: r.at, run: this.run }]));
      for (const [pid, p] of Object.entries(next.players)) {
        const token = run.tokens?.[pid];
        if (tokenOk(token) && !p.watcher) away.set(token, { pid, p: structuredClone(p), at: run.ticks, run: this.run });
        removePlayer(next, pid);   // (a watcher's kite too: it goes up again when the watcher is back)
      }
      this.away = away; this.resumed = true;
      return true;
    } catch { Object.assign(this, was); return false; }
  }
  pidOf(conn) { return this.conns.get(conn) || null; }

  // a connection arrives: give it the lowest free player id, or tell it the room is full. A TOKEN already held by
  // a connection here means the same page came back on a new socket while the room still thought the old one was
  // open (before, the old spirit stayed behind at its station with the player's name): the new connection takes
  // over that player where it stands, and the old socket is closed.
  join(conn, token = null, { fresh = false } = {}) {
    if (this.closed.has(conn) || this.conns.has(conn)) return this.conns.get(conn) || null;
    if (!tokenOk(token)) token = null;
    const old = token && [...this.tokens].find(([c, t]) => t === token && this.conns.has(c))?.[0];
    if (old && fresh) { this.close(conn, 4003, 'in use'); return null; }   // a second tab on this device: not this spirit
    if (old) {
      const pid = this.conns.get(old);
      this.forget(old); this.close(old, 4001, 'replaced');
      this.conns.set(conn, pid); this.tokens.set(conn, token); this.heard.set(conn, this.ticks);
      this.moveSeq.delete(pid); delete this.acks[pid];   // a reloaded page counts its messages from 1 again
      const p = this.S.players[pid];
      if (this.S.phase === 'play' && p && p.mode !== 'deck') this.offers.set(pid, { live: true }); else this.offers.delete(pid);
      this.hello(conn, pid);
      return pid;
    }
    if (this.conns.size >= MAX_PLAYERS) { send(conn, { t: 'full', max: MAX_PLAYERS }); return null; }
    const used = new Set(this.conns.values());
    // came back after a drop, earlier in this run: the same player id, and the spot it left (see back)
    const rec = token && this.away.get(token);
    if (rec) this.away.delete(token);
    const again = rec && rec.run === this.run && this.S.phase === 'play' && this.ticks - rec.at <= AWAY_TICKS && !used.has(rec.pid) && !this.S.players[rec.pid];
    let pid;
    if (again) pid = rec.pid; else { let n = 1; while (used.has('p' + n)) n++; pid = 'p' + n; }
    this.conns.set(conn, pid);
    if (token) { this.tokens.set(conn, token); this.heard.set(conn, this.ticks); }
    const p = addPlayer(this.S, this.world, pid);
    this.setWho(p, token);
    if (again) {
      for (const k of ['look', 'name', 'avKind', 'ammo', 'pet']) if (rec.p[k] !== undefined) p[k] = rec.p[k];
      if (rec.p.mode === 'deck') { p.ax = rec.p.ax; p.az = rec.p.az; } else this.offers.set(pid, { p: rec.p });
    }
    this.events.push({ type: 'joined', pid, players: this.conns.size, ...(again ? { again: true } : {}) });
    this.hello(conn, pid);
    return pid;
  }
  hello(conn, pid) {
    const o = this.offers.get(pid), p = o?.p || this.S.players[pid];
    const back = o ? { mode: p.mode, kind: p.av?.kind || p.avKind || null } : undefined;
    send(conn, { t: 'hello', pid, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S, ...(back ? { back } : {}) });
  }
  // the answer to hello's `back`: spot = back where you were (at your station if it's still free, outside as your
  // avatar where it stood), or on the ship (from outside, as if in through the hatch)
  comeBack(pid, spot) {
    const o = this.offers.get(pid), p = this.S.players[pid]; this.offers.delete(pid);
    if (!o || !p || this.S.phase !== 'play') return;
    if (!o.live && p.mode !== 'deck') return;   // already off to a station of their own: that's their answer
    const ev = [];
    if (o.live) { if (!spot) { sendHome(this.S, this.world, pid, ev); ev.push({ type: 'sentHome', pid }); } }
    else if (spot || o.p.mode === 'exit') {
      const was = o.p, st = stationOf(this.world, was.mode), by = workerAt(this.S, was.mode), taken = st && !st.multi && by && by.id !== pid;
      const q = this.S.players[pid] = structuredClone(was);
      q.look = p.look; q.name = p.name; q.stick = { x: 0, y: 0 };
      if (q.av) { q.avIn = { x: 0, z: 0, jump: false }; q.avTaps = []; }
      if (taken) { q.mode = 'deck'; delete q.av; delete q.avIn; delete q.avTaps; }   // someone took the station meanwhile: stand by it
      if (!spot) { sendHome(this.S, this.world, pid, ev); ev.push({ type: 'sentHome', pid }); }   // from outside to the ship: the pack goes in, as at the hatch
      else if (q.mode !== 'deck') ev.push({ type: 'entered', pid, station: q.mode, again: true });
    }
    this.events.push(...ev);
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
  setWho(p, token) { const w = whoFromToken(token); if (w) p.who = w; else delete p.who; }   // (src/sim/purses.js)
  forget(conn) { this.conns.delete(conn); this.tokens.delete(conn); this.heard.delete(conn); }
  close(conn, code, why) { this.closed.add(conn); try { conn.close?.(code, why); } catch { /* already closed */ } }
  leave(conn) {
    if (this.watchers.has(conn)) this.land(conn, false);
    if (this.watchers.delete(conn)) { this.heard.delete(conn); this.events.push({ type: 'watching', n: this.watchers.size }); return; }
    const pid = this.conns.get(conn); if (!pid) return;
    const token = this.tokens.get(conn), p = this.S.players[pid];
    if (token && p && this.S.phase === 'play') {   // kept so the same page or device can come back to it (see join)
      this.away.set(token, { pid, p: structuredClone(p), at: this.ticks, run: this.run });
      for (const [t, r] of this.away) if (this.away.size > 2 * MAX_PLAYERS || this.ticks - r.at > AWAY_TICKS) this.away.delete(t);
    }
    this.forget(conn); this.offers.delete(pid);
    const station = this.S.players[pid]?.mode || null;
    removePlayer(this.S, pid);   // their station is simply left empty (Moss, 2026-12-15)
    delete this.acks[pid]; this.moveSeq.delete(pid);
    this.events.push({ type: 'left', pid, station, players: this.conns.size });
    if (!this.conns.size) this.storeRun();   // the last one out: the room may be unloaded any time now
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
    } else if (m.t === 'back') this.comeBack(pid, m.spot === true);
    else if (m.t === 'start') { if (this.S.phase !== 'play' && this.S.phase !== 'town') this.go('start'); }
    else if (m.t === 'town') { if (this.S.phase === 'won' || this.S.phase === 'lost') this.go('town'); }
    else if (m.t === 'lobby') { if (this.S.phase !== 'play' && this.S.phase !== 'town') this.go('open'); }
    else if (m.t === 'goto') this.goto(m);
    else if (m.t === 'ping') send(conn, { t: 'pong', n: m.n });
  }
  // the world of road `key` (content/roads.js): this room's own world when it is that road (tests hand rooms worlds of
  // their own), else the shared one
  worldFor(key) { return !key || key === (this.world.route.key ?? this.world.route.id) ? this.world : worldFor(key); }
  // what comes next, by the family's save (src/sim/travel.js whereNext): 'start' (Play, Again), 'town' (the end card's
  // town button), 'open' (the lobby page), 'setOff' (everyone boarded in town), 'lobbyGo' (the lobby's start pad)
  go(how) { const n = whereNext(CONTENT, this.save, how, this.S); this.start(n.phase, n.key); }
  // a tester's jump (the ?dev panel, src/game/dev.js): { place: town id } parks the family's cafe in that town and goes
  // there; { road: key } starts a run on that road
  goto(m) {
    if (typeof m.road === 'string' && isRoad(m.road)) { this.start('play', m.road); return; }
    if (typeof m.place !== 'string' || !Object.hasOwn(CONTENT.balance.towns || {}, m.place)) return;
    this.save = { ...this.save, at: m.place }; this.storeSave();
    this.go('open');
  }
  // a new run for everyone in the room (phase 'town': a visit to the town between runs; 'lobby': the practice lobby, a
  // run in phase 'play' with S.lobby set, src/sim/lobby.js), in the world of road `key` (none: the road it is on)
  start(phase = 'play', key = null) {
    const keep = Object.fromEntries(Object.values(this.S.players).map(p => [p.id, { look: p.look, name: p.name, pet: p.pet }]));
    const lobby = phase === 'lobby'; if (lobby) phase = 'play';
    this.world = this.worldFor(key);
    this.S = newGame(this.world, { seed: this.seed++, phase, progress: this.save });
    if (lobby) makeLobby(this.S, this.world);
    for (const [conn, pid] of this.conns) { const p = addPlayer(this.S, this.world, pid), k = keep[pid]; if (k?.look) p.look = k.look; if (k?.name) p.name = k.name; if (k?.pet && ownsPet(this.S, this.world, k.pet)) p.pet = k.pet; this.setWho(p, this.tokens.get(conn)); }   // spirits keep their looks, names and pets (and purses: setWho)
    if (phase === 'play') for (const pid of this.kites.values()) this.raiseKite(pid, keep[pid]);   // watchers' kites go straight back up
    else for (const conn of [...this.kites.keys()]) { this.kites.delete(conn); send(conn, { t: 'hello', pid: null, watch: true, max: MAX_PLAYERS, hz: TICK_HZ / SEND_EVERY, S: this.S }); }   // no kites in town: just watch, up again next run
    this.cmds = []; this.acks = {}; this.moveSeq.clear(); this.events.push(phase === 'town' ? { type: 'roomTown' } : { type: 'roomStart', ...(lobby && { lobby: true }) });
    this.run++; this.away.clear(); this.offers.clear(); this.resumed = false;
    this.storeRun();   // the last run's copy goes, this one's comes
    this.broadcast();
  }
  // one 30 Hz tick; every SEND_EVERY ticks everyone gets the state
  step() {
    const before = this.S.tick;
    let ev;
    try { ev = tick(this.S, this.world, this.cmds.splice(0)); } catch (e) {
      if (!this.resumed) throw e;
      this.go('open'); return;   // a run from before an update that this version stumbles over: on to the next one, not stuck
    }
    for (const [pid, n] of this.moveSeq) this.acks[pid] = { n, tick: before };
    this.moveSeq.clear();
    if (ev.length) {
      this.events.push(...ev);
      const why = saveMoment(ev, !!this.S.lobby);   // practice in the lobby never changes the family's save (a tester's reset does)
      if (why) { this.save = saveAfter(this.save, this.S, why, this.world); this.storeSave(); }
    }
    if (++this.ticks % SEND_EVERY === 0) this.broadcast();
    if (this.ticks % RUN_SAVE_TICKS === 0 && this.S.phase === 'play' && !this.S.lobby) this.storeRun();
    if (this.ticks % TICK_HZ === 0) for (const [conn, at] of this.heard) if (this.ticks - at > SILENT_TICKS) { this.leave(conn); this.close(conn, 4002, 'silent'); }
    const off = ev.find(e => e.type === 'setOff' || e.type === 'lobbyGo'); if (off) this.go(off.type);   // everyone boarded the cafe in town (down the road picked at the signpost), or stood on the lobby's start pad: off on the run
  }
  broadcast() {
    const msg = JSON.stringify({ t: 's', S: this.S, ev: this.events.splice(0), ack: this.acks, w: this.watchers.size });
    for (const conn of this.conns.keys()) send(conn, msg);
    for (const conn of this.watchers) send(conn, msg);
  }
}
function send(conn, m) { try { conn.send(typeof m === 'string' ? m : JSON.stringify(m)); } catch { /* closing */ } }
