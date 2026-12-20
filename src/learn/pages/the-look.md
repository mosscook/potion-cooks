---
summary: The art direction: glowing low-poly lines on black, a miniature tilt-shift world, and the rules every model follows.
status: reference
code: src/art/assets.js, src/art/ink.js, src/content/looks.js, src/diorama.html
updated: 2026-12-16
---
## Glowing lines on black

Potion Cooks is drawn as **glowing low-poly wireframe on black**, like a night forest lit only by what lives in it. Shapes are simple and a little chunky, in the spirit of toy-like ultra low poly worlds, and the characters are a bit **chibi**: squat bodies, big heads.

A **tilt-shift** blur at the top and bottom of the view makes the world look like a miniature, and the camera sits **low and close**, at about ladybug height. The forest should feel big and looming around tiny spirits.

![The landing diorama](img/landing.jpg "The look: black fills, glowing edges, tilt-shift blur and fog.")

## The rules

- **Black fills, coloured lines.** Surfaces are black; edges glow in their colour.
- **No eyes.** Not on spirits, not on the cafe. A spirit sees with its **mind eye**: a single dark spot on the front of its flame.
- **No feet.** Legs end where they meet the ground: no toes, claws or foot blobs, on anything.
- **Colour means something.** A spirit's outline is the drink it wants. Purple is feral. Each station and bot has its own colour.
- **Fog.** Outside, the view fades into black soon, so things loom out of the dark.
- **Low resolution on purpose.** The game renders small and scales up, with no smoothing, for a crisp pixel edge.

## Spirits

Spirits are **boiling ink**: a flame drawn as a living outline that roils, licks up the sides and pinches off little blobs, always the true silhouette from any angle. Feral spirits flicker faster and turn purple.

Player spirits wear a **base look**: a clear silhouette made of a few parts (round balls and sharp-tipped petals) joined with hard corners. Their outline is built straight from those parts, so tips and notches hold still and only the fire moves: the tips sway, a crackle slides up the edge, small licks climb the sides and sparks leave the tips. See [Make your spirit](spirit-maker#base-looks).

## The cafe and friends

- The **cafe beetle** is a squat dung beetle: shovel head, domed shell, spindly legs, and a cosy cafe built into it.
- **Bots** are stone golems with glowing runes.
- **Potion bottles** each have their own shape: a round flask with a flame stopper (Ember), a teardrop vial (Dew), a gourd jug with a leaf (Moss), a milk bottle (White).
- **Icons** in the game and in this guide are line drawings in the same angular style.

## The logo

The **Potion Cooks** logo is a 3D emblem, a mint spirit popping out of a **White potion** (the game's own milk bottle, its cap knocked off and tumbling) with a wooden spoon crossed behind, between chunky low-poly capitals: amber **POTION**, mint **COOKS**. It sits at the top of the screen in the [practice lobby](practice-lobby).

The site's icons are just the potion: the White bottle on its own, rendered in 3D in the paper look on the night background. The browser tab, bookmarks, the iPad and iPhone Home Screen, Safari's pinned tabs, Android and desktop app installs and Windows Start tiles all have their own size of it.

{{model logo The logo in 3D. Its letters bob and the whole logo sways so its depth shows.}}

> [!build] Built from parts
> Models are built from settings and presets, with named sockets (horn, back, flank...) for accessories and upgrades later. The workshop pages let you tune a look and copy its settings. See [Workshop pages](workshop).
