// The cafe grows (Moss, 2026-12-16): Growth earned inside a map fills toward the next molt; at a molt the family
// picks one evolution from the tree (content/evolutions.js), which is kept for good. Pebbles, the lasting currency,
// are counted here too and banked by the family's save (sim/progress.js) when the run ends.
//
//   S.prog   { stage, evo: [ids], pebbles (the family's pot, banked before this run and not shared out yet), purses
//              ({ who: pebbles }, each player's own: sim/purses.js), got (pebbles this run), molts (this run),
//              regs: { regular's name: times served full } (sim/regulars.js) }
//   S.grow   { pts, next: id | null (picked, molts at the next stop), molt: { id, t } | null, still, found: [perch i] }
//   S.cafe.stats   the cafe's numbers for its stage and evolutions (cafeStats); the sim reads these, not balance.js
//                  (also locked: stations the stage lacks, shellTop: where sipping spirits stand on it)
//
// A registered feature (sim/features.js): S.grow is its state; it steps last (order 90), after everything else has
// pushed this tick's events. S.prog and S.cafe.stats are the core's (newGame makes S.prog from the save).
//
// Command: evolve { id }: pick the evolution for the next molt (any player; it can be changed until the molt starts).
// Events: growthReady { cost } (the bar is full), evoPicked { id, pid }, moltStart { id }, molted { id, n },
//         grew { v, why } (Growth gained; why: content | ingredient | wave | find), pebble { v, why }.
//
// Pure: plain data in, plain data out, no three.js or DOM.

import { upgradeFx } from './town.js';

const node = (world, id) => world.content.evolutions?.find(e => e.id === id) || null;

export function newGrowth() { return { pts: 0, next: null, molt: null, still: 0, found: [] }; }
export function newProgress(world, save = null) {
  const stage = save?.stage && world.content.stages?.[save.stage] ? save.stage : grownStage(world);
  return { stage, evo: [...(save?.evo || [])], pebbles: save?.pebbles | 0, got: 0, molts: 0, ...(save?.purses && { purses: { ...save.purses } }), ...(save?.regs && { regs: { ...save.regs } }), ...(save?.town && { town: { ...save.town } }), ...(save?.book && { book: Object.fromEntries(Object.entries(save.book).map(([k, v]) => [k, [...v]])) }) };
}
// a new family's first stage (the larva: content/evolutions.js STAGES start), and the full-grown one a run without a
// save plays (tests and tools: today's Cozy beetle, the highest tier)
const stageIds = world => Object.keys(world.content.stages || { beetle: 1 });
export const startStage = world => stageIds(world).find(k => world.content.stages[k].start) || stageIds(world)[0];
export const grownStage = world => stageIds(world).reduce((a, k) => (world.content.stages[k].tier > (world.content.stages[a]?.tier ?? -1) ? k : a), stageIds(world)[0]);

// Growth for the family's nth evolution ever (0 = the first)
export function moltCost(world, n) {
  const G = world.content.balance.growth, c = G.costs;
  return n < c.length ? c[n] : Math.round(c[c.length - 1] * G.costUp ** (n - c.length + 1));
}
export const nextCost = (S, world) => moltCost(world, S.prog.evo.length);
export const growthReady = (S, world) => !!S.grow && S.grow.pts >= nextCost(S, world);

// may this cafe take evolution id now? (not owned, not 'soon', its tier allowed by the stage, the tier below it owned)
export function canEvolve(world, prog, id) {
  const e = node(world, id), st = world.content.stages?.[prog.stage];
  if (!e || e.soon || !st || prog.evo.includes(id) || e.tier > st.tier) return false;
  return e.tier === 1 || prog.evo.some(o => { const n = node(world, o); return n && n.branch === e.branch && n.tier === e.tier - 1; });
}
export const evoChoices = (world, prog) => (world.content.evolutions || []).filter(e => canEvolve(world, prog, e.id)).map(e => e.id);

// the cafe's numbers: balance.js, then the stage's own, then each evolution's fx (x for rates, + for sizes), then the
// town upgrades the family bought (sim/town.js upgradeFx; the same rule; pack: the avatars' pack slots)
const TIMES = ['steer', 'walk', 'terrain', 'hit', 'notice', 'bots'], PLUS = ['glowMax', 'rack', 'pantry', 'brewExtra', 'pack', 'cauldron'];
export function cafeStats(world, prog) {
  const B = world.content.balance, st = world.content.stages?.[prog?.stage] || {};
  const out = { steer: B.beetle.steerSpeed, glowMax: B.glow.max, rack: B.rack.max, pantry: B.forage?.pantry ?? 24, walk: 1, terrain: 1, hit: 1, notice: 1, brewExtra: 0, bots: 1, pack: B.forage?.pack ?? 4,
    cauldron: B.bar?.round?.bottles ?? 5 };   // the most bottles one brew at the Bar pours as a round (content/bar.js round)
  for (const k of [...TIMES, ...PLUS]) if (typeof st[k] === 'number') out[k] = st[k];
  out.locked = [...(st.locked || [])]; if (typeof st.shellTop === 'number') out.shellTop = st.shellTop;
  // every bot is an upgrade: the Automate station stays shut until the family owns one (a tester can force it: sim/dev.js)
  if (!out.locked.includes('automate') && !(world.content.bots || []).some(b => ownsBot(prog, b))) out.locked.push('automate');
  for (const id of prog?.evo || []) {
    const fx = node(world, id)?.fx || {};
    for (const k of TIMES) if (typeof fx[k] === 'number') out[k] *= fx[k];
    for (const k of PLUS) if (typeof fx[k] === 'number') out[k] += fx[k];
  }
  for (const fx of upgradeFx(world, prog)) {
    for (const k of TIMES) if (typeof fx[k] === 'number') out[k] *= fx[k];
    for (const k of PLUS) if (typeof fx[k] === 'number') out[k] += fx[k];
  }
  return out;
}
export function applyStats(S, world) {
  const st = S.cafe.stats = cafeStats(world, S.prog);
  if (S.dev?.unlock?.length) st.locked = st.locked.filter(id => !S.dev.unlock.includes(id));   // a tester forced it open (sim/dev.js)
  S.cafe.max = st.glowMax; S.cafe.glow = Math.min(S.cafe.glow, st.glowMax);
  const shut = st.locked.includes('automate');   // no Automate, no bots; and no bot the cafe doesn't have
  for (const b of world.content.bots || []) if (S.cafe.bots[b.id] && (shut || !hasBot(S, b))) S.cafe.bots[b.id] = false;
}
// Bots are upgrades (Moss, 2026-12-16): a bot (content/bots.js entry) belongs to the cafe once the family owns its
// evolution (its `evo`). hasBot: may it be switched on in this run? Also yes for every bot when a tester has forced
// Automate open (?dev, sim/dev.js), with or without the upgrades.
export const ownsBot = (prog, b) => !b.evo || !!prog?.evo?.includes(b.evo);
export const hasBot = (S, b) => ownsBot(S.prog, b) || !!S.dev?.unlock?.includes('automate');
export const botOn = (S, id) => !!S.cafe?.bots?.[id];
// a deck station this cafe doesn't have yet (its stage's locked list): nobody can enter it
export const stationLocked = (S, id) => !!S.cafe?.stats?.locked?.includes(id);

export function evolveCommand(S, world, p, id, ev) {
  if (!S.grow || S.grow.molt || !growthReady(S, world) || !canEvolve(world, S.prog, id)) return;
  S.grow.next = id; ev.push({ type: 'evoPicked', id, pid: p.id });
}
export const molting = S => !!S.grow?.molt;

export function addGrowth(S, world, v, why, ev) {
  if (!S.grow || !v) return;
  const was = growthReady(S, world);
  S.grow.pts += v; ev.push({ type: 'grew', v, why });
  if (!was && growthReady(S, world)) ev.push({ type: 'growthReady', cost: nextCost(S, world) });
}
export function addPebbles(S, v, why, ev) { if (!S.prog || !v) return; S.prog.got += v; ev.push({ type: 'pebble', v, why }); }

// once a tick, after everything else: earnings from this tick's events, Beast finds, and the molt itself.
// live: the run is still on. (Glow left on arrival pays its pebbles when the run banks them: sim/progress.js runPebbles.)
export function stepGrowth(S, world, dt, ev, live, hooks = {}) {
  if (!S.grow || !S.prog) return;
  const G = world.content.balance.growth, PB = world.content.balance.pebbles, g = S.grow;
  const n = ev.length;
  for (let i = 0; i < n; i++) {
    const e = ev[i];
    if (e.type === 'served' && !(e.left > 0)) { addGrowth(S, world, G.content, 'content', ev); addPebbles(S, PB.content, 'content', ev); }
    else if (e.type === 'brewStart' && e.ing !== undefined) addGrowth(S, world, G.ingredient, 'ingredient', ev);
    else if (e.type === 'waveCleared') { addGrowth(S, world, G.wave, 'wave', ev); addPebbles(S, PB.wave * e.n, 'wave', ev); }
  }
  if (!live) return;
  // Beast finds: the first time anyone stands on a Beast-only top
  for (const p of Object.values(S.players)) {
    const a = p.mode === 'exit' && p.av; if (!a || a.kind === 'overseer') continue;
    (world.perches || []).forEach((o, i) => {
      if (!o.beastOnly || g.found.includes(i) || Math.abs(a.y - o.top) > 0.4 || Math.hypot(a.x - o.x, a.z - o.z) > o.r + 0.2) return;
      g.found.push(i); ev.push({ type: 'found', i, pid: p.id }); addGrowth(S, world, G.find, 'find', ev);
    });
  }
  // the molt: once an evolution is picked, it starts when the beetle has stood still a moment, and takes a while
  const M = G.molt, B = S.beetle;
  if (g.molt) {
    g.molt.t += dt;
    if (g.molt.t >= M.time) {
      const id = g.molt.id; g.pts -= nextCost(S, world); S.prog.evo.push(id); S.prog.molts++; g.molt = null; g.next = null;
      applyStats(S, world); ev.push({ type: 'molted', id, n: S.prog.evo.length });
      if (growthReady(S, world)) ev.push({ type: 'growthReady', cost: nextCost(S, world) });
    }
  } else if (g.next) {
    g.still = Math.abs(B.speed) < M.still ? g.still + dt : 0;
    if (g.still >= M.after && growthReady(S, world) && canEvolve(world, S.prog, g.next)) { g.molt = { id: g.next, t: 0 }; ev.push({ type: 'moltStart', id: g.next }); }
  }
}

export const feature = {
  id: 'grow', version: 1, order: 90,
  init(world, S) { applyStats(S, world); return newGrowth(); },
  step: (S, world, dt, ev, api) => stepGrowth(S, world, dt, ev, api.isLive(S)),
  commands: {
    evolve: { doc: 'id: pick the evolution (content/evolutions.js) the cafe takes at its next molt, once the Growth bar is full (sim/growth.js)',
      run: (S, world, p, c, ev) => evolveCommand(S, world, p, c.id, ev) },
  },
};
