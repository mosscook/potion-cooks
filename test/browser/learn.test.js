// The Learn guide in a phone-sized browser: it boots without errors, every article renders with no sideways scroll,
// links move between articles in place, search finds articles, and the hash fallback works away from /learn/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { PAGES } from '../../src/learn/toc.js';

let browser;
before(async () => { browser = await openBrowser(); });
after(() => browser?.close());

const phone = { width: 390, height: 844 };

test('learn: every article renders on a phone without sideways scrolling', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'learn/', phone);
  try {
    await page.waitForSelector('#main .sections', { timeout: 20000 });
    for (const { slug, title } of PAGES) {
      await page.evaluate(s => { history.pushState(null, '', '/learn/' + s); return window.__learn.show(); }, slug);
      await page.waitForFunction(t => document.querySelector('#main h1')?.textContent === t, title, { timeout: 10000 });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(wide <= 0, `${slug} scrolls sideways by ${wide}px`);
      assert.equal(await page.locator('.block-missing').count(), 0, slug);
    }
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('learn: article addresses, links, the menu and search', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'learn/glow', phone);
  try {
    await page.waitForFunction(() => document.querySelector('#main h1')?.textContent === 'Glow', null, { timeout: 20000 });
    assert.equal(await page.title(), 'Glow · Potion Cooks Learn');
    // a link in the article moves to another article without a page load
    await page.evaluate(() => { window.__stay = 1; });
    await page.click('#main .prose a[href="/learn/spending-and-saving"]');
    await page.waitForFunction(() => document.querySelector('#main h1')?.textContent === 'Spending and saving', null, { timeout: 10000 });
    assert.equal(await page.evaluate(() => window.__stay), 1, 'no page load');
    assert.equal(new URL(page.url()).pathname, '/learn/spending-and-saving');
    // the menu opens as a drawer and marks this article
    await page.click('#menu');
    await page.waitForFunction(() => document.body.classList.contains('nav-open'));
    assert.equal(await page.locator('#nav a.on').getAttribute('data-slug'), 'spending-and-saving');
    await page.click('#nav a[data-slug="patron-kinds"]');
    await page.waitForFunction(() => document.querySelector('#main h1')?.textContent === 'Patron kinds', null, { timeout: 10000 });
    assert.ok(!(await page.evaluate(() => document.body.classList.contains('nav-open'))), 'drawer closes');
    // back goes back
    await page.goBack();
    await page.waitForFunction(() => document.querySelector('#main h1')?.textContent === 'Spending and saving', null, { timeout: 10000 });
    // search
    await page.click('#find');
    await page.fill('#q', 'feral bite');
    await page.waitForSelector('#results a', { timeout: 10000 });
    assert.ok((await page.locator('#results a').count()) >= 2);
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('#search').hidden, null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test('learn: opened somewhere other than /learn/, links use #/slug', async () => {
  const { page, errors, close } = await openPage(browser, 'src', 'learn/index.html#/bots', phone);
  try {
    await page.waitForFunction(() => document.querySelector('#main h1')?.textContent === 'Bots', null, { timeout: 20000 });
    const href = await page.locator('.pager .next').getAttribute('href');
    assert.ok(href.startsWith('#/'), href);
    await page.click('.pager .next');
    await page.waitForFunction(() => location.hash === '#/avatars', null, { timeout: 10000 });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
