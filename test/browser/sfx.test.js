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

test('sfx: the town music renders audible and unclipped, and plays from the Music tab', async () => {
  const { page, errors, close } = await open();
  try {
    const lv = await page.evaluate(async () => {
      const { renderSongOffline } = await import('./audio/music.js');
      const out = {};
      for (const [id, s] of Object.entries(__sfx.SONGS)) {   // the intro and the first bars of A, then all of B
        for (const [from, bars] of [[0, 4], [s.intro.bars + 16, 8]]) {
          const b = await renderSongOffline({ ...s, intro: { ...s.intro, bars: from ? 0 : s.intro.bars }, form: from ? [s.form[2]] : s.form }, { bars, sampleRate: 16000 });
          const d = b.getChannelData(0); let pk = 0, sum = 0, bad = 0;
          for (const v of d) { if (!Number.isFinite(v)) bad++; pk = Math.max(pk, Math.abs(v)); sum += v * v; }
          out[`${id}@${from}`] = { pk, rms: Math.sqrt(sum / d.length), bad };
        }
      }
      return out;
    });
    for (const [k, { pk, rms, bad }] of Object.entries(lv)) {
      assert.equal(bad, 0, `${k} has broken samples`);
      assert.ok(pk > 0.1 && pk < 1, `${k} peaks at ${pk.toFixed(3)}`);
      assert.ok(rms > 0.02, `${k} is too quiet (${rms.toFixed(3)})`);
    }
    await page.click('#play');   // a tap first: the browser plays nothing until one
    await page.click('#tabs button[data-tab=music]');
    await page.click('[data-song=hollow]');
    await page.waitForFunction(() => __sfx.music.playing?.name === 'Mushroom Hollow' && /Now:/.test(document.querySelector('[data-now=hollow]').textContent), null, { timeout: 10000 });
    await page.click('[data-song=hollow]');
    await page.waitForFunction(() => __sfx.music.playing === null, null, { timeout: 5000 });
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
