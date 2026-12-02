// Cars: the five runners of the Harbourlight Coast Loop. Each rival has its own
// silhouette, colour, top speed and cornering grip, so the field plays differently
// and stays close for a whole race.

export const RIVAL_PROFILES = [
  { name: 'Marina', colour: '#19b8a6', dark: '#0e7a6e', shape: 'hatch', topSpeed: 596, accel: 470, grip: 1.06, skill: 0.97 },
  { name: 'Coral', colour: '#ff6b57', dark: '#b83a2a', shape: 'coupe', topSpeed: 622, accel: 500, grip: 0.98, skill: 0.94 },
  { name: 'Violet', colour: '#9b7bff', dark: '#5f43c4', shape: 'tourer', topSpeed: 584, accel: 455, grip: 1.10, skill: 0.99 },
  { name: 'Fern', colour: '#7ed957', dark: '#4a9a2e', shape: 'dart', topSpeed: 636, accel: 520, grip: 0.93, skill: 0.90 },
];

export const PLAYER_PROFILE = {
  name: 'You', colour: '#ffb020', dark: '#a86e00', shape: 'coupe', topSpeed: 640, accel: 520, grip: 1.0, skill: 1.0,
};

// A car is a point on the track plus a heading, speed and race state.
export function makeCar(profile, index) {
  return {
    index,
    profile,
    isPlayer: index === 0,
    x: 0, y: 0, angle: 0,
    speed: 0,
    slide: 0,          // lateral drift velocity, for skid marks and feel
    lap: 1,
    s: 0,              // distance along the loop this lap
    sampleIndex: 0,
    offTrack: false,
    finished: false,
    finishTime: null,
    lapTimes: [],
    lapStart: 0,
    totalProgress: 0,  // lap * length + s, for ranking
    targetOffset: 0,   // AI: where across the track it aims
    brakeZone: false,
    skid: false,
    flash: 0,          // hit flash timer
  };
}

// Grid slots: two rows behind the line, player at the back for a fight through.
export function gridSlot(slot, trackLength) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  return { s: trackLength - 46 - row * 52, offset: side * 26 };
}

// Deterministic PRNG so screenshot states reproduce exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
