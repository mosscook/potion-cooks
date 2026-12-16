---
summary: How the cafe earns Growth in a run, picks an evolution, and molts into a stronger cafe for good.
status: live
code: src/sim/growth.js, src/content/evolutions.js, src/content/growth.js, src/game/features/grow.js
updated: 2026-12-16
---
## Growing up

Over many runs, the cafe **evolves**. Inside a run it earns **Growth**. When the Growth bar is full, the family picks one **evolution** from a tree, and the cafe **molts** into its new shape. Evolutions are kept for good.

The costs rise with every evolution, so a normal run earns one or two. Getting more takes a long, careful night.

## Earning Growth

{{molt-costs}}

Growth resets at the start of each run; evolutions don't.

## Picking and molting

1. When the bar fills, the **evolution card** opens for everyone. Any player can pick; the choice can be changed until the molt starts. It's a family decision, so talk it over.
2. The cafe molts at the next **stop**: once it has stood still for a moment, it molts for about **12 seconds**.
3. While molting, the cafe's new skin is soft: **feral bites land 50% harder**. Molt somewhere quiet, ideally in a hollow, not in the middle of a swarm.
4. The new evolution is saved to the family's save straight away.

## The evolution tree

Five branches, each with tiers. You need a branch's tier 1 before its tier 2. The cafe's **life stage** limits how high it can go: a larva can take tier 1, a beetle tier 2.

{{evolutions}}

Greyed entries are designed but not in the game yet.

> [!tip] Good first picks
> - Lots of feral trouble? **Thick skin**.
> - Always running out of Glow on the way? **Bigger sac**, then **Slow burn**.
> - Long lines? **Shelves**.
> - Never reaching town? **Stride**.
> - Not enough players? A **Crew** bot: each one is a [bot](bots) the cafe keeps.
