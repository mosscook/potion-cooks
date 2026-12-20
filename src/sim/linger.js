// Lingering guests (Moss, 2026-12-16; numbers in content/serve.js LINGER): a patron served full at the window while
// the cafe is open stays a while on one of the stools out front instead of drifting off at once. Its warm glow
// trickles a little Glow into the sac, and ferals that come close calm down faster. When the cafe closes (the beetle
// walks on) or their time is up, they float away like any content patron.
//
// A guest stays in the 'content' state (so nothing else targets it) with seat: the stool index and lt: seconds left;
// every tick this step puts it back on its stool (the core's content step would float it up and fade it).
//   S.linger   { seats: [sid | 0 per stool] }
// Events: guest { sid, seat }, guestLeft { sid }, calmed { sid, by: 'guests' }.
//
// Pure: plain data in, plain data out, no three.js or DOM.

const L = world => world.content.balance.linger;
const WINDOW = new Set(['quick', 'counter', 'servor']);

export function newLinger(world) { return { seats: (L(world)?.seats || []).map(() => 0) }; }
// where stool k stands (beetle-local [along, out] from the window side, as the world view places the stools)
export function seatAt(S, world, k) {
  const B = S.beetle, [along, out] = L(world).seats[k], c = Math.cos(B.h), sn = Math.sin(B.h);
  const x = B.x - c * out + sn * along, z = B.z + sn * out + c * along;
  return { x, z, y: world.hgt(x, z) + L(world).seatY };
}
const release = (s, X, ev) => { X.seats[s.seat] = 0; delete s.seat; delete s.lt; s.fade = 0; ev.push({ type: 'guestLeft', sid: s.id }); };

export function stepLinger(S, world, dt, ev, api) {
  const X = S.linger, P = L(world); if (!X || !P) return;
  const open = S.cafe.open, n = ev.length;
  for (let i = 0; i < n; i++) {   // served full at the window while open: take a stool if one is free
    const e = ev[i]; if (e.type !== 'served' || e.left > 0 || !(WINDOW.has(e.how) || (e.how === 'bar' && e.stars === 3)) || !open) continue;   // (at the Bar, only a delighted one: sim/bar.js)
    const s = S.spirits.find(o => o.id === e.sid), k = X.seats.indexOf(0);
    if (!s || k < 0 || s.state !== 'content' || P.skip.includes(s.kind) || s.seat !== undefined) continue;
    X.seats[k] = s.id; s.seat = k; s.lt = P.time; ev.push({ type: 'guest', sid: s.id, seat: k });
  }
  let guests = 0;
  X.seats.forEach((sid, k) => {
    if (!sid) return;
    const s = S.spirits.find(o => o.id === sid);
    if (!s || s.seat !== k) { X.seats[k] = 0; return; }
    s.lt -= dt;
    if (!open || s.lt <= 0) { release(s, X, ev); return; }
    const p = seatAt(S, world, k); s.x = p.x; s.z = p.z; s.y = p.y; s.fade = 0; s.wvx = s.wvz = 0;
    guests++;
  });
  if (!guests || !api.isLive(S)) return;
  api.addGlow(S, P.glowPerSec * guests * dt, 'guests');
  const B = S.beetle, SP = world.content.balance.spirits;
  for (const s of S.spirits) {   // their glow soothes ferals close to the cafe
    if (s.state !== 'feral' || Math.hypot(s.x - B.x, s.z - B.z) > P.calmRadius) continue;
    s.need += P.calmPerSec * guests * dt;
    if (s.need >= SP.feralCalmAt) { s.state = 'crave'; s.cling = 0; ev.push({ type: 'calmed', sid: s.id, by: 'guests' }); }
  }
}

export const feature = {
  id: 'linger', version: 1, order: 77, live: true,   // after the serving steps and orders (75): seats this tick's served
  init: world => newLinger(world),
  step: stepLinger,
};
