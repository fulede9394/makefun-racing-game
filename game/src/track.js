// Harbourlight Coast Loop — the track: a closed centreline, its samples and helpers.
// The loop hugs the bay along the bottom straight, climbs through fast right-hand
// sweepers, then dives into a tight left hairpin before the run back to the line.

export const TRACK = {
  width: 116,
  laps: 3,
  worldWidth: 2400,
  worldHeight: 1500,
  startS: 0,
};

// Control points of the loop, clockwise. The hairpin lives on the left side
// (points 9-11); the bottom straight is the start/finish.
const CONTROL_POINTS = [
  [420, 1180], [900, 1290], [1450, 1280], [1900, 1140],
  [2140, 900], [2100, 620], [1880, 400], [1450, 300],
  [1000, 310], [640, 420], [460, 640], [400, 880],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sample the closed spline into evenly spaced points with arc-length data.
export function sampleCentreline(points, perSpan = 48) {
  const n = points.length;
  const raw = [];
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let k = 0; k < perSpan; k++) raw.push(catmullRom(p0, p1, p2, p3, k / perSpan));
  }
  // Resample to near-uniform spacing so distance along the track is honest.
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) {
    const a = raw[i - 1];
    const b = raw[i % raw.length];
    cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = cum[raw.length];
  const step = total / 720;
  const samples = [];
  let j = 0;
  for (let s = 0; s < total; s += step) {
    while (cum[j + 1] < s) j++;
    const a = raw[j % raw.length];
    const b = raw[(j + 1) % raw.length];
    const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]);
    samples.push({ x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, s });
  }
  // Heading and curvature per sample, from neighbours.
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const a = samples[(i - 2 + count) % count];
    const b = samples[(i + 2) % count];
    samples[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
    let d = samples[(i + 2) % count].angle - samples[(i - 2 + count) % count].angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    samples[i].curvature = d;
  }
  return { samples, length: total };
}

export const CENTRELINE = sampleCentreline(CONTROL_POINTS);
export const TRACK_LENGTH = CENTRELINE.length;
const SAMPLES = CENTRELINE.samples;
const COUNT = SAMPLES.length;

function wrapIndex(i) {
  return ((i % COUNT) + COUNT) % COUNT;
}

// Point and heading at distance s along the loop.
export function pointAt(s) {
  const wrapped = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  const idx = Math.floor((wrapped / TRACK_LENGTH) * COUNT);
  const a = SAMPLES[idx];
  const b = SAMPLES[wrapIndex(idx + 1)];
  const f = ((wrapped / TRACK_LENGTH) * COUNT) - idx;
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    angle: a.angle,
    curvature: a.curvature,
  };
}

// Nearest centreline sample to (x, y); hint keeps the search local and cheap.
export function nearestSample(x, y, hint = 0) {
  let best = hint;
  let bestD = Infinity;
  const window = 60;
  for (let k = -window; k <= window; k++) {
    const i = wrapIndex(hint + k);
    const p = SAMPLES[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  if (bestD > 120 * 120) {
    // Far from the hint (respawn / teleport): fall back to a full scan.
    for (let i = 0; i < COUNT; i++) {
      const p = SAMPLES[i];
      const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
      if (d < bestD) { bestD = d; best = i; }
    }
  }
  const p = SAMPLES[best];
  return { index: best, s: p.s, dist: Math.sqrt(bestD), angle: p.angle, curvature: p.curvature };
}

// Signed lateral offset from the centreline: + is left of travel direction.
export function lateralOffset(x, y, sample) {
  const p = SAMPLES[sample.index];
  const dx = x - p.x;
  const dy = y - p.y;
  return -Math.sin(p.angle) * dx + Math.cos(p.angle) * dy;
}

// Distance (in metres of track) from s to the start/finish line, going forward.
export function distanceToLine(s) {
  return ((TRACK_LENGTH - s) % TRACK_LENGTH + TRACK_LENGTH) % TRACK_LENGTH;
}
