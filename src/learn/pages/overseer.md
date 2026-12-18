---
summary: The UFO, which morphs into a glider to travel, and the towers it drops to hold off swarm waves.
status: live
code: src/sim/overseer.js, src/sim/towers.js, src/sim/sky.js, src/art/overseer.js, src/art/towers.js, src/art/sky.js, src/game/overseer-out.js, src/content/avatars.js, src/content/towers.js, src/content/sky.js
updated: 2026-12-18
---
## A UFO that turns into a glider

The UFO (it used to be called the Overseer) has **two forms**, and it morphs from one into the other in about a second:

- **The UFO**, for building. A little saucer with cloud puffs round its rim. Your spirit sits in the hatch on top, and a single-line **pincher claw** hangs underneath to place, fill and pick up towers.
- **The glider**, for travelling. The saucer stretches into a plump little blimp of a bird, the cloud puffs slide round into white feathered wings, a tail and a beak, and your spirit rides on its back.

Press the **morph** button just left of the right-hand buttons (it shows the form you will turn into), or [[U]]; on a controller, click the left stick. You step out of the hatch as the UFO. **Nothing can hit you** in either form.

{{model overseer The UFO morphing into its glider and back. As the UFO the claw hangs underneath; as the glider the puffs become wings.}}

### As the UFO

It **glides** flat over the ground: slow to start, drifting to a stop. It floats about 6.5 above the ground and ignores rocks and walls. It works close to the cafe, within 50. The camera looks down on it from above; the look stick turns the view and tips it a little, so the ring on the ground under it stays in the middle. Only the UFO can drop towers.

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

## Sky treasures

High over the route, treasures drift on the breeze, far above anything that walks or jumps. Only the UFO flies up there, so only the UFO can catch them, in either form. Fly through one to catch it. They are all back at the start of every run.

{{model sky The three sky treasures: a dandelion puff carrying Glow, a maple seed carrying a pebble, and a tower seed in a bubble.}}

{{sky}}

> [!plan] More towers
> The plan has more structures for the UFO to drop: barricades, webs, a calm carpet, a lookout, a runner, and sprinklers that use rack drinks instead of white. See the [Roadmap](roadmap).

## Traps

The UFO never sees a **Burrshot** coming, so drift off if the ground below starts to swell: the Beast smashes it. In return, only the UFO can clear a **Tripsilk** thread, the trap laid for the Waiter: hover over it to wind it up. From up high it also spots traps from farther away than anyone on foot. See [Boobytraps](traps).
