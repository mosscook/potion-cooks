---
summary: The Waiter avatar: feeding spirits white brew with a mace, a bow and bombs, and winning energy from the forest.
status: live
code: src/sim/waiter.js, src/art/waiter.js, src/game/waiter-out.js, src/game/waiter-play.js, src/sim/caches.js
updated: 2026-12-16
---
## A waiter on foot

The Waiter is a spirit-sized stick frame: legs and arms sprouting from one hub under your spirit, a six-sided brew tank on its back with a quiver tube, and a mace and a bow slung on the back. It is nimble where the Beast is heavy: quick turns, air control, a double jump and a roll.

Its job is to **feed spirits directly** with white brew. Every hit from its mace, arrows or bombs is a **white-brew hit**, the same as a white shot from the launcher. Each hit makes a spirit less hungry and stuns a feral one for a moment, and three hits satisfy any spirit that accepts white, which pays the cafe a small tip.

![The Waiter from behind, mace raised, between two spirits](img/waiter.jpg "The Waiter in the asset viewer: its white brew mace orb glows over its shoulder.")

## Buttons

The Waiter's buttons arc round the right corner:

| Button | Key | Does |
| --- | --- | --- |
| Mace | [[J]] | A three-hit combo: right sweep, left sweep, overhead slam. The slam counts as two hits |
| Jump | [[Space]] | Jump, and jump again in the air |
| Roll | [[K]] | A tucked roll on the ground, a short dash in the air. Jump out of a roll for a long jump |
| Bow | [[F]] hold | First-person archery. Hold to draw, let go to loose. There is a second Bow button on the left for left-handed archers |
| Lock | [[L]], [[Tab]] for next | Your mind eye locks onto a spirit. You face it and strafe round it, and a little fairy hovers over it |
| Bomb | [[B]] | Lift a big white brew bottle, hold to throw farther, let go to lob it |

Tap a spirit in the view to lock onto it.

## The bow

Hold Bow and the view goes first person with a triangle reticle. The arrow draws while you hold; the spread starts wide, closes to a fine point at full draw, holds steady for a moment, then starts to wobble again. Let go while it's tight. Moving or jumping makes it less steady.

## Bombs

A bomb throws 2 to 9 away depending on how long you hold, along an arc that shows while you aim (locked on, it lands on that spirit). It bursts on the first thing it touches: **2 white hits** on every spirit nearby. It costs a big sip of the tank, but a roll drops one for free. It is the only thing that breaks a cracked stone.

## The tank

The white brew tank on the Waiter's back refills slowly by itself. Arrows cost a little, bombs a lot, the mace nothing. Glowing shrubs, nectar hives and cracked stones out in the forest top it up, and give the cafe Glow too. See [Shrubs, hives and cracked stones](energy-caches).

## Foraging

The Waiter forages too, with the same Harvest button and the same 4-slot pack. What it carries hangs in a sling under its tank. See [Foraging](foraging).

## Against shadows

A white-brew hit **dazzles** a bramble shadow spirit for a few seconds. And the Waiter's top speed just outruns a chasing shadow. See [Bramble mazes](brambles).
