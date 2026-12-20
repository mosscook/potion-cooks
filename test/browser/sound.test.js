// Game sounds: sim events play their bank sound, other players' own moves stay quiet for you, and the
// mute button (or M) silences everything and is remembered.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('sound: game events play, someone else\'s moves do not, and mute sticks', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');   // the spirit maker's Play; the first tap also unlocks audio
    const played = await page.evaluate(() => {
      const g = __game; g.sound.played.length = 0;
      g.enterStation('brew'); g.stepTicks(5); g.drinkAction(0); g.stepTicks(10);
      g.sound.onEvent({ type: 'av', act: 'jump', pid: 'someone-else' }, g.pid);
      g.sound.onEvent({ type: 'rackFull', pid: 'someone-else' }, g.pid);
      g.sound.onEvent({ type: 'av', act: 'jump', pid: g.pid }, g.pid);
      g.sound.onEvent({ type: 'feral', sid: 1 }, g.pid);
      return g.sound.played.slice();
    });
    assert.deepEqual(played, ['entered', 'brewStart', 'jump', 'feral']);
    assert.equal(await page.evaluate(() => __game.sound.sfx.ctx?.state), 'running');

    await page.click('#bMenu'); await page.click('#bSound');   // Sound sits in the top bar's menu (game/menu.js)
    assert.equal(await page.evaluate(() => __game.sound.muted), true);
    assert.equal(await page.evaluate(() => __game.sound.play('served')), null, 'nothing plays while muted');
    await page.reload();
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    assert.equal(await page.evaluate(() => __game.sound.muted && document.getElementById('bSound').classList.contains('muted')), true);
    await page.click('#sm [data-a="close"]');   // M is for the game, not the spirit maker (its name box takes letters)
    await page.keyboard.press('m');
    assert.equal(await page.evaluate(() => __game.sound.muted), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('sound: run music on a run, town music in Mushroom Hollow, back to the run music; mute stops it; town moments are your own', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');   // unlocks audio
    await page.waitForFunction(() => __game.sound.music.playing?.name === 'Night Walk', null, { timeout: 15000 });   // the run's song
    assert.equal(await page.evaluate(() => __game.sound.music.mood), 'calm', 'the run starts calm, in the glade');
    // into Mushroom Hollow: the town the cafe is parked in (save.at; a run won on the Hollow Road parks it there)
    const park = at => page.evaluate(at => { const k = 'potion-cooks.save'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || '{}'), at })); }, at);
    await park('hollow');
    await page.evaluate(() => __game.goTown());
    await page.waitForFunction(() => __game.S.phase === 'town' && __game.sound.music.playing?.name === 'Mushroom Hollow', null, { timeout: 15000 });
    await page.waitForFunction(() => __game.sound.music.bar >= 1, null, { timeout: 15000 });   // the scheduler is running
    const played = await page.evaluate(() => {
      const g = __game; g.sound.played.length = 0;
      g.sound.onEvent({ type: 'talk', pid: 'someone-else', npc: 'loop', line: 0 }, g.pid);
      g.sound.onEvent({ type: 'bought', pid: 'someone-else', item: 'pack' }, g.pid);
      g.sound.onEvent({ type: 'talk', pid: g.pid, npc: 'loop', line: 0 }, g.pid);
      g.sound.onEvent({ type: 'cantAfford', pid: g.pid, item: 'pack' }, g.pid);
      g.sound.onEvent({ type: 'setOff' }, g.pid);
      return g.sound.played.slice();
    });
    assert.deepEqual(played, ['talk', 'nope', 'setOff']);
    await page.click('#bTownSound');   // town has its own sound button (the run's top bar is put away)
    await page.waitForFunction(() => __game.sound.music.playing === null, null, { timeout: 5000 });
    await page.click('#bTownSound');
    await page.waitForFunction(() => __game.sound.music.playing?.name === 'Mushroom Hollow', null, { timeout: 5000 });
    await park('glade');   // (so Play sets off down the Hollow Road again, on this page: from Mushroom Hollow it is the Mistfen, which loads the page again)
    await page.evaluate(() => __game.startGame());
    await page.waitForFunction(() => __game.S.phase === 'play' && __game.sound.music.playing?.name === 'Night Walk', null, { timeout: 15000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
