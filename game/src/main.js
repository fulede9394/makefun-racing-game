// Harbourlight Coast Loop — boot, race state machine, game loop, and the
// deterministic screenshot states (?shot=start|race|corner|finish).

import { TRACK, TRACK_LENGTH, CENTRELINE, pointAt, nearestSample } from './track.js';
import { PLAYER_PROFILE, RIVAL_PROFILES, makeCar, gridSlot, mulberry32 } from './cars.js';
import { stepPlayerCar, stepRivalCar, resolveCarBumps } from './physics.js';
import { drawWorld, drawMinimap, cameraFor, addSkidMark, ageSkidMarks, skidMarks } from './render.js';
import { updateHud, showBanner, hideBanner, showMenu, hideMenu, showResults, hideResults, formatTime } from './hud.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const minimap = document.getElementById('minimap');
const input = makeInput();
const audio = makeAudio();

const params = new URLSearchParams(window.location.search);
const SHOT = params.get('shot');

const state = {
  phase: 'menu', // menu | countdown | racing | finished
  cars: [],
  raceTime: 0,
  countdown: 0,
  lastCount: 4,
  bestLap: null,
  position: 5,
  standings: [],
  frozen: false, // screenshot states hold one frame
};

function placeOnGrid(car, slot) {
  const grid = gridSlot(slot, TRACK_LENGTH);
  const p = pointAt(grid.s);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * grid.offset;
  car.y = p.y + ny * grid.offset;
  car.angle = p.angle;
  car.s = grid.s;
  car.sampleIndex = nearestSample(car.x, car.y, 0).index;
  car.totalProgress = (car.lap - 1) * TRACK_LENGTH + car.s;
}

function buildField() {
  state.cars = [makeCar(PLAYER_PROFILE, 0)];
  RIVAL_PROFILES.forEach((profile, i) => state.cars.push(makeCar(profile, i + 1)));
  const order = [4, 3, 2, 1, 0]; // player starts at the back
  const random = mulberry32(20261202);
  state.cars.forEach((car) => {
    placeOnGrid(car, order.indexOf(car.index));
    car.targetOffset = (random() - 0.5) * 44;
  });
}

function startCountdown() {
  buildField();
  state.phase = 'countdown';
  state.countdown = 3.2;
  state.lastCount = 4;
  state.raceTime = 0;
  state.bestLap = null;
  state.standings = [];
  skidMarks.length = 0;
  hideMenu();
  hideResults();
  audio.unlock();
}

function beginRace() {
  state.phase = 'racing';
  for (const car of state.cars) car.lapStart = 0;
  hideBanner();
  showBanner('GO!', true);
  audio.countBeep(true);
  setTimeout(hideBanner, 700);
}

function finishRace() {
  state.phase = 'finished';
  const player = state.cars[0];
  player.finished = true;
  player.finishTime = state.raceTime;
  const standings = [...state.cars]
    .sort((a, b) => (b.finished - a.finished) || (b.totalProgress - a.totalProgress))
    .map((car) => ({
      car,
      finishTime: car.finishTime ?? state.raceTime + (car.totalProgress < player.totalProgress ? (player.totalProgress - car.totalProgress) / 420 : 0),
      bestLap: car.lapTimes.length ? Math.min(...car.lapTimes) : null,
    }));
  // Rivals that never crossed the line get staggered times behind the winner.
  standings.forEach((entry, i) => {
    if (!entry.car.finished) entry.finishTime = standings[0].finishTime + (i + 1) * 3.7 + (entry.car.index % 3) * 0.9;
  });
  state.standings = standings;
  audio.finish();
  showResults(state);
}

function stepRace(dt) {
  const player = state.cars[0];
  if (state.phase === 'countdown') {
    state.countdown -= dt;
    const shown = Math.ceil(state.countdown);
    if (shown !== state.lastCount && shown > 0) {
      state.lastCount = shown;
      showBanner(String(shown));
      audio.countBeep(false);
    }
    if (state.countdown <= 0) beginRace();
    return;
  }
  if (state.phase !== 'racing') return;
  state.raceTime += dt;
  stepPlayerCar(player, input.state, dt);
  for (let i = 1; i < state.cars.length; i++) {
    stepRivalCar(state.cars[i], dt, player.totalProgress, mulberry32(7 + i));
  }
  resolveCarBumps(state.cars);
  for (const car of state.cars) {
    if (car.flash > 0) car.flash -= dt;
    if (car.skid) {
      const bx = car.x - Math.cos(car.angle) * 20;
      const by = car.y - Math.sin(car.angle) * 20;
      addSkidMark(bx, by, car.angle);
    }
    if (car.lapCrossed && !car.finished) {
      const lapTime = state.raceTime - car.lapStart;
      car.lapTimes.push(lapTime);
      car.lapStart = state.raceTime;
      if (car.isPlayer) {
        if (state.bestLap == null || lapTime < state.bestLap) state.bestLap = lapTime;
        if (car.lap === TRACK.laps) showBanner('FINAL LAP', true);
        else showBanner(`LAP ${car.lap}`, true);
        setTimeout(hideBanner, 900);
      }
      if (car.lap > TRACK.laps && !car.finished) {
        car.finished = true;
        car.finishTime = state.raceTime;
        if (car.isPlayer) finishRace();
      }
    }
  }
  ageSkidMarks(dt);
  // Live position from total progress.
  const ordered = [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress);
  state.position = ordered.indexOf(player) + 1;
  audio.setEngine(player.speed, input.state.up);
}

function render() {
  const cam = cameraFor(state.cars[0], canvas.width, canvas.height);
  drawWorld(ctx, cam, state.cars, state.raceTime);
  drawMinimap(minimap, state.cars);
  updateHud(state);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) stepRace(dt);
  render();
  requestAnimationFrame(loop);
}

// Deterministic screenshot states: set the race up mid-action and hold it.
function applyShot(shot) {
  const random = mulberry32(99);
  if (shot === 'start') {
    buildField();
    state.phase = 'countdown';
    state.countdown = 2.9;
    state.lastCount = 3;
    showBanner('3');
    state.frozen = true;
    hideMenu();
    return;
  }
  if (shot === 'race' || shot === 'corner') {
    buildField();
    state.phase = 'racing';
    state.raceTime = shot === 'race' ? 94.2 : 31.6;
    state.bestLap = 45.13;
    const player = state.cars[0];
    const baseS = shot === 'race' ? TRACK_LENGTH * 0.45 : TRACK_LENGTH * 0.78;
    // Spread the field along the track around the player.
    const spreads = [0, -260, -180, 210, 340];
    state.cars.forEach((car, i) => {
      const s = baseS + spreads[i];
      const p = pointAt(s);
      const off = (random() - 0.5) * 50;
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      car.x = p.x + nx * off;
      car.y = p.y + ny * off;
      car.angle = p.angle + (random() - 0.5) * 0.12;
      car.s = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
      car.sampleIndex = nearestSample(car.x, car.y, 0).index;
      car.lap = shot === 'race' ? 2 : 1;
      car.speed = shot === 'race' ? 512 : 305;
      car.totalProgress = (car.lap - 1) * TRACK_LENGTH + car.s;
      car.lapStart = 0;
      car.slide = shot === 'corner' && car.isPlayer ? 120 : 0;
      car.skid = shot === 'corner' && car.isPlayer;
    });
    // Seed some skid marks behind the player for the corner shot.
    if (shot === 'corner') {
      for (let k = 1; k <= 14; k++) {
        const p = pointAt(baseS - k * 16);
        addSkidMark(p.x - Math.sin(p.angle) * 14, p.y + Math.cos(p.angle) * 14, p.angle);
      }
    }
    const ordered = [...state.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    state.position = ordered.indexOf(player) + 1;
    state.frozen = true;
    hideMenu();
    return;
  }
  if (shot === 'finish') {
    buildField();
    state.phase = 'finished';
    state.raceTime = 142.8;
    state.bestLap = 44.62;
    const times = [142.8, 146.5, 150.2, 154.9, 159.4];
    const order = [0, 1, 2, 3, 4];
    state.cars.forEach((car, i) => {
      car.finished = true;
      car.finishTime = times[order.indexOf(car.index)];
      car.lapTimes = [46.1, 45.0, 44.62].slice(0, 3);
      car.lap = 4;
    });
    state.standings = order.map((idx) => ({
      car: state.cars[idx],
      finishTime: times[idx],
      bestLap: idx === 0 ? 44.62 : 45.4 + idx * 0.8,
    }));
    state.position = 1;
    state.frozen = true;
    hideMenu();
    showResults(state);
  }
}

// Test hook: the play-test reads race state from here.
window.__race = state;

document.getElementById('start-btn').addEventListener('click', () => { audio.unlock(); startCountdown(); });
document.getElementById('restart-btn').addEventListener('click', () => startCountdown());
window.addEventListener('race:confirm', () => { if (state.phase === 'menu') startCountdown(); });
window.addEventListener('race:restart', () => { if (state.phase === 'racing' || state.phase === 'finished' || state.phase === 'countdown') startCountdown(); });
window.addEventListener('race:mute', () => audio.toggleMute());
canvas.addEventListener('click', () => audio.unlock());

if (SHOT) {
  applyShot(SHOT);
} else {
  buildField();
  showMenu();
}
requestAnimationFrame(loop);
