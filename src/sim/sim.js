// The cafe run's game rules. No three.js, no DOM, no clocks: the whole game is a plain-data state that
// advances in fixed ticks. A client (the prototype page) and, later, a multiplayer server both run this.
//
//   const world = makeWorld(CONTENT);                 // static terrain + rocks, rebuilt from content anywhere
//   const S = newGame(world, { seed: 1 });            // plain JSON-safe state
//   addPlayer(S, world, 'p1');
//   const events = tick(S, world, [{ pid: 'p1', type: 'enter', station: 'steer' }]);
//
// Commands are the only way players change the game (see COMMANDS below). Each tick applies the queued
// commands in order, then advances everything by TICK seconds and returns what happened as events, which
// the client turns into toasts, sounds and effects. Same state + same commands = same result.
import { clamp, lerp, angDiff, ease } from './math.js';
import { isStyleCode, cleanName } from '../content/spirit-style.js';
import { rand, range, pick } from './rng.js';
import { newBrew, stirTap, pourHold, pickSpore, brewTick, gameOf } from './brew.js';
import { newAvatar, stepAvatar, AVATAR_DT } from './avatar.js';
import { stepBeast } from './beast.js';
import { unroll } from './orb.js';
import { newWaiter, stepWaiter } from './waiter.js';
import { perchWalls, tryScramble, stepScramble } from './perches.js';
import { climbBefore } from './climb.js';
import { swimBefore } from './swim.js';
import { packCfg, matchingIngredient } from './forage.js';
import { rideClaws } from './claw.js';
import { newBird, stepBird, stepPerched, perchSpot, birdCfg } from './bird.js';
import { newKite, stepKite, kiteAnchor } from './kite.js';
import { feralTower, hitTower } from './towers.js';
import { wavesOn } from './waves.js';
import { stepWalker, inTown, avatarUpgrades } from './town.js';
import * as FEATURE_LIST from './features.js';
import { newProgress, cafeStats, molting, stationLocked, hasBot } from './growth.js';
import { levelCfg, handsOf } from './levels.js';
import { barYield, barHolds, barPour, barServorHelps } from './bar.js';
import { lineSpots } from './line.js';
import { navigate as crewNavigate, dozing, servorPick, breworPick, breworIngredient, launchorPick } from './crew.js';
import { patronOf, pickKind, pickWant, initPatron, patienceOf, refusesWhite, flying, moveSpeed, patronTick, servedOne } from './patrons.js';

export const TICK_HZ = 30, TICK = 1 / TICK_HZ;
// the core state's version. Features keep their own (feature.version, recorded in S.fv), so a new feature doesn't bump this.
export const STATE_VERSION = 9;   // 2: crowds (groups and rush hour); 3: patron kinds; 4: foraging (plants, pack, pantry); 5: the map (fog, markers); 6: bramble mazes (shadows, hearts); 7: towers, waves, ledger; 8: the Waiter's energy caches and bombs; 9: the cafe's progress (S.prog: stage, evolutions, pebbles) and numbers (S.cafe.stats)

// feature modules (sim/features.js), in tick order, and the ones that use each hook (hooks run in the same order)
const FEATURES = Object.values(FEATURE_LIST).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
const HOOK_NAMES = ['beetleMoved', 'avatarMoved', 'airMoved', 'avatarStepped', 'targets', 'hit', 'leftOutside', 'hold', 'notice', 'canServe', 'serveBonus', 'landed', 'freeze', 'brewDone', 'tipScale', 'patience'];
const HOOKS = Object.fromEntries(HOOK_NAMES.map(h => [h, FEATURES.filter(f => f[h])]));
const FEATURE_COMMANDS = Object.fromEntries(FEATURES.flatMap(f => Object.entries(f.commands || {})));
// is the whole game held still (the shared pause, sim/pause.js)? Then a tick takes only movement input and the
// feature commands marked frozen: true, and nothing moves on, not even S.tick
export const isFrozen = (S, world) => HOOKS.freeze.some(f => f.freeze(S, world));

// command types a player can send, with their fields
export const COMMANDS = {
  stick: 'x, y in -1..1: held movement (deck walk, steering, launcher swivel with x)',
  use: 'enter the station whose pad you stand on (kind: the avatar, at the Exit), or leave the one you work',
  enter: "station: work a station (only one player per station); at 'exit', kind: 'beast' | 'waiter' picks the avatar you step out as",
  leave: 'go back to the deck (from outside only when your avatar is back at the hatch: nearHatch)',
  drink: 'i: serve (Counter; sid: hand it to that patron in line), load (Launch; 3 = the basic white brew), brew (Brew), or toggle bot i (Automate)',
  fire: 'x, z: lob the loaded drink at a ground point (Launch)',
  brewTap: 'Stir, or pick the oldest ripe-ish bulb',
  brewHold: 'on: press or release the dew leaf',
  pickSpore: 'k: pick moss bulb k',
  avatar: 'x, z (world-space wish, length 0..1), jump (held); the Bird also y (climb or dive, -1..1), twirlN (count of Twirl presses; sim/bird.js); Beast also tail (held) with tx, tz (the tail swing wish, world space), pounce (held), pounceN (count of Pounce presses), pounceYaw, pounceDist (0..1, while aimed by a thumb slide; sim/pounce.js); Waiter also bow, bomb, squeeze (held), aimYaw, aimPitch, bombYaw + bombDist (0..1, while the bomb is aimed): drive your avatar while out through the Exit hatch, or your kite at the Kite station',
  avatarTap: "act: 'jump' | 'roll' | 'attack' | 'lock' | 'cycle' (dir -1 / 1) | 'bomb' (a press of Bomb) | 'shot' (a quick Bow press while locked on); lock with id locks that spirit: a quick press, never lost between sends",
  avatarKind: "kind: 'beast' | 'waiter' | 'overseer': the avatar you step out as next time (ignored while outside: you pick at the hatch and keep it until you are back in)",
  look: 'code: your spirit style code from the spirit maker (content/spirit-style.js); everyone draws your spirit with it',
  name: 'name: what the others see over your spirit (cleanName: plain text, 12 characters at most)',
  // ...and each feature's own commands (sim/features.js)
  ...Object.fromEntries(Object.entries(FEATURE_COMMANDS).map(([k, c]) => [k, c.doc])),
};
// avatars a player can pick at the Exit hatch, and how each is made
const AVATAR_MAKERS = {
  beast: (S, at) => newAvatar('beast', at),
  waiter: (S, at) => newWaiter({ ...at, seed: 1 + pick(S, 1e6) }),
  overseer: (S, at) => newBird(at),   // the Bird (its id is older than its name)
};
const TAP_ACTS = ['jump', 'roll', 'attack', 'lock', 'cycle', 'bomb', 'shot'];

// ---------------------------------------------------------------- setup
// progress: the family's save (sim/progress.js): the cafe's stage and evolutions; none = a fresh cafe
export function newGame(world, { seed = 1, phase = 'play', progress = null } = {}) {
  const { balance: BAL, route: RT, bots } = world.content, nav = world.bot.nav;
  const S = {
    v: STATE_VERSION, tick: 0, time: 0, rng: seed | 0, phase, nextId: 1, route: RT.key ?? RT.id,   // route: the road this world is (content/roads.js)
    beetle: { x: RT.start.x, z: RT.start.z, h: RT.start.h, y: 0, pitch: 0, speed: 0, phase: 0 },
    cafe: {
      glow: BAL.glow.start, max: BAL.glow.max, rack: [...BAL.rack.start], served: 0, ferals: 0,
      open: false, stillT: 0, navIdx: 1, navOpen: null, navOpenCD: nav.open.firstCooldown,
      bots: Object.fromEntries(bots.map(b => [b.id, false])), servT: 0, lobT: 0, lobAim: 0, turretYaw: 0, cling: 0, stumble: 0,
      brew: null, botBrew: null,
    },
    players: {}, spirits: [], projectiles: [],
    crowd: { groupT: BAL.crowds.group.first, rushT: BAL.crowds.rush.first, rush: null, boss: false },
    ledger: {}, fv: {},
    prog: newProgress(world, progress),   // the family's save: stage, evolutions, pebbles (sim/growth.js)
  };
  for (const f of FEATURES) if (f.init) { S[f.id] = f.init(world, S); S.fv[f.id] = f.version || 1; }
  const P = RT.patrons;
  for (let i = 0; i < P.count; i++) { const z = P.firstZ + i * P.every + rand(S) * P.jitterZ, x = (rand(S) - 0.5) * P.spreadX; spawnSpirit(S, world, x, z); }
  for (const [x, z] of RT.town.spirits) spawnSpirit(S, world, x, z, true);
  return S;
}
export function addPlayer(S, world, id) {
  const [ax, az] = world.content.balance.deck.start;
  S.players[id] ??= { id, mode: 'deck', ax, az, stick: { x: 0, y: 0 }, ammo: world.content.whiteAmmo, fireCD: 0, launchYaw: 0, pack: [] };
  return S.players[id];
}
export function removePlayer(S, id) { leave(S, id); delete S.players[id]; }
// back on the ship's deck at once, from a station or from outside (as if in through the hatch: the forage pack is emptied).
// Only the online room uses it, for a player who comes back after a drop and picks the ship (worker/room-core.js);
// it is not a command, so nobody skips the walk back to the hatch.
export function sendHome(S, world, id, ev = []) {
  const p = S.players[id]; if (!p) return ev;
  leave(S, id, world, ev);
  [p.ax, p.az] = world.content.balance.deck.start; p.stick = { x: 0, y: 0 };
  return ev;
}

// kind: a patron id from content/patrons.js, or PLAIN; picked by weight for the spot's route progress unless given
function spawnSpirit(S, world, x, z, decor = false, o = {}) {
  const { spirits: SP } = world.content.balance, RT = world.route;
  const kind = o.kind ?? pickKind(S, world, decor ? 0.1 : clamp((z - RT.start.z) / (RT.town.z - RT.start.z), 0, 1));
  const s = { id: S.nextId++, kind, want: o.want ?? pickWant(S, world, kind), seed: 1 + pick(S, 98), x, z, y: world.hgt(x, z), vx: 0, vz: 0, wvx: 0, wvz: 0,
    need: o.need ?? range(S, ...SP.need), drain: range(S, ...SP.drain), state: decor ? 'decor' : 'wander', patience: SP.patience, since: 0,
    hitCD: 0, stun: 0, fade: 0, t: rand(S) * 10, whiteHits: 0, decor };
  initPatron(S, world, s);
  if (o.crowd) { s.crowd = o.crowd; if (s.need < SP.craveBelow) s.state = 'crave'; }
  if (o.grp != null) s.grp = o.grp;   // one of a group (stepCrowds)
  S.spirits.push(s); return s;
}

// ---------------------------------------------------------------- crowds: occasional groups and rush hour swarms
// A group is a few spirits of one kind that turn up together, already craving, all wanting the same drink. Rush hour is a
// swarm that arrives over several seconds. The Navigator bot stops to open the cafe for most groups and every rush.
function stepCrowds(S, world, dt, ev) {
  const K = world.content.balance.crowds, B = S.beetle, X = S.crowd, half = world.route.halfWidth;
  const room = B.z < world.route.town.z - K.notWithin;
  const at = (dz, dx) => ({ x: clamp(B.x + dx, -half + 3, half - 3), z: B.z + dz });
  X.groupT -= dt; if (!X.rush) X.rushT -= dt;
  // crowd spirits left far behind wander off (keeps the state small on long runs)
  for (let i = S.spirits.length - 1; i >= 0; i--) { const o = S.spirits[i]; if (o.crowd && o.z < B.z - K.dropBehind) S.spirits.splice(i, 1); }
  if (X.groupT <= 0 && room && !X.rush) {
    const G = K.group; X.groupT = range(S, ...G.every);
    // one kind that comes in groups, one drink (and, read at the Bar, one mood: sim/bar.js), so one round serves them all
    // (the unified design: a group shares one colour and one tell). grp: the first one's id, on each of them
    const kind = pickKind(S, world, routeProgress(S, world), 'group'), n = G.size[0] + pick(S, G.size[1] - G.size[0] + 1), want = pickWant(S, world, kind), c = at(range(S, ...G.ahead), range(S, -half * 0.6, half * 0.6));
    const grp = S.nextId;
    for (let k = 0; k < n; k++) spawnSpirit(S, world, c.x + range(S, -G.spread, G.spread), c.z + range(S, -G.spread, G.spread), false,
      { crowd: 'group', kind, need: range(S, ...G.need), want, grp });
    ev.push({ type: 'group', n, want, kind, grp });
    navCrowd(S, world, 'group', ev);
  }
  if (!X.rush && X.rushT <= 0 && room && !wavesOn(world)) {   // swarm waves take rush hour's place (sim/waves.js)
    const R = K.rush; X.rush = { t: 0, n: R.size[0] + pick(S, R.size[1] - R.size[0] + 1), made: 0 };
    ev.push({ type: 'rush', n: X.rush.n });
    navCrowd(S, world, 'rush', ev);
  }
  if (X.rush) {
    const R = K.rush, r = X.rush; r.t += dt;
    while (r.made < r.n && r.made < r.n * r.t / R.over) {
      const p = at(range(S, ...R.ahead), range(S, -half, half)); r.made++;
      spawnSpirit(S, world, p.x, p.z, false, { crowd: 'rush', need: range(S, ...R.need) });
    }
    if (r.made >= r.n && r.t > R.over + R.linger) { X.rush = null; X.rushT = range(S, ...R.every); ev.push({ type: 'rushOver' }); }
  }
  // the boss, Old Hollow, walks in once, partway along the route
  const BO = world.patrons.hollow?.sim.boss;
  if (BO && !X.boss && room && routeProgress(S, world) >= BO.at) {
    X.boss = true; const p = at(BO.ahead, range(S, -half * 0.4, half * 0.4));
    const s = spawnSpirit(S, world, p.x, p.z, false, { kind: 'hollow', crowd: 'boss', need: range(S, ...K.group.need) });
    ev.push({ type: 'boss', sid: s.id, kind: 'hollow' });
  }
}
// the Navigator opens the cafe for a crowd (if it is on, nobody is steering or serving, and there is Glow to spare)
function navCrowd(S, world, why, ev) {
  const C = S.cafe, O = world.bot.nav.open;
  if (!isLive(S) || !C.bots.nav || workerAt(S, 'steer') || workerAt(S, 'counter') || workerAt(S, 'bar') || C.glow < O.minGlow) return;
  if (C.navOpen) { if (why === 'rush') C.navOpen.crowd = 'rush'; return; }
  if (why === 'group' && rand(S) >= O.groupChance) return;
  C.navOpen = { t: 0, crowd: why }; ev.push({ type: 'navStop', big: false, crowd: why });
}

// ---------------------------------------------------------------- queries (pure; the client uses them too)
export const fwd = B => ({ x: Math.sin(B.h), z: Math.cos(B.h) });
export const right = B => ({ x: -Math.cos(B.h), z: Math.sin(B.h) });
export function queue(S) { return S.spirits.filter(s => s.state === 'wait' || s.state === 'impatient').sort((a, b) => a.since - b.since); }
export function stationOf(world, id) { return world.content.stations.find(s => s.id === id); }
export function nearPad(world, p) { const r = world.content.balance.deck.padRadius; return world.content.stations.find(st => !st.hidden && Math.hypot(p.ax - st.x, p.az - st.z) < r) || null; }   // (a hidden station has no pad: content/stations.js)
export function workerAt(S, station) { return Object.values(S.players).find(p => p.mode === station) || null; }
export function rackCount(S, i) { return S.cafe.rack.filter(r => r === i).length; }
export function routeProgress(S, world) { const RT = world.route; return clamp((S.beetle.z - RT.start.z) / (RT.town.z - RT.start.z), 0, 1); }
export const isLive = S => S.phase === 'play';
// beetle-local point (x right-negative, y up, z forward) to world
export function beetleToWorld(B, lx, ly, lz, h = B.h) { const c = Math.cos(h), s = Math.sin(h); return { x: B.x + lx * c + lz * s, y: B.y + ly, z: B.z - lx * s + lz * c }; }
// where a drink leaves the launcher when aimed at (tx, tz)
export function launcherOrigin(S, world, tx, tz) {
  const B = S.beetle, L = world.cafe.launcher, base = beetleToWorld(B, 0, L.y, L.z), a = Math.atan2(tx - base.x, tz - base.z);
  return { x: base.x + Math.sin(a) * L.reach, y: base.y, z: base.z + Math.cos(a) * L.reach };
}

// ---------------------------------------------------------------- one tick
export function tick(S, world, commands = [], dt = TICK) {
  const ev = [];
  for (const c of commands) applyCommand(S, world, c, ev);
  if (isFrozen(S, world)) return ev;
  S.tick++; S.time += dt;
  const live = isLive(S);
  for (const s of STEPS) if (live || !s.live) s.step(S, world, dt, ev, API);
  if (isLive(S)) {
    if (S.beetle.z >= world.route.town.z) { S.phase = 'won'; ev.push({ type: 'won' }); }
    else if (S.cafe.glow <= 0) { S.phase = 'lost'; ev.push({ type: 'lost' }); }
  }
  return ev;
}

// The steps of a tick, in order: the core's, with each feature's slotted in by its order (sim/features.js).
// live: only while a run is on.
const CORE_STEPS = [
  { id: 'crowds', order: 10, live: true, step: stepCrowds },
  { id: 'beetle', order: 20, step: stepBeetle },
  { id: 'spirits', order: 30, step: stepSpirits },
  { id: 'bots', order: 40, step: stepBots },
  { id: 'projectiles', order: 50, step: stepProjectiles },
  { id: 'players', order: 60, step: stepPlayers },
  { id: 'brew', order: 70, step: (S, world, dt, ev) => { if (S.cafe.brew) for (const e of brewTick(S, S.cafe.brew, world.content.balance.brew, dt)) brewEvent(S, world, e, ev); } },
];
const STEPS = [...CORE_STEPS, ...FEATURES.filter(f => f.step)].sort((a, b) => a.order - b.order);

// ---------------------------------------------------------------- commands
function applyCommand(S, world, c, ev) {
  const p = S.players[c.pid]; if (!p) return;
  if (c.type === 'stick') { applyMove(p, c); return; }
  if (c.type === 'look') { if (isStyleCode(c.code)) p.look = c.code; return; }   // any time, even on the title card
  if (c.type === 'name') { p.name = cleanName(c.name); return; }
  if (!isLive(S)) {   // between runs only the feature commands that name the phase run (town: sim/town.js)
    const fc = Object.hasOwn(FEATURE_COMMANDS, c.type) && FEATURE_COMMANDS[c.type]; if (fc?.phases?.includes(S.phase)) fc.run(S, world, p, c, ev, API); return;
  }
  if (isFrozen(S, world) && !MOVE_COMMANDS.includes(c.type) && !FEATURE_COMMANDS[c.type]?.frozen) return;   // paused: taps and presses are dropped, held sticks still register
  if (Object.hasOwn(FEATURE_COMMANDS, c.type)) { FEATURE_COMMANDS[c.type].run(S, world, p, c, ev, API); return; }
  switch (c.type) {
    case 'use': if (p.mode === 'deck') { const st = nearPad(world, p); if (st) enter(S, world, p, st.id, ev, c.kind); } else if (canLeave(S, world, p, ev)) leave(S, p.id, world, ev); break;
    case 'enter': if (canLeave(S, world, p, ev)) enter(S, world, p, c.station, ev, c.kind); break;
    case 'leave': if (canLeave(S, world, p, ev)) leave(S, p.id, world, ev); break;
    case 'drink': drinkAction(S, world, p, c.i | 0, ev, Number.isInteger(c.sid) ? c.sid : null); break;
    case 'fire': fire(S, world, p, +c.x, +c.z, ev); break;
    case 'brewTap': { const b = S.cafe.brew; if (!brewing(p) || !b) break;
      if (gameOf(b) === 'stir') brewEvent(S, world, stirTap(S, b, world.content.balance.brew), ev);
      else if (gameOf(b) === 'pick') brewEvent(S, world, pickSpore(b), ev);
      break; }
    case 'brewHold': { const b = S.cafe.brew; if (!brewing(p) || !b || gameOf(b) !== 'pour') break; brewEvent(S, world, pourHold(S, b, world.content.balance.brew, !!c.on), ev); break; }
    case 'pickSpore': { const b = S.cafe.brew; if (!brewing(p) || !b || gameOf(b) !== 'pick') break; brewEvent(S, world, pickSpore(b, c.k | 0), ev); break; }
    case 'avatar': applyMove(p, c); break;
    case 'avatarTap': { if (p.mode !== 'exit' || !p.av || !TAP_ACTS.includes(c.act)) break;
      p.avTaps ??= []; if (p.avTaps.length < 8) p.avTaps.push({ act: c.act, dir: Math.sign(+c.dir || 0), id: c.id ?? null }); break; }
    case 'avatarKind': if (p.mode !== 'exit') pickAvatar(world, p, c.kind); break;   // no swapping outside (Moss, 2026-12-16)
  }
}
// the cauldron's games are played at Brew, and at the Bar (sim/bar.js)
const brewing = p => p.mode === 'brew' || p.mode === 'bar';
const pickAvatar = (world, p, kind) => { if (Object.hasOwn(AVATAR_MAKERS, kind) && world.content.avatars[kind]) p.avKind = kind; };
// is my avatar back by the hatch, close enough to climb in? (balance.avatar.returnReach)
export function nearHatch(S, world, p) {
  if (p.mode !== 'exit' || !p.av) return true;
  const A = world.content.balance.avatar, h = beetleToWorld(S.beetle, ...A.out);
  return Math.hypot(p.av.x - h.x, p.av.z - h.z) <= A.returnReach;
}
// outside, Leave (or going to any station) only works back at the hatch; far off it says so with a tooFar event
function canLeave(S, world, p, ev) {
  if (nearHatch(S, world, p)) return true;
  ev.push({ type: 'tooFar', pid: p.id }); return false;
}
// leave() itself has no distance check (only the player's own commands do), so game rules can still bring you in
function enter(S, world, p, id, ev, kind) {
  const st = stationOf(world, id); if (!st || p.mode === id) return;
  if (stationLocked(S, id)) { ev.push({ type: 'locked', pid: p.id, station: id }); return; }   // the larva has no launcher yet (sim/growth.js)
  if (id === 'exit' && kind !== undefined) pickAvatar(world, p, kind);   // pick the avatar on the way out
  const other = !st.multi && workerAt(S, id); if (other && other !== p) { ev.push({ type: 'stationBusy', pid: p.id, station: id }); return; }
  if (p.mode !== 'deck') leave(S, p.id, world, ev);
  p.mode = id; p.ax = st.x; p.az = st.z;
  if (id === 'exit') {   // step out of the hatch as your avatar, facing away from the cafe's left flank
    const A = world.content.balance.avatar, B = S.beetle, o = beetleToWorld(B, ...A.out);
    const kind = Object.hasOwn(AVATAR_MAKERS, p.avKind) ? p.avKind : A.kind;
    p.av = AVATAR_MAKERS[kind](S, { x: o.x, y: world.hgt(o.x, o.z), z: o.z, heading: B.h + Math.PI / 2 }); p.avIn = { x: 0, z: 0, jump: false }; p.avTaps = [];
  }
  if (id === 'kite') {   // up from the tie point on the cafe's back, drifting out behind it as it rises (sim/kite.js)
    const a = kiteAnchor(S, world), K = world.content.balance.kite, B = S.beetle;
    p.av = newKite({ ...a, heading: B.h + Math.PI, vx: -Math.sin(B.h) * K.launch, vz: -Math.cos(B.h) * K.launch }); p.avIn = { x: 0, z: 0 };
  }
  if (id === 'launch') { if (!isAmmo(S, world, p.ammo)) p.ammo = world.content.whiteAmmo; p.launchYaw = S.beetle.h; }
  ev.push({ type: 'entered', pid: p.id, station: id });
}
function leave(S, pid, world = null, ev = []) {
  const p = S.players[pid]; if (!p || p.mode === 'deck') return;
  if (S.cafe.brew && S.cafe.brew.by === pid) S.cafe.brew = null;
  if (p.mode === 'exit') { if (world) for (const f of HOOKS.leftOutside) f.leftOutside(S, world, p, ev, API); delete p.av; delete p.avIn; delete p.avTaps; }   // back in through the hatch (forage: emptying the pack)
  if (p.mode === 'kite') { delete p.av; delete p.avIn; }   // reeled back in
  p.mode = 'deck';
}
// loaded ammo is still usable: white always is, a coloured drink while the rack has one
function isAmmo(S, world, i) { return i === world.content.whiteAmmo || S.cafe.rack.includes(i) || (i === specialAmmo(world) && S.bar?.specials?.length > 0); }
// the launcher's load for a boss's special, brewed and garnished at the Bar (sim/bar.js); -1 without a Bar
const specialAmmo = world => world.content.balance.bar?.specialAmmo ?? -1;
function drinkAction(S, world, p, i, ev, sid = null) {
  if (i < 0 || (i > 2 && p.mode !== 'automate' && !(p.mode === 'launch' && (i === world.content.whiteAmmo || i === specialAmmo(world))))) return;
  if (p.mode === 'counter') serveAtCounter(S, world, i, p.id, ev, sid);
  else if (p.mode === 'launch') p.ammo = i;
  else if (p.mode === 'bar' && barPour(S, world, p, i, ev, API)) return;   // in a wave, one tap pours a rack batch (sim/bar.js)
  else if (p.mode === 'brew' || (p.mode === 'bar' && (!S.bar?.order || barYield(S, world, p.id, i, API)))) startBrew(S, world, p, i, ev);   // at the Bar, a batch for the rack while nobody's order is on, or yours hasn't started (sim/bar.js)
  else if (p.mode === 'automate') {   // a bot the cafe doesn't have yet (its evolution, content/bots.js evo) stays off
    const bot = world.content.bots[i]; if (!bot || (!S.cafe.bots[bot.id] && !hasBot(S, bot))) return;
    S.cafe.bots[bot.id] = !S.cafe.bots[bot.id]; ev.push({ type: 'bot', bot: bot.id, on: S.cafe.bots[bot.id] });
  }
}
function takeDrink(S, i) { const k = S.cafe.rack.indexOf(i); if (k < 0) return false; S.cafe.rack.splice(k, 1); return true; }
// every Glow change goes through here, tallied by what it was for (S.ledger: tips, walk, bots, brew, shots, losses, energy (the Waiter's caches),
// towers, salvage, bounty, savings); the tally goes out with each cleared wave and starts again (sim/waves.js)
function addGlow(S, v, why = 'other') {
  const g = S.cafe.glow; S.cafe.glow = clamp(g + v, 0, S.cafe.max);
  if (S.ledger && S.cafe.glow !== g) S.ledger[why] = (S.ledger[why] || 0) + S.cafe.glow - g;
}
// the cafe's numbers for its stage and evolutions (sim/growth.js cafeStats)
const stats = (S, world) => S.cafe.stats || (S.cafe.stats = cafeStats(world, S.prog));
// how far spirits notice the cafe, x: its stats (the Quiet evolution), and features (resting hides it: sim/rest.js)
const notice = (S, world) => HOOKS.notice.reduce((k, f) => k * f.notice(S, world), stats(S, world).notice);
const shellTop = (S, world) => stats(S, world).shellTop ?? world.cafe.shellTop;
// what features may call back into (sim/features.js lists them and documents this)
const API = { addGlow, leave: (...a) => leave(...a), whiteHit: (...a) => whiteHit(...a), isLive, beetleToWorld, workerAt, queue,
  drinkHit: (...a) => drinkHit(...a), takeDrink: (...a) => takeDrink(...a),   // a drink splashes a spirit; take one off the rack
  spawn: (S, world, x, z, o) => spawnSpirit(S, world, x, z, false, o),     // a patron spirit (o: as spawnSpirit's)
  opened: (S, world, ev) => navCrowd(S, world, 'rush', ev),               // the Navigator opens up for a rush
  targets: (S, world, at) => avatarTargets(S, world, at),                  // what an avatar's hit could land on near at { x, z }
  avatarHits: (S, world, p, evs, ev) => avatarHits(S, world, p, evs, ev),   // land player p's hit events (as the Waiter's and the tail's)
  serve: (...a) => makeContent(...a) };   // a drink went down: (S, world, s, tip, how, by, ev, o) tips, counts a serving, the served event (the Bar: sim/bar.js)   // land player p's hit events (as the Waiter's and the tail's)
// a drink went down: tips Glow; content once it has had all its servings, otherwise it wants another
// (o: more for the served event, e.g. aimed: handed to that patron at the window)
function makeContent(S, world, s, tip, how, by, ev, o = null) {
  const k = HOOKS.tipScale.reduce((m, f) => m * (f.tipScale(S, world, s, how, by) ?? 1), 1);   // fussy kinds, best seats (sim/favours.js)
  if (k !== 1) tip = Math.round(tip * k);
  const want = s.want; addGlow(S, tip, 'tips'); S.cafe.served++;
  const full = servedOne(S, world, s);
  ev.push({ type: 'served', sid: s.id, want, tip, how, by, left: s.left, ...o });
  if (full) { s.state = 'content'; s.fade = 0; return; }
  if (s.state === 'impatient') s.state = 'wait';
  if (s.state === 'wait') s.patience = patienceOf(world, s);
  else s.state = 'crave';   // a feral one calms down for the next drink
}
// serve drink i at the window: to the first patron in line who wants it and will take it now, or (sid) handed to
// that patron (sim/orders.js: tickets, special requests, the streak and the kinds' ways of taking a drink, through
// the canServe and serveBonus hooks)
const willTake = (S, world, q) => HOOKS.canServe.every(f => f.canServe(S, world, q) !== false);
function serveAtCounter(S, world, i, by, ev, sid = null) {
  const T = world.content.balance.tips, bot = by === 'serv';
  if (world.content.balance.counter.onlyWhenOpen && !S.cafe.open) { if (!bot) ev.push({ type: 'cafeNotOpen', pid: by }); return false; }
  const takes = q => willTake(S, world, q);
  let s;
  if (sid != null) {
    s = queue(S).find(q => q.id === sid);
    if (!s) { ev.push({ type: 'nobodyWants', i, pid: by }); return false; }
    if (s.want !== i) { if (rackCount(S, i)) ev.push({ type: 'notTheirs', sid, i, by, pid: by, hand: true }); else ev.push({ type: 'outOf', i, pid: by }); return false; }
    if (!takes(s)) { ev.push({ type: 'deflected', sid, by, pid: by, hand: true }); return false; }
  } else s = queue(S).find(q => q.want === i && takes(q));
  if (!s) { if (!bot) ev.push({ type: 'nobodyWants', i, pid: by }); return false; }
  if (!takeDrink(S, i)) { if (!bot) ev.push({ type: 'outOf', i, pid: by }); return false; }
  const quick = s.patience > T.quickAbove, how = bot ? 'servor' : quick && s.state === 'wait' ? 'quick' : 'counter', aimed = sid != null && !bot;   // (the Servor picks its patron, but doesn't hand over)
  let tip = s.state === 'impatient' ? T.impatient : quick ? T.quick : T.served, bonus = 0;
  for (const f of HOOKS.serveBonus) bonus += f.serveBonus(S, world, s, { i, by, how, aimed, tip }, ev, API) || 0;
  makeContent(S, world, s, tip + bonus, how, by, ev, { aimed, ...(bonus && { bonus }) });
  return true;
}
function startBrew(S, world, p, i, ev) {
  const C = S.cafe, B = world.content.balance;
  if (C.brew) return;   // (the Brewor keeps its own batch going beside you: S.cafe.botBrew, stepBots)
  if (C.rack.length >= stats(S, world).rack) { ev.push({ type: 'rackFull', pid: p.id }); return; }
  if (C.glow < B.brew.cost + B.brew.minGlowAfter) { ev.push({ type: 'lowGlow', pid: p.id }); return; }
  addGlow(S, -B.brew.cost, 'brew');
  C.brew = newBrew(S, i, p.id, B.brew, handsOf(S, world, p.id));   // quick Hands get wider windows (sim/levels.js)
  const ing = useIngredient(S, world, i); if (ing >= 0) C.brew.ing = ing;
  ev.push({ type: 'brewStart', i, pid: p.id, ...(ing >= 0 && { ing }) });
}
function brewEvent(S, world, e, ev) {
  if (!e) return; const b = S.cafe.brew; ev.push({ ...e, pid: b && b.by });
  if (b && b.done) finishBrew(S, world, b, ev);
}
// take drink i's matching ingredient off the pantry shelf for a bigger batch; returns its index or -1
function useIngredient(S, world, i) { const k = matchingIngredient(S, world, i); if (k >= 0) S.cafe.pantry[k]--; return k; }
const brewBonus = (world, b) => b.ing != null && b.ing >= 0 ? world.content.balance.forage.brewBonus : 0;
function finishBrew(S, world, b, ev) {
  if (b.order != null && HOOKS.brewDone.some(f => f.brewDone(S, world, b, ev, API))) { S.cafe.brew = null; return; }   // brewed to order: that patron's bottle (sim/bar.js)
  const B = world.content.balance, st = stats(S, world), made = B.brew.yields[b.hits] + brewBonus(world, b) + st.brewExtra; let kept = 0;
  for (let k = 0; k < made; k++) if (S.cafe.rack.length < st.rack) { S.cafe.rack.push(b.type); kept++; }
  ev.push({ type: 'brewed', i: b.type, kept, by: b.by });
  S.cafe.brew = null;
}
// throw drink i from the launcher at ground point (x, z); the player and Launchor share this
function launchDrink(S, world, i, x, z, by) {
  const L = world.content.balance.launch, B = S.beetle;
  let sp = null;
  if (i === specialAmmo(world)) { sp = S.bar?.specials?.shift(); if (!sp) return null; i = sp.i; }   // a boss's special from the Bar: its drink, with the topping on (sim/bar.js)
  else if (i === world.content.whiteAmmo) addGlow(S, -L.white.glow, 'shots');   // the white brew costs Glow instead of a rack drink
  else if (!takeDrink(S, i)) return null;
  const dx = x - B.x, dz = z - B.z, d = Math.hypot(dx, dz);
  if (d > L.range) { x = B.x + dx / d * L.range; z = B.z + dz / d * L.range; }
  const ty = world.hgt(x, z), o = launcherOrigin(S, world, x, z);
  const T = clamp(Math.hypot(x - o.x, z - o.z) * L.flightPerUnit, ...L.flight), g = L.gravity;
  const p = { id: S.nextId++, i, x: o.x, y: o.y, z: o.z, vx: (x - o.x) / T, vy: (ty - o.y - 0.5 * g * T * T) / T, vz: (z - o.z) / T, t: 0, T, g, tx: x, tz: z, by, ...(sp && { sp: sp.ing }) };
  S.projectiles.push(p);
  S.cafe.turretYaw = angDiff(0, Math.atan2(x - B.x, z - B.z) - B.h);
  return p;
}
function fire(S, world, p, x, z, ev) {
  if (p.mode !== 'launch' || p.fireCD > 0 || !Number.isFinite(x) || !Number.isFinite(z)) return;
  const i = p.ammo, L = world.content.balance.launch;
  if (i === world.content.whiteAmmo && S.cafe.glow < L.white.glow + L.white.minGlowAfter) { ev.push({ type: 'lowGlow', pid: p.id }); return; }
  if (!launchDrink(S, world, i, x, z, p.id)) { ev.push({ type: 'noAmmo', i, pid: p.id }); return; }
  p.fireCD = L.cooldown / handsOf(S, world, p.id); if (!isAmmo(S, world, i)) p.ammo = world.content.whiteAmmo;   // out of that colour: back to white
  ev.push({ type: 'launched', i, by: p.id });
}

// ---------------------------------------------------------------- beetle + cafe mode
function stepBeetle(S, world, dt, ev) {
  const B = S.beetle, C = S.cafe, BAL = world.content.balance, nav = world.bot.nav, live = isLive(S);
  let target = 0, turn = 0;
  // a person at the Counter holds the cafe still; at the Bar, only an open cafe with someone to serve (sim/bar.js barHolds): a
  // walking cafe walks on with its shutters shut, the Bar a prep bench (sim/prep.js), and the Steer (or Navigator) picks the stops
  const steerer = live && workerAt(S, 'steer'), server = live && (workerAt(S, 'counter') || workerAt(S, 'bar')), counter = live && (workerAt(S, 'counter') || (workerAt(S, 'bar') && barHolds(S, world)));
  const st = stats(S, world);
  const hold = live && HOOKS.hold.reduce((h, f) => h || f.hold(S, world), false);   // a feature holds it still: 'hide' also shuts the cafe (resting)
  if (live && molting(S)) { /* shedding its skin: it can't walk until the molt is done (sim/growth.js) */ }
  else if (hold) { /* held still (resting: sim/rest.js) */ }
  else if (steerer) { target = -steerer.stick.y * st.steer; turn = -steerer.stick.x; }
  else if (counter) { /* serving: the beetle holds still and opens the cafe */ }
  else if (live && C.bots.nav) {
    const go = crewNavigate(S, world);   // the crew's plan (sim/crew.js): a marker, a hollow, a forage stop, waiting for the family
    if (!go?.urgent && navOpenStep(S, world, dt, ev)) { /* Navigator is holding the cafe open */ }
    else if (go?.hold) { /* waiting: for the family, the Foragor or a molt */ }
    else if (go && !go.path) { turn = go.turn; target = nav.speed * st.steer / BAL.beetle.steerSpeed * go.speed; }
    else {
      const PATH = world.route.path;
      while (C.navIdx < PATH.length - 1 && (Math.hypot(PATH[C.navIdx][0] - B.x, PATH[C.navIdx][1] - B.z) < nav.waypointReach || PATH[C.navIdx][1] < B.z - 1)) C.navIdx++;
      while (C.navIdx > 1 && PATH[C.navIdx - 1][1] > B.z + 3) C.navIdx--;
      const [wx, wz] = PATH[C.navIdx], d = angDiff(B.h, Math.atan2(wx - B.x, wz - B.z));
      turn = clamp(d * 2, -1, 1); target = nav.speed * st.steer / BAL.beetle.steerSpeed * (Math.abs(d) < 0.6 ? 1 : 0.35);
    }
  }
  // cafe mode: opens after a few still seconds, closes as soon as the beetle is driven again (Moss, 2026-12-15)
  const still = live && target === 0 && Math.abs(turn) < 0.05 && Math.abs(B.speed) < 0.2;
  C.stillT = still ? C.stillT + dt : 0;
  if (hold === 'hide') C.stillT = 0;
  if (!C.open && C.stillT > (server ? BAL.cafe.openAfterAtCounter : BAL.cafe.openAfter)) { C.open = true; ev.push({ type: 'cafeOpen', by: C.navOpen ? 'nav' : null }); }
  else if (C.open && (Math.abs(target) > 0.1 || Math.abs(turn) > 0.1 || hold === 'hide')) { C.open = false; ev.push({ type: 'cafeClosed' }); }
  const sand = world.sandW(B.x, B.z), water = world.onLog(B.x, B.z) ? 0 : world.creekBand(B.z);
  const slow = (1 - (sand * BAL.beetle.sandSlow + water * BAL.beetle.waterSlow) * st.terrain) * (1 - Math.min(0.7, C.cling));   // feral inchlings clinging to the legs
  B.speed = lerp(B.speed, target * slow, ease(BAL.beetle.accel, dt));
  B.h += turn * BAL.beetle.turnRate * dt * (0.35 + Math.min(1, Math.abs(B.speed) / 3));
  const f = fwd(B); B.x += f.x * B.speed * dt; B.z += f.z * B.speed * dt;
  for (const r of world.colliders) { const dx = B.x - r.x, dz = B.z - r.z, d = Math.hypot(dx, dz), m = r.r + BAL.beetle.rockPad; if (d < m && d > 0.001) { B.x = r.x + dx / d * m; B.z = r.z + dz / d * m; } }
  for (const f of HOOKS.beetleMoved) f.beetleMoved(S, world, B, API);   // e.g. it walks round the bramble thickets
  const half = world.route.halfWidth;
  B.x = clamp(B.x, -half + BAL.beetle.sideMargin, half - BAL.beetle.sideMargin); B.z = clamp(B.z, 2, world.route.length);
  const onLog = world.onLog(B.x, B.z), gy = onLog ? world.route.log.y : Math.max(world.hgt(B.x, B.z), world.WATER_Y - 0.7);
  B.y = lerp(B.y, gy, ease(10, dt));
  const hf = world.hgt(B.x + f.x * 2, B.z + f.z * 2), hb = world.hgt(B.x - f.x * 2, B.z - f.z * 2);
  B.pitch = lerp(B.pitch, onLog ? 0 : -Math.atan2(hf - hb, 4) * 0.8, ease(5, dt));
  B.phase += Math.abs(B.speed) * dt * 1.7;   // stride: longer, slower plodding steps (Moss 2026-12-15)
  if (live) {
    const botCost = dozing(S, world) ? 0 : world.content.bots.reduce((a, b) => a + (C.bots[b.id] ? b.glowPerSec : 0), 0) * st.bots;   // bedded down, the bots doze
    addGlow(S, -BAL.beetle.glowPerSec * Math.abs(B.speed) / BAL.beetle.steerSpeed * (1 + (sand + water * 1.2) * st.terrain) * st.walk * dt, 'walk');
    if (botCost) addGlow(S, -botCost * dt, 'bots');
  }
}
// Navigator stops to open the cafe when a big line builds up (or now and then); true while it is holding
function navOpenStep(S, world, dt, ev) {
  const C = S.cafe, B = S.beetle, O = world.bot.nav.open;
  const line = queue(S).length, near = S.spirits.filter(s => s.state === 'crave' && Math.hypot(s.x - B.x, s.z - B.z) < O.nearRadius).length;
  C.navOpenCD -= dt;
  if (C.navOpen) {
    C.navOpen.t += dt;
    const rush = C.navOpen.crowd === 'rush', busy = rush && (!!S.crowd.rush || !!S.waves?.active);   // hold open while the rush (or a wave) is still on
    if (C.navOpen.t > (rush ? O.rushMaxHold : O.maxHold) || (C.navOpen.t > O.minHold && !busy && line <= 1 && near <= 1) || C.glow < O.minGlow) { C.navOpen = null; C.navOpenCD = O.cooldown; ev.push({ type: 'navMoveOn' }); return false; }
    return true;
  }
  if (C.navOpenCD > 0 || B.z > world.route.town.z - O.notWithin) return false;
  const big = line >= O.line || near >= O.nearCraving;
  if (big || rand(S) < dt / O.randomEvery) { C.navOpen = { t: 0 }; ev.push({ type: 'navStop', big }); return true; }
  return false;
}

// ---------------------------------------------------------------- spirits
// One state machine for every patron: wander -> crave -> wait (in line) -> impatient (on the shell, sipping Glow),
// or feral; content and leave fade out. Each kind's own tricks come from patrons.js (see there for the fields).
function stepSpirits(S, world, dt, ev) {
  const B = S.beetle, C = S.cafe, SP = world.content.balance.spirits, live = isLive(S), open = C.open;
  const r = right(B), f = fwd(B), cpx = B.x + r.x * 2.9, cpz = B.z + r.z * 2.9, half = world.route.halfWidth;
  const q = queue(S), waiting = q.filter(o => o.state === 'wait').length; let qi = 0, ii = 0; C.ferals = 0; C.cling = 0;
  const spots = lineSpots(S, world, q);   // the line along the bar, or snaking after the walking cafe (sim/line.js); null: the fan below
  // a content Old Hollow calms the patrons around it
  const HO = world.patrons.hollow?.sim, hollows = HO ? S.spirits.filter(o => o.kind === 'hollow' && (o.state === 'wait' || o.state === 'crave')) : [];
  for (const s of [...S.spirits]) {
    const ox = s.x, oz = s.z; s.t += dt; s.hitCD -= dt; s.stun = Math.max(0, s.stun - dt);
    // dozing (the Bird's sleepy brew, sim/sleepy.js counts it down) or under a net (sim/towers.js): stays put, wants and patience wait, no bites
    if ((s.sleep > 0 || s.net) && s.state !== 'content' && s.state !== 'leave' && s.state !== 'decor') { if (s.state === 'feral') C.ferals++; s.wvx = 0; s.wvz = 0; continue; }
    const dB = Math.hypot(s.x - B.x, s.z - B.z), active = live && Math.abs(s.z - B.z) < SP.activeAhead, K = patronOf(world, s)?.sim;
    patronTick(S, world, s, dt, open, dB);
    let calmK = 1; for (const h of hollows) if (h !== s && Math.hypot(h.x - s.x, h.z - s.z) < HO.calmRadius) { calmK = HO.calmPatience; break; }
    let tx = s.x, tz = s.z, sp = 0, ty = world.hgt(s.x, s.z);
    switch (s.state) {
      case 'decor': s.need = 100; break;
      case 'content': s.fade += dt / 3; ty = s.y + dt * 2.2; s.y = ty; if (s.fade >= 1) { S.spirits.splice(S.spirits.indexOf(s), 1); continue; } break;
      case 'leave': s.fade += dt / 2.5; if (s.fade >= 1) { S.spirits.splice(S.spirits.indexOf(s), 1); continue; } tx = s.x + s.vx * 3; tz = s.z - 3; sp = SP.wanderSpeed; break;   // drifted off hungry
      case 'wander':
        if (active) { s.need -= s.drain * dt; if (s.need < SP.craveBelow) s.state = 'crave'; }
        s.vx += (rand(S) - 0.5) * dt * 2; s.vz += (rand(S) - 0.5) * dt * 2; s.vx *= 0.98; s.vz *= 0.98;
        tx = s.x + s.vx; tz = s.z + s.vz; sp = SP.wanderSpeed; break;
      case 'crave': {
        s.need -= s.drain * dt * (open ? SP.openDrain : 1);
        const nk = notice(S, world), csp = open ? SP.craveSpeedOpen : SP.craveSpeed;
        const near = s.hunt ? nk > 0 : dB < (open ? SP.craveRadiusOpen : SP.craveRadius) * nk;   // a hunter (sim/waves.js nests, sim/frenzy.js) knows where the cafe is
        if (near && s.kind === 'duskwing' && s.alt > 0.5) {   // circles the cafe lights, drinking their Glow
          const a = s.t * 0.5 + s.seed; tx = B.x + Math.cos(a) * K.circle; tz = B.z + Math.sin(a) * K.circle; sp = csp;
          if (live && dB < K.lightRadius) addGlow(S, -K.glowDrain * dt, 'losses');
        } else if (near && s.kind === 'strider') {           // too tall for the window: stands off where the launcher can reach it
          const side = (s.seed % 7 - 3) * 1.2; tx = B.x + r.x * K.standOff + f.x * side; tz = B.z + r.z * K.standOff + f.z * side; sp = csp;
        } else if (near) { tx = cpx; tz = cpz; sp = csp; } else { tx = s.x + s.vx; tz = s.z + s.vz; sp = SP.wanderSpeed; }
        if (s.kind !== 'strider' && !(s.kind === 'duskwing' && s.alt > 0.5) && Math.hypot(s.x - cpx, s.z - cpz) < SP.queueRadius + waiting * SP.queueSpacing) {
          s.state = 'wait'; s.since = s.kind === 'hopper' ? S.time - 60 : S.time; s.patience = patienceOf(world, s);   // a hopper hops the queue
        }
        if (s.need <= 0) {
          if (s.kind === 'drifter') { s.state = 'leave'; s.fade = 0; ev.push({ type: 'driftedOff', sid: s.id }); }   // never feral: just fades away
          else { s.state = 'feral'; ev.push({ type: 'feral', sid: s.id, kind: s.kind }); if (s.kind === 'hollow') stomp(S, world, s, ev, true); }
        }
        break; }
      case 'wait': {
        s.need = Math.max(1, s.need - s.drain * 0.3 * dt);
        const patK = HOOKS.patience.reduce((m, f) => m * (f.patience(S, world, s) ?? 1), 1);   // walking beside the moving cafe (sim/prep.js)
        s.patience -= dt * (open ? SP.openPatience : 1) * calmK * patK;
        const k = qi; qi += K?.queueSlots || 1;   // an inchling takes up more of the line
        const side = k ? (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.5 : 0; // the queue fans out in front of the window
        tx = cpx + r.x * (k * 0.9) + f.x * side; tz = cpz + r.z * (k * 0.9) + f.z * side; sp = 7;
        const at = spots?.get(s.id); if (at) [tx, tz] = at;
        if (s.patience <= 0) {
          if (s.kind === 'drifter') { s.state = 'leave'; s.fade = 0; ev.push({ type: 'driftedOff', sid: s.id }); }
          else { s.state = 'impatient'; ev.push({ type: 'impatient', sid: s.id, want: s.want }); if (s.kind === 'hollow') stomp(S, world, s, ev, false); }
        }
        break; }
      case 'impatient': {
        if (live) { addGlow(S, -SP.impatientSipPerSec * dt * (open ? SP.openSip : 1), 'losses'); s.need += SP.impatientRefill * dt; }
        const k = ii++; tx = B.x + r.x * 0.9 + f.x * (-1.2 + k * 0.9); tz = B.z + r.z * 0.9 + f.z * (-1.2 + k * 0.9); ty = B.y + shellTop(S, world); sp = 12;
        if (s.need >= 100) { s.state = 'content'; s.fade = 0; ev.push({ type: 'leftFull', sid: s.id }); }
        break; }
      case 'feral': {
        C.ferals++;
        // a tower nearer than the cafe gets chewed first (sim/towers.js)
        const tw = live && S.towers.length ? feralTower(S, s, dB, SP.feralChase) : null;
        if (tw) {
          if (!s.stun) { tx = tw.x; tz = tw.z; sp = SP.feralSpeed; }
          if (Math.hypot(s.x - tw.x, s.z - tw.z) < SP.feralReachTower && s.hitCD <= 0) {
            s.hitCD = SP.feralHitEvery; hitTower(S, world, tw, s, SP.feralHit * (s.kind === 'pillbug' ? K.ramHit : 1), ev); s.need += 12;
            if (s.need >= SP.feralCalmAt) { s.state = 'crave'; ev.push({ type: 'calmed', sid: s.id }); }
          }
          if (s.cling) s.cling = 0;
          break;
        }
        if (live && (s.hunt ? notice(S, world) > 0 : dB < SP.feralChase * notice(S, world)) && !s.stun) { tx = B.x; tz = B.z; sp = SP.feralSpeed; }
        const close = dB < SP.feralReach * 1.3;
        if (s.kind === 'inchling') { s.cling = live && close ? 1 : 0; if (s.cling) C.cling += K.clingSlow; }    // hangs on a beetle leg
        if (s.kind === 'hopper') { s.cling = live && close ? 1 : 0; if (s.cling) { ty = B.y + shellTop(S, world); tx = B.x + r.x * 0.6; tz = B.z + r.z * 0.6; } }   // rattles about on the shell
        if (live && dB < SP.feralReach && s.hitCD <= 0) {
          s.hitCD = SP.feralHitEvery; const dmg = (open ? SP.feralHitOpen : SP.feralHit) * (s.kind === 'pillbug' ? K.ramHit : 1) * stats(S, world).hit * (molting(S) ? world.content.balance.growth.molt.soft : 1); addGlow(S, -dmg, 'losses'); s.need += 12;
          ev.push({ type: 'feralHit', sid: s.id, dmg, braced: open, kind: s.kind });
          if (s.kind === 'pillbug' && dB > 0.01) { s.x += (s.x - B.x) / dB * K.bounce; s.z += (s.z - B.z) / dB * K.bounce; }   // rams, then bounces off
          if (s.kind === 'hollow') stomp(S, world, s, ev, false);
          if (s.need >= SP.feralCalmAt) { s.state = 'crave'; s.cling = s.kind === 'inchling' || s.kind === 'hopper' ? 0 : s.cling; ev.push({ type: 'calmed', sid: s.id }); }
        }
        break; }
    }
    if (sp) { const mvs = moveSpeed(world, s, sp, dt, s.state) * (s.boost || 1), dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz), mv = Math.min(d, mvs * dt); if (d > 0.01) { s.x += dx / d * mv; s.z += dz / d * mv; } }
    s.x = clamp(s.x, -half + 2, half - 2);
    if (dt > 0) { s.wvx = (s.x - ox) / dt; s.wvz = (s.z - oz) / dt; }
    if (s.state !== 'content') s.y = lerp(s.y, ty, ease(8, dt));
  }
}
// Old Hollow stomps: bots stumble for a moment; turning feral, its frenzy spreads to everyone around it
function stomp(S, world, s, ev, frenzy) {
  const H = world.patrons.hollow.sim; S.cafe.stumble = H.stumble;
  if (frenzy) for (const o of S.spirits) {
    if (o === s || o.decor || o.state === 'content' || o.state === 'leave' || Math.hypot(o.x - s.x, o.z - s.z) > H.stompRadius) continue;
    o.need -= H.stompNeed; if (o.state === 'wander' && o.need < world.content.balance.spirits.craveBelow) o.state = 'crave';
    if (o.state === 'wait') o.patience -= H.stompNeed * 0.3;
  }
  ev.push({ type: 'stomp', sid: s.id, x: s.x, z: s.z, frenzy });
}

// ---------------------------------------------------------------- bots
function stepBots(S, world, dt, ev) {
  const C = S.cafe, live = isLive(S), { serv, brew } = world.bot, BAL = world.content.balance;
  if (C.stumble > 0) { C.stumble = Math.max(0, C.stumble - dt); return; }   // Old Hollow's stomp knocked the bots over
  const awake = live && !dozing(S, world);   // bedded down, the bots doze (sim/crew.js)
  // A person supersedes the bot at its station (Moss, 2026-12-18): the Navigator, the Servor and the Launchor stop
  // while someone works Steer, the Counter or Launch. Only Brew is shared: the Brewor and a person brew side by side.
  // Servor: the patron closest to giving up first, from the rack (sim/crew.js); never the one whose drink the Bar is
  // making (the Brewor runs the Bar to order when nobody is there: sim/bar.js). In a swarm wave it hands rack drinks
  // out beside a person at the Bar, who keeps the rack poured (sim/bar.js barPour)
  if (awake && C.bots.serv && !workerAt(S, 'counter') && (!workerAt(S, 'bar') || barServorHelps(S))) {
    C.servT -= dt;
    if (C.servT <= 0) {
      C.servT = serv.every;
      const mine = S.bar?.order?.sid, line = queue(S), s = (!world.content.balance.counter.onlyWhenOpen || C.open) && servorPick(S, world, line.filter(q => q.id !== mine && C.rack.includes(q.want) && willTake(S, world, q)));
      if (s) serveAtCounter(S, world, s.want, 'serv', ev, s.id);
    }
  }
  // Brewor: brews 2 of what the line and the spirits nearby want most when the rack runs low (sim/crew.js), in its own
  // kettle, whether or not a person is brewing too (and, with nobody at the Bar, it also brews to order there: sim/bar.js)
  const best = awake && C.bots.brew && !C.botBrew && C.rack.length < Math.min(brew.rackBelow, stats(S, world).rack) && C.glow > BAL.brew.cost + brew.glowReserve ? breworPick(S, world) : -1;
  if (best >= 0) {
    addGlow(S, -BAL.brew.cost, 'brew'); C.botBrew = { type: best, t: 0, T: brew.time };
    const ing = breworIngredient(S, world, best); if (ing >= 0) { S.cafe.pantry[ing]--; C.botBrew.ing = ing; }
    ev.push({ type: 'brewStart', i: best, by: 'brew', ...(ing >= 0 && { ing }) });
  }
  if (C.botBrew) {
    const bb = C.botBrew; if (live) bb.t += dt;
    if (bb.t >= bb.T) {
      let kept = 0; const st = stats(S, world); for (let k = 0, n = brew.batch + brewBonus(world, bb) + st.brewExtra; k < n; k++) if (C.rack.length < st.rack) { C.rack.push(bb.type); kept++; }
      ev.push({ type: 'brewed', i: bb.type, kept, by: 'brew' });
      C.botBrew = null;
    }
  }
  // Launchor: lobs at craving and feral spirits beyond the window, ferals first
  C.lobAim = Math.max(0, C.lobAim - dt);
  if (awake && C.bots.lob) launchorStep(S, world, dt, ev);
}
function launchorStep(S, world, dt, ev) {
  const C = S.cafe, B = S.beetle, L = world.bot.lob;
  C.lobT -= dt; if (C.lobT > 0 || workerAt(S, 'launch')) return;
  C.lobT = L.retry;
  const pickd = launchorPick(S, world, API); if (!pickd) return;   // ferals by the family first; leaves the near ones to the window (sim/crew.js)
  const best = pickd.s, LB = world.content.balance.launch, T = clamp(Math.hypot(best.x - B.x, best.z - B.z) * LB.flightPerUnit, ...LB.flight);
  if (!launchDrink(S, world, pickd.i, best.x + best.wvx * T, best.z + best.wvz * T, 'lob')) return;
  C.lobT = L.every; C.lobAim = L.aimTime;
  ev.push({ type: 'launched', i: pickd.i, by: 'lob' });
}

// ---------------------------------------------------------------- projectiles
function stepProjectiles(S, world, dt, ev) {
  const DW = world.patrons.duskwing?.sim, wings = DW && S.projectiles.length ? S.spirits.filter(s => flying(s) && (s.state === 'crave' || s.state === 'wander' || s.state === 'feral')) : [];
  for (const p of [...S.projectiles]) {
    p.t += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
    const w = p.t > 0.15 && wings.find(s => Math.hypot(s.x - p.x, s.y + s.alt * DW.altitude - p.y, s.z - p.z) < DW.snatch);
    if (w) { snatch(S, world, w, p, ev); S.projectiles.splice(S.projectiles.indexOf(p), 1); continue; }
    if (p.t >= p.T) { land(S, world, p, ev); S.projectiles.splice(S.projectiles.indexOf(p), 1); }
  }
}
// a flying duskwing catches a drink: its own drink serves it, white tops it up, anything else it gulps anyway
function snatch(S, world, s, p, ev) {
  const T = world.content.balance.tips, L = world.content.balance.launch;
  ev.push({ type: 'snatched', sid: s.id, i: p.i, by: p.by, x: p.x, y: p.y, z: p.z });
  if (p.i === world.content.whiteAmmo) whiteHit(S, world, s, p.by, ev);
  else if (p.i === s.want) makeContent(S, world, s, s.state === 'feral' ? T.launchFeral : T.launch, 'snatched', p.by, ev);
  else { s.need = Math.min(100, s.need + L.wrongDrinkNeed); ev.push({ type: 'notTheirs', sid: s.id, by: p.by }); }
}
function land(S, world, pr, ev) {
  const L = world.content.balance.launch, bot = pr.by === 'lob';
  ev.push({ type: 'splash', x: pr.tx, y: world.hgt(pr.tx, pr.tz), z: pr.tz, i: pr.i });
  let hitAny = false;
  for (const s of S.spirits) {
    if (s.decor || s.state === 'content' || s.state === 'leave' || flying(s)) continue;   // a flying duskwing is out of reach (and guests lingering on the stools are content)
    if (Math.hypot(s.x - pr.tx, s.z - pr.tz) > L.splash) continue;
    hitAny = true;
    drinkHit(S, world, s, pr.i, pr.by, ev);
  }
  for (const f of HOOKS.landed) if (f.landed(S, world, pr, ev, API)) hitAny = true;   // a feature's own targets (a boss: sim/bosses.js)
  if (!hitAny) ev.push({ type: 'miss', by: pr.by, bot });
}

// drink i splashes spirit s (a launched drink landing, or a Waiter's coloured hit, sim/waiter-kit.js): its own drink
// makes it content, white is a white hit, a wrong one raises its need (stuns a feral); a curled pillbug shrugs it off
function drinkHit(S, world, s, i, by, ev) {
  const L = world.content.balance.launch, T = world.content.balance.tips, K = patronOf(world, s)?.sim;
  if (s.kind === 'pillbug' && s.curl > 0 && s.state !== 'feral') { ev.push({ type: 'deflected', sid: s.id, by }); return; }   // bounces off the shell
  if (i === world.content.whiteAmmo) { whiteHit(S, world, s, by, ev); return; }
  if (s.want === i) makeContent(S, world, s, s.state === 'feral' ? T.launchFeral : T.launch, s.state === 'feral' ? 'calmedFeral' : 'bullseye', by, ev);
  else if (s.kind === 'drifter' && world.content.drinks[i]?.id === 'ember') { s.state = 'leave'; s.fade = 0; ev.push({ type: 'driftedOff', sid: s.id, startled: true }); }
  else if (s.state === 'feral') { s.stun = L.stun; ev.push({ type: 'wrongDrink', sid: s.id, by }); }
  else { s.need = Math.min(100, s.need + L.wrongDrinkNeed); addGlow(S, T.wrongDrinkGlow, 'tips'); ev.push({ type: 'notTheirs', sid: s.id, by }); }
  if (s.kind === 'pillbug' && s.state !== 'content' && s.want !== i) s.curl = K.curl;   // a wrong drink makes it curl up
}

// a white-brew hit: tops the spirit up a little and stuns ferals; enough hits satisfy any spirit
function whiteHit(S, world, s, by, ev) {
  const W = world.content.balance.launch.white, L = world.content.balance.launch;
  if (refusesWhite(world, s)) { ev.push({ type: 'refused', sid: s.id, by }); return; }   // a strider snob
  s.whiteHits++; s.need = Math.min(100, s.need + W.needPerHit);
  if (s.state === 'feral') s.stun = L.stun;
  if (s.whiteHits >= W.hits) makeContent(S, world, s, W.tip, 'white', by, ev);
  else ev.push({ type: 'whiteHit', sid: s.id, hits: s.whiteHits, of: W.hits, by });
}

// ---------------------------------------------------------------- players (walking the deck, swivelling the launcher)
function stepPlayers(S, world, dt, ev = []) {
  for (const p of Object.values(S.players)) stepPlayer(S, world, p, dt, ev);
}
// One player's own movement for one tick. Online, a client runs this on its copy of its own player to move it
// at once instead of waiting for the room (src/game/predict.js); `predict` skips anything that touches the
// rest of the game (the Waiter's hits), so only the room decides those.
export function stepPlayer(S, world, p, dt, ev = [], predict = false) {
  const D = world.content.balance.deck;
  p.fireCD = Math.max(0, p.fireCD - dt);
  if (inTown(S)) { stepWalker(S, world, p, dt); return; }   // walking round the town between runs (sim/town.js)
  if (!isLive(S)) return;
  if (p.mode === 'deck') {
    p.ax += -p.stick.x * D.walkSpeed * dt; p.az += -p.stick.y * D.walkSpeed * dt;
    const e = Math.hypot(p.ax / D.rx, p.az / D.rz); if (e > 1) { p.ax /= e; p.az /= e; }
  } else if (p.mode === 'launch') p.launchYaw -= p.stick.x * 1.4 * dt;
  else if (p.mode === 'exit' && p.av) stepOutside(S, world, p, dt, ev, predict);
  else if (p.mode === 'kite' && p.av) stepKiteOut(S, world, p, dt);
}
// the movement commands (held stick, avatar wish), shared with that client-side copy
export const MOVE_COMMANDS = ['stick', 'avatar'];
export function applyMove(p, c) {
  if (c.type === 'stick') { p.stick.x = clamp(+c.x || 0, -1, 1); p.stick.y = clamp(+c.y || 0, -1, 1); }
  else if (c.type === 'avatar' && (p.mode === 'exit' || p.mode === 'kite')) {
    let x = +c.x || 0, z = +c.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    p.avIn = { x, z, y: clamp(finite(c.y), -1, 1), jump: !!c.jump, bow: !!c.bow, bomb: !!c.bomb, squeeze: !!c.squeeze, aimYaw: finite(c.aimYaw), aimPitch: clamp(finite(c.aimPitch), -1.2, 1.2) };
    if (c.twirlN != null) p.avIn.twirlN = Math.trunc(finite(c.twirlN));   // the Bird's twirl presses (sim/bird.js)
    // the Waiter's bomb aim while the Bomb button is dragged: a world yaw and a share of the throw range
    if (c.bombDist != null && Number.isFinite(+c.bombDist)) { p.avIn.bombYaw = finite(c.bombYaw); p.avIn.bombDist = clamp(+c.bombDist, 0, 1); }
    if (c.pounceN != null) { p.avIn.pounce = !!c.pounce; p.avIn.pounceN = Math.trunc(finite(c.pounceN)); p.avIn.pounceYaw = c.pounceYaw == null ? null : finite(c.pounceYaw); if (c.pounceDist != null && Number.isFinite(+c.pounceDist)) p.avIn.pounceDist = clamp(+c.pounceDist, 0, 1); }   // the Beast's pounce (sim/pounce.js)
    if (c.tail) { let tx = finite(c.tx), tz = finite(c.tz); const tl = Math.hypot(tx, tz); if (tl > 1) { tx /= tl; tz /= tl; } Object.assign(p.avIn, { tail: true, tx, tz }); }   // the Beast's tail swing (sim/beast.js)
  }
}

// ---------------------------------------------------------------- avatars outside (the Exit hatch)
// The avatar steps at its own rate (AVATAR_DT) inside the cafe tick, slides off rocks, and is kept on a leash
// around the cafe so nobody gets lost in the forest.
function stepOutside(S, world, p, dt, ev, predict = false) {
  if (p.av.kind === 'overseer') {   // (its hooks too: it sweeps up sky treasures, sim/sky.js)
    stepBirdOut(S, world, p, dt); if (!predict) for (const f of HOOKS.avatarStepped) f.avatarStepped(S, world, p, ev, API);
    return;
  }
  if (p.av.lift) { rideClaws(S, world, p, ev, predict); return; }   // up in the Bird's claws (sim/claw.js)
  const waiter = p.av.kind === 'waiter', A = world.content.balance.avatar, B = S.beetle;
  const PC = world.content.balance.perch, perches = world.perches || [], av = p.av;
  // the ground, or the top of a perch the avatar is up on (sim/perches.js)
  const groundAt = world.surfaceAt ? (x, z) => world.surfaceAt(x, z, av.y) : (x, z) => world.hgt(x, z);
  const cfg = packCfg(world, avatarUpgrades(S, world, av.kind, levelCfg(S, world, p, world.content.avatars[av.kind])), p.pack?.length || 0);   // the player's level stats (sim/levels.js), the family's town upgrades (the Beast's Spring paws, sim/town.js); a loaded pack slows the avatar
  const targets = waiter || av.tail || p.avIn?.tail || av.pounce ? avatarTargets(S, world, av) : null, SC = !waiter && cfg.scramble;
  for (let n = Math.max(1, Math.round(dt / AVATAR_DT)), i = 0; i < n; i++) {
    if (av.climb) {   // the Beast scrambling up a perch wall: scripted until it stands on the top
      const e = stepScramble(av, SC || { exitSpeed: 1 }, dt / n); if (e && !predict) ev.push({ ...e, type: 'av', act: e.type, pid: p.id });
      continue;
    }
    if (waiter) waiterStep(S, world, p, cfg, dt / n, targets, groundAt, ev, predict);
    else avatarHits(S, world, p, stepBeast(av, cfg, p.avIn || {}, dt / n, groundAt, targets), ev, predict);   // runs, or roots and swings its tail, or rolls in its orb (sim/beast.js)
    const rx = av.x, rz = av.z;   // curled up in its orb: anything below that pushes it off its line stops the roll (sim/orb.js)
    for (const o of world.rockColliders || world.colliders) {
      const dx = av.x - o.x, dz = av.z - o.z, d = Math.hypot(dx, dz), r = o.r + 0.35;
      if (d < r && d > 1e-6) { av.x = o.x + dx / d * r; av.z = o.z + dz / d * r; const vn = (av.vx * dx + av.vz * dz) / d; if (vn < 0) { av.vx -= vn * dx / d; av.vz -= vn * dz / d; } }
    }
    for (const f of HOOKS.avatarMoved) f.avatarMoved(S, world, av, API);   // e.g. bramble hedges
    if (perches.length) {
      perchWalls(perches, PC, av);
      const e = SC && !av.ride && !av.pounce && tryScramble(perches, PC, SC, av); if (e && !predict) ev.push({ ...e, type: 'av', act: e.type, pid: p.id });
    }
    const dx = av.x - B.x, dz = av.z - B.z, d = Math.hypot(dx, dz);
    if (d > A.leash) { av.x = B.x + dx / d * A.leash; av.z = B.z + dz / d * A.leash; }
    keepInBounds(world, av);
    if (av.ride && Math.hypot(av.x - rx, av.z - rz) > 0.01) {
      const o = !predict && S.orb?.list.find(q => q.id === av.ride.id); if (o) o.rock = true;
      unroll(av, cfg, 'rock');
    }
    if (!av.climb && av.y < groundAt(av.x, av.z)) av.y = groundAt(av.x, av.z);
  }
  if (!predict) for (const f of HOOKS.avatarStepped) f.avatarStepped(S, world, p, ev, API);   // e.g. back at the hatch, the pack empties
}
// the Bird flies over everything (no rocks, no perch walls) on the walkers' leash, or sits on the cafe's perch post (sim/bird.js)
function stepBirdOut(S, world, p, dt) {
  const av = p.av, cfg = birdCfg(S, world, p, levelCfg(S, world, p, world.content.avatars.overseer)), B = S.beetle, h = p.avIn || {};
  for (let n = Math.max(1, Math.round(dt / AVATAR_DT)), i = 0; i < n; i++) {
    if (av.perch) { stepPerched(av, cfg, h, dt / n, perchSpot(S, world)); continue; }
    stepBird(av, cfg, h, dt / n, world.hgt);
    for (const f of HOOKS.airMoved) f.airMoved(S, world, av, API);   // e.g. a burrshot's burrs hold it down (sim/traps.js)
    const dx = av.x - B.x, dz = av.z - B.z, d = Math.hypot(dx, dz), L = cfg.leash;
    if (d > L) { av.x = B.x + dx / d * L; av.z = B.z + dz / d * L; const vn = (av.vx * dx + av.vz * dz) / d; if (vn > 0) { av.vx -= vn * dx / d; av.vz -= vn * dz / d; } }
    keepInBounds(world, av);
  }
}
// the valley's edges (route.bounds): no avatar climbs the steep banks past the side rocks or walks off the drawn
// ground at either end, however long its leash. The box holds the cafe, so this never pulls it past its leash.
function keepInBounds(world, av) {
  const W = world.route.bounds; if (!W) return;
  const x = clamp(av.x, -W.x, W.x), z = clamp(av.z, W.z[0], W.z[1]);
  if (x !== av.x) { av.x = x; if (av.vx * x > 0) av.vx = 0; }
  if (z !== av.z) { av.z = z; if ((av.vz || 0) * (z - (W.z[0] + W.z[1]) / 2) > 0) av.vz = 0; }
}
// the Kite floats on its string over everything (no rocks, no hedges): only the string holds it (sim/kite.js)
function stepKiteOut(S, world, p, dt) {
  const K = world.content.balance.kite, a = kiteAnchor(S, world);
  for (let n = Math.max(1, Math.round(dt / AVATAR_DT)), i = 0; i < n; i++) stepKite(p.av, K, p.avIn || {}, dt / n, world.hgt, a);
}
const finite = v => Number.isFinite(+v) ? +v : 0;
// spirits the Waiter can lock on to and energize: near ones that still want something (a flying duskwing up in the air),
// then each feature's targets (the energy caches, shadow spirits in the brambles)
function avatarTargets(S, world, av) {
  const A = world.content.balance.avatar, R = A.reach;
  const out = [];
  for (const s of S.spirits) {
    if (s.decor || s.state === 'content' || s.state === 'leave' || Math.abs(s.x - av.x) > R || Math.abs(s.z - av.z) > R) continue;
    const up = s.kind === 'duskwing' ? (s.alt || 0) * (patronOf(world, s)?.move?.altitude ?? 0) : 0;
    out.push({ id: s.id, x: s.x, y: s.y + up, z: s.z, r: A.targetR, h: A.targetH });
  }
  for (const f of HOOKS.targets) f.targets(S, world, av, R, A, out);
  return out;
}
// one Waiter step: held buttons from the last 'avatar' command, plus quick presses ('avatarTap') on the first step
// after they arrive (a held flag is cleared first so the press always counts). Mace, arrow and bomb hits are white-brew
// hits on the spirit, like the launcher's white brew (a slam counts twice, a bomb's burst cfg.bomb.hits times); a feature's
// hit hook takes hits on its own targets (shrubs, hives and cracks pay out energy; shadow spirits are dazzled).
function waiterStep(S, world, p, cfg, dt, targets, groundAt, ev, predict = false) {
  const w = p.av, h = p.avIn || {}, inp = { x: h.x || 0, z: h.z || 0, jump: !!h.jump, bow: !!h.bow, bomb: !!h.bomb, aimYaw: h.aimYaw ?? w.heading, aimPitch: h.aimPitch || 0, bombYaw: h.bombYaw ?? null, bombDist: h.bombDist ?? null, squeeze: !!h.squeeze, roll: false, attack: false, lock: false, cycle: 0, lockId: null, bombTap: false, shotTap: false };
  for (const t of (p.avTaps || []).splice(0)) {
    if (t.act === 'cycle') { inp.cycle = t.dir || 1; continue; }
    if (t.act === 'bomb') { inp.bombTap = true; continue; }
    if (t.act === 'shot') { inp.shotTap = true; continue; }
    if (t.act === 'lock' && t.id != null) { inp.lockId = t.id; continue; }
    w.held[t.act] = false; inp[t.act] = true;
  }
  // vines (sim/climb.js) and the creek (sim/swim.js) wrap its own step: they set its input, speed and floor, and finish it
  const vine = climbBefore(world, w, cfg, inp, dt), wet = vine ? null : swimBefore(S, world, p, w, cfg, inp, groundAt), wrap = vine || wet;
  const evs = stepWaiter(w, wet?.cfg || cfg, wrap?.inp || inp, dt, { targets, groundAt: wet?.groundAt || groundAt });
  avatarHits(S, world, p, wrap ? wrap.after(evs) : evs, ev, predict);
}
// an avatar step's events: hits land (a feature's own target, else a white-brew hit on the spirit) and go out as 'av'
// events (the Waiter's mace, arrows and bombs; the Beast's tail ball)
function avatarHits(S, world, p, evs, ev, predict) {
  for (const e of evs) {
    if (predict) continue;
    const mine = e.type === 'hit' && featureHit(S, world, e, p, ev);
    if (mine === 'silent') continue;
    if (mine) { /* a feature's own target */ }
    else if (e.type === 'hit') {
      const s = S.spirits.find(o => o.id === e.id);
      if (s && s.state !== 'content' && s.state !== 'leave') for (let k = e.hits ?? (e.power >= 1.4 ? 2 : 1); k > 0 && s.state !== 'content'; k--) whiteHit(S, world, s, p.id, ev);
    }
    if (AV_EVENTS.has(e.type)) ev.push({ ...e, type: 'av', act: e.type, pid: p.id });
  }
}
const AV_EVENTS = new Set(['swing', 'land', 'hit', 'loose', 'thunk', 'roll', 'jump', 'lock', 'unlock', 'mode', 'empty', 'nock', 'lift', 'lob', 'boom', 'tail', 'grab', 'mantle', 'letGo', 'splash', 'squirt', 'crouch', 'pounce']);
// the first feature whose hit hook takes this hit: its answer (true or 'silent'), else false
function featureHit(S, world, e, p, ev) {
  for (const f of HOOKS.hit) { const r = f.hit(S, world, e, p, ev, API); if (r) return r; }
  return false;
}
