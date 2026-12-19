// The cloud lab's write-up (shown by the Notes button in clouds.html). Numbers: headless Chromium, 1036 x 720,
// measured with window.__clouds.stats and __clouds.measureFill() (see docs/cloud-lab.md).
export const NOTES = `
<h2>Cloud lab: which fluffy cloud?</h2>
<p>Eight ways to draw the same clouds, on the same moonlit toy scene. Every cloud here is just a handful of balls
(a centre and a size each), so the placeholder ball clouds in the dream diorama can switch to any of these without
being remodelled. Tap a name at the top left to see one alone, <b>All</b> to see them side by side, <b>Cloud sea</b>
for the ground layer the airship ploughs through, and <b>Benchmark</b> to time them on this device.</p>

<h3>Recommendation</h3>
<p><b>Use the soft layer for every cloud, and add puff cards to the few clouds that matter most.</b></p>
<ul>
<li><b>Soft layer.</b> The balls are drawn with frayed, dotted outlines into a small picture of their own, which is
then blurred and laid over the scene. The blur turns the dots into real softness. It needs no sorting, it costs the
same whether there are ten clouds or a whole sea, and solid toys (eyes, cheeks, a nightcap, potions, the airship)
stay crisp in front of and inside the fluff, which is the plastic-against-cotton contrast the style wants.</li>
<li><b>Puff cards on top</b> (Layer + puffs) give a lumpier, more cotton-wool outline. Worth it on a patron seen up
close or a hero cloud; not worth it on the cloud sea, where they double the work for little change.</li>
<li><b>Fallback: Frayed.</b> The same balls drawn straight into the scene with no layer. Outlines are dotted
instead of soft, and it is the cheapest fluffy option, about the cost of plain balls. The module can switch to it
with one option if an old iPad struggles.</li>
</ul>
<p>Shell fluff looks lovely on one character but multiplies the triangles by the number of skins, so a cloud sea
of it is about 670,000 triangles. The ray-marched volume is the most cloud-like and the softest, but it is blurry at
the size it has to be drawn, cannot be reshaped cheaply every frame, and hides the ball shapes that make a toy cloud
read as a toy. Soft rim blends without sorting, so nearer and farther skins show through each other.</p>

<h3>What each one costs</h3>
<p>Patron scene at load x1 (72 balls) and the cloud sea (467 balls), picture 1036 x 720. Overdraw is how many cloud
pixels are drawn for each pixel of the screen before anything hides anything, so it is a worst case; it is what an
iPad's graphics chip mostly pays for. This page was built on a machine with no graphics chip, so there are no frame
rates here: press Benchmark on the iPad for those.</p>
<table>
<tr><th>Technique</th><th class="n">Draw calls</th><th class="n">Triangles</th><th class="n">Overdraw</th><th class="n">Sea triangles</th><th class="n">Sea overdraw</th><th>Sorting</th></tr>
<tr><td>Plain balls</td><td class="n">18</td><td class="n">13.7k</td><td class="n">0.5</td><td class="n">84k</td><td class="n">4.6</td><td>none</td></tr>
<tr><td>Frayed</td><td class="n">18</td><td class="n">13.7k</td><td class="n">0.7</td><td class="n">84k</td><td class="n">5.7</td><td>none</td></tr>
<tr><td>Soft rim</td><td class="n">23</td><td class="n">26.7k</td><td class="n">1.1</td><td class="n">169k</td><td class="n">9.1</td><td>needed, not done</td></tr>
<tr><td>Shell fluff (8 skins)</td><td class="n">18</td><td class="n">104k</td><td class="n">4.9</td><td class="n">673k</td><td class="n">16.5</td><td>none</td></tr>
<tr><td>Puff cards</td><td class="n">23</td><td class="n">14.5k</td><td class="n">1.2</td><td class="n">88k</td><td class="n">8.8</td><td>every frame</td></tr>
<tr><td><b>Soft layer</b></td><td class="n">19</td><td class="n">13.7k</td><td class="n">0.4 + 1</td><td class="n">84k</td><td class="n">3.2 + 1</td><td>none</td></tr>
<tr><td><b>Soft layer + puffs</b></td><td class="n">24</td><td class="n">14.5k</td><td class="n">0.8 + 1</td><td class="n">88k</td><td class="n">6.0 + 1</td><td>none</td></tr>
<tr><td>Ray-marched volume</td><td class="n">19</td><td class="n">0.8k</td><td class="n">0.1 + 1</td><td class="n">0.6k</td><td class="n">0.3 + 1</td><td>per cloud</td></tr>
</table>
<p>"+ 1" is the one full-screen pass that blurs the layer over the picture (14 texture reads a pixel). The layer
itself is drawn at 75% size, the volume at 33%; each volume pixel is 16 steps of three texture reads. Draw calls
include the scene's toys and sky; each cloud object is one call (two with a core or puff cards) however many balls
it has.</p>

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

<h3>Limits to know about</h3>
<ul>
<li>The softness is a blur of a few pixels, so very close up the outline shows fine dots. "Shimmer the dots" hides
them by changing the pattern every frame; a bigger blur softens more but smears small clouds.</li>
<li>Clouds hide solid things all or nothing, pixel by pixel. A toy deep inside a cloud is hidden, not veiled. Things
resting on the surface (faces) are kept visible by letting the cloud sit slightly further back than it is.</li>
<li>See-through toys (glass, glow halos) must be drawn after the cloud layer; the module's quad is ordered so
three.js does that by itself.</li>
<li>Lantern light pools from the diorama do not light the soft clouds yet.</li>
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
<p>A cloud is a list of balls, as <code>[x, y, z, r]</code> or <code>{ x, y, z, r, tint, squash }</code>;
<code>c.setBlobs(list)</code> reshapes it. In the dream diorama it is already on the Clouds switch as
<b>Soft</b> and <b>Fluffy</b>.</p>

<h3>What I read</h3>
<ul>
<li><a href="https://scanmountgoat.github.io/xenoblade-rendering-research/fur.html">Xenoblade fur research</a>: shell fur as instanced copies of the mesh, four skins on Switch.</li>
<li><a href="https://tympanus.net/codrops/2025/02/04/how-to-make-the-fluffiest-grass-with-three-js/">Codrops, the fluffiest grass with three.js</a>: alpha-cut cards, cut-out instead of blending, fake shading instead of real lights.</li>
<li><a href="https://javascriptweekly.com/link/131623/web">Creating fluffy trees with three.js</a>: quads pushed out in view space with alpha test, the "cards that lean on the whole shape's normals" idea behind puff cards.</li>
<li><a href="https://discourse.threejs.org/t/volumetric-clouds-game-ready/86598">three.js forum, game-ready volumetric clouds</a>: ray marching a baked 3D noise texture, 16 to 128 steps, pixel-bound even on desktop cards.</li>
<li><a href="https://research.nvidia.com/labs/rtr/publication/wyman2017hashed">Hashed alpha testing (Wyman, McGuire)</a>: dots instead of blending, so order never matters.</li>
</ul>`;
