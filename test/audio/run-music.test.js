// Run music that follows the action (Moss, 2026-12-17): the run song's moods add layers as things get busy, the game
// picks the mood from the state, and stings are made of real instruments. Plus the warning sounds (game/sound-tells.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, formBars } from '../../src/audio/music.js';
import { SONGS, MUSIC_FOR, MOOD } from '../../src/content/music.js';
import { CONTENT } from '../../src/content/index.js';
import { makeWorld, newGame, addPlayer } from '../../src/sim/index.js';
import { musicMood } from '../../src/game/sound-place.js';
import { makeTells } from '../../src/game/sound-tells.js';
import { TELLS } from '../../src/content/ambience.js';
import { skyOf } from '../../src/sim/sky.js';

const INSTS = new Set(['keys', 'bass', 'kick', 'snare', 'hat', 'tok', 'kalimba', 'lead']);

test('the run song: calm is piano and kalimba, busy adds bass and brushes, wild adds kick, woodblock and saw', () => {
  const s = SONGS[MUSIC_FOR.play]; assert.ok(s && s.moods, 'runs have an adaptive song');
  assert.equal(MUSIC_FOR.won, MUSIC_FOR.play, 'it keeps playing on the end card');
  const all = mood => { const set = new Set(); for (let b = s.intro.bars; b < s.intro.bars + formBars(s); b++) for (const n of arrange(s, b, 1, s.moods[mood]).notes) set.add(n.inst); return set; };
  const calm = all('calm'), busy = all('busy'), wild = all('wild');
  assert.deepEqual([...calm].sort(), ['kalimba', 'keys']);
  for (const i of ['bass', 'snare', 'hat']) assert.ok(busy.has(i) && !calm.has(i), `busy brings ${i}`);
  for (const i of ['kick', 'tok', 'lead']) assert.ok(wild.has(i) && !busy.has(i), `wild brings ${i}`);
  assert.deepEqual(arrange(s, 4, 2, s.moods.busy), arrange(s, 4, 2, s.moods.busy), 'repeatable');
  for (const [id, notes] of Object.entries(s.stings)) for (const [st, inst, , len, vel] of notes) assert.ok(INSTS.has(inst) && st >= 0 && len > 0 && vel > 0 && vel <= 1.3, `sting ${id}`);
});

function game() {
  const world = makeWorld(CONTENT), S = newGame(world, { seed: 5 }); addPlayer(S, world, 'me');
  return { world, S };
}
test('the mood: calm in the quiet, busy for rush hour or a feral near, wild for a boss, a wave or a pack of ferals', () => {
  const { S } = game(), B = S.beetle, live = S.spirits.filter(s => !s.decor);
  for (const s of live) s.state = 'wander';
  assert.equal(musicMood(S, MOOD), 'calm');
  Object.assign(live[0], { state: 'feral', x: B.x + 5, z: B.z + 5 });
  assert.equal(musicMood(S, MOOD), 'busy');
  for (const s of live.slice(1, MOOD.wildFerals)) Object.assign(s, { state: 'feral', x: B.x - 4, z: B.z + 9 });
  assert.equal(musicMood(S, MOOD), 'wild');
  for (const s of live) s.state = 'wander';
  S.crowd.rush = { t: 0, n: 5, made: 0 }; assert.equal(musicMood(S, MOOD), 'busy'); S.crowd.rush = null;
  S.bosses = { list: [{ id: 'B1', x: 0, z: 40 }] }; assert.equal(musicMood(S, MOOD), 'wild');
  assert.equal(musicMood({ ...S, phase: 'town' }, MOOD), 'calm');
});

test('warning sounds: a line grumbles faster and higher as patience runs out, a hungry spirit growls once', () => {
  const { world, S } = game(), tells = makeTells(TELLS), L = { x: S.beetle.x, y: 1, z: S.beetle.z, fx: 0, fz: 1, inside: false };
  S.sky = null;
  const s = S.spirits.find(o => !o.decor);
  Object.assign(s, { state: 'wait', patience: TELLS.grumble.below - 0.5, x: L.x + 3, z: L.z + 3 });
  const grumbles = patience => { s.patience = patience; const got = []; for (let t = 0; t < 10; t += 0.1) got.push(...tells.step(S, world, 0.1, L).filter(o => o.id === 'grumble')); return got; };
  const early = grumbles(TELLS.grumble.below - 0.5), late = grumbles(0.3);
  assert.ok(early.length >= 2 && late.length > early.length, `${early.length} grumbles early, ${late.length} late`);
  assert.ok(late[0].pitch > early[0].pitch, 'higher as it runs out');
  s.patience = 99;
  Object.assign(s, { state: 'crave', need: TELLS.growl.below + 5 });
  assert.equal(tells.step(S, world, 0.1, L).filter(o => o.id === 'growl').length, 0);
  s.need = TELLS.growl.below - 1;
  assert.equal(tells.step(S, world, 0.1, L).filter(o => o.id === 'growl').length, 1);
  assert.equal(tells.step(S, world, 0.1, L).filter(o => o.id === 'growl').length, 0, 'only once');
});

test('a sky treasure near you twinkles from where it drifts; none from inside the cabin', () => {
  const { world, S } = game(), items = skyOf(world);
  assert.ok(items.length > 0, 'the route has sky treasures');
  S.sky = items.map(() => 0); for (const s of S.spirits) s.state = 'wander';
  const it = items[0], L = { x: it.x + 3, y: 1, z: it.z, fx: 0, fz: 1, inside: false };
  const run = (L, tells = makeTells(TELLS)) => { const got = []; for (let t = 0; t < 8; t += 0.1) got.push(...tells.step(S, world, 0.1, L).filter(o => o.id === 'skyTwinkle')); return got; };
  const out = run(L);
  assert.ok(out.length >= 1 && Math.hypot(out[0].src.x - it.x, out[0].src.z - it.z) < 3, 'twinkles from the treasure');
  assert.equal(run({ ...L, inside: true }).length, 0);
  S.sky = items.map(() => 1);
  assert.equal(run(L).length, 0, 'a caught treasure is quiet');
});
