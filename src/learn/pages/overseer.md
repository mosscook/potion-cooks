---
summary: The Overseer balloon and the towers it drops to hold off swarm waves.
status: live
code: src/sim/overseer.js, src/sim/towers.js, src/art/overseer.js, src/art/towers.js, src/game/overseer-out.js, src/content/towers.js
updated: 2026-12-16
---
## A little hot air balloon

The Overseer is a hot air balloon. Your spirit rides in a thimble carriage, and its flame lifts the orb balloon. A single-line **pincher claw** lowers from the thimble to place, fill and pick up towers.

It **glides**: slow to start, drifting to a stop. It floats about 6.5 above the ground, ignores rocks and walls, and **nothing can hit it**. It stays within 34 of the cafe, because its work is around the stopped cafe. The camera looks down on it from above; the look stick turns and tips the view. A ring on the ground marks the spot under it.

{{model overseer The Overseer balloon. Its spirit's flame lifts the orb; the claw hangs under the thimble.}}

![The Overseer balloon over its towers](img/overseer.jpg "The Overseer balloon looking down over a sprinkler and the cafe. The corner button pours brew into the tower below.")

## Towers

Over open ground, the corner button drops a **Sprinkler** and the button above it a **Snare**. Over a tower, the same two buttons **pour** brew into it and **salvage** it. Keys: [[Z]] sprinkler, [[X]] snare, [[C]] pour, [[V]] salvage.

{{towers}}

## Looking after towers

- **Pouring** repairs a damaged tower first, otherwise refills its tank, otherwise counts toward its next level.
- **Feral spirits** chew a tower that is nearer than the cafe. A broken tower slumps until someone pours into it.
- Each tower shows its **level pips** and a **payback arc** that turns gold once the tips it has earned pay back what went into it.
- **Salvage** to get half your Glow back from a tower in the wrong place.
- When the cafe walks on, towers left far behind **fold into the kit**, keeping their levels, and drop again **for free** at the next stop.

> [!tip] Build where they will come
> The wave warning names the side the swarm comes from. Put sprinklers on that side, a snare in front of them to slow the crowd, and pour into the ones that pay back first.

> [!plan] More towers
> The plan has more structures for the Overseer to drop: barricades, webs, lures, a calm carpet, a lookout, a runner, and sprinklers that use rack drinks instead of white. See the [Roadmap](roadmap).
