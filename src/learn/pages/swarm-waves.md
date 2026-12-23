---
summary: Numbered swarms that hatch from nests along the route and get harder through the night, frenzies, and the bounty for clearing them.
status: live
code: src/sim/waves.js, src/content/waves.js, src/sim/frenzy.js, src/content/frenzy.js, src/art/nest.js
updated: 2026-12-23
---
## Waves

Through the night, **swarm waves** come at a steady beat. Each one is a crowd of hungry spirits. Each is a little bigger and hungrier than the last, and later waves bring tougher kinds.

The night only starts once you set off: the wave clock doesn't run until the cafe walks out of the [Lantern Glade](the-route#the-lantern-glade), and it stops again whenever the cafe is back inside.

## Swarm nests

Every wave hatches from a **swarm nest**: a low dark mound ringed with thorny stalks, off to the side of the path. There are a few along the route, and nobody lives in them until their wave comes out.

{{model nest A swarm nest, stirring, with the next wave's pods}}

The **next wave** always comes from one nest: the nearest one that isn't behind the cafe yet. That nest **stirs**. Its stalks glow, a violet wisp floats over it and brightens as the wave gets close, and its **pods** show what is coming: one egg for each spirit, in the colour of the drink it will want. Bigger eggs are tougher kinds. Scout it and you know what to brew.

- **Find it.** Nests show on the [Map](map-station) under the Nests lens in the [bag](map-station#the-bag) once someone has scouted that ground. The next one pulses with its wave number. A nest whose wave is ripe or warned shows even with the lens off.
- **Keep away until you're ready.** When the wave is due but the cafe is far from its nest, the nest **holds** the wave. It throbs, and waits for you to come near. It won't wait for ever, though.
- **Wake it on purpose.** Walk the cafe right up to the nest and the wave wakes early: the warning starts at once. Do it when your towers are up. Avatars never wake a nest, so the Beast can scout one up close safely.

{{nests}}

## How a wave goes

1. **Warning.** Twelve seconds ahead, the game names the **side** it will come from (ahead, left, right or behind the cafe as it faces then), and a **pillar of light** stands on its nest.
2. **Hatching.** The swarm pours out of the nest over a few seconds, already craving, and heads straight for the cafe, however far away it is.
3. **Cleared** when every spirit in it is content or gone. You earn a **bounty**, plus a **savings bonus** for the Glow you are holding.
4. **Missed** if it isn't cleared in time: it passes, with no bounty.

The HUD shows one dot per wave. A hatched nest is left splayed and grey.

{{waves}}

A wave's **budget** is spent on spirits by their cost, so the same budget buys more plain spirits or fewer tough ones.

**Every wave has jobs for several seats.** Each kind has a seat that serves it best (see [What each kind links to](patron-kinds#what-each-kind-links-to)), and every wave brings kinds for at least **two** of the launcher, the ground and the air: a Strider for the launcher, a Hopper or Pillbug knight for the Beast or the Waiter, a Duskwing for the Bird or the Kite. If the budget happened to buy only plain spirits and Drifters, one or two of them make way for such a kind (one the cafe can serve: a larva, with no launcher, never gets a Strider). While a wave is on, the [Bar](bar#in-a-wave) pours rack refills with one tap each.

## The ledger

When a wave is cleared, a small card shows where your Glow went since the last one, in icons and numbers: tips, walking, bots, brewing, shots, losses, bounty and savings. It's the cafe's bank statement. See [Glow](glow).

## Frenzies

Now and then, with no warning, a **frenzy** breaks out of the trees: a small pack of feral spirits sprinting straight at the cafe, faster than any feral, trailing streaks behind them. Once they reach the cafe they fight like ordinary ferals. Calm the whole pack (the drink each wants, or white hits) for a small bounty. Frenzies never come while a swarm wave is on its way or on.

{{frenzy}}

## Getting ready

- When the warning comes, **stop** somewhere good, so the cafe opens and the swarm is calmer.
- Scout ahead with the **Beast** to find the next nest, and brew the drinks its pods show.
- Send out the **Bird** to set its towers between the nest and the cafe and to put the crowd to sleep. See [The Bird and towers](overseer).
- Have someone at the :bar: **Bar** to keep the rack full with one-tap pours (see [In a wave](bar#in-a-wave)), and (in a beetle) someone on :launch: **Launch**.
- Don't spend everything first: the **savings bonus** rewards Glow in the sac when the wave clears.

> [!build] Tuning
> The wave numbers were tuned with a scripted Bird: with nobody outside a run loses within three waves; a Kettle that never gets stronger starts losing patrons around wave six; a Bird that puts its points into its towers clears the first seven, and the last one is a close call.
