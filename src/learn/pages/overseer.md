---
summary: The Overseer balloon and the towers it drops to hold off swarm waves.
status: live
code: src/sim/overseer.js, src/sim/towers.js, src/sim/sky.js, src/sim/mines.js, src/sim/sleepy.js, src/art/overseer.js, src/art/towers.js, src/art/sky.js, src/art/mines.js, src/game/overseer-out.js, src/game/sleepy-drop.js, src/content/towers.js, src/content/sky.js, src/content/mines.js, src/content/sleepy.js
updated: 2026-12-18
---
## A little hot air balloon

The Overseer is a hot air balloon. Your spirit rides in a thimble carriage, and its flame lifts the orb balloon. A single-line **pincher claw** lowers from the thimble to place, fill and pick up towers.

It **glides**: slow to start, drifting to a stop. It floats about 6.5 above the ground, ignores rocks and walls, and nothing on the ground can reach it, though [floating mines](#floating-mines) drift up at its height. It stays within 34 of the cafe, because its work is around the stopped cafe. The camera looks down on it from above; the look stick turns and tips the view. A ring on the ground marks the spot under it.

{{model overseer The Overseer balloon. Its spirit's flame lifts the orb; the claw hangs under the thimble.}}

![The Overseer balloon over its towers](img/overseer.jpg "The Overseer balloon looking down over a sprinkler and the cafe. The corner button pours brew into the tower below.")

## Towers

Over open ground, four buttons round the right corner drop a tower: the **Sprinkler** in the corner, the **Snare** above it, the **Lure** beside it and the **Glowcap** between them. Over a tower, the corner and the button above it **pour** brew into it and **salvage** it. Keys: [[Z]] sprinkler, [[X]] snare, [[R]] lure, [[G]] glowcap, [[C]] pour, [[V]] salvage.

Each tower does a different job:

- **Sprinkler** satisfies spirits. It mists white brew at them.
- **Snare** slows spirits down.
- **Lure** draws ferals away from the cafe and the other towers. It is tough, and every bite on it calms the feral a little.
- **Glowcap** earns. It ripens Glow into the sac while the cafe stands near, and pays back what it cost after a few minutes.

{{towers}}

## Looking after towers

- **Pouring** repairs a damaged tower first, otherwise refills its tank, otherwise counts toward its next level.
- **Feral spirits** chew a tower that is nearer than the cafe. A broken tower slumps until someone pours into it.
- Each tower shows its **level pips** and a **payback arc** that turns gold once the tips it has earned pay back what went into it.
- **Salvage** to get half your Glow back from a tower in the wrong place.
- When the cafe walks on, towers left far behind **fold into the kit**, keeping their levels, and drop again **for free** at the next stop.

> [!tip] Build where they will come
> The wave warning names the side the swarm comes from. Put sprinklers on that side, a snare in front of them to slow the crowd, and pour into the ones that pay back first. A lure past the snare pulls ferals into the sprinklers' mist and away from the cafe.

> [!tip] Spend now, earn later
> A glowcap costs the most, but it keeps earning for as long as the cafe stands near it. It is worth it at a long stop, and not when the cafe will walk on soon. Put it on the cafe's quiet side, behind a lure.

## Sleepy brew

The round button above the towers (a white bottle with a **z**) lets a bottle of soothing **sleepy brew** fall from the carriage. It lands on the ground under the Overseer, carried on a little by its drift, and splashes: every patron in the splash **dozes off** where it stands. A dozing patron doesn't move, its wants and its patience wait for it, and a dozing feral neither chases nor bites. When it wakes up it shrugs off another dose for a few seconds, so you can slow a swarm down but not hold it forever. The splash also stuns shadow spirits in the brambles and slows a boss for a moment.

The Overseer carries three bottles (the dots under the button) and brews the next one in a few seconds; the ring round the button fills as it brews. Keys: [[F]]; on a controller, LT.

> [!tip] Buy the sprinklers time
> Drop a bottle on a crowd at the edge of your sprinklers' mist: they doze off where the mist reaches them. On ferals heading for the cafe, it buys the Waiter time to catch up.

## Floating mines

Spiky **thistle mines** drift high over the route at the Overseer's height, held up by a crown of down, their cores glowing red. Glide into one and it **bursts**: the cafe loses Glow and the blast sends the Overseer reeling, thrown back, spinning and sinking, until it can steer again a couple of seconds later. A mine that notices the Overseer **creeps toward it**, slower than the balloon glides: keep moving and it never catches up, but hover in one spot to build and it will. Its core throbs faster as it comes.

Only the **Waiter** can reach them: raise the bow and a mine can be locked on to like a spirit, and one arrow pops it for a small bounty. Some mines guard sky treasures, so the best catches need the Waiter's help. Once anyone has come near a mine it shows on the Map and the minimap.

{{model mines A floating thistle mine, and a bottle of the Overseer's sleepy brew.}}

{{mines}}

## Sky treasures

High over the route, treasures drift on the breeze, far above anything that walks or jumps. Only the Overseer floats up there, so only the Overseer can catch them. Glide through one to catch it. They are all back at the start of every run.

{{model sky The three sky treasures: a dandelion puff carrying Glow, a maple seed carrying a pebble, and a tower seed in a bubble.}}

{{sky}}

> [!plan] More towers
> The plan has more structures for the Overseer to drop: barricades, webs, a calm carpet, a lookout, a runner, and sprinklers that use rack drinks instead of white. See the [Roadmap](roadmap).

## Traps

The Overseer never sees a **Burrshot** coming, so drift off if the ground below starts to swell: the Beast smashes it. In return, only the Overseer can clear a **Tripsilk** thread, the trap laid for the Waiter: hover over it to wind it up. From up high it also spots traps from farther away than anyone on foot. See [Boobytraps](traps).
