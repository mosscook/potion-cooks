// Online play: a WebSocket to the room server (worker/room-core.js has the message list). The room runs the
// sim; this sends our commands and hands each state it gets back to the game.
//
// Online play needs the site's server, so it only happens where the page is served from /play/ (potioncooks.com,
// a Cloudflare preview, or `wrangler dev`), not in the artifact or a plain static server. There, every iPad on the
// same Wi-Fi joins the same cafe ('here'); ?room=CODE picks a named room instead, and ?solo plays alone.
export const onlinePossible = () => /\/play(\/|$)/.test(location.pathname);
export function roomFromUrl() {
  const q = new URLSearchParams(location.search), c = q.get('room');
  if (q.has('solo')) return null;
  return c && /^[A-Za-z0-9]{4,8}$/.test(c) ? c.toUpperCase() : 'here';
}

// connect to room `code`; calls onHello({ pid, S, hz }), onState({ S, ev }), onStatus('open' | 'reconnecting' | 'full')
export function connectRoom(code, { onHello, onState, onStatus }) {
  const url = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/room/${code}/ws`;
  let ws = null, queue = [], lastFlush = 0, tries = 0, done = false, seq = 0;
  function open() {
    ws = new WebSocket(url);
    ws.onopen = () => { tries = 0; onStatus('open'); };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'hello') onHello(m); else if (m.t === 's') onState(m); else if (m.t === 'full') { done = true; onStatus('full'); }
    };
    ws.onclose = () => { if (done) return; onStatus('reconnecting'); setTimeout(open, Math.min(5000, 400 * 2 ** tries++)); };
  }
  open();
  const raw = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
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
    close: () => { done = true; ws?.close(); },
  };
}
