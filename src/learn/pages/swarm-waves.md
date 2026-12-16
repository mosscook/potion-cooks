---
summary: Numbered, announced swarms that get harder through the night, and the bounty for clearing them.
status: live
code: src/sim/waves.js, src/content/waves.js
updated: 2026-12-16
---
## Waves

Through the night, **swarm waves** come at a steady beat. Each one is a crowd of hungry spirits. Each is a little bigger and hungrier than the last, and later waves bring tougher kinds.

## How a wave goes

1. **Warning.** Twelve seconds ahead, the game names the **side** it will come from (ahead, left, right or behind the cafe as it faces then), and a **pillar of light** stands where it gathers.
2. **Arrival.** The swarm gathers on that side over a few seconds, already craving.
3. **Cleared** when every spirit in it is content or gone. You earn a **bounty**, plus a **savings bonus** for the Glow you are holding.
4. **Missed** if it isn't cleared in time: it passes, with no bounty.

The HUD shows one dot per wave.

{{waves}}

A wave's **budget** is spent on spirits by their cost, so the same budget buys more plain spirits or fewer tough ones.

## The ledger

When a wave is cleared, a small card shows where your Glow went since the last one, in icons and numbers: tips, walking, bots, brewing, shots, losses, towers, salvage, bounty and savings. It's the cafe's bank statement. See [Glow](glow).

## Getting ready

- When the warning comes, **stop** somewhere good, so the cafe opens and the swarm is calmer.
- Send out the **Overseer** to drop towers on the named side. See [The Overseer and towers](overseer).
- Have someone on **Counter**, someone on **Brew**, and (in a beetle) someone on **Launch**.
- Don't spend everything first: the **savings bonus** rewards Glow in the sac when the wave clears.

> [!build] Tuning
> The wave numbers were tuned with a scripted Overseer: with no towers a run loses within four waves; two level 1 sprinklers start losing by wave six to eight; towers that keep growing clear the late waves.
