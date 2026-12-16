import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newGame, addPlayer, tick, TICK } from '../../src/sim/index.js';

// a fresh game with one player. `over` deep-merges into content (e.g. { balance: { glow: { start: 999 } } })
// progress: the family save the run starts from (none: the full-grown beetle)
export function setup({ seed = 7, players = ['p1'], over = null, phase = 'play', progress } = {}) {
  const content = over ? merge(structuredClone(CONTENT), over) : CONTENT;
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
