// Game sounds: plays the sound bank (content/sounds.js) for sim events. Everything is synthesized live
// (audio/sfx.js), so there is nothing to load. iPad Safari starts audio on the first touch.
//
// Who hears what: cafe-wide moments (served, feral, rush, won...) play for everyone; a player's own moves
// (jumps, swings, station steps, "can't do that") play only for that player. Mute is remembered.
import { createSfx } from '../audio/sfx.js';
import { SOUNDS, SOUND_EVENTS } from '../content/sounds.js';
import { createMusic } from '../audio/music.js';
import { SONGS, MUSIC_FOR, MOOD } from '../content/music.js';
import { createAmbience } from '../audio/ambience.js';
import { HEARING, AMBIENCE, AMBIENT_SOUNDS, TELLS } from '../content/ambience.js';
import { sourceOf, hear, zonesAt, bedLevels, callZone, musicMood } from './sound-place.js';
import { makeTells } from './sound-tells.js';
import { voiceOf, say as sayRecipe } from './spirit-voice.js';
// big moments: they cut through, turning everything else (and the music) down for a moment
const BIG = { feral: 0.7, frenzy: 1, boss: 1.2, waveWarn: 0.9, wave: 0.8, rush: 0.8, feralHit: 0.45, bossWon: 1, waveCleared: 0.8, won: 1.2, lost: 1.2, molted: 1, metamorphosed: 1, stomp: 0.5 };
// a spirit speaks up in its own voice (spirit-voice.js) when it does these: ask = a rising hello / question
const SPEAKS = { joined: { words: 3, ask: true }, marked: { words: 2, ask: true }, askBrew: { words: 2, ask: true }, pause: { words: 2 }, boarded: { words: 3, ask: true } };
// big moments that get a musical sting over the run music (song.stings)
const STINGS = { boss: 'boss', bossWon: 'cleared', waveCleared: 'cleared', won: 'won' };

// a road's ambience (route.ambience: its forest bed levels) over the forest's own, made once a road
const AMB = new WeakMap();
const ambFor = R => { let a = AMB.get(R); if (!a) AMB.set(R, a = { ...AMBIENCE, forest: { ...AMBIENCE.forest, ...R.ambience } }); return a; };
const KEY = 'potioncooks.muted';
// sim event type -> bank id
const ROUTE = {};
for (const e of SOUND_EVENTS) for (const t of e.also || [e.id]) ROUTE[t] = e.id;
ROUTE.squirt ??= 'splash';   // the Waiter's bulb squeezer (sim/waiter.js) till the bank has a sound of its own
// the Bird (sim/bird.js, sim/claw.js, sim/towers.js, sim/sleepy.js) till the bank has sounds of its own: a seed or a
// bottle let go, the claw's cable, someone lifted and set down, a landing on the perch, a catch in the net, a beacon reached
ROUTE.towerDrop ??= 'lob'; ROUTE.sleepyDrop ??= 'lob'; ROUTE.clawOut ??= 'nock'; ROUTE.lifted ??= 'jump'; ROUTE.setDown ??= 'land'; ROUTE.perched ??= 'land';
ROUTE.netCaught ??= 'snatched'; ROUTE.beaconMet ??= 'cache'; ROUTE.scoutDone ??= 'driftedOff';
ROUTE.pounce ??= 'lob';   // the Beast leaps in its pounce (sim/pounce.js; the burst is a 'boom')
ROUTE.prepDone ??= 'brewed';   // a prepared jar (sim/prep.js), as a batch brewed till it has its own
ROUTE.mineBoom ??= 'boom'; ROUTE.mineShot ??= 'splash'; ROUTE.sleepySplash ??= 'splash';   // mines and sleepy brew (sim/mines.js, sim/sleepy.js) till the bank has their own
ROUTE.wisp ??= 'cache'; ROUTE.wade ??= 'splash'; ROUTE.road ??= 'mode';   // the Mistfen's wisps and puddles, a road picked in town (sim/wisps.js, sim/puddles.js, sim/travel.js) till the bank has their own
// avatar moments the world hears from anyone (a hit lands on a patron); the rest only the player hears
const AV_SHARED = new Set(['hit', 'boom']);
// bank sounds that are one player's own business (picking, shopping, talking, boarding...): only they hear them
const PERSONAL = new Set(['nope', 'entered', 'brewStart', 'pluck', 'unload', 'cache', 'talk', 'bought', 'boarded', 'evoPicked']);
// event types played softer than their bank sound
const SOFT = { towerDrop: 0.6, sleepyDrop: 0.6, setDown: 0.5, perched: 0.4, wade: 0.45, wisp: 0.8, snatched: 0.7, splash: 0.7, forageIn: 0.45, bossWhite: 0.8, shadowStun: 0.8 };

// Where you hear from (Moss, 2026-12-17): sounds in the world come from their place, quieter far away and panned
// to their side (game/sound-place.js, content HEARING); in the cabin the outside world is muffled; the night forest
// plays under it all and changes with where you are (audio/ambience.js, content AMBIENCE); the beetle's feet thud.
// main.js calls frame(S, listener, world) every frame and onEvent(e, myPid, S) for each sim event.
export function makeSound({ bank = SOUNDS } = {}) {
  let muted = false;
  try { muted = localStorage.getItem(KEY) === '1'; } catch {}
  const sfx = createSfx({ bank });
  sfx.muted = muted;
  const played = [];   // recent plays, for tests
  // music: main.js says where we are each frame (setMusicFor('town')); the song starts once audio is unlocked
  const music = createMusic({ ctx: () => sfx.ctx, dest: () => sfx.musicBus });
  let musicWant = null;
  function setMusicFor(where) {
    const song = SONGS[MUSIC_FOR[where]] || null;
    if (song === musicWant && (!song || music.playing === song)) return;
    musicWant = song;
    if (!song || muted) { if (music.playing) music.stop(); return; }
    music.play(song);   // false until the first touch unlocks audio: tried again next frame
  }

  let L = null, lastS = null;   // the listener this frame, and the state it was for
  const heard = [];   // recent placed plays { id, vol, pan, outside }, for tests
  function play(id, opts) {
    const v = sfx.play(id, opts);
    played.push(id); if (played.length > 50) played.shift();
    return v;
  }
  // a bank sound from a place in the world: quieter with distance, panned to its side, muffled through the cabin walls
  function playAt(id, src, opts = {}) {
    if (!src || !L) return play(id, opts);
    const h = hear(src, L, lastS, HEARING);
    heard.push({ id, ...h }); if (heard.length > 50) heard.shift();
    if (!(h.vol > 0)) return null;
    return play(id, { ...opts, vol: (opts.vol ?? 1) * h.vol, pan: h.pan, outside: h.outside });
  }
  // a spirit's own voice (from its look's style code) saying a few syllables; from where it is when src is given
  let saidN = 0;
  function say(code, { words = 3, ask = false, src = null, vol = 1 } = {}) {
    const r = sayRecipe(voiceOf(code), ++saidN, { words, ask });
    const h = src && L ? hear(src, L, lastS, HEARING) : { vol: 1, pan: 0, outside: false };
    if (!(h.vol > 0)) return null;
    said.push(code || ''); if (said.length > 20) said.shift();
    return sfx.play(r, { vol: vol * h.vol, pan: h.pan, outside: h.outside });
  }
  const said = [];

  // one sim event; myPid = this client's player id; S (optional) = the state, so the sound can come from its place
  function onEvent(e, myPid, S = lastS) {
    const mine = e.pid === myPid || e.by === myPid;
    const src = S && L ? sourceOf(e, S, myPid) : null;
    const big = BIG[e.type];
    const play = (id, opts) => { if (big) { sfx.duck(0.45, big); opts = { ...opts, big: true }; } return playAt(id, src, opts); };
    const who = e.pid ?? (typeof e.by === 'string' ? e.by : null), sp = SPEAKS[e.type];
    if (sp && S?.players?.[who] && !(e.type === 'joined' && who === myPid) && !(e.type === 'pause' && e.on === false))
      say(S.players[who].look, { ...sp, src: who === myPid ? null : (S && L ? sourceOf({ type: 'x', pid: who }, S, myPid) : null) });
    if (e.type === 'av') {
      if (!mine && !AV_SHARED.has(e.act)) return;
      if (e.act === 'splash') { sfx.play(AMBIENT_SOUNDS.stepWater, { vol: Math.min(1, 0.6 + (e.impact || 0) / 12) }); return; }   // into deep water (sim/swim.js)
      if (!ROUTE[e.act]) return;
      let vol = e.act === 'land' ? Math.min(1, 0.35 + (e.impact || 0) / 18) : e.act === 'loose' ? 0.6 + 0.4 * (e.power || 0) : 1;
      // near the brambles your rolls and hard landings ring out: that is what the shadows hear
      if (mine && (e.act === 'roll' || (e.act === 'land' && (e.impact || 0) > 6)) && (lastZones?.bramble || 0) > TELLS.loud.near) vol *= TELLS.loud.boost;
      return play(ROUTE[e.act], { vol, pitch: e.act === 'hit' && e.power >= 1.4 ? -3 : 0 });
    }
    if (e.type === 'brewStep') { if (mine) play(e.good ? 'brewStep' : 'nope', e.good ? { pitch: (e.presses || 1) * 2 - 2 } : {}); return; }
    if (e.type === 'prepStep') { if (mine) play(e.good ? 'brewStep' : 'nope', e.good ? { pitch: (e.presses || 1) * 2 + 1 } : {}); return; }   // the mortar's grind (sim/prep.js)
    if (e.type === 'prepDone' && !e.ok) return;   // (spoiled: the last ring's 'nope' said it)
    if (STINGS[e.type]) music.sting(STINGS[e.type]);
    const id = ROUTE[e.type]; if (!id) return;
    if ((e.pid || e.by) && !mine && PERSONAL.has(id)) return;   // someone else's own business
    if (e.type === 'pause') return play(id, { pitch: e.on ? 0 : 5 });   // unpausing rings a bit higher
    return play(id, SOFT[e.type] ? { vol: SOFT[e.type] } : undefined);
  }

  function setMuted(m) {
    muted = !!m; sfx.muted = muted;
    try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch {}
    if (!muted) sfx.unlock();
    if (muted) music.stop(0.4); else if (musicWant) music.play(musicWant);
  }
  // ---------------------------------------------------------------- every frame: listener, ambience, footfalls
  const amb = createAmbience({ ctx: () => sfx.ctx, dest: () => sfx.outside, sounds: AMBIENT_SOUNDS, config: AMBIENCE });
  let stepAt = null, lastZones = null, lastLevels = null, lastCall = null;
  const calls = [];
  const tells = makeTells(TELLS);
  let mood = 'calm', moodHold = 0, lastT = 0;
  function frame(S, listener, world) {
    lastS = S; L = S?.phase === 'play' ? listener : null;
    if (!sfx.ctx || sfx.ctx.state !== 'running' || muted) return;
    const now = sfx.ctx.currentTime, dt = Math.min(0.25, Math.max(0, now - lastT)); lastT = now;
    // the run music's mood: up at once, back down a step only after it has been quieter for a while
    const want = musicMood(S, MOOD), rank = { calm: 0, busy: 1, wild: 2 };
    if (rank[want] >= rank[mood]) { mood = want; moodHold = MOOD.hold; }
    else if ((moodHold -= dt) <= 0) { mood = want; moodHold = MOOD.hold; }
    music.setMood(mood);
    for (const t of tells.step(S, world, dt, L)) {
      const h = t.src ? hear(t.src, L, S, HEARING) : { vol: 1, pan: 0, outside: false }; heard.push({ id: t.id, ...h }); if (heard.length > 50) heard.shift();
      if (h.vol > 0) sfx.play(AMBIENT_SOUNDS[t.id], { vol: t.vol * h.vol, pan: h.pan, outside: h.outside, pitch: t.pitch });
    }
    const town = S?.phase === 'town';
    sfx.setMuffle(L?.inside ? 1 : 0);
    const zones = L && world ? zonesAt(world, L, AMBIENCE.zones) : { dirs: {} };
    const levels = bedLevels(zones, L, world?.route.ambience ? ambFor(world.route) : AMBIENCE, town);   // a road's own forest (the Mistfen's patter and water)
    const master = town || L ? (L?.inside ? AMBIENCE.inside : 1) : 0.4;
    lastZones = zones; lastLevels = levels;
    const id = amb.update({ levels, dirs: zones.dirs, listener: L, zone: callZone(zones, town), master });
    if (id) { lastCall = id; calls.push(id); if (calls.length > 20) calls.shift(); }
    // the beetle's footfalls: one each time its stride passes a footfall (art/cafe-beetle.js: two a stride)
    const B = S?.beetle, St = AMBIENCE.steps;
    if (!B || !L) { stepAt = null; return; }
    const k = Math.floor(B.phase / St.every);
    if (stepAt !== null && k !== stepAt && Math.abs(B.speed) > St.minSpeed) {
      const wet = world?.creekBand?.(B.z) > 0.5, sand = !wet && world?.sandW?.(B.x, B.z) > 0.5;
      const src = { x: B.x, y: B.y, z: B.z }, vol = St.vol * Math.min(1, 0.45 + Math.abs(B.speed) / 3);
      const r = AMBIENT_SOUNDS[wet ? 'stepWater' : sand ? 'stepSand' : 'step'];
      // aboard you feel it through the floor: unmuffled, a touch quieter; outside it comes from the beetle
      if (L.aboard) sfx.play(r, { vol: vol * 0.7 }); else playAtRecipe(r, src, vol);
      if (Math.random() < St.creak) { if (L.aboard) sfx.play(AMBIENT_SOUNDS.creak, { vol: 0.6 }); else playAtRecipe(AMBIENT_SOUNDS.creak, src, 0.7); }
    }
    stepAt = k;
  }
  function playAtRecipe(r, src, vol) {
    const h = hear(src, L, lastS, HEARING); if (!(h.vol > 0)) return null;
    return sfx.play(r, { vol: vol * h.vol, pan: h.pan, outside: h.outside });
  }

  return { onEvent, play, frame, say, said, setMuted, setMusicFor, get muted() { return muted; }, sfx, music, played, heard, amb, calls,
    get listener() { return L; }, get mood() { return mood; }, get zones() { return lastZones; }, get levels() { return lastLevels; }, get lastCall() { return lastCall; } };
}
