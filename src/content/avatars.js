// Avatars: suits a player spirit can inhabit outside the cafe. Movement numbers only (plain data); how each
// avatar looks and animates lives in src/art (beast.js). Units: world units, seconds, radians.
// The Beast stands about 1 unit at the shoulder.
export const AVATARS = {
  beast: {
    name: 'Beast',
    desc: 'A wolf/feline line frame. The spirit rides as its head.',
    // stick -> target speed, piecewise linear [stick, speed]. Small steps between bands make each gait distinct;
    // inside a band the stick still sets the speed. Below the first point the beast stands.
    speedCurve: [[0.12, 0.45], [0.3, 1.1], [0.31, 1.45], [0.52, 2.3], [0.53, 3.1], [0.74, 4.5], [0.75, 5.5], [0.9, 7], [0.91, 8.6], [1, 10]],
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
    // leap boost). Turning, grip and jump heights are not scaled. Moss: 1/8 of the first tuning (2026-12-15).
    speedScale: 0.125,
    accel: 15,          // speeding up, at a standstill...
    accelTop: 5,        // ...and at top speed: gallop takes about a second to build
    brake: 22,          // slowing down, at low speed...
    brakeTop: 10,       // ...and at top speed: momentum carries a galloping beast
    turnSlow: 10,       // max turn rate (rad/s) when slow: pivots almost on the spot
    turnFast: 2.1,      // max turn rate at top speed: wide arcs
    turnGain: 13,       // how hard it turns toward the stick (rad/s per rad of error)
    yawAccel: 45,       // how fast the turn rate itself can change
    reverseSlow: 0.3,   // speed kept (share) while turning fully around
    gripSlow: 22,       // how fast sideways slide dies out, slow...
    gripFast: 6,        // ...and fast (a little drift in hard turns at a gallop)
    gravity: 30,
    fallGravity: 1.45,  // gravity multiplier while falling: snappy arcs
    cutGravity: 2.4,    // gravity multiplier while rising with the jump button let go: short hops
    jumpHeight: 1.0,    // apex height from a stand...
    jumpHeightRun: 1.5, // ...and from a full gallop
    leapBoost: 0.8,     // extra forward speed on a running jump
    airControl: 0.12,   // share of ground acceleration available in the air
    airTurn: 0.3,       // share of turn rate available in the air
    coyote: 0.1,        // seconds after running off an edge when jump still works
    jumpBuffer: 0.12,   // seconds a jump press waits for the ground
    landSlow: 0.12,     // share of speed lost on the hardest landing
  },
};
