import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stalePreviews } from '../../scripts/prune-previews.mjs';

test('Previews of open pull requests and fresh branches stay; closed and deleted ones go', () => {
  const previews = ['open-pr', 'merged-pr', 'merged-and-reopened', 'gone', 'wip', 'closed-deleted'].map(name => ({ name }));
  const pulls = [
    { state: 'open', head: 'open-pr' },
    { state: 'closed', head: 'merged-pr' },
    { state: 'closed', head: 'merged-and-reopened' },
    { state: 'open', head: 'merged-and-reopened' },
    { state: 'closed', head: 'closed-deleted' },
  ];
  const branches = ['open-pr', 'merged-pr', 'merged-and-reopened', 'wip'];
  assert.deepEqual(stalePreviews(previews, pulls, branches), ['merged-pr', 'gone', 'closed-deleted']);
});

test('wrangler.jsonc still gives Previews the ROOMS binding the Worker reads', async () => {
  const { readFile } = await import('node:fs/promises');
  const text = await readFile(new URL('../../wrangler.jsonc', import.meta.url), 'utf8');
  const config = JSON.parse(text.replace(/^\s*\/\/.*$/gm, ''));
  assert.deepEqual(config.previews.durable_objects.bindings.map(b => b.name), ['ROOMS']);
});
