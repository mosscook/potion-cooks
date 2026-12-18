// The Beast's rolling orb (sim/orb.js), in the client. The orb itself is drawn by the Beast's art (art/beast.js): the
// Beast curls up and tumbles inside a see-through shell of white brew, so the shell never lags behind the Beast. Here:
// a white flash on every spirit it rolls through, and a burst where it stops.
const WHITE = 0xeaf6ff;

export const client = {
  id: 'orb',
  view({ pop }) {
    return {
      sync() {},
      onEvent(e) {
        if (e.type === 'orbHit') { pop(WHITE, e.x, e.y, e.z, 1.4, 0.95); return true; }
        if (e.type === 'orbEnd') { pop(WHITE, e.x, e.y, e.z, 2.6, 0.9); return true; }
        return e.type === 'orb';
      },
    };
  },
};
