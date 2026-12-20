// iPad performance budget. The game targets 60 fps on an iPad in landscape (16.7 ms a frame).
// We cannot time an iPad GPU in CI, so the budget is split into things a test can check anywhere:
//
// - sim: CPU time per tick in Node (the same code a server will run), and the size of the state sent per update
// - render: draw calls, triangles and line segments per frame, counted by three.js in headless Chromium at an
//   iPad-sized viewport. These do not depend on the GPU, and they are what an iPad pays for most.
//
// Numbers are a ratchet: set a little above what the game uses today (2026-12-15 baseline in comments), so a
// change that adds a lot of cost fails, and lowered whenever an optimisation lands. To check on a real iPad,
// open the prototype with ?perf at the end of its URL: a small readout shows fps, frame time and draw calls.
export const PERF_BUDGET = {
  sim: {
    msPerTick: 0.5,          // baseline about 0.04 ms (36 spirits) on a dev container
    crowdSpirits: 300,       // a big horde, for later milestones
    msPerTickCrowd: 4,       // baseline about 0.5 ms
    stateBytes: 22 * 1024,   // JSON size of the whole state after a minute with every bot; main was at 16.3 KB of 16 (2026-12-16), most of it
                             // the spirits alive at that moment, which shifts with any gameplay change. Raised from 20 KB 2026-12-19: the
                             // longer route (Fernwood) adds a fifth bramble's shadows and 30 more map rows; main read 18.6 KB, the branch 20.6 KB
  },
  render: {
    viewport: { width: 1180, height: 820 },   // iPad Air landscape, CSS pixels
    drawCalls: 400,          // the iPad goal. Rocks batched by stretch of route (2026-12-19): 225 to 320 by view (before: 330 to 495, the rocks one draw each;
                             // paper models before that: 220 to 430; the paper look before them: 300 to 540; the wire look: 730 to 1030)
    triangles: 90000,        // was 86000, raised 2026-12-17: the same commit measures 79k to 85k from run to run (what is on screen when the test looks
                             // shifts with the runner's speed), CI's map view read 84.9k on main and 87.6k on the next branch, which added no
                             // triangles to it. Paper models: 70k to 81k. Solid models and paper strips are triangles where the wire look drew lines:
                             // about 27k grass, 17k clay props and plants, 12k strips (2 per old line segment), 6k spirits and patrons
    trianglesTwoViews: 126000,   // the Counter view, whose map inset draws the forest a second time (112k; was 120000, raised 2026-12-18:
                                 // main read 121.7k on CI after PR 98's UFO and glider, with the same run-to-run swing as above)
    lines: 4000,             // paper models: about 600 (line rigs are paper strips now; the paper look before them drew 9k to 15k, the wire look 43k to 69k)
    renderHeight: 480,       // the paper look renders the 3D view at most 480 px tall (the wire look: 560)
  },
};
