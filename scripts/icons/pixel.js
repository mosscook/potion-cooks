// Pixel versions of the logo emblem for the small icon sizes (favicons, and the flat B/C home-screen styles).
// The outlines are the emblem's own profiles from src/art/logo.js (flask lathe, flame lathe with its curling tip),
// sampled at pixel centres with no smoothing, so every pixel is a solid colour like the game's unantialiased lines.
// 16 px is placed by hand: sampled, the orb and the drink turn to mush.
export const PAL = { bg: '#060708', mint: '#9ff5e6', ember: '#ff8a3d', surface: '#ffd6aa', white: '#ffffff', ink: '#040e0d',
  glass: '#0e2020', wood: '#d9a86a', woodFill: '#46301a' };
const FLASK = [[0, 0], [0.3, 0.03], [0.52, 0.2], [0.6, 0.45], [0.52, 0.72], [0.26, 0.9], [0.17, 0.98], [0.17, 1.3], [0.23, 1.36]];
const FILL_Y = 0.56;
const FLAME = [[0, -0.05], [0.24, 0.04], [0.36, 0.22], [0.36, 0.42], [0.26, 0.6], [0.13, 0.76], [0, 0.94]];
const SK = 1.25, FLAME_Y = 1.2;
const curl = y => Math.max(0, y - 0.3) ** 2 * 0.9;

// hand-placed 16 px icons: . background, m mint, k spirit ink, w the orb, g glass, l drink surface, e drink
const HAND = {
  emblem: `
................
..........m.....
.........mm.....
........mkm.....
......mmkkm.....
.....mkkkkkm....
.....mkwwkkm....
.....mkwwkkm....
......mkkkm.....
.......mgm......
.....mmgggmm....
....mlllllllm...
...meeeeeeeeem..
...meeeeeeeeem..
....mmmmmmmmm...
................`,
  eye: `
................
................
...........m....
..........mm....
.........mkm....
.......mmkkm....
......mkkkkm....
.....mkkkkkkm...
....mkkwwkkkm...
....mkkwwkkkm...
....mkkkkkkkm...
....mkkkkkkm....
.....mkkkkkm....
......mmmmm.....
................
................`,
};
const HAND_PAL = { '.': 'bg', m: 'mint', k: 'ink', w: 'white', g: 'glass', l: 'surface', e: 'ember' };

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

// grid[N][N] of palette keys. kind: 'emblem' (flask, spirit, spoon) or 'eye' (the spirit alone)
export function pixelIcon(N, { kind = 'emblem', pad, spoon = N >= 32 } = {}) {
  if (N === 16) return HAND[kind].trim().split('\n').map(row => [...row].map(c => HAND_PAL[c]));
  const eye = kind === 'eye';
  const flame = outline(FLAME, (r, y) => [(r + curl(y)) * SK, y * SK + FLAME_Y]);
  const flask = outline(FLASK, (r, y) => [r, y]);
  const lp = []; for (const [r, y] of FLASK) { if (y >= FILL_Y) break; lp.push([r * 0.82, y + 0.02]); }
  lp.push([0.6 * 0.92 * 0.82, FILL_Y]);
  const liquid = outline(lp, (r, y) => [r, y]);
  const [x0, x1, y0, y1] = eye ? [-0.5, 0.85, 1.1, FLAME_Y + 0.94 * SK + 0.05] : [-0.75, 0.85, -0.08, FLAME_Y + 0.94 * SK + 0.04];
  const p = pad ?? (N >= 48 ? 0.12 : 0.07), s = Math.max(x1 - x0, y1 - y0), sc = N * (1 - 2 * p) / s, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const at = (i, j) => [(i + 0.5 - N / 2) / sc + cx, (N / 2 - j - 0.5) / sc + cy];
  const grid = Array.from({ length: N }, () => Array(N).fill('bg'));
  const mask = poly => Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => inside(poly, ...at(i, j))));
  const edge = (m, i, j) => m[j][i] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !m[j + b]?.[i + a]);
  const paint = (m, line, fill) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (m[j][i]) grid[j][i] = edge(m, i, j) ? line : fill; };
  if (spoon && !eye) {
    // the wooden spoon crossed behind the flask: handle and bowl, turned like the logo's
    const a = -0.62, ca = Math.cos(a), sa = Math.sin(a), rot = ([x, y]) => [0.35 + x * ca - y * sa, 0.85 + x * sa + y * ca];
    const hw = Math.max(0.06, 1.2 / sc);
    paint(mask([[-hw, -0.45], [hw, -0.45], [hw, 0.75], [-hw, 0.75]].map(rot)), 'wood', 'woodFill');
    paint(mask(Array.from({ length: 8 }, (_, k) => rot([0.2 * Math.cos(k * Math.PI / 4), 1 + 0.29 * Math.sin(k * Math.PI / 4)]))), 'wood', 'woodFill');
  }
  if (!eye) {
    const mf = mask(flask), ml = mask(liquid);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { if (mf[j][i]) grid[j][i] = 'glass'; if (ml[j][i]) grid[j][i] = 'ember'; }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (ml[j][i]) { grid[j][i] = 'surface'; break; }   // the bright drink surface
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (edge(mf, i, j)) grid[j][i] = 'mint';
  }
  paint(mask(flame), 'mint', 'ink');
  // the orb, the spirit's mind eye: never smaller than a pixel or two
  const ox = 0.02 * SK + 0.06, oy = 0.34 * SK + FLAME_Y, orr = Math.max(0.12, 1 / sc);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const [x, y] = at(i, j); if ((x - ox) ** 2 + (y - oy) ** 2 <= orr * orr) grid[j][i] = 'white'; }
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
