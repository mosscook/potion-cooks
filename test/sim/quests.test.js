// Trinket quests (Moss, 2026-12-17): friendly travellers along the route ask the Waiter to find lost trinkets or to
// swap one trinket for another; Curio buys the rest for pebbles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.js';
import { questsOf, sellable, wantOf, inPatch } from '../../src/sim/index.js';
import { CONTENT } from '../../src/content/index.js';

const QC = CONTENT.balance.quests;
const quiet = { balance: { glow: { start: 100, max: 500 }, crowds: { group: { first: 9999 }, rush: { first: 9999 } }, waves: { first: 9999 } }, route: { patrons: { count: 0 } } };
const K = id => QC.folk.findIndex(f => f.id === id);

// put player pid out as `kind` at (x, z), the cafe close by
function out(g, kind, pid = 'p1') {
  g.cmd('avatarKind', { kind }, pid); g.cmd('enter', { station: 'exit' }, pid);
  return g.S.players[pid];
}
function to(g, p, x, z) { g.S.beetle.x = x * 0.5; g.S.beetle.z = z - 8; Object.assign(p.av, { x, z, y: g.world.hgt(x, z), vx: 0, vz: 0 }); }
const away = (g, p) => { const f = questsOf(g.world).folk[0]; to(g, p, f.x, f.z - 12); g.run(2); };

test('travellers camp beside the path in route order; lost trinkets lie near their owners, off the path', () => {
  const a = setup({ over: quiet }), b = setup({ over: quiet, seed: 99 }), W = a.world, L = questsOf(W);
  assert.deepEqual(L, questsOf(b.world), 'placed from the route, not the run');
  assert.equal(L.folk.length, QC.folk.length);
  for (let k = 1; k < L.folk.length; k++) assert.ok(L.folk[k].z > L.folk[k - 1].z, 'in route order');
  for (const f of L.folk) {
    const d = W.pathDist(f.x, f.z);
    assert.ok(d > 2 && d < 6, `${f.id} camps beside the path (${d.toFixed(1)} m)`);
    assert.ok(!W.colliders.some(o => Math.hypot(o.x - f.x, o.z - f.z) < o.r) && W.creekBand(f.z) <= 0, `${f.id} on open ground`);
  }
  QC.folk.forEach((d, k) => {
    const f = L.folk[k];
    if (d.quest.type !== 'find') { assert.equal(f.lost, -1); return; }
    const it = L.items[f.lost];
    assert.equal(it.t, d.quest.trinket); assert.equal(it.owner, k);
    const r = Math.hypot(it.x - f.x, it.z - f.z);
    assert.ok(r >= QC.lost[0] - 0.01 && r <= QC.lost[1] + 0.01, `${d.id}'s ${it.t} lies ${r.toFixed(1)} m off`);
    assert.ok(W.pathDist(it.x, it.z) >= 2.5, 'off the path');
    assert.ok(f.way && f.where, 'the owner can say where');
  });
  assert.equal(L.items.filter(i => i.owner < 0).length, QC.loose.length, 'every loose trinket placed');
  for (const it of L.items) {
    assert.ok(Math.abs(it.x) < QC.edge && !W.onLog(it.x, it.z) && W.creekBand(it.z) <= 0, `${it.t} on open ground`);
    assert.ok(!W.colliders.some(o => Math.hypot(o.x - it.x, o.z - it.z) < o.r) && !W.brambles.some(p => inPatch(p, it.x, it.z)), `${it.t} reachable`);
  }
  // every trade's trinket can be had before its trader (found or traded for further back, or lying loose)
  QC.folk.forEach((d, k) => {
    if (d.quest.type !== 'trade') return;
    const before = QC.folk.slice(0, k).some(e => e.quest.gives === d.quest.wants) || QC.loose.includes(d.quest.wants);
    assert.ok(before, `${d.id}'s ${d.quest.wants} can be had on the way`);
  });
});

test('a find: the Waiter hears the ask, picks the trinket up, and the swap happens on coming back', () => {
  const g = setup({ over: quiet }), k = K('dot'), L = questsOf(g.world), f = L.folk[k], it = L.items[f.lost], q = QC.folk[k].quest;
  const p = out(g, 'waiter');
  to(g, p, f.x + 1, f.z);
  let ev = g.run(2);
  assert.deepEqual(ev.filter(e => e.type === 'questTalk').map(e => [e.k, e.say, e.pid]), [[k, 'ask', 'p1']]);
  assert.equal(g.S.quests.st[k], 1);
  assert.equal(g.run(g.secs(2)).filter(e => e.type === 'questTalk').length, 0, 'says it once, not every tick');
  // off to the trinket
  to(g, p, it.x, it.z); ev = g.run(2);
  const found = ev.find(e => e.type === 'trinketFound');
  assert.ok(found); assert.equal(found.t, q.trinket); assert.deepEqual(g.S.quests.bag, [q.trinket]); assert.equal(g.S.quests.got[f.lost], 1);
  assert.equal(g.run(3).filter(e => e.type === 'trinketFound').length, 0, 'picked up once');
  // back to its owner
  const glow0 = g.S.cafe.glow, peb0 = g.S.prog.got, xp0 = g.S.levels.xp + g.S.levels.lvl * 1000;
  to(g, p, f.x, f.z + 1); ev = g.run(2);
  const done = ev.find(e => e.type === 'questDone');
  assert.ok(done); assert.equal(done.k, k); assert.equal(done.took, q.trinket); assert.equal(done.gave, q.gives);
  assert.deepEqual(g.S.quests.bag, [q.gives], 'gave the trinket back for a new one');
  assert.equal(g.S.quests.st[k], 2);
  assert.ok(Math.abs(g.S.cafe.glow - (glow0 + q.glow)) < 0.6 && g.S.ledger.quests > 0, 'Glow, on the ledger');
  assert.equal(g.S.prog.got - peb0, q.pebbles, 'pebbles');
  assert.ok(g.S.levels.xp + g.S.levels.lvl * 1000 > xp0, 'team XP');
  assert.ok(!ev.some(e => e.type === 'questTalk'), 'the thanks rides on questDone');
  // walk off and come back: a chat line
  away(g, p); to(g, p, f.x + 1, f.z); ev = g.run(2);
  assert.deepEqual(ev.filter(e => e.type === 'questTalk').map(e => e.say), ['after']);
});

test('a trade swaps one trinket for another; without it the trader only reminds you', () => {
  const g = setup({ over: quiet }), k = K('tink'), f = questsOf(g.world).folk[k], q = QC.folk[k].quest;
  const p = out(g, 'waiter');
  to(g, p, f.x, f.z + 1); assert.equal(g.run(2).find(e => e.type === 'questTalk')?.say, 'ask');
  away(g, p); to(g, p, f.x, f.z + 1);
  assert.equal(g.run(2).find(e => e.type === 'questTalk')?.say, 'remind');
  // the Beast brings the button back to the family bag: the Waiter standing there hands it over at once
  g.S.quests.bag.push(q.wants);
  const ev = g.run(1).find(e => e.type === 'questDone');
  assert.ok(ev); assert.equal(ev.took, q.wants); assert.equal(ev.gave, q.gives);
  assert.deepEqual(g.S.quests.bag, [q.gives]);
});

test('meeting a traveller with their trinket already in the bag skips straight to thanks', () => {
  const g = setup({ over: quiet }), k = K('burl'), f = questsOf(g.world).folk[k], p = out(g, 'waiter');
  g.S.quests.bag.push(QC.folk[k].quest.trinket);
  to(g, p, f.x, f.z + 1); const ev = g.run(2);
  assert.ok(ev.some(e => e.type === 'questDone' && e.k === k));
  assert.ok(!ev.some(e => e.type === 'questTalk'));
});

test('the travellers are shy of the Beast; it picks trinkets up but can\'t trade', () => {
  const g = setup({ over: quiet }), k = K('tink'), L = questsOf(g.world), f = L.folk[k], p = out(g, 'beast');
  g.S.quests.bag.push(QC.folk[k].quest.wants);
  to(g, p, f.x, f.z + 1); const ev = g.run(g.secs(2));
  assert.deepEqual(ev.filter(e => e.type === 'questTalk').map(e => e.say), ['shy']);
  assert.ok(!ev.some(e => e.type === 'questDone')); assert.equal(g.S.quests.st[k], 0, 'no quest from the Beast');
  const it = L.items.findIndex(i => i.owner < 0); to(g, p, L.items[it].x, L.items[it].z);
  assert.ok(g.run(2).some(e => e.type === 'trinketFound' && e.pid === 'p1'), 'the Beast picks trinkets up');
  // and the Overseer can't do either
  const h = setup({ over: quiet }), o = out(h, 'overseer');
  to(h, o, f.x, f.z + 1); assert.equal(h.run(g.secs(1)).filter(e => e.type.startsWith('quest')).length, 0);
});

test('the bag holds so many; a full bag leaves the trinket where it lies', () => {
  const g = setup({ over: quiet }), L = questsOf(g.world), p = out(g, 'waiter');
  g.S.quests.bag = Array(QC.bag).fill('marble');
  const i = L.items.findIndex(t => t.owner < 0); to(g, p, L.items[i].x, L.items[i].z);
  const ev = g.run(g.secs(1));
  assert.equal(ev.filter(e => e.type === 'trinketFull').length, 1, 'said once while you stand there');
  assert.equal(g.S.quests.got[i], 0); assert.equal(g.S.quests.bag.length, QC.bag);
  // but a trinket a traveller asked for always fits
  const k = K('burl'), f = L.folk[k]; g.S.quests.st[k] = 1;
  to(g, p, L.items[f.lost].x, L.items[f.lost].z);
  assert.ok(g.run(2).some(e => e.type === 'trinketFound' && e.t === QC.folk[k].quest.trinket));
  assert.equal(g.S.quests.bag.length, QC.bag + 1);
});

test('Curio buys every trinket nobody still wants, for pebbles', () => {
  const g = setup({ over: quiet }), k = K('curio'), f = questsOf(g.world).folk[k], p = out(g, 'waiter');
  const wanted = wantOf(g.world, K('lumen'));   // Lady Lumen still wants her bell
  g.S.quests.bag = ['scarf', 'seed', wanted];
  assert.deepEqual(sellable(g.S, g.world), ['scarf', 'seed']);
  const peb0 = g.S.prog.got;
  to(g, p, f.x, f.z + 1); const ev = g.run(2), sold = ev.find(e => e.type === 'questSold');
  assert.ok(sold); assert.deepEqual(sold.items, ['scarf', 'seed']);
  assert.equal(sold.pebbles, QC.trinkets.scarf.worth + QC.trinkets.seed.worth); assert.equal(g.S.prog.got - peb0, sold.pebbles);
  assert.deepEqual(g.S.quests.bag, [wanted], 'keeps what someone still wants');
  // with nothing to sell, Curio just talks
  away(g, p); to(g, p, f.x, f.z + 1);
  assert.ok(g.run(2).some(e => e.type === 'questTalk' && e.k === k));
});

test('the whole chain pays: every traveller can be helped in one walk up the route', () => {
  const g = setup({ over: quiet }), L = questsOf(g.world), p = out(g, 'waiter');
  // walk the route: at each traveller, first pick up what lies before them (lost and loose), then visit them twice
  const order = [...L.folk.map((f, k) => ({ z: f.z, k })), ...L.items.map((it, i) => ({ z: it.z, i }))].sort((a, b) => a.z - b.z);
  const lostOf = new Map(L.folk.map((f, k) => [f.lost, k]));
  for (const o of order) {
    if (o.i !== undefined) { if (lostOf.has(o.i)) continue; const it = L.items[o.i]; to(g, p, it.x, it.z); g.run(2); continue; }
    const f = L.folk[o.k]; to(g, p, f.x, f.z + 1); g.run(2);
    if (f.lost >= 0) { const it = L.items[f.lost]; to(g, p, it.x, it.z); g.run(2); to(g, p, f.x, f.z + 1); g.run(2); }
    to(g, p, f.x, f.z + 8); g.run(2);
  }
  QC.folk.forEach((d, k) => { if (d.quest.type !== 'buy') assert.equal(g.S.quests.st[k], 2, `${d.id} helped`); });
  assert.ok(g.events.some(e => e.type === 'questSold'), 'Curio bought the rest');
  assert.ok(g.S.prog.got >= 10, `the walk paid ${g.S.prog.got} pebbles`);
});
