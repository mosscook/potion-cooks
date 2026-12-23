---
summary: The test suites, what each one checks, and the iPad performance budget.
status: reference
code: test/, test/perf-budget.js, .github/workflows/test.yml
updated: 2026-12-23
---
## Three suites

| Command | What it checks | Time |
| --- | --- | --- |
| `npm test` | Node only: content, sim purity (no three.js, DOM, clock or `Math.random` in the rules), determinism, rules played through commands, the room server, sounds, and this guide | about a second |
| `npm run test:browser` | Headless Chromium: every page boots without errors, the game is played through every station, and each view's draw calls are within the budget | minutes |
| `npm run test:online` | Two game pages sharing a cafe through `wrangler dev` | a minute |

`npm run perf` runs just the performance budgets. One browser file: `node --test test/browser/map.test.js`.

GitHub runs all of them on every push to a pull request, with the browser tests split in two halves side by side. A newer push cancels the older run.

## The balance test

`test/sim/balance.test.js` plays whole roads headless, from the glade to the town, for a family of 1, 2 and 4 (the Bar, then the Waiter outside, the Launcher and the Bird), on three seeds each, with the cafe's bots on every seat nobody fills. Each seat is played by a small script in `test/sim/seats.js` that sends the same commands a person would, with a person's pauses and the odd slip. It adds up the Glow each source pays out: the Bar, the launcher and the avatars, the window (the Servor's rack drinks), wave bounties and guests. It checks that every seat a family fills earns, that groups are served as rounds, and that a bottle from the Bar tips at least twice what a launched drink earns. It also prints how each source's share of the road compares with the design's bands; that part is a to-do while the numbers are tuned, so it shows without failing the run. Run `node --test test/sim/balance.test.js` to see the table. The old bosses stay off the road there until they move onto the boss kit.

## The iPad budget

The game targets an iPad. `test/perf-budget.js` holds the most draw calls, triangles and lines each view may use. The numbers sit a little above today's cost, and they should only ever go **down**. On a real iPad, add `?perf` to the game's address to see frames per second, frame time and draw calls.

## Writing tests

- New features get **their own test files**. The shared ones belong to everyone.
- Browser tests on the CI machine run slowly (about 20 frames a second). Wait on game state with generous timeouts rather than fixed sleeps, and hold keys until the state changes.
- The **page-zoom guard** (`src/zoom-guard.js`) only cancels touches in Safari, and only an iPad can show whether Safari then stays unzoomed. Its tests in `test/browser/pages.test.js` switch the cancelling on in Chromium by pretending to be Safari, and check what the guard does with each touch. `PRETEND_SAFARI=1` in front of any browser test command does the same for that run, which is a quick check that touch controls still work with the guard on. On a real iPad, the [Zoom log](home-screen#if-the-page-zooms-in) says what happened.
- The guide's tests check every article in the table of contents exists, every link points to a real article, every data block and icon is known, and every image is there.
