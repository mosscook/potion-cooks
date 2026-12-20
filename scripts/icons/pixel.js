// Pixel versions of the logo emblem for the icons (favicons and the Home Screen / app icons, style B).
// The shapes are the emblem's own (src/art/logo.js): the game's White potion bottle (BOTTLE_LOOK.white in
// src/art/assets.js, squat, at the logo's scale) with its cork-coloured lip, the paper cap knocked off to the upper
// left and the spirit's flame popping out of the neck with its dark mind-eye spot. The logo's wooden spoon is left out
// (spoon: true draws it): at icon sizes its bowl only muddled the flame.
// They are sampled at pixel centres with no smoothing, so every pixel is a solid colour like the game's unantialiased
// look, and drawn as paper: flat colours, no outlines, each part's left side in its one shadow tone.
// 16 px is placed by hand: sampled, the eye and the neck turn to mush.
export const PAL = { bg: '#060708', milk: '#f2efe6', milkSh: '#a9aacd', cork: '#d9c9a6', corkSh: '#9c8f7a',
  mint: '#9ff5e6', mintSh: '#4f9fc4', eye: '#1d1426', wood: '#d9a86a', woodSh: '#8a5f34' };
// the White bottle's profile [radius, y] from the base up, times its squat [1.15, 0.84] and the logo's scale (3)
const SQ = [1.15 * 3, 0.84 * 3];
export const BOTTLE = [[0, 0], [0.17, 0], [0.18, 0.06], [0.17, 0.3], [0.11, 0.4], [0.085, 0.47], [0.09, 0.5]].map(([r, y]) => [r * SQ[0], y * SQ[1]]);
const NECK_Y = BOTTLE[BOTTLE.length - 1][1], NECK_R = BOTTLE[BOTTLE.length - 1][0];
const FLAME = [[0, -0.05], [0.24, 0.04], [0.36, 0.22], [0.36, 0.42], [0.26, 0.6], [0.13, 0.76], [0, 0.94]];
const SK = 1.08, FLAME_Y = NECK_Y - 0.12;
const curl = y => Math.max(0, y - 0.3) ** 2 * 0.9;
// what the icon frames: the cap on the left, the bottle's right side, the bottle's foot to the flame's tip
const BOX = [-1.02, 0.72, -0.04, FLAME_Y + 0.94 * SK + 0.04];

// hand-placed 16 px icon: . background, w milk, W milk shade, c cork, C cork shade, m mint, M mint shade, e eye
const HAND = `
................
..........mm....
....cc...mmm....
..cccC..Mmmmm...
.cCC....Mmemm...
........Mmemm...
........MMmmm...
........CCccc...
........WWwww...
.......WWwwwww..
......WWwwwwwww.
......WWwwwwwww.
......WWwwwwwww.
......WWwwwwwww.
......WWwwwwwww.
................`;
const HAND_PAL = { '.': 'bg', w: 'milk', W: 'milkSh', c: 'cork', C: 'corkSh', m: 'mint', M: 'mintSh', e: 'eye' };

function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [x1, y1] = poly[i], [x2, y2] = poly[j];
    if ((y1 > y) !== (y2 > y) && x < x1 + (y - y1) * (x2 - x1) / (y2 - y1)) c = !c;
  }
  return c;
}
// a lathe profile [[r, y]] as a closed 2D outline; f(r, y) -> [x, y]
const outline = (prof, f) => [...prof.map(([r, y]) => f(r, y)), ...prof.slice().reverse().map(([r, y]) => f(-r, y))];
const profR = (prof, y) => { for (let i = 1; i < prof.length; i++) { const [r0, y0] = prof[i - 1], [r1, y1] = prof[i]; if (y <= y1 && y1 > y0) return r0 + (r1 - r0) * (y - y0) / (y1 - y0); } return prof[prof.length - 1][0]; };

// grid[N][N] of palette keys: the emblem at N x N pixels. pad: the margin round it, as a share of N (16 px with no pad
// is the hand-placed grid)
export function pixelIcon(N, { pad, spoon = false } = {}) {
  if (N === 16 && !pad) return HAND.trim().split('\n').map(row => [...row].map(c => HAND_PAL[c]));
  const [x0, x1, y0, y1] = BOX;
  const p = pad ?? (N >= 48 ? 0.1 : 0.05), s = Math.max(x1 - x0, y1 - y0), sc = N * (1 - 2 * p) / s, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const at = (i, j) => [(i + 0.5 - N / 2) / sc + cx, (N / 2 - j - 0.5) / sc + cy];
  const grid = Array.from({ length: N }, () => Array(N).fill('bg'));
  // paint every pixel inside `test(x, y)`: lit colour, or the shade colour where shade(x, y)
  const paint = (test, lit, sh, shade = () => false) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, y] = at(i, j); if (test(x, y)) grid[j][i] = shade(x, y) ? sh : lit; } };
  const poly = P => (x, y) => inside(P, x, y);
  if (spoon) {
    // the wooden spoon crossed behind the bottle, turned like the logo's (pivot (0.05, 0.75), -0.62 rad)
    const a = -0.62, ca = Math.cos(a), sa = Math.sin(a), rot = ([x, y]) => [0.05 + x * ca - y * sa, 0.75 + x * sa + y * ca];
    const hw = Math.max(0.05, 0.6 / sc);
    paint(poly([[-hw, -1], [hw, -1], [hw, 0.72], [-hw, 0.72]].map(rot)), 'wood', 'woodSh');
    const bowl = Array.from({ length: 12 }, (_, k) => rot([0.21 * Math.cos(k * Math.PI / 6), 0.94 + 0.3 * Math.sin(k * Math.PI / 6)]));
    paint(poly(bowl), 'wood', 'woodSh', (x, y) => y < 1.45);
  }
  // the spirit: the flame popping out of the neck, its underside and left in shade, the mind eye a dark spot on its front
  const flame = outline(FLAME, (r, y) => [(r + curl(y)) * SK, y * SK + FLAME_Y]);
  paint(poly(flame), 'mint', 'mintSh', (x, y) => { const ly2 = (y - FLAME_Y) / SK; return ly2 < 0.12 || x < (curl(ly2) - 0.42 * profR(FLAME, ly2)) * SK; });
  const ex = 0.06 * SK, ey = 0.3 * SK + FLAME_Y, erx = Math.max(0.085, 0.75 / sc), ery = Math.max(0.11, 0.95 / sc);
  paint((x, y) => ((x - ex) / erx) ** 2 + ((y - ey) / ery) ** 2 <= 1, 'eye', 'eye');
  // the White bottle, its left side in shade, and the cork-coloured lip round the open neck
  paint(poly(outline(BOTTLE, (r, y) => [r, y])), 'milk', 'milkSh', (x, y) => x < -0.42 * profR(BOTTLE, y));
  const lr = NECK_R * 1.18, ly = NECK_Y - 0.04;
  paint((x, y) => Math.abs(x) <= lr && y >= ly - 0.08 && y <= ly + 0.08, 'cork', 'corkSh', x => x < -0.45 * lr);
  // the cap, knocked off: a tilted flat disc up on the left, its lower edge in shade
  const ccx = -0.62, ccy = NECK_Y + 0.5, ca2 = Math.cos(0.5), sa2 = Math.sin(0.5), cr = NECK_R * 1.35;
  paint((x, y) => { const u = (x - ccx) * ca2 + (y - ccy) * sa2, v = -(x - ccx) * sa2 + (y - ccy) * ca2; return (u / cr) ** 2 + (v / (cr * 0.42)) ** 2 <= 1; },
    'cork', 'corkSh', (x, y) => -(x - ccx) * sa2 + (y - ccy) * ca2 < -cr * 0.12);
  return grid;
}

// draw a grid onto a 2D canvas context at `scale` pixels per cell; corner: round the corners off in steps (favicons)
export function drawGrid(ctx, grid, scale = 1, corner = 0) {
  const N = grid.length;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    if (corner) {
      const ci = i < corner ? corner - i - 0.5 : i >= N - corner ? i - (N - corner) + 0.5 : 0;
      const cj = j < corner ? corner - j - 0.5 : j >= N - corner ? j - (N - corner) + 0.5 : 0;
      if (ci && cj && ci * ci + cj * cj > corner * corner) continue;
    }
    ctx.fillStyle = PAL[grid[j][i]]; ctx.fillRect(i * scale, j * scale, scale, scale);
  }
}
