---
summary: The Waiter avatar: feeding spirits white brew (or a drink) with a mace, a bow and bombs, and winning energy from the forest.
status: live
code: src/sim/waiter.js, src/art/waiter.js, src/game/waiter-out.js, src/game/waiter-play.js, src/sim/caches.js, src/sim/ferry.js, src/content/ferry.js, src/sim/climb.js, src/sim/swim.js, src/sim/waiter-kit.js, src/game/waiter-kit.js
updated: 2026-12-23
---
## A waiter on foot

The Waiter is a spirit-sized stick frame: legs and arms sprouting from one hub under your spirit, a six-sided brew tank on its back with a quiver tube, and a mace and a bow slung on the back. It is nimble where the Beast is heavy: quick turns, air control, a double jump and a roll. It runs in long, smooth bounding strides, with a moment in the air between steps.

Its job is to **feed spirits directly** with white brew. Every hit from its mace, arrows or bombs is a **white-brew hit**, the same as a white shot from the launcher, unless you load a drink instead (see [Brews and the squeezer](#brews-and-the-squeezer)). Each hit makes a spirit less hungry and stuns a feral one for a moment, and three hits satisfy any spirit that accepts white, which pays the cafe a small tip.

{{model waiter The Waiter: a tall stick frame with the white brew tank on its back and the mace. Its mind eye floats beside it.}}

## Buttons

The Waiter's buttons arc round the right corner:

| Button | Key | Controller | Does |
| --- | --- | --- | --- |
| Mace | [[J]] | A | A three-hit combo: right sweep, left sweep, overhead slam. The slam counts as two hits. With the squeezer in hand, squirts instead: hold to keep squirting |
| Jump | [[Space]] | RB or RT | Jump, and jump again in the air |
| Roll | [[K]] | B | A tucked roll on the ground, a short dash in the air. Jump out of a roll for a long jump |
| Bow | [[F]] hold | Y hold | Locked on, a tap shoots at the spirit. Otherwise hold for first-person archery and let go to loose. There is a second Bow button on the left for left-handed archers |
| Lock | [[L]], [[Tab]] for next | LB or LT, flick the right stick for next | Your mind eye locks onto a spirit. You face it and strafe round it, and a little fairy hovers over it |
| Bomb | [[B]] hold, arrows aim | X hold, right stick aims | Lift a big white brew bottle, slide your thumb on the button to aim, let go to lob it |
| Brew (under the map) | [[1]] to [[4]], [[G]] | D-pad | Pick what the mace, arrows and bombs carry, and swap the mace for the squeezer |

Tap a spirit in the view to lock onto it.

On a controller the Waiter plays like a classic 3D sword adventure: the bottom button swings, the right button is the action button (harvest a ripe plant, climb back in at the hatch, otherwise roll), the left and top buttons are the items, the left shoulder or trigger locks on, and the right shoulder or trigger jumps. The buttons are named the Xbox way; on a Nintendo controller A and B, and X and Y, swap names but stay in the same places.

## The bow

The bow comes up the moment you press Bow and goes away the moment you let go: an arrow is always waiting on the string.

- **Locked on** (Lock first): tap Bow and the arrow flies onto the locked spirit, straight from behind the Waiter, with no aiming. Hold a little longer for a faster, harder shot.
- **Not locked on**: hold Bow and the view goes first person with a triangle reticle. The spread starts wide and closes to a fine point at full draw, and it stays there as long as you hold. Drag (or use the right stick) to aim, and let go to shoot. Moving or jumping makes it less steady.

The bow comes up aimed where the view is looking: tip the view up with the look stick to look at a hive or a flying spirit, then raise the bow, and it is already pointing up there. Dragging up and down moves the aim faster than dragging sideways. When you lower the bow the view keeps looking where you aimed, and raising it again picks up the same aim, so shot after shot at one target needs no re-aiming.

After a shot the next arrow takes about half a second to reload, with the mace already back in your hands.

## Bombs

Hold Bomb and the button becomes a little aiming stick, like the bow. Slide your thumb the way you want to throw (up is away from you, sideways is left or right) and farther for a longer throw, from 2 out to 9 away. A dashed arc and a ring on the ground show where it will land, and the Waiter turns to face it. Let go to lob it. On a controller, hold X and point the right stick; on a keyboard, hold [[B]] and use the arrow keys.

Without sliding, it works as before: locked on, it lands on that spirit; otherwise it throws farther the longer you hold. It bursts on the first thing it touches: **2 white hits** on every spirit nearby. It costs a big sip of the tank, but a roll drops one for free. It is the only thing that breaks a cracked stone.

## Brews and the squeezer

A small round button under the map shows the brew the Waiter carries: **White** to start with. Tap it for a little tray with a bottle for each brew, each drink showing how many the cafe's shelf holds, and the mace and the squeezer at the end.

- **White** works as always: every hit is a white-brew hit and only costs tank brew.
- **A drink** (Ember, Dew or Moss) colours the mace orb, the arrow tips and the bombs. A hit that lands on a spirit takes one of that drink off the shelf and works like a launched drink of that colour: a spirit that wants it is served at once, a wrong one makes it hungrier. A bomb's burst takes just one drink for everything it splashes, and a miss costs nothing. When the shelf runs out of that drink, the hit lands as white and the Waiter goes back to White.
- **The squeezer** (a test idea) takes the mace's place: a rubber bulb of brew with a short nozzle. Press the button for a squirt that reaches about 3 away, or hold it to keep squirting. Each squirt that touches a spirit is one hit; locked on, it arcs onto that spirit. Each squirt costs a sip of the tank. Pick the mace in the tray (or press [[G]]) to swap back.

On a keyboard, [[1]] Ember, [[2]] Dew, [[3]] Moss and [[4]] White pick the brew; on a controller the D-pad does (left, up, right, down).

The mace's orb and the arrow tips are bigger than they were, and both are easier to land: the mace reaches farther and sweeps wider, and an arrow that only grazes a spirit still counts.

## The tank

The white brew tank on the Waiter's back refills slowly by itself. Arrows cost a little, bombs a lot, squirts a sip each, the mace nothing. Glowing shrubs, nectar hives and cracked stones out in the forest top it up, and give the cafe Glow too. See [Shrubs, hives and cracked stones](energy-caches).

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

## Shooting down mines

Floating mines drift high over the route, up where the Bird flies (see [Floating mines](overseer#floating-mines)). Only an arrow reaches that high. With the bow up, a mine can be locked on to like a spirit: lock on, tap Bow, and the arrow lobs up onto it and pops it for a little Glow. With the bow down, mines stay out of the way of your mace's lock-on.

## Traps

The Waiter never sees a **Tripsilk** thread coming (jump it if someone calls it out): the Bird pulls it up with its claw. In return, the Waiter's mace, arrows and bombs are the only things that chop a **Tangleroot**, the trap laid for the Beast. See [Boobytraps](traps).
