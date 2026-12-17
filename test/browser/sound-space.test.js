// Sound in the world (Moss, 2026-12-17): the game hears from your spot, the forest ambience runs and follows the
// place (the run starts in the Lantern Glade), cabin views muffle the outside, and far events come from their side.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

test('sound space: listener, glade ambience, cabin muffle, placed events', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'index.html?solo');
  try {
    await page.waitForFunction(() => window.__game, null, { timeout: 20000 });
    await page.click('#sm [data-a="close"]');   // Play: unlocks audio and starts the run
    await page.waitForFunction(() => __game.sound.listener && __game.sound.amb.running, null, { timeout: 15000 });
    const start = await page.evaluate(() => ({ zone: __game.sound.zones.glade, shimmer: __game.sound.levels.shimmer, muffle: __game.sound.sfx.muffle, inside: __game.sound.listener.inside }));
    assert.equal(start.zone, 1, 'the run starts in the glade');
    assert.ok(start.shimmer > 0.4, 'the glade tinkles');
    assert.equal(start.inside, true); assert.equal(start.muffle, 1, 'aboard on the deck: the outside is muffled');

    await page.evaluate(() => __game.enterStation('steer'));
    await page.waitForFunction(() => __game.me.mode === 'steer' && __game.sound.sfx.muffle === 0, null, { timeout: 15000 });

    const heard = await page.evaluate(() => {
      const g = __game, B = g.S.beetle, L = g.sound.listener; g.sound.heard.length = 0;
      // facing the way the steering view looks; a splash 25 units off to the right of it, one across the map
      const rx = -L.fz, rz = L.fx;
      g.sound.onEvent({ type: 'splash', x: B.x + rx * 25, y: 0, z: B.z + rz * 25, i: 0 }, g.pid, g.S);
      g.sound.onEvent({ type: 'stomp', sid: -999, x: B.x, z: B.z + 400 }, g.pid, g.S);
      g.sound.onEvent({ type: 'waveWarn', n: 1, x: B.x - rx * 200, z: B.z - rz * 200, in: 10 }, g.pid, g.S);
      return g.sound.heard.slice();
    });
    assert.equal(heard[0].id, 'splash'); assert.ok(heard[0].pan > 0.5 && heard[0].vol < 0.5 && heard[0].outside, JSON.stringify(heard[0]));
    assert.equal(heard[1].vol, 0, 'across the map: not played');
    assert.ok(heard[2].vol >= 0.7 && heard[2].pan < -0.5, 'a wave warning is loud, from its side');
    // a big moment ducks the rest for a moment; a spirit pinging the map says something in its own voice
    const big = await page.evaluate(async () => {
      const g = __game, s = g.S.spirits.find(o => !o.decor), n = g.sound.said.length;
      g.sound.onEvent({ type: 'feral', sid: s.id, kind: s.kind }, g.pid, g.S);
      await new Promise(r => setTimeout(r, 150));
      const ducked = g.sound.sfx.ducked;
      g.sound.onEvent({ type: 'marked', pid: g.pid, n: 1, x: 0, z: 40 }, g.pid, g.S);
      return { ducked, said: g.sound.said.length - n, music: g.sound.music.playing?.name, mood: g.sound.mood };
    });
    assert.ok(big.ducked < 0.8, `ducked to ${big.ducked}`);
    assert.equal(big.said, 1, 'the map ping is said aloud');
    assert.equal(big.music, 'Night Walk');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
