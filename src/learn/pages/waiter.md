---
summary: The Waiter avatar: feeding spirits white brew with a mace, a bow and bombs, and winning energy from the forest.
status: live
code: src/sim/waiter.js, src/art/waiter.js, src/game/waiter-out.js, src/game/waiter-play.js, src/sim/caches.js, src/sim/ferry.js, src/content/ferry.js, src/sim/climb.js, src/sim/swim.js
updated: 2026-12-17
---
## A waiter on foot

The Waiter is a spirit-sized stick frame: legs and arms sprouting from one hub under your spirit, a six-sided brew tank on its back with a quiver tube, and a mace and a bow slung on the back. It is nimble where the Beast is heavy: quick turns, air control, a double jump and a roll. It runs in long, smooth bounding strides, with a moment in the air between steps.

Its job is to **feed spirits directly** with white brew. Every hit from its mace, arrows or bombs is a **white-brew hit**, the same as a white shot from the launcher. Each hit makes a spirit less hungry and stuns a feral one for a moment, and three hits satisfy any spirit that accepts white, which pays the cafe a small tip.

{{model waiter The Waiter: a tall stick frame with the white brew tank on its back and the mace. Its mind eye floats beside it.}}

## Buttons

The Waiter's buttons arc round the right corner:

| Button | Key | Controller | Does |
| --- | --- | --- | --- |
| Mace | [[J]] | A | A three-hit combo: right sweep, left sweep, overhead slam. The slam counts as two hits |
| Jump | [[Space]] | RB or RT | Jump, and jump again in the air |
| Roll | [[K]] | B | A tucked roll on the ground, a short dash in the air. Jump out of a roll for a long jump |
| Bow | [[F]] hold | Y hold | Locked on, a tap shoots at the spirit. Otherwise hold for first-person archery and let go to loose. There is a second Bow button on the left for left-handed archers |
| Lock | [[L]], [[Tab]] for next | LB or LT, flick the right stick for next | Your mind eye locks onto a spirit. You face it and strafe round it, and a little fairy hovers over it |
| Bomb | [[B]] hold, arrows aim | X hold, right stick aims | Lift a big white brew bottle, slide your thumb on the button to aim, let go to lob it |

Tap a spirit in the view to lock onto it.

On a controller the Waiter plays like a classic 3D sword adventure: the bottom button swings, the right button is the action button (harvest a ripe plant, climb back in at the hatch, otherwise roll), the left and top buttons are the items, the left shoulder or trigger locks on, and the right shoulder or trigger jumps. The buttons are named the Xbox way; on a Nintendo controller A and B, and X and Y, swap names but stay in the same places.

## The bow

The bow comes up the moment you press Bow and goes away the moment you let go: an arrow is always waiting on the string.

- **Locked on** (Lock first): tap Bow and the arrow flies onto the locked spirit, straight from behind the Waiter, with no aiming. Hold a little longer for a faster, harder shot.
- **Not locked on**: hold Bow and the view goes first person with a triangle reticle. The spread starts wide and closes to a fine point at full draw, and it stays there as long as you hold. Drag (or use the right stick) to aim, and let go to shoot. Moving or jumping makes it less steady.

After a shot the next arrow takes about half a second to reload, with the mace already back in your hands.

## Bombs

Hold Bomb and the button becomes a little aiming stick, like the bow. Slide your thumb the way you want to throw (up is away from you, sideways is left or right) and farther for a longer throw, from 2 out to 9 away. A dashed arc and a ring on the ground show where it will land, and the Waiter turns to face it. Let go to lob it. On a controller, hold X and point the right stick; on a keyboard, hold [[B]] and use the arrow keys.

Without sliding, it works as before: locked on, it lands on that spirit; otherwise it throws farther the longer you hold. It bursts on the first thing it touches: **2 white hits** on every spirit nearby. It costs a big sip of the tank, but a roll drops one for free. It is the only thing that breaks a cracked stone.

## The tank

The white brew tank on the Waiter's back refills slowly by itself. Arrows cost a little, bombs a lot, the mace nothing. Glowing shrubs, nectar hives and cracked stones out in the forest top it up, and give the cafe Glow too. See [Shrubs, hives and cracked stones](energy-caches).

## Climbing vines

The Beast leaps at a tall stump or crag and claws its way up. The Waiter has its own way: every high place only the Beast can scramble up has a **patch of vines** down one side, and the Waiter climbs them hand over hand.

- Walk (or jump) into the vines while pushing toward the wall, and the Waiter grabs on.
- Push the move stick **toward the wall** to climb, **away** to climb back down, and **sideways** to shimmy along the patch.
- At the top it pulls itself over the lip onto the top.
- Press **Jump** to kick off the wall. The double jump is still there after the kick.

While it climbs, its hands are full: the mace, bow and bomb wait until it is off the wall. The view swings round behind it so it faces the wall.

{{waiter-climb}}

## Swimming

In the creek the Waiter wades through the shallows, a little slower than it walks. Where the water is deep it floats with its head and your spirit above the surface. Without practice it **dog-paddles**, slowly. Spend a [level point](levels) on :swim: **Swim** and it swims a **front crawl** instead, faster than it runs; more points make it faster still. Swim is your own: the rest of the family's Waiters still paddle until they learn it too.

In deep water its hands are busy swimming, so the mace, bow and bomb wait until it is out (the lock-on still works). Jump hops up out of the water.

{{waiter-swim}}

## Foraging

The Waiter forages too, with the same Harvest button and the same 4-slot pack. What it carries hangs in a sling under its tank. See [Foraging](foraging).

### The buddy ferry

The little light that floats by the Waiter's shoulder is its **buddy**, the spirit's mind eye. Buy it a :buddy: **Buddy basket** at Auntie Loop's in [town](town#the-shops) and it ferries your pickings home: it takes them out of your sling, flies them to the hatch, drops them on the pantry shelves and flies back to you. You can keep foraging far from the cafe without walking back.

- When the sling holds a full load it goes at once. A part load waits a moment for company.
- **Buddy wings** make it fly faster, and the **Bigger basket** carries more a trip. Both need the basket first.
- It never sets off while the pantry is full. If you go back in while it's away, what it carries lands on the shelves.
- Lock-on still works while it's away. The lock marks stay on the spirit.

{{ferry}}

## Travellers

Friendly travellers camp beside the path, and the Waiter is the one they talk to: walk up and they speak. They ask for lost trinkets or swap one for another, and pay in Glow, pebbles and trinkets. See [Travellers and trinkets](quests).

## Against shadows

A white-brew hit **dazzles** a bramble shadow spirit for a few seconds. And the Waiter's top speed outruns a chasing shadow. See [Bramble mazes](brambles).

## Traps

The Waiter never sees a **Tripsilk** thread coming (jump it if someone calls it out): the Overseer winds it up. In return, the Waiter's mace, arrows and bombs are the only things that chop a **Tangleroot**, the trap laid for the Beast. See [Boobytraps](traps).
