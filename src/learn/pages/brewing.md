---
summary: The brew nook, the three brewing mini games, the rack, and what ingredients add.
status: live
code: src/sim/brew.js, src/sim/asks.js, src/game/nook-view.js, src/game/features/asks.js, src/game/ask-alerts.js, src/content/balance.js, src/content/drinks.js, src/content/asks.js
updated: 2026-12-20
---
> **Prototype:** the Counter and Brew pads are hidden in the cabin while the [Bar](bar) is tried out; the Bar brews and serves in one place. The rules below still run for the bots and the plain rack drinks.

## The drinks

The cafe brews three drinks, and the launcher has a fourth, basic one:

{{drinks}}

## Brewing a batch

At :brew: Brew the screen becomes the brew nook, a little kitchen scene with the outside in the corner.

1. Tap a drink under your left thumb (or a jar on the shelf). It costs **6 Glow**.
2. Play its mini game with the corner button. You get **three tries**, shown above the button.
3. The batch goes onto the rack.

How many drinks a batch makes depends on how many good actions you landed:

| Good actions | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Drinks | 1 | 2 | 2 | 3 |

You can't brew when the rack is full. The [Brewor](bots#brewor) never gets in your way: it brews in its own little kettle beside the cauldron, so you and it can each have a batch on at once.

## The three games

- **Ember: Stir.** A ladle sweeps round the pot. Tap as it passes the bright arc on the rim; the arc flares while the ladle is in it. The ladle speeds up and the arc narrows each time.
- **Dew: Pour.** Hold to tip a leaf of dew into the pot, and let go while the level is between the two bright rings. They show through the side of the pot and blaze when the dew sits between them. The dew's own surface wears a ring too: gold while it is low, green between the rings, red once it is over.
- **Moss: Pick.** Bulbs grow round the rim. Tap each one while it is ripe (it glows white with a ring at its foot), before it wilts.

> [!kids] Practice makes three
> All three games are about timing. Watch one round before you tap.

## The rack

Finished drinks wait on the rack until they're served or launched. A grown beetle's rack holds **18**; a larva's holds 8. The **Shelves** evolution adds 4.

## When the rack runs out

At the :launch: Launcher, a drink the rack has none of goes dim, but you can still tap it: that **asks the brewer** for more. A bell rings and everyone in the cafe sees who needs what, such as *Launcher needs Dew*, with a chip in the top bar showing the station and the bottle. The button you tapped wears a little :bell: bell.

At :brew: Brew, little bubbles of the wanted bottle float up from its button and fade, the first wearing the icon of the station that asked, and one more drifts up every few seconds until it's brewed. The button pulses with the same station icon. A **Brewor** brews asked drinks first. The ask clears as soon as that drink is back on the rack, or after 45 seconds; tap again to keep it up.

## Ingredients make more

If the pantry has the drink's own ingredient (Emberberry for Ember, Dewdrop for Dew, Mossbulb for Moss), the batch makes **one extra drink** and uses it up. The drink buttons wear the ingredient's badge when that will happen. Brewing with an ingredient also earns [Growth](growth). Simple drinks still brew without one.

Ingredients are foraged outside. See [Foraging](foraging).

> [!plan] Recipes
> The other ingredients each have a trait (warm, calm, hearty, bright, fizz, thick, sharp, glimmer). Later, recipes will mix them into stronger drinks, with an extra brewing step per ingredient and quality stars. See the [Roadmap](roadmap).
