// Online, your own spirit moves the moment you push the stick instead of a round trip later.
//
// The room runs the game; we keep a copy of our own player and step it locally with the same sim code
// (stepPlayer, applyMove), 30 times a second, remembering the input each local tick used. When a state arrives,
// the room's copy of us is the truth as of the movement messages it has applied: `ack = { n, tick }` says message n
// was the last, and that the room has run S.tick - tick ticks with it. We take the room's copy and replay only
// the local ticks it hasn't run yet. Movement is the same code on both sides, so the replayed copy lands where
// the room will be once our inputs reach it, and the correction is tiny unless something else (a station, a hit,
// a leash) moved us.
import { applyMove, stepPlayer, isFrozen, MOVE_COMMANDS, TICK } from '../sim/index.js';

export function makePredictor(world) {
  let mine = null;               // our predicted player
  let recs = [];                 // local ticks the room may not have run yet: { lt, seq, stick, avIn }
  const firstLt = new Map();     // movement message n -> the first local tick that used its input
  let lt = 0, seq = 0, acc = 0, drift = 0;

  const input = p => ({ stick: { ...p.stick }, avIn: p.avIn ? { ...p.avIn } : null });
  return {
    get mine() { return mine; },
    get tick() { return lt; },
    get alpha() { return acc / TICK; },
    // how far the last correction moved us (deck units or metres outside); for tests and the ?perf readout
    get drift() { return drift; },
    reset(p) { mine = p ? structuredClone(p) : null; recs = []; firstLt.clear(); seq = 0; acc = 0; },
    // a command we just queued for the room; `n` is the message it goes out in
    input(c, n) {
      if (!mine || !MOVE_COMMANDS.includes(c.type)) return;
      applyMove(mine, c); seq = n;
    },
    // run our own ticks for this frame on the latest room state
    advance(S, dt) {
      if (!mine) return;
      if (isFrozen(S, world)) { acc = 0; return; }   // the shared pause (sim/pause.js): we stand still with everyone
      acc += dt; let k = 0;
      while (acc >= TICK && k < 5) {
        acc -= TICK; k++; lt++;
        if (!firstLt.has(seq)) firstLt.set(seq, lt);
        recs.push({ lt, seq, ...input(mine) });
        stepPlayer(S, world, mine, TICK, [], true);
      }
      if (k === 5) acc = 0;
      if (recs.length > 300) recs.splice(0, recs.length - 300);   // ten seconds without word from the room
    },
    // a state from the room: its copy of us, plus our ticks it hasn't run
    reconcile(S, pid, ack) {
      const base = S.players[pid]; if (!base) { mine = null; return; }
      // paused: the room runs no ticks, so there is nothing to replay; stand where the room has us
      if (isFrozen(S, world)) { const now = mine ? input(mine) : null; recs = []; firstLt.clear(); mine = structuredClone(base); if (now) mine.stick = now.stick; drift = 0; return; }
      const A = ack ? ack.n : 0, ran = ack ? S.tick - ack.tick : Infinity;
      const cut = (firstLt.get(A) ?? lt + 1) + ran;   // ticks under message A before this one, the room has run
      recs = recs.filter(r => r.seq > A || (r.seq === A && r.lt >= cut));
      for (const n of firstLt.keys()) if (n < A) firstLt.delete(n);
      const was = mine, now = mine ? input(mine) : null;
      mine = structuredClone(base);
      for (const r of recs) { mine.stick = r.stick; mine.avIn = r.avIn; stepPlayer(S, world, mine, TICK, [], true); }
      if (now) { mine.stick = now.stick; if (mine.mode === 'exit' || mine.mode === 'kite') mine.avIn = now.avIn; }
      drift = !was || was.mode !== mine.mode ? 0 : (mine.mode === 'exit' || mine.mode === 'kite') && mine.av && was.av ? Math.hypot(mine.av.x - was.av.x, mine.av.z - was.av.z) : Math.hypot(mine.ax - was.ax, mine.az - was.az);
    },
  };
}
