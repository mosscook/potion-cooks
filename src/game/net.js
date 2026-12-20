// Online play: a WebSocket to the room server (worker/room-core.js has the message list). The room runs the
// sim; this sends our commands and hands each state it gets back to the game.
//
// Online play needs the site's server, so it only happens where the page is served from /play/ (potioncooks.com,
// a Cloudflare preview, or `wrangler dev`), not in the artifact or a plain static server. There, every iPad on the
// same Wi-Fi joins the same cafe ('here'); ?room=CODE picks a named room instead, and ?solo plays alone.
// online at /play/, and on potioncooks.com/ itself, the practice lobby (the Worker marks that page data-lobby)
export const onlinePossible = () => /\/play(\/|$)/.test(location.pathname) || document.documentElement.hasAttribute('data-lobby');
export function roomFromUrl() {
  const q = new URLSearchParams(location.search), c = q.get('room');
  if (q.has('solo')) return null;
  return c && /^[A-Za-z0-9]{4,8}$/.test(c) ? c.toUpperCase() : 'here';
}

// ?watch: follow the family cafe as a spectator (src/game/watch.js), with no spirit of your own. ?watch alone (or with
// ?room=CODE) watches the room this page would join; ?watch=ID.KEY is a watch link a player shared (another network).
export function watchFromUrl() {
  const q = new URLSearchParams(location.search); if (!q.has('watch')) return null;
  const m = /^([0-9a-f]{64})\.([A-Za-z0-9_-]{12,40})$/.exec(q.get('watch') || '');
  return m ? { id: m[1], key: m[2] } : { here: true };
}
// the link a grandparent opens to watch this room from anywhere (the room tells its players ID and KEY)
export const watchLink = ({ id, key }) => `${location.origin}/play/?watch=${id}.${key}`;

// The family cafe by its id (src/game/invite.js): ?join=ID.KEY is an invite a player sent, and a device that has been in
// the family cafe keeps ID.KEY (localStorage), so /play/ goes back there even when its public address no longer matches
// the family's (iCloud Private Relay, IPv4 vs IPv6, another network). ?room=CODE and ?solo still win.
const FAMILY_KEY = 'potion-cooks.family';
const familyOf = s => { const m = /^([0-9a-f]{64})\.([A-Za-z0-9_-]{12,40})$/.exec(s || ''); return m ? { id: m[1], key: m[2] } : null; };
export const familyFromUrl = () => familyOf(new URLSearchParams(location.search).get('join'));
export const savedFamily = () => { try { return familyOf(localStorage.getItem(FAMILY_KEY)); } catch { return null; } };
export const keepFamily = f => { try { localStorage.setItem(FAMILY_KEY, `${f.id}.${f.key}`); } catch { /* storage blocked */ } };
export const forgetFamily = () => { try { localStorage.removeItem(FAMILY_KEY); } catch { /* storage blocked */ } };
// the invite a player sends (the room tells its players ID and JOIN with the watch link)
export const inviteLink = ({ id, join }) => `${location.origin}/play/?join=${id}.${join}`;

// This page's own id in the room, kept for the tab's life (reloads too) and on the device. The room knows a page that
// comes back on a new socket by it and hands it its own spirit back instead of keeping the old one as a copy, and a
// device that dropped mid-run gets to go back to its spot or to the ship (worker/room-core.js). A new tab borrows the
// device's last id as `fresh`: the room gives it a spirit that dropped, never one that is still playing.
const TOKEN_KEY = 'potion-cooks.room-me';
const newToken = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const ok = t => typeof t === 'string' && /^[A-Za-z0-9_-]{8,40}$/.test(t);
const read = store => { try { return store.getItem(TOKEN_KEY); } catch { return null; } };
const keep = t => { for (const store of ['sessionStorage', 'localStorage']) try { globalThis[store].setItem(TOKEN_KEY, t); } catch { /* storage blocked: kept in memory */ } };
function pageToken(fresh = false) {
  if (!fresh) {
    const mine = read(globalThis.sessionStorage); if (ok(mine)) { keep(mine); return { token: mine, borrowed: false }; }
    const device = read(globalThis.localStorage); if (ok(device)) { keep(device); return { token: device, borrowed: true }; }
  }
  const t = newToken(); keep(t); return { token: t, borrowed: false };
}
export const PING_MS = 5000;   // the room drops a page it hasn't heard from in 30 s (worker/room-core.js SILENT_TICKS)

// connect to room `code`; calls onHello({ pid, S, hz, back? }), onState({ S, ev }), onStatus('open' | 'reconnecting' | 'full'),
// onLink({ id, key, join }). watch: as a spectator, { here: true } for room `code` or { id, key } from a watch link
// (onStatus('badLink') when the key is wrong). family: { id, key }, the family cafe by its id instead of room `code`;
// if the room no longer knows the key, onStatus('badFamily') and on to room `code` after all.
export function connectRoom(code, { onHello, onState, onStatus, onLink = () => {}, watch = null, family = null }) {
  let { token, borrowed } = watch ? { token: null, borrowed: false } : pageToken();
  const wsBase = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`;
  const fam = () => `${wsBase}/join/${family.id}/ws?key=${family.key}&`;
  const url = () => watch?.id ? `${wsBase}/watch/${watch.id}/ws?key=${watch.key}`
    : watch ? (family ? fam() : `${wsBase}/room/${code}/ws?`) + 'watch=1'
    : (family ? fam() : `${wsBase}/room/${code}/ws?`) + `me=${token}${borrowed ? '&new=1' : ''}`;
  let ws = null, queue = [], lastFlush = 0, tries = 0, done = false, seq = 0, pings = 0;
  function open() {
    const sock = ws = new WebSocket(url());
    sock.onopen = () => { tries = 0; onStatus('open'); };
    sock.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') { borrowed = false; onHello(m); } else if (m.t === 's') onState(m); else if (m.t === 'link') onLink(m); else if (m.t === 'full') { done = true; onStatus('full'); }
    };
    sock.onclose = e => {
      if (done || sock !== ws) return;
      if (e.code === 4004 && family && !watch?.id) { family = null; onStatus('badFamily'); setTimeout(open, 0); return; }   // an invite gone stale: this network's cafe
      if (e.code === 4004) { done = true; onStatus('badLink'); return; }   // a watch link whose key the room doesn't know
      // another tab with a copy of this one's token took our spirit (4001), or the device's last token belongs to a
      // spirit still playing in another tab (4003): be a spirit of our own
      if (e.code === 4001 || e.code === 4003) { ({ token, borrowed } = pageToken(true)); setTimeout(open, 0); return; }
      onStatus('reconnecting'); setTimeout(open, Math.min(5000, 400 * 2 ** tries++));
    };
  }
  open();
  const raw = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
  // keep the room hearing from us while nothing else is sent (standing at a station, the title card)
  const pinger = setInterval(() => { if (done) return clearInterval(pinger); raw({ t: 'ping', n: ++pings }); }, PING_MS);
  return {
    code,
    // queue a command; held movement (stick, avatar) keeps only its latest value until the next send
    cmd(c) {
      if (c.type === 'stick' || c.type === 'avatar') { const i = queue.findIndex(q => q.type === c.type); if (i >= 0) { queue[i] = c; return; } }
      queue.push(c);
    },
    // send queued commands, at most 20 times a second (call every frame)
    flush(now) {
      if (!queue.length || ws?.readyState !== 1 || now - lastFlush < 50) return;
      raw({ t: 'cmd', n: ++seq, c: queue }); queue = []; lastFlush = now;
    },
    // the number the next message will carry (commands queued now go out in it)
    get openSeq() { return seq + 1; },
    start: () => raw({ t: 'start' }),
    town: () => raw({ t: 'town' }),
    lobby: () => raw({ t: 'lobby' }),   // the practice lobby (potioncooks.com/), when no run is on
    goto: m => raw({ t: 'goto', ...m }),   // a tester's jump (?dev): { place: town id } or { road: road key } (src/sim/travel.js)
    // answer hello's `back`: true = back where you were, false = stay on the ship
    back: spot => raw({ t: 'back', spot: !!spot }),
    // a watcher flies a kite (on) or lands it (worker/room-core.js)
    kite: on => raw({ t: 'kite', on: !!on }),
    close: () => { done = true; clearInterval(pinger); ws?.close(); },
    get token() { return token; },
    get family() { return family; },   // the family cafe this connects to by id (null: by room code)
  };
}
