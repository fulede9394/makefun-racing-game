// HUD: the DOM readouts that sit off the road — lap, speed, position, time,
// best lap — plus the countdown banner and the results table.

import { TRACK } from './track.js';

const $ = (id) => document.getElementById(id);

export function formatTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export function formatLapTime(seconds) {
  if (seconds == null || !Number.isFinite(seconds)) return '—';
  return `${seconds.toFixed(2)}s`;
}

export function updateHud(state) {
  const player = state.cars[0];
  $('hud-lap').textContent = `${Math.min(player.lap, TRACK.laps)}/${TRACK.laps}`;
  $('hud-speed').textContent = String(Math.round(Math.abs(player.speed) * 0.36));
  $('hud-pos').textContent = `P${state.position} / ${state.cars.length}`;
  $('hud-time').textContent = formatTime(state.raceTime);
  $('hud-best').textContent = `BEST ${formatLapTime(state.bestLap)}`;
  $('hud-gear').textContent = player.offTrack ? 'OFF TRACK — SLOW' : (player.skid ? 'DRIFTING' : (state.phase === 'racing' ? 'FULL THROTTLE' : 'READY'));
}

export function showBanner(text, small = false) {
  const banner = $('banner');
  banner.textContent = text;
  banner.classList.toggle('small', small);
  banner.classList.remove('hidden');
}

export function hideBanner() {
  $('banner').classList.add('hidden');
}

export function showMenu() {
  $('menu').classList.remove('hidden');
  $('results').classList.add('hidden');
  hideBanner();
}

export function hideMenu() {
  $('menu').classList.add('hidden');
}

export function showResults(state) {
  const table = $('results-table');
  const rows = state.standings.map((entry, i) => {
    const time = entry.finishTime == null ? '—' : formatTime(entry.finishTime);
    const best = entry.bestLap == null ? '—' : formatLapTime(entry.bestLap);
    const me = entry.car.isPlayer ? ' class="me"' : '';
    return `<tr${me}><td class="pos">P${i + 1}</td><td>${entry.car.profile.name}</td><td>${time}</td><td>best ${best}</td></tr>`;
  }).join('');
  table.innerHTML = rows;
  const me = state.standings.findIndex((e) => e.car.isPlayer);
  $('results-title').textContent = me === 0 ? 'YOU WIN THE COAST LOOP!' : 'RACE COMPLETE';
  $('results-sub').textContent = me === 0
    ? `Victory in ${formatTime(state.standings[0].finishTime)} — the harbour is yours.`
    : `You finished P${me + 1} of ${state.cars.length} — ${formatTime(state.standings[me].finishTime)}.`;
  $('results').classList.remove('hidden');
  hideBanner();
}

export function hideResults() {
  $('results').classList.add('hidden');
}
