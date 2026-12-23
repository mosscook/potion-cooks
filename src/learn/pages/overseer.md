---
summary: The Bird, an owl that flies anywhere, drops potions on patrons, and grows four towers from winged seeds.
status: live
code: src/sim/bird.js, src/sim/claw.js, src/sim/towers.js, src/sim/sleepy.js, src/sim/sky.js, src/sim/mines.js, src/art/bird.js, src/art/towers.js, src/art/perch-post.js, src/art/sky.js, src/art/mines.js, src/game/bird-out.js, src/game/bird-ui.js, src/game/features/bird.js, src/game/features/towers.js, src/game/features/sleepy.js, src/content/avatars.js, src/content/towers.js, src/content/claw.js, src/content/sleepy.js, src/content/sky.js, src/content/mines.js
updated: 2026-12-23
---
## An owl with your spirit for a head

The Bird (it used to be the UFO, and the Overseer before that) is the family's **defender and scout**. It is an owl made of a few big paper feathers, with one long streamer of a tail that curls along behind, and your spirit rides as its head. From the air it sees far, reaches places nobody else can, and looks after everyone on the ground.

{{model overseer The Bird, circling and then hovering. The four winged seeds round it are its towers, waiting to be dropped.}}

Nothing on the ground can hit it. Watch out for [floating mines](#floating-mines) in the air, and for one [trap](#traps).

## Flying

- The **left stick** flies it any way you push, forward being **where you look**.
- The **right stick** looks all round. Tip the view up and push forward to **climb**, tip it down to **dive**. Diving gathers speed and climbing loses some.
- **Jump** (or [[Space]]) lifts it straight up. [[Shift]] sinks.
- Let go and it glides on, slows down, and **hovers**: its body swings up and its wings tread the air slowly.

It flies from just over the grass up to **26** above the ground, and as far from the cafe as the Beast and the Waiter can go (90). It clears a little fog on the [Map](map-station) as it goes.

![The Bird flying up the valley](img/bird.jpg "The Bird flying up the valley. Potion is the big button in the corner, with Twirl beside it and Climb above; the four seeds are on the right edge.")

### Twirl

**Twirl** ([[T]]) is a corkscrew dash in the direction you are pushing: about twice as fast for a moment. The ring round the button fills as it gets ready again. Twirl past a mine, out of a daze, or off to where you are needed.

### The perch

There is a little **perch post** on the cafe's back. Fly close and a **Perch** button comes up ([[G]]). The Bird lands on the post and rides along with the cafe, looking all round. Its potions brew much faster there. Push the stick, or press the button again, to take off. You can climb back in through the hatch from the perch too.

## Potions

The big button in the corner ([[F]]) lets a bottle of soothing white brew fall. Every patron in the splash **dozes off** where it stands: it doesn't move, its wants and its patience wait, and a dozing feral neither chases nor bites. When it wakes it shrugs off another dose for a few seconds.

Aiming is the fun part:

- The bottle **keeps the speed you had** when you let go, so drop it before you are over them. The ring on the ground shows where it would land right now.
- Drop from **higher up** and it splashes wider, but it takes longer to fall, and patrons walk on in the meantime.
- Land one **right on a patron** for a **bullseye**: the ring glows gold when you are lined up. That patron gets two white-brew hits as well, and you get the bottle back.
- Every drop in a row that finds someone makes the next splash wider. The number on the button is your **streak**, and a miss ends it.

A splash also mends and fills a tower, stuns shadow spirits in the brambles, and slows a boss for a moment. You carry four bottles, the dots under the button.

{{model mines A floating thistle mine, and one of the Bird's potions.}}

{{mines}}

## Towers

The Bird has four towers, **one of each**. While they are not in use they fly round it as winged seeds, like the keys of a maple tree, and each seed hints at what it grows into. Tap a seed on the right edge ([[1]] to [[4]]) and it spins down to the ground under you and opens.

**Your first one is free.** The first time you fly out in a run, a card shows the four: pick the one you want. The other three, and the second and third level of each, cost a [level point](levels). Tap a locked seed to see the card again.

{{towers}}

- To use a tower again somewhere else, fetch it with the [claw](#the-claw).
- **Feral spirits** chew a tower that is nearer than the cafe. A broken one slumps and goes dark until a potion splashes it, or until you fetch the pieces.
- When the cafe walks on, a kettle or a net left far behind flies home to you by itself.
- The **Navigator** bot walks to a beacon when nobody is at Steer and there are no [markers](map-station#markers) left. See [Bots](bots#navigator).

> [!tip] Kettle and net together
> A net holds a crowd in one place, and a kettle beside it never misses. A potion on top keeps the ones outside the net from walking on. A wave counts as cleared once everyone left is under the net.

> [!tip] Show them the way
> A beacon beside a hollow, a ripe patch or a friend in trouble says "over here" to the whole family at once, and it is the beacon the Steerer can see from farthest off.

## The claw

The **Claw** button ([[C]]) comes up when there is something under you to pick up. The claw goes down on its cord, longer the higher you are, and you have to stay close while it does:

- **One of your towers**: it comes back as a seed, ready to drop again.
- **A spotted trap**, if it isn't one laid for the Bird: it pulls it right out of the ground, for the usual bounty.
- **Another player**, with the **Carry** upgrade (from team level 6): the Beast or the Waiter rides in the claws wherever you fly. Press again to set them down gently. They can hop off by themselves with Jump.

The Bird flies slower with the claw down or a friend in it.

## Floating mines

Spiky **thistle mines** drift high over the route, held up by a crown of down, their cores glowing red. Fly into one and it **bursts**: the cafe loses Glow and the blast sends the Bird reeling until it can steer again a couple of seconds later. A mine that notices the Bird **creeps toward it**, slowly, and its core throbs faster as it comes. Go round, over or under it.

Only the **Waiter** can shoot them down: raise the bow and a mine can be locked on to like a spirit, and one arrow pops it for a small bounty. Some mines guard sky treasures. Once anyone has come near a mine it is known to the whole family, as a dot on the minimap and behind the Mines lens on the Map.

## Sky treasures

High over the route, treasures drift on the breeze, far above anything that walks or jumps. Only the Bird can catch them, by flying through them. They are all back at the start of every run.

{{model sky The three sky treasures: a dandelion puff carrying Glow, a maple seed carrying a pebble, and a bottle of brew in a bubble.}}

{{sky}}

## Traps

The Bird never sees a **Burrshot** coming, so fly off if the ground below starts to swell: the Beast smashes it. In return, only the Bird can clear a **Tripsilk** thread, the trap laid for the Waiter, with its claw. From up high it also spots traps from farther away than anyone on foot. See [Boobytraps](traps).
