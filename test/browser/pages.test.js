// Every published page boots without errors, from src/ and from the built artifact folders in dist/.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openBrowser, openPage } from './harness.mjs';
import { build } from '../../scripts/build-artifacts.mjs';

let browser;
before(async () => { browser = await openBrowser(); await build([]); });
after(() => browser?.close());

const PAGES = [['prototype', 'index.html', () => !!window.__game], ['viewer', 'viewer.html', () => !!window.__viewer], ['diorama', 'diorama.html', () => !!document.querySelector('canvas')]];

for (const [name, file, ready] of PAGES) {
  for (const [root, path] of [['src', file], [`dist/${name}`, 'index.html']]) {
    test(`${name} boots from ${root}/`, async () => {
      const { page, errors, close } = await openPage(browser, root, path);
      try {
        await page.waitForFunction(ready, null, { timeout: 20000 });
        await page.waitForTimeout(1500);
        assert.deepEqual(errors, []);
      } finally { await close(); }
    });
  }
}
