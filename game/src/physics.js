// Physics: arcade car movement — acceleration, braking, steering that bites
// harder at low speed, off-track drag, drift, and gentle car-to-car nudges.

import { TRACK, TRACK_LENGTH, nearestSample, lateralOffset, pointAt } from './track.js';

const OFFTRACK_LIMIT = TRACK.width / 2 + 6;   // half-width plus a little kerb
const CAR_RADIUS = 17;

// One simulation step for a car the player drives.
export function stepPlayerCar(car, input, dt) {
  const p = car.profile;
  const onRoad = Math.abs(lateralOffset(car.x, car.y, nearestSample(car.x, car.y, car.sampleIndex))) < OFFTRACK_LIMIT;
  car.offTrack = !onRoad;

  const top = p.topSpeed * (car.offTrack ? 0.42 : 1);
  if (input.up) car.speed += p.accel * dt;
  if (input.down) car.speed -= (car.speed > 8 ? 920 : 260) * dt; // brake, or reverse from stop
  if (input.handbrake) car.speed -= 620 * dt;
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.14) * dt; // drag
  if (car.speed < -120) car.speed = -120;
  if (car.speed > top) car.speed = top;
  if (!input.up && !input.down && Math.abs(car.speed) < 6) car.speed = 0;

  const steerAuthority = 2.35 * Math.min(1, Math.abs(car.speed) / 260 + 0.25);
  const grip = p.grip * (car.offTrack ? 0.55 : 1);
  const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0);
  const dir = car.speed >= 0 ? 1 : -1;
  car.angle += steer * steerAuthority * grip * dt * dir * Math.min(1, Math.abs(car.speed) / 90 + 0.15);

  // Drift: hard steering at speed builds lateral slide, which bleeds speed.
  const wantSlide = steer !== 0 && Math.abs(car.speed) > 380 && !input.handbrake ? steer * 120 : 0;
  const targetSlide = input.handbrake && Math.abs(car.speed) > 240 ? steer * 260 : wantSlide;
  car.slide += (targetSlide - car.slide) * Math.min(1, 6 * dt);
  if (Math.abs(car.slide) > 60) car.speed -= Math.abs(car.slide) * 0.12 * dt;
  car.skid = Math.abs(car.slide) > 70;

  const nx = Math.cos(car.angle);
  const ny = Math.sin(car.angle);
  const px = -ny;
  const py = nx;
  car.x += (nx * car.speed + px * car.slide) * dt;
  car.y += (ny * car.speed + py * car.slide) * dt;
  updateTrackState(car);
}

// One simulation step for an AI rival: chase a point ahead on the centreline,
// brake early for sharp curvature, and rubber-band gently to keep the field close.
export function stepRivalCar(car, dt, playerProgress, random) {
  const p = car.profile;
  const lookAhead = 150 + Math.abs(car.speed) * 0.32;
  const target = pointAt(car.s + lookAhead);
  // Weave a little so rivals don't all run the same line.
  const wobble = Math.sin(car.totalProgress * 0.004 + car.index * 2.1) * 18;
  const aimOffset = car.targetOffset + wobble;
  const tx = target.x - Math.sin(target.angle) * aimOffset;
  const ty = target.y + Math.cos(target.angle) * aimOffset;
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  let diff = wantAngle - car.angle;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  const steer = Math.max(-1, Math.min(1, diff * 2.2));

  // Brake for the corner ahead: the sharper the bend, the earlier and harder.
  const ahead = pointAt(car.s + 190);
  const bend = Math.abs(ahead.curvature);
  let targetSpeed = p.topSpeed * p.skill;
  if (bend > 0.10) targetSpeed = Math.min(targetSpeed, 300);
  else if (bend > 0.055) targetSpeed = Math.min(targetSpeed, 430);
  else if (bend > 0.03) targetSpeed = Math.min(targetSpeed, 520);
  // Rubber-band: a rival far behind the player gains a little, one far ahead eases off.
  const gap = playerProgress - car.totalProgress;
  if (gap > 700) targetSpeed *= 1.05;
  else if (gap < -700) targetSpeed *= 0.95;
  car.brakeZone = targetSpeed < p.topSpeed * 0.8;

  if (car.speed < targetSpeed) car.speed += p.accel * dt;
  else car.speed -= 700 * dt;
  car.speed -= car.speed * 0.12 * dt;

  const steerAuthority = 2.1 * Math.min(1, Math.abs(car.speed) / 260 + 0.3);
  car.angle += steer * steerAuthority * p.grip * dt;
  car.slide *= Math.max(0, 1 - 5 * dt);
  car.skid = Math.abs(steer) > 0.85 && car.speed > 420;

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  updateTrackState(car);
}

// Recompute a car's place on the track after it moved; count laps at the line.
function updateTrackState(car) {
  const prevS = car.s;
  const near = nearestSample(car.x, car.y, car.sampleIndex);
  car.sampleIndex = near.index;
  car.s = near.s;
  // Wrapped past the line forward: previous s near the end, new s near the start.
  if (prevS > TRACK_LENGTH * 0.85 && car.s < TRACK_LENGTH * 0.15) {
    car.lap += 1;
    car.lapCrossed = true;
  } else {
    car.lapCrossed = false;
  }
  car.totalProgress = (car.lap - 1) * TRACK_LENGTH + car.s;
}

// Soft circle push so cars can't drive through each other.
export function resolveCarBumps(cars) {
  for (let i = 0; i < cars.length; i++) {
    for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i];
      const b = cars[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = CAR_RADIUS * 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const ux = dx / d;
        const uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const exchange = (a.speed - b.speed) * 0.12;
        a.speed -= exchange; b.speed += exchange;
        a.flash = 0.25; b.flash = 0.25;
      }
    }
  }
}
