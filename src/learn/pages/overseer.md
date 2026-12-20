---
summary: The UFO, which morphs into a glider to travel, and the towers it drops to hold off swarm waves.
status: live
code: src/sim/overseer.js, src/sim/towers.js, src/sim/sky.js, src/sim/waymarks.js, src/sim/mines.js, src/sim/sleepy.js, src/game/features/waymarks.js, src/art/overseer.js, src/art/towers.js, src/art/sky.js, src/art/mines.js, src/game/overseer-out.js, src/game/sleepy-drop.js, src/content/avatars.js, src/content/towers.js, src/content/sky.js, src/content/mines.js, src/content/sleepy.js
updated: 2026-12-20
---
## A UFO that turns into a glider

The UFO (it used to be called the Overseer) has **two forms**, and it morphs from one into the other in about a second:

- **The UFO**, for building. A little saucer with cloud puffs round its rim. Your spirit sits in the hatch on top, and a single-line **pincher claw** hangs underneath to place, fill and pick up towers.
- **The glider**, for travelling. The saucer stretches into a plump little blimp of a bird, the cloud puffs slide round into white feathered wings, a tail and a beak, and your spirit rides on its back.

Press the **morph** button just left of the right-hand buttons (it shows the form you will turn into), or [[U]]; on a controller, click the left stick. You step out of the hatch as the UFO. Nothing on the ground can hit you in either form, but watch out for [floating mines](#floating-mines) in the air.

{{model overseer The UFO morphing into its glider and back. As the UFO the claw hangs underneath; as the glider the puffs become wings.}}

### As the UFO

It **glides** flat over the ground: slow to start, drifting to a stop. It floats about 6.5 above the ground and ignores rocks and walls; nothing on the ground can reach it, though [floating mines](#floating-mines) drift up at its height. It works close to the cafe, within 50. The camera looks down on it from above; the look stick turns the view and tips it a little, so the ring on the ground under it stays in the middle. Only the UFO can drop towers.

![The UFO over its towers](img/overseer.jpg "The UFO looking down over a sprinkler and the cafe. The corner button pours brew into the tower below; the morph button sits to the left of the cluster.")

### As the glider

It is faster and **flies anywhere**: up, down and round, as far from the cafe as the Beast and the Waiter can go (90). The camera follows close behind and **looks all round**, from under it up at the sky to straight down.

- **Steer** where the view looks: tip the view up and push forward to **climb**, tip it down to **dive**, keep it level to cruise.
- **Jump** (or [[Space]]) climbs too, and [[Shift]] dives.
- It never flies lower than about 2 above the ground, and never higher than **26** above it.

![The glider flying up the valley](img/ufo-glider.jpg "The glider flying up the valley. The morph button turns it back into the UFO; the button in the corner climbs.")

> [!tip] Fly out, morph, build
> Fly out as the glider to scout where the swarm comes from and to pick up sky treasures, then morph back into the UFO over the spot you want and drop your towers. Morphed back far from the cafe, the UFO drifts in by itself until it is within 50.

## Towers

As the UFO, over open ground, four buttons round the right corner drop a tower: the **Sprinkler** in the corner, the **Snare** above it, the **Lure** beside it and the **Glowcap** between them. Over a tower, the corner and the button above it **pour** brew into it and **salvage** it. Keys: [[Z]] sprinkler, [[X]] snare, [[R]] lure, [[G]] glowcap, [[C]] pour, [[V]] salvage.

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

As the UFO, the round button beside the towers (a white bottle with a **z**) lets a bottle of soothing **sleepy brew** fall from the UFO. It lands on the ground under the UFO, carried on a little by its drift, and splashes: every patron in the splash **dozes off** where it stands. A dozing patron doesn't move, its wants and its patience wait for it, and a dozing feral neither chases nor bites. When it wakes up it shrugs off another dose for a few seconds, so you can slow a swarm down but not hold it forever. The splash also stuns shadow spirits in the brambles and slows a boss for a moment.

The UFO carries three bottles (the dots under the button) and brews the next one in a few seconds; the ring round the button fills as it brews. Keys: [[F]]; on a controller, LT.

> [!tip] Buy the sprinklers time
> Drop a bottle on a crowd at the edge of your sprinklers' mist: they doze off where the mist reaches them. On ferals heading for the cafe, it buys the Waiter time to catch up.

## Floating mines

Spiky **thistle mines** drift high over the route up where the UFO flies, held up by a crown of down, their cores glowing red. Glide into one and it **bursts**: the cafe loses Glow and the blast sends the UFO reeling, thrown back, spinning and sinking, until it can steer again a couple of seconds later. A mine that notices the UFO **creeps toward it**, slower than the balloon glides: keep moving and it never catches up, but hover in one spot to build and it will. Its core throbs faster as it comes.

Only the **Waiter** can reach them: raise the bow and a mine can be locked on to like a spirit, and one arrow pops it for a small bounty. Some mines guard sky treasures, so the best catches need the Waiter's help. Once anyone has come near a mine it shows on the Map and the minimap.

{{model mines A floating thistle mine, and a bottle of the UFO's sleepy brew.}}

{{mines}}

## Sky treasures

High over the route, treasures drift on the breeze, far above anything that walks or jumps. Only the UFO flies up there, so only the UFO can catch them, in either form. Fly through one to catch it. They are all back at the start of every run.

{{model sky The three sky treasures: a dandelion puff carrying Glow, a maple seed carrying a pebble, and a tower seed in a bubble.}}

{{sky}}

> [!plan] More towers
> The plan has more structures for the UFO to drop: barricades, webs, a calm carpet, a lookout, a runner, and sprinklers that use rack drinks instead of white. See the [Roadmap](roadmap).

## Waymarks

From up high the UFO sees farther than anyone, so as the **glider** it marks the forest for the family. While it glides, a column of buttons on the right edge marks the ground straight under it (keys [[1]] to [[4]], or the D-pad, work in both forms):

- :pin: **Pin**: the next stop for the steerer. It joins the [Map](map-station#markers) markers, so it rises as the gold beacon at Steer and the Navigator bot walks to it. The UFO looked there, so a pin also clears the fog round it.
- :star: **Star**: something good here, like ripe plants, a treasure or a hollow to rest in.
- :warn: **Warning**: keep away, for a trap, a nest or a boss.
- :trail: **Trail**: tap it, then fly: the glider lays a trail behind it. Tap again to finish. The button stays lit while you lay one.

![Steer view with the UFO's waymarks](img/waymarks.jpg "What the steerer sees: pale arrows of a trail on the ground ahead, a gold star and a red warning floating over the forest.")

Stars and warnings stand on the ground as a glowing ring under a thin pole in their colour, so the steerer can see them from far off. A warning's ring is spiky. The round badge with the icon only floats over them up close, except for the UFO, which sees badges from far off. A trail is a line of pale blue arrows lying on the ground, pointing the way it was flown. They all show on the Map chart and on everyone's minimap too, as a plain gold star and a red spiky ring.

Mark the same spot again to take a star or warning away, or a star on a warning to turn it into a star. When there are too many, the oldest star or trail goes. At the Map station, a tap on a star, warning or trail takes it away.

The beetle walks a trail up as it goes: each arrow it passes disappears, so the trail always starts just ahead of the cafe. With nobody at Steer, the **Navigator** bot follows the oldest trail, arrow by arrow, once it has no pins to walk to. See [Bots](bots#navigator).

> [!tip] Scout from the sky
> Float ahead of the cafe, warn about the trap you spot, star the ripe bushes, then lay a trail that weaves past the danger to the stars. The steerer just follows the arrows.

## Traps

The UFO never sees a **Burrshot** coming, so drift off if the ground below starts to swell: the Beast smashes it. In return, only the UFO can clear a **Tripsilk** thread, the trap laid for the Waiter: hover over it to wind it up. From up high it also spots traps from farther away than anyone on foot. See [Boobytraps](traps).
