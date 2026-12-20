// The Bar (Moss, 2026-12-20: "a lot going on" at the Counter and the Brew nook; "commence with prototype"). One
// station at the window where you brew to order, right in front of the line: a patron steps up, you brew its drink
// with that drink's mini game, read the patron to dress it (a garnish from the pantry and how it's served, hot or
// iced), then slide the bottle down the bar to it. Rules in sim/bar.js; the view in game/bar-ui.js and
// game/features/bar.js. Everything here is a first guess for playtesting.
//
//   cost            Glow one bottle brewed to order costs (a batch for the rack costs balance.brew.cost)
//   patience        seconds a patron's patience goes up when you take its order (it watches you make it)
//   tip             base: what a drink brewed to order tips at least; star: extra for each star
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
//   temp            how it likes its drink, from where it was: by the creek (creekBand above `creek`) it's chilly and
//                   wants it hot (frosty breath); on the sand (sandW above `sand`) it's toasty and wants it iced (heat
//                   shimmer); anywhere else either, half and half
export const BAR = {
  cost: 2, patience: 12,
  tip: { base: 3, star: 3 },
  quality: 2,
  delight: { growth: 2, pebbles: 1 },
  wrongPatience: 4,
  slide: { start: -4.2, half: 5.0, friction: 6, max: 14, reach: 0.85 },
  moods: [
    { id: 'sleepy', traits: ['bright', 'fizz', 'spicy'] },
    { id: 'jittery', traits: ['calm', 'sleepy'] },
    { id: 'gloomy', traits: ['warm', 'thick'] },
    { id: 'peckish', traits: ['hearty', 'crunchy', 'fresh'] },
  ],
  fancy: ['sharp', 'glimmer'],
  local: 24,
  temp: { creek: 0.15, sand: 0.3 },
  // bosses (Moss 2026-12-20): a boss's special (Thornback's head, the Lantern Matriarch) is brewed at the Bar from its
  // rumour's ticket, garnished with its topping, and goes to the launcher instead of down the bar: specialAmmo is its
  // load there (after the white brew's 3), specials how many can wait in the launcher at once
  specialAmmo: 4, specials: 3,
};
