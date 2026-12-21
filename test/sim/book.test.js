// The bar book (src/sim/book.js; the unified design's PR 5): tells and their garnishes, garnishes, potions and the
// regulars' favourites, filled in as the family plays and kept in the family's save.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, types } from './helpers.js';
import { CONTENT } from '../../src/content/index.js';
import { stepBook, bookCount, fixIds, cleanBook, inBook, saveAfter, cleanSave, newSave, makeWorld, newGame, makeLobby } from '../../src/sim/index.js';

const ING = id => CONTENT.ingredients.findIndex(g => g.id === id);
const quiet = { balance: { crowds: { group: { first: 1e9 }, rush: { first: 1e9 } }, waves: { first: 1e9, on: false }, frenzy: { on: false }, regulars: { first: 1e9 } } };
const fresh = () => { const g = setup({ over: quiet }); g.S.cafe.pantry.fill(0); g.S.cafe.rack.length = 0; g.S.time = 2; return g; };   // past the run's quiet first second

test('the shelf and the rack fill in the garnish and potion pages, once each', () => {
  const g = fresh(), { S } = g;
  g.run(1); assert.ok(!S.prog.book?.ing?.length);
  // a run's starting shelf goes in quietly (time < 1 s)
  { const q = setup({ over: quiet }); q.S.cafe.rack.push(2); q.S.cafe.pantry[ING('dewdrop')] = 2; const ev0 = q.run(3);
    assert.ok(inBook(q.S.prog.book, 'drink', CONTENT.drinks[2].id) && inBook(q.S.prog.book, 'ing', 'dewdrop'), 'written');
    assert.equal(ev0.filter(e => e.type === 'bookNew').length, 0, 'quietly'); }
  S.cafe.pantry[ING('moonpetal')] = 1; S.cafe.rack.push(1);
  const ev = g.run(2);
  assert.deepEqual(ev.filter(e => e.type === 'bookNew').map(e => [e.page, e.id]), [['ing', 'moonpetal'], ['drink', CONTENT.drinks[1].id]]);
  S.prep.jars[ING('dozypoppy')] = 2;   // a prepared jar counts as on the shelf
  g.run(1); assert.ok(inBook(S.prog.book, 'ing', 'dozypoppy'));
});

test('a person\'s Bar serve finds a tell\'s garnish and a regular\'s favourite; the Brewor\'s finds nothing', () => {
  const g = fresh(), { S, world } = g, sp = S.spirits.filter(o => !o.decor);
  const served = o => { const ev = [{ type: 'served', how: 'bar', want: 0, left: 0, stars: 3, garnish: true, nature: true, brewed: true, ...o }]; stepBook(S, world, 1 / 30, ev); return ev.filter(e => e.type === 'bookNew').map(e => [e.page, e.id]); };
  assert.deepEqual(served({ by: 'brew', sid: sp[0].id, g: ING('moonpetal'), mood: 'sleepy' }).filter(([p]) => p !== 'drink'), [], 'the Brewor\'s serve');
  assert.deepEqual(served({ by: 'p1', sid: sp[0].id, g: ING('moonpetal'), mood: 'sleepy', garnish: false }).filter(([p]) => p !== 'drink'), [], 'a garnish that did not fix it');
  assert.deepEqual(served({ by: 'p1', sid: sp[0].id, g: ING('moonpetal'), mood: 'sleepy' }), [['fix', 'sleepy:moonpetal']]);
  assert.deepEqual(served({ by: 'p1', sid: sp[0].id, g: ING('thornrose'), mood: 'sleepy' }), [], 'a fancy garnish fits every tell: not on the page');
  // a regular served its favourite (Pip loves Puffcap)
  const cast = CONTENT.balance.regulars.cast, pip = cast.findIndex(c => c.name === 'Pip'); sp[1].reg = pip;
  assert.deepEqual(served({ by: 'p1', sid: sp[1].id, g: ING('emberberry'), mood: 'gloomy' }), [['fix', 'gloomy:emberberry']], 'not its favourite');
  assert.deepEqual(served({ by: 'p1', sid: sp[1].id, g: ING(cast[pip].topping), mood: 'sleepy' }), [['fix', 'sleepy:puffcap'], ['fav', 'Pip']]);
  assert.deepEqual(bookCount(world, S.prog.book, 'fav').n, 1);
});

test('the book lasts: the save keeps it, a run starts from it, junk is dropped, practice writes nothing', () => {
  const g = fresh(), { S, world } = g;
  S.prog.book = { fix: ['sleepy:moonpetal'], ing: ['moonpetal'], drink: ['ember'], fav: ['Pip'] };
  const save = saveAfter(newSave(world), S, 'molted', world);
  assert.deepEqual(save.book, S.prog.book); assert.notEqual(save.book.fix, S.prog.book.fix, 'a copy');
  const raw = JSON.parse(JSON.stringify({ ...save, book: { ...save.book, fix: [...save.book.fix, 'sleepy:nope', 'sleepy:moonpetal', 7], ing: 'x', odd: ['a'] } }));
  const clean = cleanSave(raw, world);
  assert.deepEqual(clean.book, { fix: ['sleepy:moonpetal'], drink: ['ember'], fav: ['Pip'] });
  assert.equal(cleanBook({}, world), null);
  const S2 = newGame(world, { seed: 3, progress: clean });
  assert.deepEqual(S2.prog.book, clean.book); assert.notEqual(S2.prog.book.fix, clean.book.fix);
  // the practice lobby never adds a page
  makeLobby(S2, world); S2.cafe.pantry[ING('dewdrop')] = 3;
  const ev = []; stepBook(S2, world, 1 / 30, ev); assert.equal(ev.length, 0); assert.ok(!inBook(S2.prog.book, 'ing', 'dewdrop'));
});

test('the pages have room for every tell-and-garnish pair, garnish, potion and regular', () => {
  const world = makeWorld(CONTENT), BAR = CONTENT.balance.bar;
  const fix = fixIds(world);
  for (const m of BAR.moods) assert.ok(fix.some(id => id.startsWith(m.id + ':')), `${m.id} has a garnish`);
  assert.ok(fix.every(id => !BAR.fancy.includes(CONTENT.ingredients.find(g => g.id === id.split(':')[1]).trait)));
  assert.equal(bookCount(world, null, 'ing').of, CONTENT.ingredients.length);
  assert.equal(bookCount(world, null, 'drink').of, CONTENT.drinks.length);
  assert.equal(bookCount(world, null, 'fav').of, CONTENT.balance.regulars.cast.length);
  assert.equal(types([]).length, 0);
});
