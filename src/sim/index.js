// Public entry for the game rules: everything a client or a server needs.
export * from './sim.js';
export { makeWorld, cafeGeometry } from './world.js';
export { makeTerrain } from './terrain.js';
export * from './math.js';
export { makeRandom } from './rng.js';
export { AVATAR_HZ, AVATAR_DT, newAvatar, stepAvatar, speedForStick, gaitFor, speedScale, topSpeed } from './avatar.js';
export { newWaiter, stepWaiter, pickTarget, cycleTarget, swingTimes, bowSpread } from './waiter.js';
export { PLAIN, patronOf, pickKind, pickWant, flying } from './patrons.js';
export { placePlants, nightAt, beamOn, grown, ripe, nearestPlant, pantryCount, packCfg, matchingIngredient, forages } from './forage.js';
export { newOverseer, stepOverseer } from './overseer.js';
export { TOWER_KINDS, towerStat, towerUnder, spotProblem, buildCost } from './towers.js';
export { wavesOn, waveBudget, waveQueue } from './waves.js';
export { newBrambles, inPatch, patchAt, cellOf, clearView, rayToWall, shadowAwake, awakeShadows } from './brambles.js';
export { mapCfg, mapGrid, newMap, cellAt, isSeen, seenShare, reveal, stepMap, addMark, removeMark, markNear } from './map.js';
export { newGrowth, newProgress, moltCost, nextCost, growthReady, canEvolve, evoChoices, cafeStats, applyStats, molting } from './growth.js';
export { SAVE_VERSION, newSave, cleanSave, saveAfter, runPebbles, saveMoment } from './progress.js';
