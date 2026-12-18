// Asking for a brew (Moss, 2026-12-18: "Launcher and server tapping empty potions displays alerts to brewer of what
// potions are needed"). At the Counter or the Launcher, tapping a drink the rack has none of asks the Brew station
// for it: everyone in the cafe sees which drinks are wanted and who asked (game/features/asks.js: a toast, a chip in
// the HUD's alerts, a ring on that drink's Brew button), and the Brewor bot brews an asked drink first (sim/crew.js
// breworPick). An ask clears once that drink is back on the rack, or after a while. Numbers: content/asks.js.
//
//   S.asks   [{ i (drink), from: 'counter' | 'launch', by (player id), t (seconds left) }], one per drink, oldest first
//
// Command: ask { i }: from the Counter or the Launcher, for a coloured drink the rack has none of.
// Events: askBrew { i, from, by, name } (a new ask, or one asked again after a quiet moment: everyone gets the toast),
//         askMet { i } (that drink is back on the rack).
//
// Pure: plain data in, plain data out, no three.js or DOM.

const K = world => world.content.balance.asks;
const onRack = (S, i) => S.cafe.rack.includes(i);
export const asked = (S, i) => !!S.asks?.some(a => a.i === i);
export const askOf = (S, i) => S.asks?.find(a => a.i === i) || null;

export function askCommand(S, world, p, c, ev) {
  const i = c.i | 0, A = K(world);
  if (!S.asks || (p.mode !== 'counter' && p.mode !== 'launch')) return;
  if (i < 0 || i >= world.content.drinks.length || onRack(S, i)) return;   // only for a coloured drink that has run out
  const a = askOf(S, i);
  if (a) {   // already asked: tapping again keeps it up, and rings again once it has been quiet a moment
    const loud = A.ttl - a.t >= A.again;
    a.t = A.ttl; a.from = p.mode; a.by = p.id;
    if (loud) ev.push({ type: 'askBrew', i, from: p.mode, by: p.id, name: p.name || '', again: true });
    return;
  }
  if (S.asks.length >= A.max) S.asks.shift();
  S.asks.push({ i, from: p.mode, by: p.id, t: A.ttl });
  ev.push({ type: 'askBrew', i, from: p.mode, by: p.id, name: p.name || '' });
}

export function stepAsks(S, world, dt, ev) {
  const L = S.asks; if (!L?.length) return;
  for (let k = L.length - 1; k >= 0; k--) {
    const a = L[k];
    if (onRack(S, a.i)) { L.splice(k, 1); ev.push({ type: 'askMet', i: a.i }); continue; }
    a.t -= dt; if (a.t <= 0) L.splice(k, 1);
  }
}

export const feature = {
  id: 'asks', version: 1, order: 71, live: true,   // after brew (70): a batch that lands this tick clears its ask
  init: () => [],
  step: (S, world, dt, ev) => stepAsks(S, world, dt, ev),
  commands: {
    ask: { doc: 'i: at the Counter or Launcher, ask the Brew station for drink i, which the rack has run out of (sim/asks.js)',
      run: askCommand },
  },
};
