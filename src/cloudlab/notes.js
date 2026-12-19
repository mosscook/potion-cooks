// The cloud lab's write-up (shown by the Notes button in clouds.html). Numbers: headless Chromium, 1036 x 720,
// measured with window.__clouds.stats and __clouds.measureFill() (see docs/cloud-lab.md).
export const NOTES = `
<h2>Cloud lab: which fluffy cloud?</h2>
<p>Ten ways to draw the same clouds, on the same moonlit toy scene. Every cloud here is just a handful of balls
(a centre and a size each), so the placeholder ball clouds in the dream diorama can switch to any of these without
being remodelled. Tap a name at the top left to see one alone, <b>All</b> to see them side by side, <b>Cloud sea</b>
for a ground layer made of balls that the airship ploughs through, <b>Cloud floor</b> for the ground as one low-poly
sheet that breaks into puffs (its notes are <a href="#floorNotes">further down</a>), and <b>Benchmark</b> to time
them on this device.</p>

<h3>Recommendation</h3>
<p><b>Two looks are worth keeping. Seen on the device, the shell look was the favourite, and Lean shells proved
fast enough there for a whole cloud sea, so it is the first pick; the soft layer is the cheaper one to fall back
on.</b></p>
<ul>
<li><b>Lean shells.</b> The plush, furry look of Shell fluff with most of its work taken out. The solid ball is
drawn first, so it hides every skin buried in a neighbouring ball before that skin costs anything. There are five
skins, not eight, crowded towards the base where the tufts are dense, on a coarser ball whose corners the cut-outs
hide. Far away, skins that would sit within two pixels of each other are dropped in the vertex shader. A cloud sea's skins are only drawn on the upper part of each ball. Against
the full shells that is 2.5 to 3 times fewer triangles and, on the cloud sea, about a sixth of the pixel work. It is
still the dearest of the looks worth using: roughly three times the triangles of plain balls.</li>
<li><b>Soft layer.</b> The balls are drawn with frayed, dotted outlines into a small picture of their own, which is
then blurred and laid over the scene. The blur turns the dots into real softness. It needs no sorting, it costs the
same whether there are ten clouds or a whole sea, and solid toys (eyes, cheeks, a nightcap, potions, the airship)
stay crisp in front of and inside the fluff. <b>Puff cards on top</b> (Layer + puffs) give a lumpier, more
cotton-wool outline on a hero cloud.</li>
<li><b>They mix.</b> Both are the same balls and the same light, so lean shells can go on characters and the clouds
near the camera while a far cloud sea uses the soft layer or plain frayed balls.</li>
<li><b>Fallback: Frayed.</b> The same balls drawn straight into the scene with no layer. Outlines are dotted
instead of soft, and it is the cheapest fluffy option, about the cost of plain balls.</li>
</ul>
<p>Full Shell fluff multiplies the triangles by the number of skins, so a cloud sea of it is about 670,000
triangles, and on the 120 Hz device it was benchmarked on it fell to 52 frames a second at four times the sea and
18 at sixteen times. The ray-marched volume is the most cloud-like and
the softest, but it is blurry at the size it has to be drawn, cannot be reshaped cheaply every frame, and hides the
ball shapes that make a toy cloud read as a toy. Soft rim blends without sorting, so nearer and farther skins show
through each other.</p>

<h3>What each one costs</h3>
<p>Patron scene at load x1 (72 balls) and the cloud sea (467 balls), picture 1036 x 720. Overdraw is how many cloud
pixels are drawn for each pixel of the screen before anything hides anything, so it is a worst case; it is what an
iPad's graphics chip mostly pays for. This table was measured on a machine with no graphics chip, so it has no frame
rates; those are in the second table, and Benchmark times this device.</p>
<table>
<tr><th>Technique</th><th class="n">Draw calls</th><th class="n">Triangles</th><th class="n">Overdraw</th><th class="n">Sea triangles</th><th class="n">Sea overdraw</th><th>Sorting</th></tr>
<tr><td>Plain balls</td><td class="n">18</td><td class="n">13.7k</td><td class="n">0.5</td><td class="n">84k</td><td class="n">4.6</td><td>none</td></tr>
<tr><td>Faceted</td><td class="n">18</td><td class="n">6.5k</td><td class="n">0.5</td><td class="n">38k</td><td class="n">3.9</td><td>none</td></tr>
<tr><td>Frayed</td><td class="n">18</td><td class="n">13.7k</td><td class="n">0.7</td><td class="n">84k</td><td class="n">5.7</td><td>none</td></tr>
<tr><td>Soft rim</td><td class="n">23</td><td class="n">26.7k</td><td class="n">1.1</td><td class="n">169k</td><td class="n">9.3</td><td>needed, not done</td></tr>
<tr><td>Shell fluff (8 skins)</td><td class="n">18</td><td class="n">104k</td><td class="n">5.6</td><td class="n">673k</td><td class="n">43</td><td>none</td></tr>
<tr><td><b>Lean shells</b> (5 skins)</td><td class="n">23</td><td class="n">42.5k</td><td class="n">1.9 *</td><td class="n">218k</td><td class="n">6.7 *</td><td>none</td></tr>
<tr><td>Puff cards</td><td class="n">23</td><td class="n">14.5k</td><td class="n">1.2</td><td class="n">88k</td><td class="n">8.9</td><td>every frame</td></tr>
<tr><td><b>Soft layer</b></td><td class="n">19</td><td class="n">13.7k</td><td class="n">0.4 + 1</td><td class="n">84k</td><td class="n">3.2 + 1</td><td>none</td></tr>
<tr><td><b>Soft layer + puffs</b></td><td class="n">24</td><td class="n">14.5k</td><td class="n">0.8 + 1</td><td class="n">88k</td><td class="n">6.3 + 1</td><td>none</td></tr>
<tr><td>Ray-marched volume</td><td class="n">19</td><td class="n">0.8k</td><td class="n">0.1 + 1</td><td class="n">0.6k</td><td class="n">0.3 + 1</td><td>per cloud</td></tr>
</table>
<p>* Lean shells draw their solid balls first, and those hide every skin behind them before it costs anything, so
this is what gets past the balls. Counted the worst-case way, like the other rows, they are 4.0 and 31. The skins of
the full shells have nothing solid in front of them until the very end, so their worst case is what they pay.</p>
<p>"+ 1" is the one full-screen pass that blurs the layer over the picture (14 texture reads a pixel). The layer
itself is drawn at 75% size, the volume at 33%; each volume pixel is 16 steps of three texture reads. Draw calls
include the scene's toys and sky; each cloud object is one call (two with a core or puff cards) however many balls
it has.</p>

<p>Frames a second on a 120 Hz iOS device (this page's Benchmark, cloud sea, 1048 x 720; 120 is the screen's cap).
A real scene is about load x1.</p>
<table>
<tr><th>Technique</th><th class="n">x1 (467 balls)</th><th class="n">x4 (1,705)</th><th class="n">x16 (about 6,700)</th></tr>
<tr><td>Plain balls, Frayed, Soft layer</td><td class="n">120</td><td class="n">120</td><td class="n">120</td></tr>
<tr><td>Soft layer + puffs</td><td class="n">120</td><td class="n">120</td><td class="n">119</td></tr>
<tr><td><b>Lean shells</b></td><td class="n">120</td><td class="n">120</td><td class="n">60</td></tr>
<tr><td>Soft rim</td><td class="n">120</td><td class="n">120</td><td class="n">83</td></tr>
<tr><td>Puff cards</td><td class="n">113</td><td class="n">120</td><td class="n">78</td></tr>
<tr><td>Shell fluff</td><td class="n">120</td><td class="n">52</td><td class="n">18</td></tr>
<tr><td>Ray-marched volume</td><td class="n">120</td><td class="n">120</td><td class="n">120</td></tr>
</table>
<p>In that run lean shells were 3.9 million triangles at x16 and the full shells 9.7 million; the sea's skins have
since lost their undersides, a fifth fewer triangles. An older, 60 Hz iPad has not been
tried.</p>

<h3>What makes it look like cloud</h3>
<ul>
<li><b>Moonlight by ramp.</b> Deep indigo folds, periwinkle half-light, near-white tops, a cool silver rim on the
moon's side and a pink bounce underneath. One function shared by every technique.</li>
<li><b>Shade as one shape.</b> Each ball's shading leans toward the whole heap's shape, and the sides that face into
the heap are darkened, so a cluster reads as one cloud instead of a pile of balls.</li>
<li><b>Cotton billows.</b> A small tiling 3D noise texture (32 cubed, made at start-up) darkens creases and lifts
the moon-facing side of each billow, and drifts slowly with the wind. Two texture reads.</li>
<li><b>Frayed outline.</b> Near its edge each ball dissolves into that noise. In the layer the blur makes this the
wispy fringe.</li>
<li><b>Silver lining.</b> Where the blurred layer is half there, it catches the moon. Free with the layer.</li>
</ul>

<h3>The cloud sea and the airship</h3>
<p>Clouds part round up to six "pushers": a point, a radius and a strength. The airship's hull is one, and five
fading points behind it are its wake. Each ball works out in the vertex shader how far to slide aside, sink and
shrink, with a small bow wave heaped at the rim, so nothing is recomputed in JavaScript and every technique gets it.
A sparser second layer of darker balls sits below so the trough shows cloud, not empty sky. The dream diorama moves
its ground puffs itself with springs; that works with the soft layer too, since the balls are simply re-read each
frame (about 500 balls is no trouble).</p>

<h3 id="floorNotes">The cloud floor: one sheet, not a sea of balls</h3>
<p>The <b>Cloud floor</b> scene tries the ground layer a different way. The floor is a single low-poly sheet that
reaches the horizon, with cloud-like mounds on it, each triangle one flat colour. Small puffs exist only where the
sheet is open. Any of the ten techniques can draw those puffs: pick one at the top left (Faceted makes the whole
world angular; Lean shells puts fuzzy puffs in a faceted floor).</p>
<ul>
<li><b>Merged, with windlife.</b> The sheet's shape is worked out on the graphics chip from the same small noise
texture as everything else, so nothing is rebuilt or uploaded each frame. The mounds drift and slowly morph, and
long swells roll across the map, stronger where a slow gust pattern says the wind is up.</li>
<li><b>Patches, gaps and swirls.</b> A second, larger noise decides where the sheet is open. Two slow
swirls wind the pattern into spiral arms. The Gaps slider sets how much of the floor is broken up; at its
default between a tenth and a fifth is open at any moment.</li>
<li><b>From sheet to puffs by degrees.</b> Towards a hole the sheet eases down and breaks into lumps a few facets
across, and the light from below reaches in under them. Big flat buns come up through the sinking edge, and the
puffs get smaller, rounder and livelier the further into the open they are. A facet at the edge does not blink
out at the surface: it has sunk under the puffs by the time it shrinks away. With Faceted puffs the buns at the
edge are lit like the sheet and the small ones deep in the hole are dimmer. The Broken, lumpy edge slider turns
the sheet's part of this up or down.</li>
<li><b>Nothing steps.</b> The first version twitched, for four reasons, all fixed. Each time one puff appeared or
vanished, every puff after it in the list was handed a different puff's lumps and tufts (now a puff carries its
own place number, so its shape stays its own). A puff's turning was worked out from the clock times its speed, so
when the speed changed near the airship the puff leapt round, more wildly the longer the page had run (now the
turning is added to, a little each frame). Puffs followed the gap pattern in twenty steps a second (now they swell
and sink over about a third of a second). And in the cloud sea, a new wake point appeared at full strength on top
of the hull every 0.6 seconds and the older ones changed size in steps (now the wake points slide along behind
the ship, each with a fixed strength and size). Over 15 seconds at 60 frames a second no puff changes size by more
than 4.5% of its full size in a frame or moves more than 0.04, and none ever changes shape.</li>
<li><b>The cafe's comet.</b> The airship's hull forces the sheet open under it, and nine fading points behind it
keep it open for a while, each wider and weaker than the last, so the hole is a comet: round at the hull, a tail
of churning puffs behind, healing back into smooth floor. The puffs in it part round the hull as in the cloud
sea. Anything else can stir the floor the same way (ten stirs at once).</li>
<li><b>The light.</b> From above there is only a dim sky. Moonlight lands only on facets that face the moon,
with a pearly shift of colour, and mounds, the airship and standing heaps throw hard shadows. From underneath
comes a bright light that wanders between gold, rose and aqua: it fills the valleys, leaks up round every hole,
warms the puffs from below, and through the holes you see the glowing lands themselves.</li>
<li><b>Sky and distance.</b> The sky is one full-screen pass drawn behind everything (nebulae, a river of stars,
the moon where the light comes from, a pale ringed giant on the horizon) and 1,500 stars in one draw. Three rings
of faceted cloud towers stand at different distances and fade into the horizon haze, so they slide past each
other as the view turns.</li>
</ul>
<p><b>Does it lower the load? Yes, mostly in pixel work.</b> Measured like the first table (1036 x 720, no graphics
chip, so no frame rates), at a moment with 241 puffs up; it runs between about 220 and 460 as the gaps drift.</p>
<table>
<tr><th>Puffs drawn as</th><th class="n">Floor to the horizon: triangles</th><th class="n">Overdraw *</th><th class="n">Cloud sea patch: triangles</th><th class="n">Overdraw *</th></tr>
<tr><td>Faceted</td><td class="n">64k</td><td class="n">1.3</td><td class="n">38k</td><td class="n">1.9</td></tr>
<tr><td>Plain balls</td><td class="n">91k</td><td class="n">1.3</td><td class="n">84k</td><td class="n">2.0</td></tr>
<tr><td>Lean shells</td><td class="n">155k</td><td class="n">2.2</td><td class="n">218k</td><td class="n">7.2</td></tr>
</table>
<p>* Counted with the solid things drawn first hiding what is behind them, for both scenes. The floor scene's
triangles are the sheet (21k), the far towers (21k), three standing heaps and the puffs; it draws 24 to 29 times
a frame. The sea patch is 30 by 22; the floor reaches about 170 in every direction, well over a hundred times the
area, and puffs come up within about 55 of the middle. Over the sea's own patch the floor shows 60 to 110 puffs
where the sea has 440 balls, so with lean shells that patch is roughly a fifth of the triangles and a quarter of
the pixel work. The sheet itself covers each pixel once.</p>
<p>What it costs instead: each of the sheet's 62,000 corners reads the noise about 18 times in the vertex shader,
and JavaScript asks which of about 1,800 puff places are open each frame (well under a millisecond here).</p>
<p>Frames a second on a 120 Hz iOS device (this page's Benchmark, cloud floor, 1048 x 720; 120 is the screen's
cap). A real scene is about load x1. In this scene the load widens everything by as far as the camera pulls back,
about 7 times the area at x16, so only x1 compares directly with the cloud sea's table above.</p>
<table>
<tr><th>Puffs drawn as</th><th class="n">x1</th><th class="n">x4</th><th class="n">x16</th></tr>
<tr><td>Faceted</td><td class="n">120</td><td class="n">120</td><td class="n">119</td></tr>
<tr><td>Plain balls</td><td class="n">120</td><td class="n">120</td><td class="n">116</td></tr>
<tr><td>Frayed</td><td class="n">120</td><td class="n">120</td><td class="n">109</td></tr>
<tr><td>Soft layer</td><td class="n">119</td><td class="n">120</td><td class="n">94</td></tr>
<tr><td><b>Lean shells</b></td><td class="n">120</td><td class="n">120</td><td class="n">85</td></tr>
<tr><td>Soft rim</td><td class="n">120</td><td class="n">120</td><td class="n">93</td></tr>
<tr><td>Soft layer + puffs</td><td class="n">120</td><td class="n">118</td><td class="n">74</td></tr>
<tr><td>Puff cards</td><td class="n">120</td><td class="n">104</td><td class="n">51</td></tr>
<tr><td>Shell fluff</td><td class="n">119</td><td class="n">63</td><td class="n">34</td></tr>
<tr><td>Ray-marched volume (its puffs do not move here)</td><td class="n">119</td><td class="n">120</td><td class="n">120</td></tr>
</table>
<p>In that run more gaps were open than in the table before it: lean shells were 232k triangles at x1, 574k at x4
and 1.2 million at x16. At x16 the cheapest looks dip a little below the screen's cap, which they did not on the
cloud sea; what part of the floor's own work that is (the sheet's corners, or asking about 12,000 puff places a
frame) has not been measured. Puff cards fall furthest because they are re-sorted every frame.</p>
<p>Limits: this sheet is fixed round the middle of the scene, fine underfoot and coarse at the rim; a game map
that travels would lay it as tiles fixed in the world. Far gaps (beyond the puffs) show only the glow. The puffs
of the ray-marched volume do not move in this scene. The floor does not yet take light from lanterns.</p>

<h3>Limits to know about</h3>
<ul>
<li>The softness is a blur of a few pixels, so very close up the outline shows fine dots. "Shimmer the dots" hides
them by changing the pattern every frame; a bigger blur softens more but smears small clouds.</li>
<li>Clouds hide solid things all or nothing, pixel by pixel. A toy deep inside a cloud is hidden, not veiled. Things
resting on the surface (faces) are kept visible by letting the cloud sit slightly further back than it is.</li>
<li>See-through toys (glass, glow halos) must be drawn after the cloud layer; the module's quad is ordered so
three.js does that by itself.</li>
<li>Lantern light pools from the diorama do not light the soft clouds yet.</li>
<li>Lean shells cover things resting on a cloud with a little fur (a face shows through fine tufts); shorten the
fluff on characters, or lift the face out by the fluff length. Their tufts are cut out, not blended, so very close
up they have hard edges, which suits the toy look more than the soft one.</li>
<li>Thin wisps made of small balls blur away at a small layer size; keep the layer at 75% or draw wisps with puff
cards.</li>
</ul>

<h3>Using it</h3>
<pre>import { CloudLayer, puffBall } from '../art/clouds.js';
const clouds = new CloudLayer();              // one for the scene
scene.add(clouds.quad);
const c = clouds.cloud(puffBall(1), { tint: 0xffd3e6, puffs: true });
scene.add(c);                                 // move, scale, parent it like any object
// each frame, before renderer.render(scene, camera):
clouds.update(seconds); clouds.render(renderer, scene, camera);</pre>
<p>Lean shells need no layer and no quad:</p>
<pre>import { ShellClouds, puffBall } from '../art/clouds.js';
const fuzz = new ShellClouds();               // { skins: 5, fluff: 0.3, tuft: 0.38, skinPx: 2 }
scene.add(fuzz.cloud(puffBall(1), { tint: 0xffd3e6 }));
// each frame: fuzz.update(seconds, pictureHeightInPixels);</pre>
<p>The cloud floor, its puffs (here with lean shells) and the sky:</p>
<pre>import { CloudFloor } from '../art/cloud-floor.js';
import { dreamSky } from '../art/dream-sky.js';
const floor = new CloudFloor();               // { radius: 170, cell: 1.4, gap: 0.45, amp: 2.2, swell: 0.45 ... }
scene.add(floor.mesh, floor.under, dreamSky());
const places = floor.sites(46, 46), list = [];
const puffs = fuzz.cloud(places.map(() => [0, -50, 0, 0]), { flat: true });
scene.add(puffs);
// each frame (SKY.uTime is the clock; SKY.uUnder.value.x is the light from below):
floor.stir(0, cafe.x, cafe.z, 4.4, 1);        // the floor opens here; older points behind it make the tail
puffs.setBlobs(floor.puffs(places, list));</pre>
<p>A cloud is a list of balls, as <code>[x, y, z, r]</code> or <code>{ x, y, z, r, tint, squash }</code>;
<code>c.setBlobs(list)</code> reshapes it. In the dream diorama they are already on the Clouds switch as
<b>Soft</b>, <b>Fluffy</b> (soft layer, with puff cards on the heaps) and <b>Fuzzy</b> (lean shells).</p>

<h3>What I read</h3>
<ul>
<li><a href="https://scanmountgoat.github.io/xenoblade-rendering-research/fur.html">Xenoblade fur research</a>: shell fur as instanced copies of the mesh, four skins on Switch.</li>
<li><a href="https://tympanus.net/codrops/2025/02/04/how-to-make-the-fluffiest-grass-with-three-js/">Codrops, the fluffiest grass with three.js</a>: alpha-cut cards, cut-out instead of blending, fake shading instead of real lights.</li>
<li><a href="https://javascriptweekly.com/link/131623/web">Creating fluffy trees with three.js</a>: quads pushed out in view space with alpha test, the "cards that lean on the whole shape's normals" idea behind puff cards.</li>
<li><a href="https://discourse.threejs.org/t/volumetric-clouds-game-ready/86598">three.js forum, game-ready volumetric clouds</a>: ray marching a baked 3D noise texture, 16 to 128 steps, pixel-bound even on desktop cards.</li>
<li><a href="https://research.nvidia.com/labs/rtr/publication/wyman2017hashed">Hashed alpha testing (Wyman, McGuire)</a>: dots instead of blending, so order never matters.</li>
</ul>`;
