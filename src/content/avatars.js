// Avatars: suits a player spirit can inhabit outside the cafe. Movement numbers only (plain data); how each
// avatar looks and animates lives in src/art (beast.js). Units: world units, seconds, radians.
// The Beast stands about 1 unit at the shoulder.
export const AVATARS = {
  beast: {
    name: 'Beast',
    desc: 'A compact fox-wolf with a cargo pack on its back. The spirit rides as its head.',
    // stick -> target speed, piecewise linear [stick, speed]. Small steps between bands make each gait distinct;
    // inside a band the stick still sets the speed. Below the first point the beast stands.
    // Moss 2026-12-19: "too hard to go slow". The slow gaits now get most of the stick's travel: stalk and walk fill the
    // inner 60% (about 34 of the 56 px a thumb can slide on the iPad, was 29), trot and lope the next 30%, and the gallop
    // only the rim (a thumb pushed past the edge drags the stick along, so full speed is still a shove away).
    // It was [[0.12, 0.45], [0.3, 1.1], [0.31, 1.45], [0.52, 2.3], [0.53, 3.1], [0.74, 4.5], [0.75, 5.5], [0.9, 7], [0.91, 8.6], [1, 10]].
    speedCurve: [[0.1, 0.4], [0.38, 1.1], [0.39, 1.45], [0.62, 2.3], [0.63, 3.1], [0.8, 4.5], [0.81, 5.5], [0.93, 7], [0.94, 8.6], [1, 10]],
    // gait names by actual speed: a gait starts at `from` (with a little hysteresis so the label does not flicker)
    gaits: [
      { id: 'stand', name: 'Stand', from: 0 },
      { id: 'stalk', name: 'Stalk', from: 0.15 },
      { id: 'walk', name: 'Walk', from: 1.3 },
      { id: 'trot', name: 'Trot', from: 2.7 },
      { id: 'lope', name: 'Lope', from: 5 },
      { id: 'gallop', name: 'Gallop', from: 7.8 },
    ],
    maxSpeed: 10,
    // multiplies every ground speed and speed change above (curve, gait thresholds, max speed, accel/brake,
    // leap boost). Turning, grip and jump heights are not scaled. Moss's tuning: 0.8 (2026-12-15); 0.6 since Moss
    // found the half-size game Beast too fast to handle (2026-12-17): a gallop is 6 units/s, not 8.
    speedScale: 0.6,
    accel: 15,          // speeding up, at a standstill...
    accelTop: 7,        // ...and at top speed: gallop takes about a second to build
    brake: 26,          // slowing down, at low speed...
    brakeTop: 16,       // ...and at top speed: a galloping beast still carries on a little
    turnSlow: 9,        // max turn rate (rad/s) when slow: pivots almost on the spot
    turnFast: 2.2,      // max turn rate at top speed: about a 3-unit arc at a gallop (was 0.6, a 13-unit arc: too hard to handle)
    turnGain: 11,       // how hard it turns toward the stick (rad/s per rad of error)
    yawAccel: 40,       // how fast the turn rate itself can change
    reverseSlow: 0.3,   // speed kept (share) while turning fully around
    gripSlow: 22,       // how fast sideways slide dies out, slow...
    gripFast: 18,       // ...and fast (a little drift in hard turns at a gallop)
    // jumps (reworked 2026-12-17, Moss: "satisfying gravity and control precision"). The apex heights are exact (the
    // perch and scramble heights are built on them); a jump rises fast, hangs a moment at the top while the button is
    // held, then falls faster than it rose, capped at maxFall. A tap still gives a decent hop (the cut waits cutAfter).
    gravity: 30,
    fallGravity: 1.6,   // gravity multiplier while falling: snappy arcs
    cutGravity: 2.6,    // gravity multiplier while rising with the jump button let go: short hops...
    cutAfter: 0.08,     // ...but only after this many seconds of rising, so a quick tap is not a stumble
    apexBand: 2.2,      // within this vertical speed of the top (units/s) of a held jump...
    apexGravity: 0.55,  // ...gravity eases to this share: a short hang to line up the landing
    maxFall: 15,        // fastest fall (units/s)
    jumpHeight: 1.0,    // apex height from a stand...
    jumpHeightRun: 1.8, // ...and from a full gallop (Moss had 3; dampened on Moss's ask 2026-12-16)
    leapBoost: 1.8,     // extra forward speed on a running jump (was 4, same ask)
    airControl: 0.4,    // share of ground acceleration available in the air: steer a landing, or let go to stop short (was 0)
    airTurn: 0.45,      // share of turn rate available in the air
    // double jump (Moss, 2026-12-18: "Give beast a double jump upgrade"): none until the family buys Spring paws in town
    // (content/town.js; sim/town.js avatarUpgrades adds airJumps). An air jump takes off to airJumpHeight above where it
    // is (with the same hang and cut as a jump), and turns airJumpSteer of the way toward where the stick points.
    airJumps: 0,
    airJumpHeight: 1.1,
    airJumpSteer: 0.6,
    coyote: 0.12,       // seconds after running off an edge when jump still works
    jumpBuffer: 0.14,   // seconds a jump press waits for the ground
    landSlow: 0.12,     // share of speed lost on the hardest landing
    // scramble (Moss, 2026-12-16: places only the Beast can reach): in the air, facing a wall whose top is within
    // reach of its feet, it claws up onto the top. reach 2 + jumpHeight 1.0 = 3.0 from a stand, 3.8 from a gallop.
    // touch = how close to the wall counts; face = how squarely it must face it (cosine); into = how far onto the top it
    // ends; time + perUnit x height = how long the climb takes; exitSpeed = walking speed it keeps once up.
    scramble: { reach: 2, touch: 0.12, face: 0.35, into: 0.6, time: 0.14, perUnit: 0.06, exitSpeed: 1.2 },
    // tail swing (Moss, 2026-12-16; sim/beast.js): hold Tail and the Beast roots to the spot, a big white brew applicator
    // ball grows on its tail tip, and the look stick swings it round like a wrecking ball (the body swivels on the spot to
    // keep the tail behind it). Let go and it runs again. Its hits are white-brew hits, like the Waiter's mace.
    //   grow / shrink: seconds for the ball to grow in / shrink away; ready: share grown before it can hit
    //   root: how fast it skids to a stop when it roots (1/s); reach: hips to ball centre, fully grown; ball: ball radius;
    //   height: ball centre above the ground
    //   the swing is a spring toward the stick: pull (1/s² per rad), drag (1/s), spin = top spin (rad/s); dead = stick
    //   dead zone; swivel / swivelMax: how hard and how fast (rad/s) the body turns to keep the tail behind it
    //   hitSpeed: ball speed (units/s) that counts as a hit; hardSpeed: a hit this fast counts twice; again: seconds
    //   before the same spirit can be hit again; whoosh: ball speed that makes the swing sound
    tail: { grow: 0.3, shrink: 0.2, ready: 0.7, root: 14, reach: 0.78, ball: 0.1, height: 0.2, dead: 0.25, pull: 110, drag: 7.5,
      spin: 13, swivel: 12, swivelMax: 14, hitSpeed: 2.2, hardSpeed: 6.5, again: 0.45, whoosh: 4.2 },
    // camouflage (Moss, 2026-12-16; sim/beast.js): a burst in which no spirit can see, hear or catch the Beast (the
    // bramble shadows included); time = seconds it lasts (3 until Moss asked for longer, 2026-12-19: time to creep up
    // for a pounce), recharge = seconds after it ends before it can be used again
    camo: { time: 7, recharge: 6 },
    // rolling orb (Moss, 2026-12-17, then 2026-12-18: "have it curl up and hurl with/inside the potion, zooming along
    // with it", "limit its distance a bit more"; sim/orb.js): the Beast curls up inside a big white brew orb and rolls
    // in a straight line the way the Beast faces (Moss, 2026-12-20: "based on direction avatar is facing, not the
    // camera"). It rolls `dist` units at `speed` (easing off over the last `ease`
    // share; a gallop is 6), stops early on a rock, a perch wall, a hedge or the leash, and gives every patron it rolls
    // through `hits` white-brew hits (each spirit once). Then it bursts and the Beast uncurls with a `hop` (units high;
    // a jump press pops out early, higher), keeping `keep` of its speed. r = the orb's radius; reload = seconds before the
    // next (10 until Moss asked for a shorter cooldown, 2026-12-20).
    orb: { reload: 5, speed: 8, dist: 8, ease: 0.3, r: 0.42, hits: 2, hop: 0.3, keep: 0.5 },
    // potion pounce (Moss, 2026-12-19: "activated when camouflaged, like the waiter potion bombs but instead the
    // beast pounces with a potion in their mouth which bursts upon impact"; then 2026-12-20: "available out of stealth,
    // any time"; sim/pounce.js). Hold
    // Pounce to crouch with a white brew bottle in its mouth (rooted; root = how fast it skids to a stop, turn = how fast
    // it turns to its aim, rad/s), longer to aim farther (minDist to maxDist units over `charge` s; a thumb slid on the
    // button aims it instead, like the Waiter's bomb), and let go to leap (no sooner than `crouch` s, so a tap still
    // pounces). The leap is an arc of flightPerUnit s per unit, kept within `flight` [min, max] s, under `gravity`, that
    // lands exactly on the aimed spot. Where
    // it lands the bottle bursts `height` above the ground: every spirit within `splash` takes `hits` white-brew hits and
    // cracked stones break, as for a bomb. It keeps `keep` of its speed (0.25 until 2026-12-20; 0 now, so it stays on the
    // spot it aimed at), and the burst ends its camouflage if it had one.
    pounce: { crouch: 0.22, charge: 0.8, minDist: 2, maxDist: 6.5, root: 14, turn: 14, flightPerUnit: 0.1, flight: [0.38, 0.7], gravity: 26,
      splash: 1.7, hits: 2, height: 0.25, keep: 0 },
  },
  // The Waiter: a stick frame for running around and energizing spirits with white brew. Units as above. Its body is
  // drawn at `scale` (1 = about 1.3 tall); eyeHeight and the mace reach are in body units and scale with it.
  // Shrunk to a regular spirit's size (Moss, 2026-12-16); speeds and jump heights are not scaled. Movement is a nimble platformer body (quick turns, air
  // control, a double jump and a roll dash) rather than the Beast's heavy momentum. Combat numbers are first guesses.
  waiter: {
    name: 'Waiter',
    desc: 'A spirit-sized stick frame with a brew tank on its back, a brew mace and a bow. The spirit rides on top; its mind eye floats beside it.',
    speedCurve: [[0.12, 0.5], [0.5, 1.7], [0.51, 2.1], [0.85, 3.9], [0.86, 4.4], [1, 5]],
    gaits: [
      { id: 'stand', name: 'Stand', from: 0 },
      { id: 'walk', name: 'Walk', from: 0.2 },
      { id: 'jog', name: 'Jog', from: 1.9 },
      { id: 'run', name: 'Run', from: 4.1 },
    ],
    maxSpeed: 5,
    speedScale: 1,
    scale: 0.55,        // body size: about a patron spirit's height (Moss, 2026-12-16; was 1)
    eyeHeight: 0.84,    // arrows leave from here; the first-person camera sits here (body units, times scale)
    accel: 34,          // speeding up, slow...
    accelTop: 20,       // ...and near top speed
    brake: 42,          // slowing down, slow...
    brakeTop: 26,       // ...and near top speed
    turnSlow: 18,       // max turn rate (rad/s) when slow
    turnFast: 11,       // ...and at a run
    turnGain: 20,       // how hard it turns toward the stick
    gravity: 32,
    fallGravity: 1.5,   // gravity multiplier while falling
    cutGravity: 2.3,    // ...while rising with jump let go (short hops)
    jumpHeight: 1.1,    // apex from a stand...
    jumpHeightRun: 1.3, // ...and from a run
    airJumps: 1,        // double jump
    airJumpHeight: 0.95,
    airControl: 0.55,   // share of ground acceleration in the air
    airTurn: 0.7,
    coyote: 0.1,
    jumpBuffer: 0.12,
    landSlow: 0.1,
    // roll dash: a tucked roll on the ground, a short dash in the air (once per jump). Jump out of a roll for a long jump.
    roll: { speed: 8.5, time: 0.42, cooldown: 0.12, keep: 0.55, airDashes: 1, airGravity: 0.2, longJump: 1.15 },
    // targeting: the mind eye picks the best spirit in front; lock holds it, the frame faces it and strafes
    lock: { range: 9, cone: 1.3, lose: 13, anglePenalty: 3, strafe: 0.75, turn: 20 },
    // default applicator: a two-handed mace with a white brew orb. Three-hit combo: right sweep, left sweep, overhead slam.
    // Bigger and easier (Moss 2026-12-17): longer reach, a wider arc, and hitPad added to every target's radius.
    mace: { reach: 1.3, arc: 3.0, windup: 0.09, active: 0.15, recover: 0.24, combo: 3, slam: 1.5, slamReach: 1.55, lunge: 2.4, moveScale: 0.35, height: 1.8, hitPad: 0.15 },
    // ranged applicator: bow mode lasts as long as the bow button is held (on and off at once, Moss 2026-12-16). An arrow
    // waits on the string, so drawing starts as the bow comes up; let go to loose. Spread (radians, half-angle) starts
    // wide and closes to spreadMin at full draw, where it stays. After a shot: recover s, then nock s to reload.
    // Locked on, the shot flies from behind the Waiter onto the locked spirit: at least lockPower, lockSpread wide.
    bow: { nock: 0.42, draw: 0.62, minDraw: 0.2, spreadMax: 0.11, spreadMin: 0.004, lockPower: 0.6, lockSpread: 0.012,
      moveSpread: 0.03, airSpread: 0.04, recover: 0.2, speedMin: 9, speedMax: 26, gravity: 9, life: 3, stuck: 2,
      moveScale: 0.4, cost: 0.08, hitPad: 0.22 },   // hitPad: added to a target's radius for arrows (Moss 2026-12-17: easier to hit)
    // white brew bomb (Moss, 2026-12-16): hold the Bomb button to lift a big white brew bottle overhead (lift s), keep
    // holding to throw farther (minDist to maxDist over charge s), let go to lob it. Locked on, it lands on that spirit.
    // Aimed (Moss 2026-12-16: the held button is an aim stick, like the bow), it goes where the thumb points instead,
    // minDist to maxDist by how far the thumb slides (game/waiter-play.js BOMB_AIM).
    // It bursts where it lands: every spirit within splash takes `hits` white hits, and only a bomb breaks the cracked
    // stones that hold locked-away energy (sim/caches.js). Costs `cost` of the tank.
    bomb: { cost: 0.3, lift: 0.22, charge: 0.9, minDist: 2, maxDist: 9, height: 1.25, flightPerUnit: 0.085, flight: [0.45, 1.0], gravity: 16,
      splash: 1.6, hits: 2, cooldown: 0.3, moveScale: 0.6, life: 3 },
    // white brew in the backpack tank: arrows and bombs cost some, it refills over time (and from glowing shrubs, nectar
    // hives and cracked stones, sim/caches.js)
    brew: { max: 1, regen: 0.07 },
    // the bulb squeezer (Moss 2026-12-17, a test idea): a toggle swaps the mace for a rubber bulb of brew with a short
    // nozzle. A press (or holding the button) squirts a jet that flies `speed` with gravity and is gone past `range`; a
    // squirt that touches a spirit (radius + hitPad) is one hit. Locked on, it arcs onto that spirit. Costs `cost` of the
    // tank each, one squirt every `rate` s. height: where the jet leaves (body units, times scale).
    squeezer: { range: 3.4, speed: 10, gravity: 9, pitch: 0.12, rate: 0.26, cost: 0.03, hitPad: 0.25, height: 0.55, life: 1 },
  },
  // The Bird (sim/bird.js, art/bird.js; the Overseer, then the UFO, until Moss made it an owl on 2026-12-23; its id is
  // still 'overseer'): the family's defender and scout. It flies any way it is pushed, out of most things' reach, drops
  // potions (content/sleepy.js) and towers (content/towers.js), and works the ground with its claw.
  //   maxSpeed; accel / drag: how fast it picks up speed / glides to a hover; turn: radians a second it swings round
  //   climb: up and down speed as a share of maxSpeed; dive: how much faster it goes heading straight down (and slower up)
  //   floor / ceiling: lowest / highest it flies over the ground; leash: how far from the cafe it may roam (the walkers')
  //   loaded: x its speed with the claw down or someone in its claws; carryFloor: how much higher it then keeps
  //   twirl: the dash: time (seconds), cooldown (seconds from press to press), boost (x its speed), kick (how sharply it
  //     gets there), steer (how far the stick bends it on the way)
  //   perch: at: the perch post on the cafe, by its body (beetle-local x, y up, z ahead); reach: how close the Perch
  //     button shows
  //   sight: the fog it clears on the Map as it flies (the Beast sees farther: balance.map.beastSight)
  overseer: {
    name: 'Bird',
    desc: 'An owl with your spirit for a head. Fly anywhere, drop potions on patrons below, scout the road ahead and plant seed towers that guard the family.',
    maxSpeed: 11, accel: 2.4, drag: 1.1, turn: 3, climb: 0.62, dive: 0.22, floor: 1.3, ceiling: 26, leash: 90, scale: 1,
    loaded: 0.55, carryFloor: 1.6,
    twirl: { time: 0.85, cooldown: 4, boost: 2, kick: 9, steer: 2.2 },
    perch: { at: { beetle: [0, 2.75, -1.45], larva: [0, 2.2, -1.2] }, reach: 5.5 },
    sight: 9,
  },
};
