// The practice lobby (Moss, 2026-12-17): potioncooks.com opens on a practice run instead of a title page. It is an
// ordinary run (phase 'play') with S.lobby set, played in the Lantern Glade where every run begins:
//
//   - full daylight (the client draws it), and every plant in reach is ripe (sim/forage.js ripe);
//   - a trickle of friendly patrons who never turn feral and never give up waiting; the night's clocks (groups, rush
//     hour, swarm waves) stay stopped, as the glade stops them, no boss comes, and the Glow never runs low;
//   - the cafe walks only a few steps from its spot (steering practice) and avatars roam only round the glade;
//   - the yard's plants, shrubs, hives and sky puffs (sim/yard.js) come back within seconds;
//   - every bot can be switched on (as with the ?dev Automate toggle), and the practice command switches any bot,
//     upgrade (evolution) or life stage on and off, for this practice only: the lobby never grows (no Growth, no
//     molts) and never changes the family's save (the room and the client skip saving while S.lobby is set);
//   - the start pad beside the cafe: when every player stands on it for balance.lobby.count seconds, lobbyGo goes
//     out and the room (worker/room-core.js) or the page (game/main.js) starts the real run.
//
//   S.lobby   null in a real run; in the lobby { pad: seconds everyone has stood on the start pad, on: [player ids on
//             it], go: the run is starting, next: seconds to the next patron, sky: [seconds each caught sky treasure
//             has been gone] }
//
// makeLobby(S, world) turns a fresh game (newGame) into the lobby.
// Command: practice { bot, on } | { evo, on } | { stage }: switch a bot, an upgrade or the life stage (lobby only).
// Events:  lobbyCount { n } (n seconds to go, as everyone stands on the pad), lobbyHalt (someone stepped off),
//          lobbyGo { n } (the run starts, n players), practice { pid, bot | evo | stage, on }, bot { bot, on }.
// Numbers: balance.lobby (content/lobby.js).
// Pure: plain data in, plain data out, no three.js or DOM.
import { rand, range } from './rng.js';
import { applyStats } from './growth.js';
import { skyOf } from './sky.js';

const K = world => world.content.balance.lobby;
export const inLobby = S => !!S?.lobby;
// the lobby's middle (the glade) and the cafe's spot
const middle = world => world.route.glade || { x: world.route.start.x, z: world.route.start.z - 1 };
const spot = world => world.route.start;

export function makeLobby(S, world) {
  const L = K(world);
  S.lobby = { pad: 0, on: [], go: false, next: L.patrons.first, sky: skyOf(world).map(() => 0) };
  S.spirits = S.spirits.filter(s => s.decor);   // the route's patrons stay out on the route; the lobby has its own trickle
  S.grow = null;                                  // practice never grows the cafe (no Growth, no molts, nothing saved)
  if (S.dev && !S.dev.unlock.includes('automate')) S.dev.unlock.push('automate');   // every bot can be switched on
  if (S.crowd) S.crowd.boss = true;               // no Old Hollow
  applyStats(S, world); S.cafe.glow = S.cafe.max;
  return S;
}

// is (x, z) on pad `which` ('start' | 'wardrobe')? (the client asks too)
export function onPad(world, which, x, z) { const P = K(world)?.pads?.[which]; return !!P && Math.hypot(x - P.x, z - P.z) < P.r; }
const players = S => Object.values(S.players).filter(p => !p.watcher);   // watchers' kites never stand on a pad

export function stepLobby(S, world, dt, ev, api) {
  const X = S.lobby; if (!X) return;
  const L = K(world), C = S.cafe, G = middle(world);
  // the Glow never runs low
  if (C.glow < C.max) api.addGlow(S, C.max - C.glow, 'lobby');
  // friendly patrons: never feral, never impatient, never giving up; and kept round the glade
  for (const s of S.spirits) {
    if (s.decor || s.state === 'content') continue;
    if (s.state === 'feral') { s.state = 'crave'; s.cling = 0; }
    if (s.state === 'impatient') s.state = 'wait';
    if (s.state === 'leave') { s.state = 'crave'; s.fade = 0; }
    s.need = Math.max(s.need, 8);
    if (s.state === 'wait') s.patience = Math.max(s.patience, 8);
    const dx = s.x - G.x, dz = s.z - G.z, d = Math.hypot(dx, dz), R = L.roam;
    if (d > R) { s.x = G.x + dx / d * R; s.z = G.z + dz / d * R; s.y = world.hgt(s.x, s.z); }
  }
  // a trickle of them: one every few seconds, up to a few at once
  const P = L.patrons, here = S.spirits.filter(s => !s.decor && s.state !== 'content').length;
  X.next -= dt;
  if (X.next <= 0) {
    X.next = range(S, ...P.every);
    const locked = C.stats?.locked || [];
    const kinds = P.kinds.filter(k => k === 'spirit' || (world.patrons[k] && !locked.includes(world.patrons[k].sim?.needs)));
    if (here < P.max && kinds.length) {
      const kind = kinds[Math.floor(rand(S) * kinds.length)], a = rand(S) * Math.PI * 2, r = range(S, ...P.ring);
      const s = api.spawn(S, world, G.x + Math.sin(a) * r, G.z + Math.cos(a) * r, { kind, need: range(S, ...P.need) });
      s.state = 'crave';
      ev.push({ type: 'lobbyPatron', sid: s.id, kind });
    }
  }
  // everything in the yard renews within seconds: plants, shrubs and hives, sky puffs
  const R = L.renew, F = S.forage?.plants, T = S.caches;
  if (F) for (let k = 0; k < F.length; k++) if (F[k] > R) F[k] = R;
  if (T) for (let k = 0; k < T.length; k++) if (T[k] > R || T[k] < 0) T[k] = R;
  if (S.sky) for (let k = 0; k < S.sky.length; k++) {
    if (!S.sky[k]) { X.sky[k] = 0; continue; }
    X.sky[k] = (X.sky[k] || 0) + dt; if (X.sky[k] >= R) { S.sky[k] = 0; X.sky[k] = 0; }
  }
  // the start pad: everyone on it for `count` seconds starts the run
  const ps = players(S), on = ps.filter(p => p.mode === 'exit' && p.av && onPad(world, 'start', p.av.x, p.av.z)).map(p => p.id);
  X.on = on;
  if (X.go) return;
  if (ps.length && on.length === ps.length) {
    const was = X.pad, left = t => Math.ceil(L.count - t - 1e-9);
    X.pad = Math.min(L.count, X.pad + dt);
    if (was === 0) ev.push({ type: 'lobbyCount', n: left(0) });
    else if (left(X.pad) < left(was) && left(X.pad) > 0) ev.push({ type: 'lobbyCount', n: left(X.pad) });
    if (X.pad >= L.count) { X.go = true; ev.push({ type: 'lobbyGo', n: ps.length }); }
  } else if (X.pad > 0) { X.pad = 0; ev.push({ type: 'lobbyHalt' }); }
}

// practice: switch a bot, an upgrade or the life stage, for this practice only
export function practiceCommand(S, world, p, c, ev, api) {
  if (!S.lobby) return;
  const on = !!c.on;
  if (typeof c.bot === 'string') {
    if (!world.content.bots.some(b => b.id === c.bot) || !!S.cafe.bots[c.bot] === on) return;
    S.cafe.bots[c.bot] = on; ev.push({ type: 'bot', bot: c.bot, on }); ev.push({ type: 'practice', pid: p.id, bot: c.bot, on });
    return;
  }
  if (typeof c.evo === 'string') {
    const e = (world.content.evolutions || []).find(o => o.id === c.evo);
    if (!e || e.soon || S.prog.evo.includes(c.evo) === on) return;
    S.prog.evo = on ? [...S.prog.evo, c.evo] : S.prog.evo.filter(id => id !== c.evo);
  } else if (typeof c.stage === 'string') {
    if (!world.content.stages?.[c.stage] || S.prog.stage === c.stage) return;
    S.prog.stage = c.stage;
  } else return;
  applyStats(S, world);
  // a station the change locks (the larva has no launcher): whoever works it goes back to the deck
  for (const q of Object.values(S.players)) if (S.cafe.stats.locked.includes(q.mode)) api.leave(S, q.id, world, ev);
  ev.push({ type: 'practice', pid: p.id, ...(c.evo ? { evo: c.evo, on } : { stage: c.stage }) });
}

// keep something at (o.x, o.z) within r of (cx, cz)
function keepIn(o, cx, cz, r) { const dx = o.x - cx, dz = o.z - cz, d = Math.hypot(dx, dz); if (d > r) { o.x = cx + dx / d * r; o.z = cz + dz / d * r; } }

export const feature = {
  id: 'lobby', version: 1, order: 31, live: true,   // right after the patrons (30): they never end a tick feral
  init: () => null,                                  // a real run; makeLobby turns a fresh game into the lobby
  step: stepLobby,
  commands: {
    practice: { doc: 'bot + on | evo + on | stage: in the practice lobby, switch a bot, an upgrade (evolution) or the life stage, for this practice only (sim/lobby.js)',
      run: practiceCommand },
  },
  beetleMoved(S, world, B) { if (S.lobby) { const o = spot(world); keepIn(B, o.x, o.z, K(world).leash); } },     // a few steps from its spot
  avatarMoved(S, world, av) { if (S.lobby) { const G = middle(world); keepIn(av, G.x, G.z, K(world).roam); } },   // round the glade
  avatarStepped(S, world, p) { if (S.lobby && p.av?.kind === 'overseer') { const G = middle(world); keepIn(p.av, G.x, G.z, K(world).roam); } },   // (the Overseer has no avatarMoved)
};
