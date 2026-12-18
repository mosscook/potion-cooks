---
summary: The walking cafe: what each part of the beetle does, and the cabin inside it.
status: live
code: src/art/cafe-beetle.js, src/art/cabin.js, src/art/larva.js, src/content/beetles.js
updated: 2026-12-18
---
## A cafe with legs

The cafe is a **beetle**: a squat, chibi dung beetle built from chunky **stone, wood and plants**. Its wing covers are hewn stone roofed in rows of scalloped stone slats, with a belt of wooden planks round the rim; its collar is stone bound with wooden straps; and a little garden grows on top (moss, grass, mushrooms and a sapling). It walks on twiggy wooden legs and has no eyes. Spirits in Potion Cooks see with their **mind eye**, and the beetle is steered by one.

{{model beetle-open The Cozy beetle with its cafe open: legs tucked, the launcher and its seat on top, the Glow sac at the back and the hatch down. Drag sideways to turn it; tap to stop the spin.}}

Every part of the body is a job:

| Part | What it is |
| --- | --- |
| **Head** | A stone head with a pod inside. When someone works :steer: Steer, the stone fades and you see them sitting in the pod: a stone and wood bowl under a glass dome |
| **Launcher** on top | A stone millstone base that swivels, and a nozzle shaped like a chunky stone **blossom trumpet** with five petals; the :launch: Launch player sits in the wooden tub seat behind it, and the ammo bulb takes the loaded drink's colour |
| **Counter window** on the right side | An arch of stone blocks under an awning of big leaves. The line forms here, and whoever works the :counter: Counter leans on the plank counter where everyone outside can see them |
| **Abdomen sac** | The cafe's Glow, carried level with the body. It swells and brightens as it fills, and blinks pink when Glow is low |
| **Exit hatch** with a ramp | Opens while someone is outside as an avatar |
| **Chimney** | Puffs smoke rings into the night |

Little lives ride along too: moss, mushrooms, a fern, a sapling, a stone bloom on a stalk, a snail on the sac, moths round the lantern, a spider on a thread.

The **bots** show from outside while they work: the Navigator sits in the head's pod, the Launchor in the launcher seat, the Servor at the counter, and the Brewor tends a little pot on the roof by the chimney.

## Walking and open

The beetle has two moods:

- **Walking**: legs going, the window shut. Spirits notice it from farther away and are less patient.
- **Open**: when it has stood still for a couple of seconds it opens up. Its legs tuck in, an awning rolls out over the window, string lights come on between two lantern posts, an Open sign and three stools come out. See [The Counter and cafe mode](counter).

{{model beetle Walking: the pilot spirit rides in the head, the gunner on the launcher, and the Glow sac sloshes with each step.}}

## The cabin inside

Inside is a cosy round cabin about seven wide and ten long, with a little alcove at the back.

- **Steer** cockpit in the head dome: viewport, console, compass, cushion.
- **Launch** column with a ladder, hopper and periscope.
- **Counter** at the serving window, with a register, cups and a menu board.
- **Brew** corner with a stove, cauldron, drying herbs and the bottle rack.
- **Automate** bot dock with charging bays and a workbench.
- **Map** plan table on the rug in the middle.
- **Exit** hatch with the avatar suits on stands.
- **Kite** reel by the front right wall, its string up through a skylight, a spare kite pinned beside it.
- The **Glow tank** in the back alcove fills and drains with the real meter.

{{model cabin The cabin with spirits and bots at their stations. The Exit hatch opens and shuts now and then.}}

Plus a rug, a hammock, a bookshelf, potted mushrooms and a sleeping pill bug. The whole cabin is drawn in just a few draw calls so it runs smoothly on an iPad.

## The larva

A new family's cafe is not a beetle yet. It is a **larva**, the young stage: a smaller, rounder, cuter beetle with a big head, short legs and plain stone wing covers, that walks slowly, with a smaller sac, shorter shelves, and no launcher or bot dock. It grows into the beetle over many runs. See [Life stages](life-stages).

> [!plan] Growing the cafe
> Later the cafe should change shape as it grows, with enhancements mounted on named sockets on its body (horn, back, flank, rear). The models are built from parts so new looks are just new numbers. See the [Roadmap](roadmap).
