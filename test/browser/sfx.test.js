// The sound generator page: every sound in the game's bank renders to real, unclipped audio; rolling,
// nudging and undo work; and a sound put in place of a game event is remembered.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

async function open() {
  const o = await openPage(browser, 'src', 'sfx.html');
  await o.page.waitForFunction(() => window.__sfx && __sfx.S.wave, null, { timeout: 20000 });
  return o;
}

test('sfx: every game sound renders audible and unclipped', async () => {
  const { page, errors, close } = await open();
  try {
    const levels = await page.evaluate(async () => {
      const out = {};
      for (const [id, r] of Object.entries(__sfx.SOUNDS)) {
        const d = await __sfx.renderOffline(r, 22050);
        let pk = 0, bad = 0; for (const v of d) { if (!Number.isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)); }
        out[id] = { pk, bad };
      }
      return out;
    });
    for (const [id, { pk, bad }] of Object.entries(levels)) {
      assert.equal(bad, 0, `${id} has broken samples`);
      assert.ok(pk > 0.05 && pk <= 1, `${id} peaks at ${pk.toFixed(3)}`);
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('sfx: roll, nudge, undo, and swap a game sound', async () => {
  const { page, errors, close } = await open();
  try {
    await page.click('#kinds button[data-kind=moan]');
    await page.waitForFunction(() => __sfx.cur().kind === 'moan');
    const rolled = await page.evaluate(() => JSON.stringify(__sfx.cur()));
    await page.click('#nudge');
    await page.click('#undo');
    assert.equal(await page.evaluate(() => JSON.stringify(__sfx.cur())), rolled, 'undo goes back to the roll');
    await page.click('#tabs button[data-tab=game]');
    await page.click('[data-use=feral]');
    assert.equal(await page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('sfxgen.bank')).feral)), rolled);
    await page.reload();
    await page.waitForFunction(() => window.__sfx && __sfx.S.bank.feral);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
