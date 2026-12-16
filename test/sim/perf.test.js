// Sim side of the iPad perf budget (see test/perf-budget.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { setup, ALL_BOTS } from './helpers.js';
import { PERF_BUDGET } from '../perf-budget.js';

const allBots = [{ pid: 'p1', type: 'enter', station: 'automate' }, ...[0, 1, 2, 3, 4].map(i => ({ pid: 'p1', type: 'drink', i }))];
function msPerTick(g, n) { g.run(60); const t0 = performance.now(); g.run(n); return (performance.now() - t0) / n; }

test(`a tick of the normal route costs under ${PERF_BUDGET.sim.msPerTick} ms`, () => {
  const g = setup({ progress: ALL_BOTS }); g.run(1, allBots);
  const ms = msPerTick(g, 3000);
  console.log(`  sim: ${ms.toFixed(3)} ms per tick with ${g.S.spirits.length} spirits`);
  assert.ok(ms < PERF_BUDGET.sim.msPerTick, `${ms.toFixed(3)} ms`);
});

test(`a crowd of ${PERF_BUDGET.sim.crowdSpirits} spirits costs under ${PERF_BUDGET.sim.msPerTickCrowd} ms a tick`, () => {
  const n = PERF_BUDGET.sim.crowdSpirits;
  const g = setup({ progress: ALL_BOTS, over: { route: { patrons: { count: n, every: 360 / n } } } }); g.run(1, allBots);
  const ms = msPerTick(g, 600);
  console.log(`  sim: ${ms.toFixed(3)} ms per tick with ${g.S.spirits.length} spirits`);
  assert.ok(ms < PERF_BUDGET.sim.msPerTickCrowd, `${ms.toFixed(3)} ms`);
});

test(`the whole state stays under ${PERF_BUDGET.sim.stateBytes / 1024} KB as JSON`, () => {
  const g = setup({ progress: ALL_BOTS }); g.run(1, allBots); g.run(1800);
  const bytes = JSON.stringify(g.S).length;
  console.log(`  state: ${bytes} bytes`);
  assert.ok(bytes < PERF_BUDGET.sim.stateBytes, `${bytes} bytes`);
});
