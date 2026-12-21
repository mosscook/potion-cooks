// Each player's own pebbles (src/sim/purses.js; Moss 2026-12-20: "split the amount evenly between the players at the
// end of run when entering town"): the run's pebbles shared out evenly between its players, the rest waiting in the
// pot, the share-out of an old save's pebbles as a town visit begins, and buying from your own purse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { cleanSave, saveAfter, saveMoment, runShare, runPebbles, shareOut, sharers, purseOf, myPebbles, whoOf, trimPurses, townSpots, MAX_PURSES } from '../../src/sim/index.js';

const atStall = (S, world, pid, id) => { const st = townSpots(world).shops[id].stall; Object.assign(S.players[pid].tw, { x: st.x + Math.sin(st.h) * 1.5, z: st.z + Math.cos(st.h) * 1.5 }); };
// a run that ends now: won (in town) or lost, having earned `got` pebbles
function endRun(g, won, got) {
  g.S.prog.got = got;
  if (won) { g.S.cafe.glow = 0.5; g.S.beetle.z = g.world.route.town.z + 1; } else g.S.cafe.glow = 0;
  const ev = g.run(1); assert.equal(g.S.phase, won ? 'won' : 'lost'); return ev;
}

test('shareOut: evenly, what does not divide waits in the pot, nobody gets a share twice', () => {
  const ps = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }];
  assert.deepEqual(shareOut({}, 14, ps), { purses: { p1: 4, p2: 4, p3: 4 }, each: 4, n: 3, left: 2 });
  assert.deepEqual(shareOut({ p2: 10, gone: 3 }, 6, ps).purses, { p1: 2, p2: 12, p3: 2, gone: 3 }, 'added to what each has; others keep theirs');
  assert.deepEqual(shareOut({}, 2, ps), { purses: {}, each: 0, n: 3, left: 2 }, 'too few for everyone: all wait');
  assert.deepEqual(shareOut({}, 9, []), { purses: {}, each: 0, n: 0, left: 9 }, 'nobody to share with');
  const S = { players: { p1: { id: 'p1', who: 'tA' }, p2: { id: 'p2', who: 'tA' }, w1: { id: 'w1', watcher: true }, p3: { id: 'p3' } } };
  assert.deepEqual(sharers(S).map(p => p.id), ['p1', 'p3'], "a watcher's kite gets none; one share per purse");
  assert.equal(whoOf(S.players.p1), 'tA'); assert.equal(whoOf(S.players.p3), 'p3', 'no who: known by player id');
  assert.equal(whoOf({ id: 'p4', who: 'not ok!' }), 'p4', 'a strange who is not trusted');
});

test("a won run's pebbles are shared out evenly between its players, the rest kept for next time", () => {
  const g = setup({ players: ['p1', 'p2', 'p3'], progress: { v: 3, stage: 'beetle', pebbles: 1, purses: { p2: 5 } } });
  g.run(1);
  const ev = endRun(g, true, 13), why = saveMoment(ev);
  assert.equal(why, 'won');
  const bank = runPebbles(g.S, g.world, true); assert.equal(bank, 13, '(no Glow left to pay extra)');
  const save = saveAfter(cleanSave({ v: 3, stage: 'beetle', pebbles: 1, purses: { p2: 5 } }, g.world), g.S, why, g.world);
  // 1 waiting + 13 = 14: 4 each for three, 2 wait in the pot
  assert.deepEqual(save.purses, { p1: 4, p2: 9, p3: 4 }); assert.equal(save.pebbles, 2);
  // the end card works it out from the run itself, the same way
  const sh = runShare(g.S.prog, g.S, g.world, true);
  assert.deepEqual([sh.each, sh.n, sh.left], [4, 3, 2]); assert.deepEqual(sh.purses, save.purses);
  // the next run: the 2 waiting join its share-out
  const h = setup({ players: ['p1', 'p2'], progress: save }); h.run(1);
  endRun(h, true, 6);
  const next = saveAfter(save, h.S, 'won', h.world);
  assert.deepEqual(next.purses, { p1: 8, p2: 13, p3: 4 }, 'p3 sat this one out and keeps theirs'); assert.equal(next.pebbles, 0);
});

test("a lost run's kept half is shared out the same way", () => {
  const g = setup({ players: ['p1', 'p2'], progress: { v: 3, stage: 'beetle' } }); g.run(1);
  endRun(g, false, 11);
  const save = saveAfter(cleanSave({ v: 3, stage: 'beetle' }, g.world), g.S, 'lost', g.world);
  assert.equal(runPebbles(g.S, g.world, false), 5);
  assert.deepEqual(save.purses, { p1: 2, p2: 2 }); assert.equal(save.pebbles, 1); assert.equal(save.lost, 1);
});

test("a town visit shares out the family's waiting pebbles once, among everyone there", () => {
  const g = setup({ phase: 'town', players: ['p1', 'p2', 'p3'], progress: { v: 3, stage: 'beetle', pebbles: 100, purses: { p1: 3 } } });
  const ev = g.run(1), e = ev.find(o => o.type === 'pebblesShared');
  assert.deepEqual([e.each, e.n, e.left, e.pids], [33, 3, 1, ['p1', 'p2', 'p3']]);
  assert.equal(saveMoment(ev), 'pebblesShared');
  assert.deepEqual(g.S.prog.purses, { p1: 36, p2: 33, p3: 33 }); assert.equal(g.S.prog.pebbles, 1);
  const save = saveAfter(cleanSave({ v: 3, stage: 'beetle', pebbles: 100 }, g.world), g.S, 'pebblesShared', g.world);
  assert.deepEqual(save.purses, { p1: 36, p2: 33, p3: 33 }); assert.equal(save.pebbles, 1);
  g.S.prog.pebbles = 50; assert.ok(!types(g.run(30)).includes('pebblesShared'), 'only as the visit begins');
  const few = setup({ phase: 'town', players: ['p1', 'p2', 'p3'], progress: { v: 3, stage: 'beetle', pebbles: 2 } });
  assert.ok(!types(few.run(2)).includes('pebblesShared'), 'too few for everyone: they wait'); assert.equal(few.S.prog.pebbles, 2);
});

test('in town you pay from your own purse; the upgrade is the whole family\'s', () => {
  const g = setup({ phase: 'town', players: ['p1', 'p2'], progress: { v: 3, stage: 'beetle', purses: { p1: 10, p2: 40 } } });
  g.run(1); atStall(g.S, g.world, 'p1', 'weaver'); atStall(g.S, g.world, 'p2', 'weaver');
  assert.ok(types(g.cmd('buy', { item: 'pack' }, 'p1')).includes('cantAfford'), "p1's 10 won't pay 12, whatever p2 has");
  assert.deepEqual(g.S.prog.purses, { p1: 10, p2: 40 });
  const ev = g.cmd('buy', { item: 'pack' }, 'p2');
  assert.ok(types(ev).includes('bought')); assert.deepEqual(g.S.prog.purses, { p1: 10, p2: 28 }); assert.equal(g.S.prog.town.pack, 1);
  assert.equal(myPebbles(g.S.prog, g.S.players.p1), 10); assert.equal(myPebbles(g.S.prog, g.S.players.p2), 28);
});

test("your pebbles: your purse, or the family's pot until something is shared out to you", () => {
  assert.equal(myPebbles({ pebbles: 40 }, { id: 'p1' }), 40, 'a save from before purses');
  assert.equal(myPebbles({ pebbles: 1, purses: { p1: 0 } }, { id: 'p1' }), 0, 'spent it all');
  assert.equal(myPebbles({ pebbles: 1, purses: { p1: 7 } }, { id: 'p1' }), 7);
  assert.equal(purseOf({ purses: { p1: 7 } }, { id: 'p2' }), 0);
});

test('a tester\'s pebbles in town go into their own purse, and the save', () => {
  const g = setup({ phase: 'town', players: ['p1', 'p2'], progress: { v: 3, stage: 'beetle' } }); g.run(1);
  const ev = g.cmd('devPebbles', { n: 10 }, 'p2');
  assert.ok(types(ev).includes('purse')); assert.equal(saveMoment(ev), 'purse');
  assert.deepEqual(g.S.prog.purses, { p2: 10 }); assert.equal(g.S.prog.got, 0);
  assert.deepEqual(saveAfter(cleanSave(null, g.world), g.S, 'purse', g.world).purses, { p2: 10 });
  const r = setup({ progress: { v: 3, stage: 'beetle' } }); r.run(1);
  r.cmd('devPebbles', { n: 5 }); assert.equal(r.S.prog.got, 5, 'in a run they are the run\'s, shared out at its end');
});

test('cleanSave keeps sound purses only, the fullest MAX_PURSES of them', () => {
  const { world } = setup();
  const s = cleanSave({ v: 3, purses: { tAbc: 5, p1: '7', bad: -3, zero: 0, 'no way': 9, ['x'.repeat(30)]: 4, nan: 'x' } }, world);
  assert.deepEqual(s.purses, { tAbc: 5, p1: 7 });
  assert.equal(cleanSave({ v: 3, purses: 'nope' }, world).purses, undefined);
  const many = Object.fromEntries(Array.from({ length: MAX_PURSES + 5 }, (_, i) => ['t' + i, i + 1]));
  const t = trimPurses(many); assert.equal(Object.keys(t).length, MAX_PURSES); assert.equal(t.t0, undefined); assert.equal(t['t' + (MAX_PURSES + 4)], MAX_PURSES + 5);
});

test('the practice lobby never shares anything out (it never changes the save)', () => {
  assert.equal(saveMoment([{ type: 'pebblesShared' }], true), null); assert.equal(saveMoment([{ type: 'won' }], true), null);
});
