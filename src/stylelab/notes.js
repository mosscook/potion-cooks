// The write-up shown behind the style lab's Notes button.
export const NOTES = `
<h2>Style lab notes</h2>
<p>Three ways the game could look, tried on one small sample: the adult beetle cafe, the player spirit, the Beast, a Servor golem, the four potions, four patrons, five forage plants and a patch of floor. The models were rebuilt as solid shapes for this, from one set of builders that come out round, faceted or sleek depending on the style. The game itself is untouched.</p>

<h3>The three directions</h3>
<table>
<tr><th>Style</th><th>What it is</th><th>Drawn per frame here</th></tr>
<tr><td><b>Toybox</b></td><td>The cute, painterly one. Round chunky shapes, soft two-band shading with a wandering brush edge, cool moonlit shadows, warm light pooling round anything that glows, a painted floor, tilt-shift.</td><td>15 draw calls, 34,000 triangles</td></tr>
<tr><td><b>Papercut</b></td><td>A storybook cut from coloured paper. Faceted shapes, flat inks, one hard shadow tone, lantern light as flat discs, movement on twos and edges that boil a little. Ink outlines and printed hatching are switches, off to start.</td><td>14 draw calls, 21,000 triangles (24 and 42,000 with the ink outline on)</td></tr>
<tr><td><b>Night glass</b></td><td>Today's black-and-neon look grown solid. Dark glassy bodies, a bright contour in each thing's own colour, glow from inside, a floor grid that only shows where light falls, chunky pixels.</td><td>24 draw calls, 49,000 triangles, on a 500-line picture</td></tr>
</table>
<p>For scale: the game's performance budget puts a frame at about 1,000 draw calls today, with a goal of under 400. The game's forest is far bigger than this sample, so that is not a like-for-like comparison. The point is the method: every style here draws a whole character, the whole cafe, or all the scenery in one call each, because colour lives in the vertices and nothing needs a texture or a light.</p>
<p>These counts are exact. Frame rate is not measured yet: this page was built and checked on a machine with no graphics chip, so the number that matters is the "Frames a second" line in the panel when the page is open on the iPad.</p>

<h3>Effects that suit this game and cost little</h3>
<table>
<tr><th>Effect</th><th>What it gives</th><th>Cost</th></tr>
<tr><td>Small picture, scaled up</td><td>Draw 500 to 900 lines and let the last pass enlarge it. The game does this already; it is the biggest lever on an iPad's screen.</td><td>Saves more than everything else here spends</td></tr>
<tr><td>Light pools</td><td>Spirits, potions, the window and the Glow sac light whatever is near them. Night scenes get warm islands of light, and the eye is drawn to what matters.</td><td>A loop of 8 in the surface shader. No real lights</td></tr>
<tr><td>Painted gradients in the vertices</td><td>Every shape runs from a deeper colour at its foot to a lighter one at its top: soft shading with no lighting work at all.</td><td>Free</td></tr>
<tr><td>Rim light</td><td>A moon-blue (or neon) edge that lifts characters off a dark floor.</td><td>A few instructions per pixel</td></tr>
<tr><td>Blob shadows</td><td>One soft disc under each thing grounds it. All discs share one draw call.</td><td>1 draw call, no shadow maps</td></tr>
<tr><td>Halo sprites</td><td>A soft glow sprite over each light stands in for bloom.</td><td>1 draw call, no extra passes</td></tr>
<tr><td>Wind and flame flicker in the vertex shader</td><td>Grass, plants, steam and every flame move without the CPU touching them.</td><td>Free on the CPU</td></tr>
<tr><td>Outline shell</td><td>Each model drawn again, slightly swollen, in ink or in its own neon. A clean contour at any distance, and it replaces line geometry.</td><td>Doubles the draw calls of what it outlines</td></tr>
<tr><td>Tilt-shift</td><td>The miniature look the game already has.</td><td>8 samples in the final pass</td></tr>
<tr><td>Rolling world</td><td>The floor curls away from the camera as in Animal Crossing, so the horizon shows more of the forest and hides where it ends.</td><td>One line in the vertex shader</td></tr>
<tr><td>Floor drawn in the shader</td><td>Painted dabs (Toybox) or a grid that wakes in lamplight (Night glass), with no extra geometry.</td><td>A few instructions per pixel</td></tr>
<tr><td>On twos, edge boil, paper grain</td><td>Stop-motion charm for the Papercut look.</td><td>Free, or one lookup in the final pass</td></tr>
</table>
<p>Each of these is a switch in the Effects panel, so its worth can be judged by turning it off.</p>

<h3>What to leave out on an iPad</h3>
<ul>
<li>Real-time shadow maps and many real lights: the usual reason a three.js scene drops frames on a tablet.</li>
<li>A true bloom chain, depth of field from the depth buffer, ambient occlusion passes: each is several full-screen passes for something a sprite or a painted gradient fakes well at this scale.</li>
<li>See-through glass and water that need sorting: the potions and the Glow sac here are solid, with the liquid as a second colour and a glow.</li>
<li>Lots of small separate meshes: the saving comes from baking a model into one piece.</li>
</ul>

<h3>What was kept from the game's rules</h3>
<ul>
<li>No eyes anywhere. A spirit's white orb is its mind eye, set in a dark hollow in the flame.</li>
<li>Flame heads are one mass. Legs are thin sticks with no feet.</li>
<li>The cafe is a dung beetle: shovel head, pronotum, grooved wing cases, spindly low legs, Glow sac behind, launcher with a separate swivel base.</li>
<li>The Beast is the spirit riding as the head of a cream frame with Z-shaped legs and one long happy tail. In Toybox the frame is chunky; in Night glass it is close to the line drawing it is now.</li>
<li>Golems are stone slabs with a glowing job rune and line limbs. Potions keep their four squat shapes. Patrons are coloured by their favourite drink.</li>
</ul>

<h3>Where I would go</h3>
<p><b>Toybox</b> is the closest to the Animal Crossing and Link's Awakening feel and the friendliest for a family game, and it is also the cheapest of the three to draw. <b>Night glass</b> is the smallest step from what exists: the ink spirits, the palette and the pixel look carry over, and only the scenery and suits need rebuilding as solids. <b>Papercut</b> is the most unusual, but faceted shapes are the hardest to keep cute when a spirit is thirty pixels tall.</p>
<p>They also mix. Toybox shapes under Night glass lighting would give a dark, glowing forest with round friendly characters.</p>
`;
