// Deletes Cloudflare Worker Previews whose pull request is closed, so their Durable Object
// namespaces are freed. Each Preview of the potion-cooks Worker gets its own Room namespace, and
// the Workers Free plan allows 100 namespaces per account; Workers Builds never deletes Previews.
//
//   node scripts/prune-previews.mjs            lists what it would delete (dry run)
//   node scripts/prune-previews.mjs --delete   deletes them
//
// Needs CLOUDFLARE_API_TOKEN (Workers Scripts: Edit) and CLOUDFLARE_ACCOUNT_ID.
// GITHUB_TOKEN is optional (raises GitHub's rate limit); GITHUB_REPOSITORY defaults to this repo.
// .github/workflows/previews.yml runs it daily and from the Actions tab.

const WORKER = 'potion-cooks';
const CF_API = 'https://api.cloudflare.com/client/v4';

/**
 * Which Previews to delete. Workers Builds names a Preview after its git branch.
 * Keep a Preview while its branch has an open pull request, or while the branch still exists and has
 * never had a pull request (pushed work in progress). Delete it once the branch is gone or every
 * pull request from it is closed or merged.
 * @param {{name:string}[]} previews
 * @param {{state:'open'|'closed', head:string}[]} pulls every pull request in the repository
 * @param {string[]} branches branches that exist now
 * @returns {string[]} names of the Previews to delete
 */
export function stalePreviews(previews, pulls, branches) {
  const open = new Set(pulls.filter(p => p.state === 'open').map(p => p.head));
  const hadPull = new Set(pulls.map(p => p.head));
  const alive = new Set(branches);
  return previews
    .map(p => p.name)
    .filter(name => !open.has(name) && (!alive.has(name) || hadPull.has(name)));
}

async function cf(path, init = {}) {
  const res = await fetch(`${CF_API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`, ...init.headers },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.success === false) {
    const why = (body.errors ?? []).map(e => `${e.message} [${e.code}]`).join('; ') || res.statusText;
    throw new Error(`${init.method ?? 'GET'} ${path}: ${res.status} ${why}`);
  }
  return body;
}

async function listPreviews(account) {
  const out = [];
  const seen = new Set();
  for (let page = 1; page <= 50; page++) {
    const body = await cf(`/accounts/${account}/workers/workers/${WORKER}/previews?per_page=100&page=${page}`);
    const fresh = (body.result ?? []).filter(p => !seen.has(p.id ?? p.name));
    for (const p of fresh) { seen.add(p.id ?? p.name); out.push(p); }
    const pages = body.result_info?.total_pages;
    if (!fresh.length || (pages && page >= pages)) break;
  }
  return out;
}

async function gh(path) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'potion-cooks-prune-previews' };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const out = [];
  for (let page = 1; page <= 50; page++) {
    const res = await fetch(`https://api.github.com/${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub ${path}: ${res.status} ${res.statusText}`);
    const items = await res.json();
    out.push(...items);
    if (items.length < 100) break;
  }
  return out;
}

async function main() {
  const doDelete = process.argv.includes('--delete');
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  if (!process.env.CLOUDFLARE_API_TOKEN || !account) {
    console.error('Set CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID.');
    process.exit(1);
  }
  const repo = process.env.GITHUB_REPOSITORY || 'mosscook/potion-cooks';
  const [previews, pulls, branches] = await Promise.all([
    listPreviews(account),
    gh(`repos/${repo}/pulls?state=all`).then(ps => ps.map(p => ({ state: p.state, head: p.head.ref }))),
    gh(`repos/${repo}/branches`).then(bs => bs.map(b => b.name)),
  ]);
  const stale = stalePreviews(previews, pulls, branches);
  console.log(`${previews.length} Previews of ${WORKER}; ${stale.length} belong to closed or deleted branches.`);
  for (const p of previews) console.log(`  ${stale.includes(p.name) ? 'delete' : 'keep  '}  ${p.name}`);
  if (!doDelete) {
    if (stale.length) console.log('Dry run: pass --delete to delete them.');
    return;
  }
  let failed = 0;
  for (const name of stale) {
    try {
      await cf(`/accounts/${account}/workers/workers/${WORKER}/previews/${encodeURIComponent(name)}`, { method: 'DELETE' });
      console.log(`deleted ${name}`);
    } catch (e) {
      failed++;
      console.error(`could not delete ${name}: ${e.message}`);
    }
  }
  console.log(`Deleted ${stale.length - failed} of ${stale.length}.`);
  if (failed) process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) await main();
