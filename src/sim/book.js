// The bar book (the unified design's PR 5, "The bar book and bestiary"): it sits at the Bar and fills in as the family
// plays, a collecting goal for children and a map of what is left for grown-ups. It lasts from run to run in the
// family's save (sim/progress.js) and is all pictures (game/book-ui.js). Its pages, each entry a plain id:
//
//   fix     'mood:ingredient' a tell and a garnish that answers it, found by serving that garnish at the Bar to a patron
//           with that tell (fancy garnishes, which fit every tell, are not on this page)
//   ing     ingredient ids that have been on the pantry shelf (fresh or in a prepared jar)
//   drink   drink ids the cafe has made (on the rack, or served)
//   fav     regulars (by name, content/serve.js REGULARS cast) whose favourite garnish they were served at the Bar
//
// The regulars met are the save's regs (sim/regulars.js). The bestiary (bosses met) is a later chapter.
// Tells and favourites count a person's serves, not the Brewor's: they are the family's finds. The practice lobby
// writes nothing (it never changes the save).
//
//   S.prog.book   { fix: [], ing: [], drink: [], fav: [] } (pages appear as they get their first entry)
//
// Events: bookNew { page, id } (not in a run's first second, when the starting shelf and rack go in quietly). The save takes the book at its usual moments (a molt, the end of a run: sim/progress.js
// saveAfter), as it does the regulars.
//
// Pure: plain data in, plain data out, no three.js or DOM.

export const BOOK_PAGES = ['fix', 'ing', 'drink', 'fav'];
const BOT = 'brew';   // the Brewor's id as a serve's `by` (sim/bar.js)

// is this entry in the book (book: a save's or S.prog's)
export const inBook = (book, page, id) => !!book?.[page]?.includes(id);
// how many entries a page can hold and how many it has: { n, of }
export function bookCount(world, book, page) {
  const C = world.content, BAR = C.balance.bar, ING = C.ingredients || [];
  const all = page === 'fix' ? fixIds(world) : page === 'ing' ? ING.map(g => g.id) : page === 'drink' ? C.drinks.map(d => d.id)
    : page === 'fav' ? (C.balance.regulars?.cast || []).map(c => c.name) : [];
  return { n: all.filter(id => inBook(book, page, id)).length, of: all.length, all, BAR };
}
// every tell-and-garnish pair the fix page has room for, mood by mood (content/bar.js moods, in ingredient order)
export function fixIds(world) {
  const C = world.content, BAR = C.balance.bar, ING = C.ingredients || []; if (!BAR) return [];
  return BAR.moods.flatMap(m => ING.filter(g => m.traits.includes(g.trait) && !BAR.fancy.includes(g.trait)).map(g => `${m.id}:${g.id}`));
}
// a save's book, cleaned: only ids the content knows, no repeats (sim/progress.js cleanSave)
export function cleanBook(raw, world) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const page of BOOK_PAGES) {
    const ok = new Set(bookCount(world, null, page).all), v = Array.isArray(raw[page]) ? [...new Set(raw[page].filter(id => typeof id === 'string' && ok.has(id)))] : [];
    if (v.length) out[page] = v;
  }
  return Object.keys(out).length ? out : null;
}

// the run's first second writes its starting shelf and rack in quietly (no flurry of pictures as a run begins)
const QUIET = 1;
function add(S, page, id, ev) {
  const B = (S.prog.book ??= {}), list = (B[page] ??= []);
  if (list.includes(id)) return;
  list.push(id); if (S.time >= QUIET) ev.push({ type: 'bookNew', page, id });
}

export function stepBook(S, world, dt, ev) {
  if (S.lobby || !S.prog) return;
  const C = world.content, ING = C.ingredients || [], DR = C.drinks, BAR = C.balance.bar, cast = C.balance.regulars?.cast || [];
  // what's on the shelf and the rack (a few short arrays: cheap every tick)
  const P = S.cafe.pantry || [], J = S.prep?.jars || [];
  for (let k = 0; k < ING.length; k++) if ((P[k] || 0) + (J[k] || 0) > 0) add(S, 'ing', ING[k].id, ev);
  for (const i of S.cafe.rack) if (DR[i]) add(S, 'drink', DR[i].id, ev);
  // this tick's serves
  for (let n = ev.length, j = 0; j < n; j++) {
    const e = ev[j]; if (e.type !== 'served') continue;
    if (DR[e.want]) add(S, 'drink', DR[e.want].id, ev);
    if (e.how !== 'bar' || e.by === BOT || !(e.g >= 0) || !ING[e.g]) continue;
    const g = ING[e.g];
    if (e.garnish && e.mood && BAR && !BAR.fancy.includes(g.trait)) add(S, 'fix', `${e.mood}:${g.id}`, ev);
    const s = S.spirits.find(o => o.id === e.sid), c = s?.reg >= 0 ? cast[s.reg] : null;
    if (c && c.topping === g.id) add(S, 'fav', c.name, ev);
  }
}

export const feature = {
  id: 'book', version: 1, order: 94, live: true,   // after every serve of the tick (the Bar 72, the line, bosses), before dev (95)
  init: () => null,   // (the book lives in S.prog.book: it is the family's, from the save)
  step: (S, world, dt, ev) => stepBook(S, world, dt, ev),
};
