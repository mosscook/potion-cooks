// The Bird in the game: it flies out of the hatch with one free tower to pick, its buttons sit apart from each other and
// the sticks, it climbs and looks up, drops a tower and fetches it with the claw, twirls, perches on the cafe (and goes
// in from there), and sweeps up a sky treasure. Another player's Bird is drawn with the light model.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const T = { timeout: 15000 };
const rect = (page, sel) => page.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; }, sel);
const overlap = (a, b) => a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

// a game with me out as the Bird; ranks: tower ranks to have already (none: the pick-one card opens)
async function fly(ranks, size = {}) {
  const o = await openPage(browser, 'src', 'index.html', size), { page } = o;
  await page.waitForFunction(() => window.__game, null, { timeout: 30000 });
  await page.click('#sm [data-a="close"]');
  await page.waitForFunction(() => __game.S.phase === 'play', null, T);
  await page.evaluate(r => { const g = __game; g.S.cafe.glow = 140; if (r) g.S.levels.by[g.me.id] = r; g.send({ type: 'avatarKind', kind: 'overseer' }); g.enterStation('exit'); }, ranks);
  await page.waitForFunction(() => __game.me.mode === 'exit' && __game.me.av?.kind === 'overseer', null, T);
  await page.waitForSelector('#bSleepy:not([hidden])', T);
  return o;
}
// put my Bird somewhere by the cafe, still, `up` over the ground
const over = (page, dx, dz, up = 6) => page.evaluate(([dx, dz, up]) => { const g = __game, B = g.S.beetle, x = B.x + dx, z = B.z + dz; Object.assign(g.me.av, { x, z, y: g.world.hgt(x, z) + up, vx: 0, vy: 0, vz: 0 }); }, [dx, dz, up]);

test('Bird: the first tower is free to pick, and its buttons sit apart', async () => {
  for (const [width, height] of [[1180, 820], [1024, 768], [844, 390]]) {
    const { page, errors, close } = await fly(null, { width, height });
    try {
      assert.equal(await page.evaluate(() => document.querySelector('#avPick [data-k="overseer"]').getAttribute('aria-label')), 'Bird');
      await page.waitForSelector('#seedCard:not([hidden])', T);
      const c = await rect(page, '#seedCard'); assert.ok(c.l >= 0 && c.r <= width && c.t >= 0 && c.b <= height, `the card fits ${width}x${height}`);
      assert.equal(await page.evaluate(() => document.querySelectorAll('#seedCard .tile:not(:disabled)').length), 4);
      await page.click('#seedCard [data-kind="net"]');
      await page.waitForFunction(() => __game.S.levels.by[__game.me.id]?.net === 1 && document.querySelector('#seedCard').hidden, null, T);
      await page.waitForFunction(() => !document.querySelector('#bSeed2').classList.contains('locked') && document.querySelector('#bSeed1').classList.contains('locked'), null, T);
      // a locked seed opens the card again, with nothing left to spend
      await page.click('#bSeed1'); await page.waitForSelector('#seedCard:not([hidden])', T);
      assert.equal(await page.evaluate(() => document.querySelectorAll('#seedCard .tile:not(:disabled)').length), 0);
      await page.click('#seedCard [data-close]'); await page.waitForFunction(() => document.querySelector('#seedCard').hidden, null, T);
      // every button on screen at once (the claw and the perch are only there when there is something for them)
      await page.addStyleTag({ content: '#bClaw,#bPerch{display:flex!important}' });
      const ids = ['#bSleepy', '#bTwirl', '#bJump', '#bClaw', '#bPerch', '#bSeed1', '#bSeed2', '#bSeed3', '#bSeed4', '#bLeave', '#inset'], R = {};
      for (const id of ids) R[id] = await rect(page, id);
      for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) assert.ok(!overlap(R[ids[i]], R[ids[j]]), `${ids[i]} and ${ids[j]} apart at ${width}x${height}`);
      for (const id of ids) assert.ok(R[id].r <= width + 1 && R[id].b <= height + 1 && R[id].l >= 0 && R[id].t >= 0, `${id} on screen at ${width}x${height}`);
      assert.deepEqual(errors, []);
    } finally { await close(); }
  }
});

test('Bird: climbs, looks all round, twirls, perches on the cafe and goes in from there', async () => {
  const { page, errors, close } = await fly({ kettle: 1 });
  try {
    await over(page, 9, 6, 4);
    const h0 = await page.evaluate(() => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z); });
    await page.keyboard.down('Space');
    await page.waitForFunction(h => { const g = __game, a = g.me.av; return a.y - g.world.hgt(a.x, a.z) > h + 3; }, h0, T);
    await page.keyboard.up('Space');
    const cam = () => page.evaluate(() => { const g = __game, c = g.outCam, a = g.me.av, v = new c.position.constructor(); c.getWorldDirection(v); return { d: c.position.distanceTo(new c.position.constructor(a.x, a.y, a.z)), down: -v.y }; });
    await page.waitForFunction(() => { const g = __game, c = g.outCam, a = g.me.av; return c.position.distanceTo(new c.position.constructor(a.x, a.y, a.z)) < 11; }, null, T);
    await page.evaluate(() => { __game.oout.pitch = -0.5; });
    await page.waitForFunction(() => { const v = new __game.outCam.position.constructor(); __game.outCam.getWorldDirection(v); return v.y > 0.2; }, null, T);
    assert.ok((await cam()).down < 0, 'looking up at the sky');
    // stick forward flies where the view looks: up here
    await page.keyboard.down('KeyW'); await page.waitForFunction(() => __game.me.av.vy > 1, null, T); await page.keyboard.up('KeyW');
    // twirl: a dash, then its ring fills again
    await page.click('#bTwirl');
    await page.waitForFunction(() => __game.me.av.twirlCD > 0 && document.querySelector('#bTwirl').classList.contains('wait'), null, T);
    // near the cafe the perch button comes up; perched it rides the post, and Leave works
    await page.evaluate(() => { __game.oout.pitch = 0.3; });
    await page.waitForFunction(() => !__game.me.av.twirl, null, T);
    await over(page, 0, -3, 5);
    await page.waitForSelector('#bPerch:not([hidden])', T); await page.click('#bPerch');
    await page.waitForFunction(() => __game.me.av.perch === 2, null, T);
    await page.waitForFunction(() => { const g = __game, v = g.outside.avatarView(g.me.id), B = g.S.beetle; return Math.hypot(v.x - B.x, v.z - B.z) < 2 && v.y > B.y + 2; }, null, T);
    // the post the art draws and the spot the rules land it on are the same, on both bodies of the cafe
    const posts = await page.evaluate(async () => { const { makeCafeBeetle } = await import('/art/cafe-beetle.js'), { makeLarvaCafe } = await import('/art/larva.js'), at = __game.CONTENT.avatars.overseer.perch.at;
      return [makeCafeBeetle().sockets.perch.toArray(), at.beetle, makeLarvaCafe().sockets.perch.toArray(), at.larva]; });
    assert.deepEqual(posts[0], posts[1]); assert.deepEqual(posts[2], posts[3]);
    await page.click('#bLeave'); await page.waitForFunction(() => __game.me.mode !== 'exit', null, T);
    await page.waitForFunction(() => document.querySelector('#bSleepy').hidden && document.querySelector('#seedBtns').hidden, null, T);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('Bird: drops a net with its seed button and fetches it back with the claw', async () => {
  const { page, errors, close } = await fly({ net: 1, kettle: 1 });
  try {
    await page.waitForFunction(() => { const g = __game; let n = 0; g.outside.scene.traverse(o => { if (o.name === 'seeds' && o.visible) n++; }); return n === 1; }, null, T);
    await over(page, 9, 4); await page.click('#bSeed2');
    await page.waitForFunction(() => __game.S.towers.some(t => t.kind === 'net' && !(t.fall > 0) && !(t.open > 0)), null, T);
    await page.waitForFunction(() => __game.outside.scene.children.some(o => o.name === 'tower-net'), null, T);
    await page.waitForFunction(() => document.querySelector('#bSeed2').classList.contains('out'), null, T);
    await page.evaluate(() => { const g = __game, t = g.S.towers[0]; Object.assign(g.me.av, { x: t.x, z: t.z, y: t.y + 5, vx: 0, vy: 0, vz: 0 }); });
    await page.waitForSelector('#bClaw:not([hidden])', T); await page.click('#bClaw');
    await page.waitForFunction(() => __game.S.towers.length === 0, null, T);
    await page.waitForFunction(() => !document.querySelector('#bSeed2').classList.contains('out'), null, T);
    await page.waitForFunction(() => !__game.outside.scene.children.some(o => o.name === 'tower-net'), null, T);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Bird: another player's Bird is the light model", async () => {
  const { page, errors, close } = await fly({ net: 1 });
  try {
    await page.evaluate(() => { const g = __game, p = structuredClone(g.me); p.id = 'p2'; p.av.x += 3; g.S.players.p2 = p; });
    await page.waitForFunction(() => { let n = 0; __game.outside.scene.traverse(o => { if (o.name === 'bird') n++; }); return n === 2; }, null, T);
    const tris = await page.evaluate(async () => { const { makeBird } = await import('/art/bird.js'), g = __game, cfg = g.CONTENT.avatars.overseer, out = [];
      for (const lite of [false, true]) { const b = makeBird({}, cfg, { lite }); for (let i = 0; i < 5; i++) b.update(g.me.av, 0.05, i * 0.05, g.outCam, 0); out.push(b.tris()); b.dispose(); } return out; });
    assert.ok(tris[1] < tris[0] * 0.7, `fewer triangles for the others (${tris[1]} against ${tris[0]})`);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('a sky treasure drifts high over the route and the Bird sweeps it up', async () => {
  const { page, errors, close } = await fly({ net: 1 });
  try {
    // walk the cafe up to the first puff and bring the Bird beside it
    const k = await page.evaluate(async () => {
      const { skyOf, skyPos } = await import('./sim/sky.js'), g = __game, list = skyOf(g.world), k = list.findIndex(it => it.kind === 'puff'), it = list[k];
      const B = g.S.beetle; B.x = it.x * 0.5; B.z = it.z - 8; B.y = g.world.hgt(B.x, B.z);
      const p = skyPos(g.world, it, g.S.time); Object.assign(g.me.av, { x: p.x + 6, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0 }); return k;
    });
    await page.waitForFunction(() => __game.outside.scene.children.some(o => o.name === 'sky-puff' && o.visible), null, T);
    const high = await page.evaluate(() => { const g = __game, o = g.outside.scene.children.find(o => o.name === 'sky-puff' && o.visible); return o.position.y - g.world.hgt(o.position.x, o.position.z); });
    assert.ok(high > 5, `drifting high over the ground (${high.toFixed(1)})`);
    const glow = await page.evaluate(() => __game.S.cafe.glow);
    await page.evaluate(async k => { const { skyOf, skyPos } = await import('./sim/sky.js'), g = __game, it = skyOf(g.world)[k];
      window.__skyHold = setInterval(() => { const p = skyPos(g.world, it, g.S.time); Object.assign(g.me.av, { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 }); }, 30); }, k);
    await page.waitForFunction(k => __game.S.sky[k] === 1, k, T);
    await page.evaluate(() => clearInterval(window.__skyHold));
    assert.ok(await page.evaluate(g0 => __game.S.cafe.glow > g0, glow), 'its Glow went into the sac');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
