import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newGame, addPlayer, tick, TICK, applyStats } from '../../src/sim/index.js';

// a fresh game with one player. `over` deep-merges into content (e.g. { balance: { glow: { start: 999 } } })
// progress: the family save the run starts from (none: the full-grown beetle)
// glade: keep the Lantern Glade round the start (sim/glade.js). Off by default: most tests try their rules right where
// the cafe wakes up, and the glade keeps spirits away from there and stops the crowd and wave clocks.
export function setup({ seed = 7, players = ['p1'], over = null, phase = 'play', progress, glade = false } = {}) {
  if (!glade) over = merge(over ? structuredClone(over) : {}, { route: { glade: null } });
  const content = merge(structuredClone(CONTENT), over);
  const world = makeWorld(content), S = newGame(world, { seed, phase, progress });
  for (const id of players) addPlayer(S, world, id);
  const events = [];
  // run n ticks; cmds go into the first one; returns that run's events
  const run = (n = 1, cmds = []) => { const out = []; for (let i = 0; i < n; i++) out.push(...tick(S, world, i ? [] : cmds)); events.push(...out); return out; };
  const cmd = (type, fields = {}, pid = players[0]) => run(1, [{ pid, type, ...fields }]);
  const secs = s => Math.round(s / TICK);
  return { world, S, run, cmd, secs, events, content };
}
function merge(a, b) { for (const k in b) a[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? merge(a[k] ?? {}, b[k]) : b[k]; return a; }
export const types = evs => evs.map(e => e.type);
// the first non-decor spirit, made a plain patron (no kind tricks), for tests of the basic rules
export function plainSpirit(S, pick = o => !o.decor) {
  const s = S.spirits.find(pick); s.kind = 'spirit'; s.left = 1; for (const k of ['hop', 'curl', 'alt', 'cling']) delete s[k]; return s;
}
// every bot is an upgrade (content/bots.js evo): a save that owns them all, and a helper that hands them to a run
// before its first tick (the Automate station opens, every bot can be switched on)
export const BOT_EVOS = CONTENT.bots.map(b => b.evo).filter(Boolean);
export const ALL_BOTS = { stage: 'beetle', evo: BOT_EVOS };
export function withBots(g) { for (const id of BOT_EVOS) if (!g.S.prog.evo.includes(id)) g.S.prog.evo.push(id); applyStats(g.S, g.world); return g; }
