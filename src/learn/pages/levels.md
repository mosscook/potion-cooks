---
summary: How the whole family's actions fill one XP bar, level every spirit up together, and let each player pick their own stats.
status: live
code: src/sim/levels.js, src/content/levels.js, src/game/levels-ui.js, src/game/features/levels.js
updated: 2026-12-23
---
## One bar, everyone levels up

Everything the family does in a run fills one shared **team XP** bar: serving patrons, calming ferals, brewing, picking plants, catching sky treasures, clearing swarm waves and winning over bosses. Bots count too, because they are part of the crew.

When the bar fills, **every spirit gains a level at once**, and each player gets **one point** to spend. Someone who joins in the middle of a run arrives at the family's level with all of their points ready.

Levels are **fresh every run**: everyone starts at level 1 again, so each night can be a new build. The cafe's [evolutions](growth) are what lasts from run to run.

{{levels}}

## Spending your points

The :spirit: **Level** pill in the top bar shows the family's level and how full the bar is. A badge on it counts **your** points; it pulses while you have some to spend.

Tap it to open your level card. Each stat has a row with its points so far and a **+** that spends one. The card only ever shows your own spirit: someone else's Swift doesn't make you faster. It opens any time in a run, even while the game is paused, so you can plan ahead.

- **Swift** makes your avatar faster outside: the Beast, the Waiter and the Bird.
- **Pockets** lets your Beast or Waiter carry more ingredients before heading back to the hatch.
- **Keen** lets a scouting Beast clear more fog on the map, lets the Waiter lock on from farther away, and lets the Bar's road-ahead window see further down the road.
- **Spark** refills the Waiter's white brew tank faster and recharges the Beast's camouflage and rolling orb sooner, and the Bird's twirl and potions.
- **Hands** makes you quicker at the stations: the launcher reloads sooner, and the brewing games and the mortar give you wider windows.
- **Swim** teaches your Waiter a fast front crawl in the creek's deep water, in place of a slow dog paddle. More points swim faster. See [Swimming](waiter#swimming).
- **Kettle**, **Net**, **Beacon** and **Scout** are the Bird's [towers](overseer#towers). The first point in one gives you that tower, and each point after makes it stronger. The very first one is free: pick it when you fly out.
- **Carry** lets the Bird's claw lift other players. It opens when the team reaches level 6.

> [!tip] Split the jobs
> Talk about who does what before spending. A Beast scout wants **Keen** and **Swift**, a forager wants **Pockets**, the Waiter likes **Spark** (and **Swim** on a route with water), the Bird wants its **towers**, and whoever stays inside brewing and launching wants **Hands**. See [Family roles](family-roles).
