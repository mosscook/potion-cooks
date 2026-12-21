// The Bar (Moss, 2026-12-20: "a lot going on" at the Counter and the Brew nook; "commence with prototype"; then the
// unified design's PR 1, "Simpler Bar"). One station at the window where you brew to order, right in front of the line:
// the patron at the front steps up and its order starts by itself, you brew its drink with that drink's mini game, read
// the patron to pick one garnish from the pantry (its trait fixes the mood, its nature, warm or cool, how the patron
// wants it served), then slide the bottle down the bar to it. Rules in sim/bar.js; the view in game/bar-ui.js and
// game/features/bar.js. Everything here is a first guess for playtesting.
//
//   cost            Glow one bottle brewed to order costs (a batch for the rack costs balance.brew.cost)
//   patience        a patron whose order starts has at least this many seconds of patience left; its patience then
//                   pauses while its drink brews (it watches you make it)
//   next            seconds after a bottle goes before the next patron in line steps up and its order starts
//   tip             base: what every bottle brewed to order tips (no stars too: there is no failed drink; about a rack
//                   drink); star: extra for each star, so three stars tip about twice a quick rack drink (balance.tips)
//   quality         brew game hits (of 3) that make it well brewed: a star
//   delight         at three stars: growth and pebbles on top, and the patron stays on a stool (sim/linger.js)
//   wrongPatience   patience a patron loses when the bottle goes to somebody else or falls off the end
//   slide           the bottle sliding down the bar: start (where it sets off, along the bar from the window's
//                   middle, + toward the bow; the brewer's end), half (the bar's half length: past it the bottle falls
//                   off the end and smashes), friction (slowing in units/s²), max (the hardest flick, units/s),
//                   reach (how close to a patron, along the bar, the bottle has to stop for it to take it)
//   moods           what a patron's mood can be, and the garnish traits (content/ingredients.js trait) that fix it.
//                   Each mood shows as a tell the brewer learns to read (game/features/bar.js draws them):
//                     sleepy   drowsy rings drift up off it: wake it up with something bright, fizzy or spicy
//                     jittery  quick sparks crackle round it: settle it with something calm or sleepy
//                     gloomy   a little rain cloud hangs over it: cheer it up with something warm or thick
//                     peckish  crumbs fall round its feet: fill it up with something hearty, crunchy or fresh
//   fancy           garnish traits so rare that any mood loves them (Thornrose from the Beast-only peaks, Starmoth
//                   dust from served regulars)
//   local           a patron's mood comes from what grows round where it first wanted a drink (the plants within
//                   this radius): the locals crave what grows near them, so the forager knows what to pick
//   temp            how it wants its drink, from where it was: by the creek (creekBand above `creek`) it's chilly and
//                   wants a warm garnish (frosty breath); on the sand (sandW above `sand`) it's toasty and wants a cool
//                   one (heat shimmer); anywhere else it doesn't mind, and the nature star is free
//   streak          bottles brewed to order and taken by the patron who ordered them, by a person, one after another
//                   (moved here from the Counter): window (seconds the streak waits for the next one), tipPer (extra
//                   tip per step), max (steps that count). A patron going impatient or drifting off, a bottle to the
//                   wrong patron or off the end, or a long quiet ends it
//   line            where the line stands (sim/line.js; Moss 2026-12-20: patrons at different spots so each throw
//                   differs, clear who's up, a snaking line while the cafe walks): out (how far from the cafe's middle
//                   the bar's patrons stand), spots (the range along the bar the patron who's up steps up to, from
//                   its id), deck (how far along from it the next one waits at the bar), back/rowGap/row/jitter (the
//                   rows the rest stand in, out of the bottle's way), near (only patrons nearer the cafe than this
//                   take a bottle), snake (while the cafe walks faster than `moving`: the first keeps `lead` along
//                   beside it, each next one follows the one ahead at `gap`)
//   round           a group's round (the unified design's PR 4, "Groups and waves"): the patron who steps up belongs to a
//                   group (content/balance.js crowds.group: one kind, one drink, one mood), so one brew and one garnish
//                   fill a bottle for each of the group in line, slid down the bar as a tray. bottles: the most one brew
//                   pours (the beetle's cauldron; the larva's is content/evolutions.js STAGES cauldron), extra (Glow each
//                   bottle past the first costs), tip (per bottle: base, and star for each star; a round is a quicker
//                   serve, so a bottle tips less than one brewed to order), kinds (patrons that need several drinks and
//                   take a whole round themselves: one round fills all of an Inchling's segments)
//   rackPour        during a swarm wave the Bar keeps the rack full (the design: "the Bar pours rack refills with one tap
//                   each"): a drink tapped at the Bar pours a batch for the rack at once, no brew game, as if brewed with
//                   `hits` (balance.brew.yields), at most one every `every` seconds (an order not yet begun steps back
//                   for it). The Servor hands rack drinks out at the window beside a person at the Bar while a wave is on
//   brewor          the Brewor at the Bar (Moss 2026-12-20: "the Brewor bot should do everything, including brewing to
//                   order, so it can be used for testing and development, with some margin of error and failure built
//                   in"). With nobody at the Bar and the cafe open it serves the line to order: think (seconds before
//                   it takes the next order), brew (seconds a brew takes it), miss (chance each of the brew's 3
//                   actions misses), wrongJar (chance it picks a jar that doesn't fix the mood), slip (chance a slide
//                   is off by up to `err` units along the bar), reserve (Glow it keeps back: below cost + reserve it
//                   leaves the line to the Servor)
export const BAR = {
  cost: 2, patience: 12, next: 0.8,
  tip: { base: 12, star: 7 },
  quality: 2,
  delight: { growth: 2, pebbles: 1 },
  wrongPatience: 4,
  slide: { start: -2.4, half: 4.6, friction: 6, max: 14, reach: 0.85 },
  line: { out: 3.05, spots: [-0.5, 2.9], deck: { along: 1.3, out: 4.6 }, back: 5.8, rowGap: 1.4, row: [0.6, -1.0, 2.2, -2.6, 3.8], jitter: 0.5, near: 4.2,
    snake: { moving: 0.5, gap: 1.5, lead: -2.5 } },
  moods: [
    { id: 'sleepy', traits: ['bright', 'fizz', 'spicy'] },
    { id: 'jittery', traits: ['calm', 'sleepy'] },
    { id: 'gloomy', traits: ['warm', 'thick'] },
    { id: 'peckish', traits: ['hearty', 'crunchy', 'fresh'] },
  ],
  fancy: ['sharp', 'glimmer'],
  local: 24,
  temp: { creek: 0.15, sand: 0.3 },
  streak: { window: 22, tipPer: 1, max: 8 },
  round: { bottles: 5, extra: 1, tip: { base: 8, star: 4 }, kinds: ['inchling'] },
  rackPour: { hits: 2, every: 0.6 },
  brewor: { think: 1.2, brew: 4.5, miss: 0.25, wrongJar: 0.2, slip: 0.2, err: 0.9, reserve: 10 },
  // bosses (Moss 2026-12-20): a boss's special (Thornback's head, the Lantern Matriarch) is brewed at the Bar from its
  // rumour's ticket, garnished with the garnish it wants, and goes to the launcher instead of down the bar: specialAmmo is its
  // load there (after the white brew's 3), specials how many can wait in the launcher at once
  specialAmmo: 4, specials: 3,
};
