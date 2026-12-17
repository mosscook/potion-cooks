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
    stateBytes: 20 * 1024,   // JSON size of the whole state after a minute with every bot; main was at 16.3 KB of 16 (2026-12-16), most of it
                             // the spirits alive at that moment, which shifts with any gameplay change
  },
  render: {
    viewport: { width: 1180, height: 820 },   // iPad Air landscape, CSS pixels
    drawCalls: 700,          // paper look: 300 to 540 depending on the view (the wire look drew 730 to 1030). iPad goal: under 400
    triangles: 72000,        // paper look: about 43k (grass blades and floor are solid now); 64k in the Counter view, whose map inset draws the forest twice
    lines: 25000,            // paper look: 9k to 15k segments (the wire look drew 43k to 69k)
    renderHeight: 480,       // the paper look renders the 3D view at most 480 px tall (the wire look: 560)
  },
};
