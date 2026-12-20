// The practice lobby (potioncooks.com/, sim/lobby.js + game/lobby.js): a daytime practice run in the glade with the
// small logo, Learn, practice switches and the tutorial; the wardrobe opens the spirit maker; standing on the start
// pad counts down three seconds and sets off a real run at night.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { PERF_BUDGET } from '../perf-budget.js';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const toasted = (page, text) => page.waitForFunction(t => [...document.querySelectorAll('#toasts div')].some(d => d.textContent.includes(t)), text, { timeout: 10000 });
const standOn = (page, pad) => page.evaluate(pad => { const P = __game.CONTENT.balance.lobby.pads[pad], a = __game.me.av; Object.assign(a, { x: P.x, z: P.z, vx: 0, vz: 0, speed: 0 }); a.y = __game.world.hgt(P.x, P.z); }, pad);

test('lobby: daylight practice run, switches, wardrobe, start pad into a night run', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?lobby', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game?.S?.lobby && __game.lobby.on, null, { timeout: 30000 });
    // no spirit maker first, no title: straight into the glade, in daylight, logo at the top between the HUD's top row
    // and the minimap, Learn/practice/tutorial
    assert.equal(await page.evaluate(() => __game.S.phase), 'play');
    assert.ok(!(await page.evaluate(() => !!__game.maker)), 'no spirit maker over the lobby');
    await page.waitForFunction(() => __game.lobby.daylight > 0.9, null, { timeout: 5000 });
    const box = await page.evaluate(() => __game.lobby.logoBox), row = await page.locator('#hudRow').boundingBox(), mini = await page.locator('#inset').boundingBox();
    assert.ok(box.y < 40 && box.w > 150 && box.x >= row.x + row.width && box.x + box.w <= mini.x, `logo at the top between the HUD and the minimap ${JSON.stringify({ box, row, mini })}`);
    assert.equal(await page.getAttribute('#bLearn', 'href'), '/learn/');
    for (const id of ['#bLearn', '#bPractice', '#bTutor']) assert.ok(await page.isVisible(id), id);

    // practice switches: a bot on, an upgrade on
    await page.click('#bPractice');
    await page.click('[data-bot="serv"]');
    await page.waitForFunction(() => __game.S.cafe.bots.serv, null, { timeout: 5000 });
    await page.click('[data-evo="shelves"]');
    await page.waitForFunction(() => __game.S.prog.evo.includes('shelves'), null, { timeout: 5000 });
    assert.equal(await page.getAttribute('[data-evo="shelves"]', 'aria-pressed'), 'true');
    await page.click('#bPracticeClose');

    // the tutorial menu lists lessons and starts one
    await page.click('#bTutor');
    assert.ok(await page.locator('#tutorList [data-l]').count() >= 5);
    await page.click('[data-l="forage"]');
    await page.waitForFunction(() => __game.lobby.tutorial.state.active === 'forage', null, { timeout: 5000 });
    await page.waitForFunction(() => !document.getElementById('tutorChip').hidden, null, { timeout: 5000 });   // drawn on the next frame

    // out as the Beast: the wardrobe opens the spirit maker, its Play brings you back
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'beast' }));
    await page.waitForFunction(() => __game.me.av, null, { timeout: 5000 });
    await standOn(page, 'wardrobe');
    await page.waitForFunction(() => !!__game.maker, null, { timeout: 5000 });
    await standOn(page, 'start');   // step off the mirror before closing, so it doesn't open again
    await page.click('#sm [data-a="close"]');
    await page.waitForFunction(() => !__game.maker && __game.S.lobby, null, { timeout: 5000 });

    // the start pad: everyone on it counts down 3, 2, 1, then a real run sets off at night
    await page.waitForFunction(() => !document.getElementById('lobbyCount').hidden, null, { timeout: 5000 });
    await page.waitForFunction(() => !__game.S.lobby && __game.S.phase === 'play', null, { timeout: 10000 });
    await toasted(page, 'Off we go');
    await page.waitForFunction(() => __game.lobby.daylight < 0.1 && !document.body.classList.contains('lobby'), null, { timeout: 5000 });
    assert.ok(!(await page.evaluate(() => __game.S.prog.evo.includes('shelves'))), 'practice upgrades stay in the lobby');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('lobby: stepping off the pad stops the countdown', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?lobby', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game?.S?.lobby, null, { timeout: 30000 });
    await page.evaluate(() => __game.send({ type: 'enter', station: 'exit', kind: 'beast' }));
    await page.waitForFunction(() => __game.me.av, null, { timeout: 15000 });
    // stand on the pad until the count is under way (on the slow CI runner a single move could land before the
    // avatar had settled outside, and the sim runs slower than real time there)
    for (let i = 0; i < 30 && !(await page.evaluate(() => __game.S.lobby.pad > 0.5)); i++) { await standOn(page, 'start'); await page.waitForTimeout(500); }
    await page.waitForFunction(() => __game.S.lobby.pad > 0.5, null, { timeout: 5000 });
    await page.evaluate(() => { const a = __game.me.av; a.x += 6; });
    await toasted(page, 'Everyone onto the pad');
    assert.ok(await page.evaluate(() => __game.S.lobby && __game.S.lobby.pad === 0));
    assert.ok(await page.isHidden('#lobbyCount'));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('lobby: inside the iPad render budget on the deck, outside and on the counter', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?lobby', { width: 1180, height: 820 });
  try {
    await page.waitForFunction(() => window.__game?.S?.lobby && __game.lobby.on, null, { timeout: 30000 });
    const B = PERF_BUDGET.render;
    for (const view of ['deck', 'exit', 'counter']) {
      await page.evaluate(v => { __game.toHatch(); __game.send({ type: 'leave' }); if (v !== 'deck') __game.enterStation(v); }, view);
      await page.waitForTimeout(900);
      const p = await page.evaluate(() => ({ calls: __game.perf.calls, triangles: __game.perf.triangles, lines: __game.perf.lines }));
      console.log(`  lobby ${view}: ${p.calls} draw calls, ${p.triangles} triangles, ${p.lines} lines`);
      assert.ok(p.calls <= B.drawCalls, `${view}: ${p.calls} draw calls`);
      assert.ok(p.triangles <= (view === 'counter' ? B.trianglesTwoViews : B.triangles), `${view}: ${p.triangles} triangles`);
      assert.ok(p.lines <= B.lines, `${view}: ${p.lines} lines`);
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
