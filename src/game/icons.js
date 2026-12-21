// Line icons for the game's buttons and HUD, drawn in the same angular low-poly line style as the world.
// Each is an SVG string on a 24 x 24 grid that strokes in currentColor, so a button's colour colours its icon.
//
//   icon('steer')          -> '<svg ...>...</svg>'
//   icon('ember', 'big')   -> with an extra class on the <svg>
//
// Bottles follow the potion shapes (art/assets.js): Ember round flask + flame stopper, Dew teardrop vial,
// Moss gourd jug + leaf, White milk bottle; squat like the models (about as tall as wide, nudged up to sit centred).
const P = {
  // ---- stations (bots reuse the icon of the station they work)
  steer: '<polygon points="12,3 18.4,5.6 21,12 18.4,18.4 12,21 5.6,18.4 3,12 5.6,5.6"/><polygon points="12,9 14.6,12 12,15 9.4,12" class="f"/><path d="M12 3v6M12 15v6M3 12h6.4M14.6 12H21"/>',
  launch: '<path d="M3 21h8l-1.5-4h-5z"/><path d="M7 17l3-6.5 2.4 1.1L9.6 18"/><path d="M12.5 8.5c2-3 5-4.5 8.5-4" stroke-dasharray="1.6 2.2"/><polygon points="20,2.6 22,4.4 20.2,6.2 18.4,4.4" class="f"/>',
  counter: '<path d="M2 7l2-4h16l2 4z"/><path d="M5 7v3M9.5 7v3M14.5 7v3M19 7v3"/><path d="M7 13h9l-1 7H8z"/><path d="M16 14.5h2.6v3.4H15.6"/><path d="M2 21.5h20"/>',
  brew: '<path d="M3 9h18"/><path d="M4.5 9l1 7.5L9 19.5h6l3.5-3L19.5 9"/><path d="M8 19.5L6.5 22M16 19.5l1.5 2.5"/><path d="M9 6.5l1.2-1.2M13.5 5.5l1-1.5M11.5 3l.8-.8"/>',
  // the Bar (sim/bar.js): a bottle on the bar top, with the cauldron's steam behind it
  bar: '<path d="M2 15h20M4 15v6.5M20 15v6.5"/><path d="M13 13.5v-6h3v6z"/><path d="M14 7.5V5.5h1v2"/><path d="M6.5 13.5c-1.5-2-1.5-5 0-7M9.5 11c-1-1.4-1-3.5 0-5"/>',
  // served hot or iced at the Bar: steam off a cup, and a snowflake
  hot: '<path d="M5 12h12v4.5a4.5 4.5 0 0 1-4.5 4.5h-3A4.5 4.5 0 0 1 5 16.5z"/><path d="M17 13.5h1.5a2 2 0 0 1 0 4H17"/><path d="M8.5 9c-1-1.5 1-2.5 0-4.5M12.5 9c-1-1.5 1-2.5 0-4.5"/>',
  iced: '<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 3.8L12 6.2l2.5-2.4M9.5 20.2L12 17.8l2.5 2.4"/>',
  automate: '<polygon points="7,3 17,3 19,8 19,21 5,21 5,8"/><polygon points="12,9 15,12.5 12,16 9,12.5" class="f"/>',
  exit: '<path d="M4 21V9.5L9 4h6l5 5.5V21"/><path d="M2 21h20"/><path d="M9.5 15.5l6-6M11 9.5h4.5V14"/>',
  map: '<polygon points="2.5,5 8.5,3 15.5,5.5 21.5,3.5 21.5,19 15.5,21 8.5,18.5 2.5,20.5"/><path d="M8.5 3v15.5M15.5 5.5V21" stroke-opacity=".45"/><path d="M5 15.5l3-3.5 3.5 2 3-4.5 4 2" stroke-dasharray="1.6 1.6"/><polygon points="18.5,8 20,9.5 18.5,11 17,9.5" class="f"/>',
  kite: '<polygon points="14,2 20,7.5 14,15 8,7.5"/><path d="M14 2v13M8 7.5h12" stroke-opacity=".55"/><polygon points="14,6.2 15.3,7.5 14,8.8 12.7,7.5" class="f"/><path d="M14 15c-1 2.2-3.5 2-4.5 4M12 16.6l-1.4.4M10.4 18.4l-1.1 1.1"/><path d="M8 7.5C5.5 11 4 15.5 3 21.5" stroke-dasharray="1.6 1.8"/>',
  // ---- general controls
  leave: '<path d="M13 3h7v18h-7"/><path d="M15.5 12H3.5"/><path d="M8 7.5L3.5 12 8 16.5"/>',
  jump: '<path d="M5 13l7-6.5 7 6.5"/><path d="M7.5 18l4.5-4 4.5 4"/><path d="M3 21.5h18"/>',
  fire: '<path d="M3 20c3-9 9-14 17-15" stroke-dasharray="2 2.4"/><polygon points="17,2.5 21.5,4.6 18.4,8.4" class="f"/><path d="M2 21.5h7"/>',
  stir: '<path d="M4 15.5c0 2.5 3.6 4.5 8 4.5s8-2 8-4.5-3.6-4.5-8-4.5c-2.6 0-4.6.8-5.6 2"/><polygon points="3.8,10.2 7.6,13 3.6,14.6" class="f"/><path d="M12 15.5L17.5 2.5"/>',
  pour: '<path d="M12 2.5l5.5 8.5a6.2 6.2 0 1 1-11 0z"/><path d="M9 14.5a3 3 0 0 0 2 3"/>',
  play: '<polygon points="7,4 20,12 7,20" class="f"/>',
  pause: '<polygon points="6,4 10,4 10,20 6,20" class="f"/><polygon points="14,4 18,4 18,20 14,20" class="f"/>',
  replay: '<path d="M19.5 9.5A8 8 0 1 0 20 14"/><polygon points="16.5,4 21.5,4.2 20.6,9.6" class="f"/>',
  keys: '<rect x="2" y="6" width="20" height="12"/><path d="M5.5 9.5h1M9.5 9.5h1M13.5 9.5h1M17.5 9.5h1M5.5 12.5h1M17.5 12.5h1M8 15h8"/>',
  // the top bar's menu (game/menu.js): three bars, the middle one shorter
  menu: '<path d="M4 6.5h16M4 12h11M4 17.5h16"/><polygon points="18.5,10 20.5,12 18.5,14 16.5,12" class="f"/>',
  // the tester's panel (?dev, game/dev.js): a wrench
  dev: '<path d="M14.5 3.5a5 5 0 0 0-4.6 6.8L3.5 16.7l3.8 3.8 6.4-6.4a5 5 0 0 0 6.8-4.6l-3 3-3.3-1-1-3.3z"/>',
  // the Zoom log (game/zoom-log.js): a magnifier with a plus
  zoom: '<polygon points="10,3 15,5 17,10 15,15 10,17 5,15 3,10 5,5"/><path d="M15.2 15.2L21 21"/><path d="M7 10h6M10 7v6"/>',
  // skip ahead (dev): two chevrons
  skip: '<path d="M4 5l7 7-7 7M12 5l7 7-7 7"/>',
  close: '<path d="M5 5l14 14M19 5L5 19"/>',
  // ---- the practice lobby (game/lobby.js): the Learn guide, the practice switches, the tutorial
  learn: '<path d="M12 6.5C9.5 4.5 6 4 2.5 4.5v14c3.5-.5 7 0 9.5 2 2.5-2 6-2.5 9.5-2v-14C18 4 14.5 4.5 12 6.5z"/><path d="M12 6.5v14"/><path d="M5 8.5c1.6-.2 3.2 0 4.6.6M5 12c1.6-.2 3.2 0 4.6.6M14.4 9.1c1.4-.6 3-.8 4.6-.6" stroke-opacity=".55"/>',
  book: '<path d="M7 3h11v18H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M5 17a2 2 0 0 1 2-2h11"/><polygon points="11.5,6 12.7,8.4 15.2,8.6 13.3,10.3 13.9,12.8 11.5,11.4 9.1,12.8 9.7,10.3 7.8,8.6 10.3,8.4" class="f"/>',   // the bar book (game/book-ui.js): a closed book with a star
  practice: '<path d="M3 6.5h18M3 12h18M3 17.5h18" stroke-opacity=".45"/><polygon points="8,4 10.5,6.5 8,9 5.5,6.5" class="f"/><polygon points="15.5,9.5 18,12 15.5,14.5 13,12" class="f"/><polygon points="10,15 12.5,17.5 10,20 7.5,17.5" class="f"/>',
  tutor: '<polygon points="12,2.5 21.5,12 12,21.5 2.5,12"/><path d="M9.6 9.6c.4-1.6 1.6-2.4 3-2.2 1.6.3 2.4 1.8 1.6 3.2-.6 1.1-2.2 1.5-2.2 3.1"/><polygon points="12,15.8 13.2,17 12,18.2 10.8,17" class="f"/>',
  start: '<polygon points="12,3 19.8,7.5 19.8,16.5 12,21 4.2,16.5 4.2,7.5"/><path d="M10 7.5v9M10 7.5l5.5 2.2L10 12" />',
  larva: '<path d="M4 16c0-3 2-4.5 4-4.5s2.5 1.5 4 1.5 2-3 4-3 4 1.5 4 4.5-2 4-8 4-8-.5-8-2.5z"/><path d="M8 11.5v6M12 13v5.5M16 10.5v7.5" stroke-opacity=".45"/><polygon points="18.5,12 19.5,13 18.5,14 17.5,13" class="f"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',   // spend a level point (game/levels-ui.js)
  sound: '<polygon points="3,9 8,9 13,4.5 13,19.5 8,15 3,15"/><path d="M16 9.5l1.5 2.5-1.5 2.5M19 6.5l2.5 5.5-2.5 5.5"/>',
  mute: '<polygon points="3,9 8,9 13,4.5 13,19.5 8,15 3,15"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
  pin: '<path d="M12 22c-4-5-6.5-8.4-6.5-12a6.5 6.5 0 0 1 13 0c0 3.6-2.5 7-6.5 12z"/><polygon points="12,6.5 14.5,9.5 12,12.5 9.5,9.5" class="f"/>',
  // ---- the Overseer's waymarks (sim/waymarks.js): a star for something good, a warning, a trail
  star: '<polygon points="12,2.5 14.2,9.8 21.5,12 14.2,14.2 12,21.5 9.8,14.2 2.5,12 9.8,9.8" class="t"/><path d="M18.5 3.5v3M17 5h3"/>',
  warn: '<polygon points="12,2.5 22,20.5 2,20.5"/><path d="M12 9v5.5"/><path d="M12 17v.5"/>',
  trail: '<path d="M3 20.5c3.5 0 4-4 7.5-4s3-5 6.5-6" stroke-dasharray="1.8 2.2"/><polygon points="16,6 21.5,8.5 17.5,13" class="f"/><circle cx="3" cy="20.5" r="1.4" class="f"/>',
  center: '<polygon points="12,6 15.5,9 16,15 12,18.5 8,15 8.5,9"/><path d="M12 2v3M12 19v3M2 12h4M18 12h4"/>',
  // ---- watching (spectators, watch.js): pick who to follow, how the camera follows, inside or out; share the watch link
  watch: '<path d="M2 12l5-5.5h10L22 12l-5 5.5H7z"/><polygon points="12,8.5 15,12 12,15.5 9,12" class="f"/>',
  prev: '<path d="M15 3.5L6.5 12l8.5 8.5"/>',
  next: '<path d="M9 3.5l8.5 8.5L9 20.5"/>',
  follow: '<polygon points="16,3 20,7 16,11 12,7" class="f"/><path d="M3 21c2-6 5-10 9-12.5" stroke-dasharray="2 2"/>',
  above: '<path d="M3 17l9-4 9 4-9 4z"/><path d="M12 2v8.5M8.5 7L12 10.5 15.5 7"/>',
  orbit: '<polygon points="12,9.5 14.5,12 12,14.5 9.5,12" class="f"/><path d="M5 8.5c-3.5 3.5 0 8.5 7 8.5s10.5-5 7-8.5"/><polygon points="17,5.5 21,7.5 17.5,10.5" class="f"/>',
  inside: '<path d="M3 21V10l9-7 9 7v11z"/><polygon points="12,12 14.5,14.5 12,17 9.5,14.5" class="f"/>',
  outside: '<polygon points="6,3 10,12 2,12"/><path d="M6 12v4"/><polygon points="18,6 22,14 14,14"/><path d="M18 14v3M2 21h20"/><polygon points="12,15 14,17 12,19 10,17" class="f"/>',
  tour: '<path d="M4 12a8 8 0 0 1 14-5.3"/><polygon points="19.5,2.5 20,8 14.6,7.4" class="f"/><path d="M20 12a8 8 0 0 1-14 5.3"/><polygon points="4.5,21.5 4,16 9.4,16.6" class="f"/>',
  share: '<path d="M8 9H5v12h14V9h-3"/><path d="M12 15V2.5M8 6.5l4-4 4 4"/>',
  // ---- the family invite (invite.js): a spirit and a plus, to bring another iPad into this cafe
  invite: '<path d="M9 3.5c2.4 2.6 4.6 5.2 4.6 8.8a4.6 4.6 0 0 1-9.2 0C4.4 8.7 6.6 6.1 9 3.5z"/><circle cx="9" cy="13.2" r="1.4" class="f"/><path d="M18.5 8.5v7M15 12h7"/>',
  // ---- avatars
  beast: '<polygon points="3,3 8.5,8 15.5,8 21,3 19.5,12 15,20 9,20 4.5,12"/><path d="M9 13l1.5 1M15 13l-1.5 1"/><polygon points="12,16 13.4,17.4 12,18.6 10.6,17.4" class="f"/>',
  tail: '<path d="M3 21c4.5 0 8-2.2 10-6.5"/><circle cx="16.5" cy="8.5" r="5" class="t"/><path d="M13.6 5.6l5.8 5.8M19.4 5.6l-5.8 5.8" stroke-opacity=".55"/><path d="M8 4.5C5.5 5 4 6.5 3.5 9" stroke-dasharray="1.6 2"/>',   // the Beast's tail swing
  orb: '<circle cx="14.5" cy="12" r="7" class="t"/><path d="M11 8.8a4.6 4.6 0 0 1 5.6-.9" stroke-opacity=".6"/><path d="M2 21.5h20"/><path d="M1.5 9h3.5M1 12.5h3.5M2 16h3" stroke-dasharray="1.6 1.6"/>',   // the Beast's rolling orb
  pounce: '<path d="M2 20.5c2.5-1 4-3.5 6-6.5 1.6-2.4 3.8-4.6 7-5.2" /><path d="M13.5 8.2l3-3.2.6 3.4" /><rect x="15.6" y="9.8" width="6.4" height="3.4" rx="1.4" transform="rotate(-20 18.8 11.5)" class="t"/><path d="M5 22h4M11 22h3" stroke-dasharray="1.6 1.6"/>',   // the Beast's stealth pounce: a leap with a bottle in its mouth
  camo: '<polygon points="3,3 8.5,8 15.5,8 21,3 19.5,12 15,20 9,20 4.5,12" stroke-dasharray="2.2 2.6"/><path d="M9.5 13.5h5" stroke-opacity=".45"/>',   // the Beast's camouflage
  waiter: '<path d="M5 21L15.5 9.5"/><polygon points="17.5,2.5 22,5.5 21.5,10.5 17,11.5 13.5,8 14,4"/>',
  overseer: '<polygon points="2.5,12.5 6,10 18,10 21.5,12.5 18,15 6,15" class="t"/><polygon points="8.5,10 10,6.5 14,6.5 15.5,10"/><path d="M2.5 12.5h19" stroke-opacity=".45"/><polygon points="12,7.4 13,8.6 12,9.8 11,8.6" class="f"/><path d="M9 15l-2.2 6.5M15 15l2.2 6.5" stroke-dasharray="1.6 1.8"/>',   // the UFO (id overseer)
  glider: '<polygon points="3,13 7.5,10.5 16.5,10.5 21.5,12.5 16.5,14.8 7.5,14.8" class="t"/><polygon points="10,10.5 12.5,3.5 15.5,4.2 14.5,10.5"/><path d="M3 13L1.8 9l3.6 2.3"/><polygon points="17.6,9 18.6,10.2 17.6,11.4 16.6,10.2" class="f"/><path d="M5 18.5h4M11 20h5" stroke-dasharray="1.6 1.8"/>',   // the UFO's travel glider (the morph button)
  // ---- the UFO's towers and what it does with them; swarm waves; the Glow ledger
  sprinkler: '<path d="M5.5 21.5h13l-1-5h-11z"/><path d="M7.5 16.5l.5-5.5h8l.5 5.5"/><path d="M12 11V8l5-3.5"/><path d="M19.5 2.5l1.2-1M20.5 6h2M19 8.5l1.2 1.2"/>',
  snare: '<circle cx="8" cy="15.5" r="3.6" class="t"/><circle cx="15.5" cy="13.5" r="4.6" class="t"/><circle cx="11.5" cy="7" r="2.2"/><circle cx="18.5" cy="5.5" r="1.4"/><path d="M2 21.5h20"/>',
  lure: '<path d="M6 21.5c0-6 1-11 5-15.5 1.6-1.8 3.6-2.5 5.5-2"/><path d="M16.5 4v3"/><circle cx="16.5" cy="9.5" r="2.5" class="t"/><circle cx="16.5" cy="14" r="2"/><path d="M3 21.5h7"/>',
  glowcap: '<path d="M3.5 12a8.5 6.5 0 0 1 17 0z" class="t"/><path d="M10.5 12v9.5h3V12"/><circle cx="8.5" cy="9" r="1"/><circle cx="14.5" cy="7.5" r="1"/><path d="M5 21.5h14"/>',
  treasure: '<path d="M12 13V4"/><path d="M12 4l-4.5-1.5M12 4l4.5-1.5M12 4L8 7M12 4l4 3M12 4v-2.5"/><circle cx="12" cy="16.5" r="3.5" class="t"/>',
  dose: '<path d="M3.5 4l6.5 3-2.6 5.4-6.4-3z" class="t"/><path d="M9.6 10l2.6 1.3"/><path d="M13.2 13.2l1.6 2.4a1.9 1.9 0 1 1-3.2 0z"/><path d="M5.5 21.5h13l1-3.2H4.5z"/>',
  salvage: '<path d="M5 14h14v7.5H5z" class="t"/><path d="M12 11V2.5"/><path d="M8 6.5l4-4 4 4"/><path d="M8.5 17.5h7"/>',
  wave: '<path d="M2 15.5c2.5-3 5-3 7.5 0s5 3 7.5 0c1.5-1.8 3.5-2.2 5-1"/><path d="M2 20.5c2.5-3 5-3 7.5 0s5 3 7.5 0c1.5-1.8 3.5-2.2 5-1"/><path d="M12 2.5c1.5 1.7 2.5 3.1 2.5 4.6a2.5 2.5 0 0 1-5 0c0-1.5 1-2.9 2.5-4.6z" class="t"/>',
  // ---- the cafe grows (sim/growth.js): Growth, pebbles, and one icon per evolution branch
  grow: '<path d="M12 21.5V11"/><path d="M12 13.5C8 13.5 5 11 5 6.5c4 0 7 2.5 7 7z" class="t"/><path d="M12 11c0-4 2.5-7 7-7 0 4.5-3 7-7 7z" class="t"/>',
  // the town (sim/town.js): talking to the townsfolk
  talk: '<path d="M3.5 4.5h17v11h-9l-4.5 4v-4H3.5z"/><path d="M7.5 8.5h9M7.5 11.5h5.5"/>',
  pebble: '<path d="M3.5 15c0-4.2 3.8-7.5 8.5-7.5s8.5 3 8.5 6.7c0 3.6-3.4 5.3-8.5 5.3S3.5 18.4 3.5 15z" class="t"/><path d="M8 12.5l3.2-1.4"/>',
  rest: '<polygon points="13,3 8.5,5.5 6.5,10.5 7.5,15.5 11.5,19.5 16.5,20 20.5,17.5 15,16 11.5,12.5 11,7.5" class="t"/><path d="M16 4h4l-4 4h4" stroke-width="1.6"/>',
  lock: '<path d="M5 11h14v10H5z"/><path d="M8 11V7.5L10 4h4l2 3.5V11"/><path d="M12 14.5v3"/>',
  legs: '<path d="M5 4l4 6.5L6 20M12 4l4 6.5-3 9.5M19 4l-1.5 6.5L20 20"/>',
  // a swimmer's head and stroking arm over two ripples (the Swim level stat)
  swim: '<polygon points="15.5,4 18.5,5.5 18.5,8.5 15.5,10 12.5,8.5 12.5,5.5" class="t"/><path d="M3.5 12.5l4.5-3.5 4 3"/><path d="M2 16c2.5-2.6 5-2.6 7.5 0s5 2.6 7.5 0c1.5-1.6 3.5-2 5-1"/><path d="M2 20.5c2.5-2.6 5-2.6 7.5 0s5 2.6 7.5 0c1.5-1.6 3.5-2 5-1"/>',
  sac: '<path d="M12 3c4.2 4.2 7 8 7 11.5a7 7 0 0 1-14 0C5 11 7.8 7.2 12 3z" class="t"/><path d="M8 15.5h8"/>',
  shell: '<path d="M3 17.5C3 11 7 6 12 6s9 5 9 11.5z" class="t"/><path d="M12 6v11.5M3 17.5h18M7 9.5l2.5 8M17 9.5l-2.5 8"/>',
  kitchen: '<path d="M3 20.5h18M3 12h18"/><path d="M6 12V8h3v4M14 12V6.5h3V12M7 20.5v-5h3v5M15 20.5v-4h3v4"/>',
  crew: '<polygon points="7,4 17,4 19.5,10 17,20.5 7,20.5 4.5,10" class="t"/><path d="M9 11.5h6M12 4v3"/>',
  bounty: '<polygon points="12,2.5 14.6,9 21.5,9.5 16.2,14 18,21 12,17.2 6,21 7.8,14 2.5,9.5 9.4,9" class="t"/>',
  savings: '<path d="M7 6.5h10l1.5 3v11.5h-13V9.5z" class="t"/><path d="M8 3h8v3.5H8z"/><path d="M9.5 16h5M9.5 12.5h5"/>',
  // ---- HUD
  glow: '<polygon points="12,2 17.5,10 15.5,19 12,22 8.5,19 6.5,10" /><polygon points="12,10 14,14.5 12,18 10,14.5" class="f"/>',
  beetle: '<polygon points="12,2.5 16.5,6 17.5,15 12,21.5 6.5,15 7.5,6"/><path d="M12 6v15M7 9.5L3 8M7 13.5L3 15M17 9.5l4-1.5M17 13.5l4 1.5"/>',
  mushroom: '<path d="M2.5 11.5C3.5 5.5 8 3 12 3s8.5 2.5 9.5 8.5z"/><path d="M9.5 11.5L9 21h6l-.5-9.5"/><path d="M7 7.5h1.5M14.5 6.5h1.5"/>',
  open: '<path d="M2 9l2-6h16l2 6"/><path d="M2 9c0 1.8 3.3 1.8 3.3 0 0 1.8 3.4 1.8 3.4 0 0 1.8 3.3 1.8 3.3 0 0 1.8 3.3 1.8 3.3 0 0 1.8 3.4 1.8 3.4 0 0 1.8 3.3 1.8 3.3 0"/><path d="M4 12v9M20 12v9"/>',
  wait: '<path d="M7 9h9l-1.2 9.5H8.2z"/><path d="M16 10.5h2.6v4H15.4"/><path d="M9 6.5l1-1.5M13 6.5l1-1.5"/>',
  sip: '<path d="M12 3l5 7.5a5.6 5.6 0 1 1-10 0z"/><path d="M9 15h6"/>',
  crave: '<path d="M12 2.5c3 3.2 6 6.4 6 11a6 6 0 0 1-12 0c0-2.4 1-4.2 2.6-5.6.2 2 1 3 2.2 3.4C10.5 8 11 5.5 12 2.5z"/>',
  feral: '<polygon points="12,2 14,8 20,5 16.5,10.5 22,13 16,14.5 18,21 12,17 6,21 8,14.5 2,13 7.5,10.5 4,5 10,8"/>',
  rush: '<path d="M6 7c1.4 1.5 2.8 3 2.8 5.2a2.8 2.8 0 0 1-5.6 0C3.2 10 4.6 8.5 6 7zM18 7c1.4 1.5 2.8 3 2.8 5.2a2.8 2.8 0 0 1-5.6 0c0-2.2 1.4-3.7 2.8-5.2zM12 3c1.4 1.5 2.8 3 2.8 5.2a2.8 2.8 0 0 1-5.6 0C9.2 6 10.6 4.5 12 3z"/><path d="M4 19h16"/>',
  stopped: '<polygon points="12,3 18.4,5.6 21,12 18.4,18.4 12,21 5.6,18.4 3,12 5.6,5.6"/><path d="M7.5 12h9"/>',   // a stop sign (not two bars: that's pause)
  spirit: '<path d="M12 3c2.8 3 5.5 6 5.5 10.2a5.5 5.5 0 0 1-11 0C6.5 9 9.2 6 12 3z"/><circle cx="12" cy="14" r="1.6" class="f"/>',
  served: '<path d="M7 9h9l-1.2 9.5H8.2z"/><path d="M16 10.5h2.6v4H15.4"/><path d="M8.5 13.5l2.5 2.5 4-4.5"/>',
  // ---- serving at the Counter (sim/orders.js): the bell, a ticket, a taster sip, a streak, a regular's rumour
  bell: '<path d="M6 17.5V11a6 6 0 0 1 12 0v6.5"/><path d="M3.5 17.5h17"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/><path d="M12 3v2"/>',
  ticket: '<path d="M5 3h14v18l-2.3-1.6-2.4 1.6-2.3-1.6-2.3 1.6-2.4-1.6L5 21z" class="t"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
  taster: '<path d="M8 8.5h8l-1 7H9z"/><path d="M10.5 15.5v4M13.5 15.5v4M8.5 19.5h7"/><path d="M11 5.5l1-2 1 2"/>',
  streak: '<polygon points="12,2.5 14.6,8.6 21,9.2 16.1,13.4 17.6,19.8 12,16.4 6.4,19.8 7.9,13.4 3,9.2 9.4,8.6" class="t"/>',
  rumour: '<path d="M3.5 4.5h17v11h-9l-5 4.5v-4.5h-3z"/><path d="M8 10h.01M12 10h.01M16 10h.01" stroke-width="2.4"/>',
  clock: '<polygon points="12,2.5 18.7,5.3 21.5,12 18.7,18.7 12,21.5 5.3,18.7 2.5,12 5.3,5.3"/><path d="M12 6.5V12l3.5 2.5"/>',
  trap: '<polygon points="12,2.5 13.8,7.6 18.7,5.3 16.4,10.2 21.5,12 16.4,13.8 18.7,18.7 13.8,16.4 12,21.5 10.2,16.4 5.3,18.7 7.6,13.8 2.5,12 7.6,10.2 5.3,5.3 10.2,7.6"/><polygon points="12,9.5 14.5,12 12,14.5 9.5,12" class="f"/>',
  // a thistle mine floating on its down (sim/mines.js), and the Overseer's sleepy brew bottle with its z (sim/sleepy.js)
  mine: '<path d="M12 9.5V6M12 6L8 2.5M12 6l4-3.5M12 6V2"/><polygon points="12,9.5 15.5,11 17,14.5 15.5,18 12,19.5 8.5,18 7,14.5 8.5,11" class="t"/><path d="M12 19.5V22M17 14.5h3M4 14.5h3M15.5 18l2 2M8.5 18l-2 2M15.5 11l2-1.5M8.5 11l-2-1.5"/>',
  sleepy: '<g transform="translate(-2 -1)"><path d="M8 9h5v2l2.5 2.5V22h-10v-8.5L8 11z" class="t"/><path d="M8.5 9V7.5h4V9"/></g><path d="M16 3h5l-5 5h5"/>',
  // ---- foraging: the pack, the pantry, and one per ingredient (content/ingredients.js ids)
  // the Waiter's buddy (its floating mind eye) with a basket under it: the buddy ferry (sim/ferry.js)
  // a pet (content/pets.js): a little moss critter in a toadstool hat, two dark eyes
  pet: '<path d="M4.5 10.5c.8-4.2 4-7 7.5-7s6.7 2.8 7.5 7z"/><polygon points="6.5,10.5 17.5,10.5 19,14.5 17,19 12,20.5 7,19 5,14.5"/><polygon points="9.5,13.4 10.7,14.6 9.5,15.8 8.3,14.6" class="f"/><polygon points="14.5,13.4 15.7,14.6 14.5,15.8 13.3,14.6" class="f"/>',
  buddy: '<circle cx="12" cy="7.5" r="3.5" class="t"/><path d="M8.5 6.5C6 4 3.5 4.5 2.5 6.5c1.5 1.5 3.5 2 6 1.5M15.5 6.5C18 4 20.5 4.5 21.5 6.5c-1.5 1.5-3.5 2-6 1.5"/><path d="M10 11l-2 4.5M14 11l2 4.5"/><path d="M6.5 15.5h11l-1.5 5.5h-8z" class="t"/>',
  pack: '<path d="M5 9h14l-1.5 12h-11z" class="t"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9"/><path d="M5.5 13.5h13"/><path d="M12 13.5v3"/>',
  pantry: '<path d="M2.5 21.5h19M2.5 13h19"/><path d="M5 13V7h4v6M11 13V9h4v4M16.5 13V6h3v7"/><path d="M5.5 21.5v-5.5h5v5.5M13.5 21.5v-4h5v4"/>',
  emberberry: '<path d="M12 2.5v6M12 8.5L7 12M12 8.5l5 3.5M12 4.5l4-1.5"/><polygon points="7,12 9.6,14.6 7,17.2 4.4,14.6" class="t"/><polygon points="17,12 19.6,14.6 17,17.2 14.4,14.6" class="t"/><polygon points="12,15.5 14.8,18.3 12,21.1 9.2,18.3" class="t"/>',
  dewdrop: '<path d="M5 22C6 15 8.5 10 13 6.5"/><path d="M9.5 22c0-4 1.2-7 3.5-9"/><path d="M17.5 3.5l3 4.6a3.3 3.3 0 1 1-6 0z" class="t"/>',
  mossbulb: '<path d="M2.5 20.5c2-4 5.5-5.5 9.5-5.5s7.5 1.5 9.5 5.5z"/><polygon points="8,7.5 10.2,10.2 9.6,14 6.4,14 5.8,10.2" class="t"/><polygon points="15.5,5 17.8,8 17.2,12.5 13.8,12.5 13.2,8" class="t"/>',
  moonpetal: '<path d="M12 22v-9.5"/><polygon points="12,2.5 13.7,7.5 12,11 10.3,7.5" class="t"/><polygon points="21,9 15.6,11.4 12,11 14.4,8" class="t"/><polygon points="3,9 9.6,8 12,11 8.4,11.4" class="t"/><polygon points="18,18 13.8,13.6 12,11 15.6,12.6" class="t"/><polygon points="6,18 8.4,12.6 12,11 10.2,13.6" class="t"/>',
  puffcap: '<path d="M2.5 12.5C3.5 6.5 7.5 4 12 4s8.5 2.5 9.5 8.5z" class="t"/><path d="M10 12.5l-.5 9h5l-.5-9"/><path d="M7.5 9h1M12.5 7h1M16 9.5h1"/>',
  ambersap: '<path d="M2 6h11.5l5.5-3.5"/><path d="M13.5 6l3.5 4"/><path d="M9 6v3.5"/><path d="M9 11l3 4.4a3.4 3.4 0 1 1-6 0z" class="t"/>',
  thornrose: '<path d="M12 22v-9M12 17l-3-1.5M12 15l3-1.5"/><polygon points="12,3 16,6 15,11 12,13 9,11 8,6" class="t"/><path d="M10 6.5l2 2.5 2-2.5"/>',
  // Moss 2026-12-19: firecress (a cress sprig with round leaves), fiddlehead (a curled fern tip), dozypoppy (a nodding
  // poppy with a z), bramblenut (a nut in its husk with a thorn)
  firecress: '<path d="M12 22v-8M12 14l-5-4M12 14l5-4.5M12 17l-3.5-1.5"/><polygon points="7,4.5 9.6,6.4 9,9.6 5.8,10.4 4,8 5,5.4" class="t"/><polygon points="17,4 19.6,5.8 19.3,9 16.4,10 14.4,7.8 15.2,5" class="t"/><polygon points="12,2 14,3.6 13.6,6.4 11.6,7.4 10,5.4 10.6,3" class="t"/>',
  fiddlehead: '<path d="M8 22c1-5 3-8 5.5-10"/><path d="M13.5 12c3.5-1 5.5-3.5 5.5-6.5a4.3 4.3 0 0 0-8.6 0c0 2 1.4 3.4 3.2 3.4a2 2 0 0 0 0-4" class="t"/><path d="M9.5 17l-3-1M11 14.5l-3.5-.5"/>',
  dozypoppy: '<path d="M8 22c0-6 1-10 4.5-12.5"/><polygon points="12.5,9.5 9.5,7 9.5,3.5 12.5,2 15.5,3.5 15.5,7" class="t"/><path d="M15 15h5l-5 5h5"/>',
  bramblenut: '<polygon points="12,8 17,10.5 18.5,15.5 15.5,20.5 8.5,20.5 5.5,15.5 7,10.5" class="t"/><path d="M7 10.5c1.5-2 3-2.5 5-2.5s3.5.5 5 2.5"/><path d="M12 8V4.5l3-2.5M12 4.5L9 3"/>',
  starmoth: '<polygon points="12,3 13.6,9 19.5,9.5 14.8,13 16.5,19.5 12,15.8 7.5,19.5 9.2,13 4.5,9.5 10.4,9" class="t"/><path d="M4 4l1 1M20 4l-1 1M19 20l-1-1"/>',
  // ---- bottles (fills marked "f" take a faint fill of the stroke colour)
  ember: '<g transform="translate(0 -1)"><polygon points="8.5,11 15.5,11 20,14.5 20,18.5 15.5,22 8.5,22 4,18.5 4,14.5" class="t"/><path d="M10 11V8.5h4V11"/><path d="M12 8.5C10 7.3 11 6 12 4.3c1 1.7 2 3 0 4.2z"/></g>',
  dew: '<g transform="translate(0 -2)"><path d="M12 10.5l7.5 6a7.5 5.5 0 0 1-15 0z" class="t"/><path d="M10.6 10.5V8h2.8v2.5"/><path d="M12 8c-1.3-.6-1.3-1.6 0-2.3 1.3.7 1.3 1.7 0 2.3z"/><path d="M17.5 13.5l3 1.5-1 2.5"/></g>',
  moss: '<g transform="translate(0 -1.5)"><path d="M9.5 9h5L14 11.5l4.5 3v5L16 22H8l-2.5-2.5v-5l4.5-3z" class="t"/><path d="M14.5 12.8c2.8-.3 4.5.6 5 2.2"/><path d="M12 9V7c1.5-1.5 3.5-1.7 5-1.3-1 1.7-3 2.2-5 1.3"/></g>',
  white: '<g transform="translate(0 -2.5)"><path d="M9 8h6v2.5l3 3V22H6v-8.5l3-3z" class="t"/><path d="M6 17h12"/></g>',
};

export function icon(name, cls = '') {
  const body = P[name]; if (!body) return '';
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="miter" stroke-linecap="square">${body}</svg>`;
}
export const ICON_NAMES = Object.keys(P);
// the icon for a drink index (the white brew is the launcher's own ammo, ids from content/drinks.js)
export const bottle = d => icon(d.id in P ? d.id : 'white');
