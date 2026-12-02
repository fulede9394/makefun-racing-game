// Render: everything drawn on the canvas — the bay, the grass, the asphalt,
// the kerbs and braking chevrons, the cars with their own silhouettes, skid
// marks, speed lines, and the minimap.

import { TRACK, CENTRELINE, TRACK_LENGTH, pointAt } from './track.js';

const SAMPLES = CENTRELINE.samples;

// Skid marks laid down by drifting cars, fading over a few seconds.
export const skidMarks = [];
export function addSkidMark(x, y, angle) {
  skidMarks.push({ x, y, angle, life: 1 });
  if (skidMarks.length > 500) skidMarks.splice(0, skidMarks.length - 500);
}
export function ageSkidMarks(dt) {
  for (let i = skidMarks.length - 1; i >= 0; i--) {
    skidMarks[i].life -= dt * 0.18;
    if (skidMarks[i].life <= 0) skidMarks.splice(i, 1);
  }
}

// The camera follows the player with a little look-ahead; zoomed to keep the
// road readable while the loop's shape stays visible around the edges.
export function cameraFor(player, viewWidth, viewHeight) {
  const look = 130;
  const cx = player.x + Math.cos(player.angle) * look;
  const cy = player.y + Math.sin(player.angle) * look;
  const zoom = 0.62;
  return { x: cx, y: cy, zoom, viewWidth, viewHeight };
}

export function drawWorld(ctx, cam, cars, raceTime) {
  ctx.save();
  ctx.clearRect(0, 0, cam.viewWidth, cam.viewHeight);
  ctx.translate(cam.viewWidth / 2, cam.viewHeight / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx);
  drawTrack(ctx);
  drawSkids(ctx);
  drawStartLine(ctx);
  for (const car of cars) drawCar(ctx, car);
  ctx.restore();
  drawSpeedLines(ctx, cars[0]);
}

function drawGround(ctx) {
  // Grass.
  ctx.fillStyle = '#4a8a4f';
  ctx.fillRect(-400, -400, TRACK.worldWidth + 800, TRACK.worldHeight + 800);
  // Mown stripes across the infield.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = -400; x < TRACK.worldWidth + 800; x += 160) {
    ctx.fillRect(x, -400, 80, TRACK.worldHeight + 800);
  }
  // The bay along the bottom edge, with wave lines.
  ctx.fillStyle = '#2f7fb8';
  ctx.fillRect(-400, 1420, TRACK.worldWidth + 800, 480);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  for (let y = 1460; y < 1900; y += 46) {
    ctx.beginPath();
    for (let x = -400; x < TRACK.worldWidth + 800; x += 60) {
      const yy = y + Math.sin(x * 0.02 + y) * 6;
      if (x === -400) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // Sandy beach between the grass and the water.
  ctx.fillStyle = '#e8d5a3';
  ctx.fillRect(-400, 1380, TRACK.worldWidth + 800, 42);
  // A few trees in the infield.
  ctx.fillStyle = '#2e6b34';
  const trees = [[760, 700], [1120, 900], [1500, 720], [900, 560], [1750, 980], [620, 980], [1350, 1050]];
  for (const [x, y] of trees) {
    ctx.beginPath(); ctx.arc(x, y, 26, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x - 14, y + 10, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 16, y + 8, 16, 0, Math.PI * 2); ctx.fill();
  }
}

function traceCentreline(ctx) {
  ctx.beginPath();
  ctx.moveTo(SAMPLES[0].x, SAMPLES[0].y);
  for (let i = 1; i < SAMPLES.length; i++) ctx.lineTo(SAMPLES[i].x, SAMPLES[i].y);
  ctx.closePath();
}

function drawTrack(ctx) {
  // Run-off gravel, then asphalt, then edge lines and a dashed centre line.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  traceCentreline(ctx);
  ctx.strokeStyle = '#b8a88a';
  ctx.lineWidth = TRACK.width + 26;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#3a3f45';
  ctx.lineWidth = TRACK.width;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 4;
  ctx.stroke();
  traceCentreline(ctx);
  ctx.strokeStyle = '#3a3f45';
  ctx.lineWidth = TRACK.width - 10;
  ctx.stroke();
  // Dashed centre line.
  ctx.setLineDash([34, 30]);
  traceCentreline(ctx);
  ctx.strokeStyle = 'rgba(244,241,230,0.55)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white kerbs on the sharpest bends.
  for (let i = 0; i < SAMPLES.length; i += 2) {
    const p = SAMPLES[i];
    if (Math.abs(p.curvature) < 0.055) continue;
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    const side = p.curvature > 0 ? 1 : -1;
    const cx = p.x + nx * side * (TRACK.width / 2 - 2);
    const cy = p.y + ny * side * (TRACK.width / 2 - 2);
    ctx.fillStyle = (Math.floor(i / 6) % 2 === 0) ? '#e23b2e' : '#f4f1e6';
    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // Yellow braking chevrons before the hairpin (s ~ where curvature spikes left).
  drawBrakingChevrons(ctx);
}

function drawBrakingChevrons(ctx) {
  // Find the hairpin: the sample with the strongest left-hand curvature.
  let hairpin = 0;
  let worst = 0;
  for (let i = 0; i < SAMPLES.length; i++) {
    if (SAMPLES[i].curvature > worst) { worst = SAMPLES[i].curvature; hairpin = i; }
  }
  ctx.fillStyle = '#ffd23e';
  for (let k = 1; k <= 3; k++) {
    const idx = (hairpin - k * 14 + SAMPLES.length * 2) % SAMPLES.length;
    const p = SAMPLES[idx];
    const nx = -Math.sin(p.angle);
    const ny = Math.cos(p.angle);
    for (const off of [-30, 0, 30]) {
      ctx.save();
      ctx.translate(p.x + nx * off, p.y + ny * off);
      ctx.rotate(p.angle);
      ctx.beginPath();
      ctx.moveTo(10, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawSkids(ctx) {
  for (const m of skidMarks) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.fillStyle = `rgba(20,20,20,${0.5 * m.life})`;
    ctx.fillRect(-9, -3, 18, 6);
    ctx.restore();
  }
}

function drawStartLine(ctx) {
  const p = pointAt(0);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  const half = TRACK.width / 2;
  const rows = 2;
  const cols = 8;
  const cell = (half * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - rows / 2 + 0.5) * 10;
      const across = -half + (c + 0.5) * cell;
      const x = p.x + Math.cos(p.angle) * along + nx * across;
      const y = p.y + Math.sin(p.angle) * along + ny * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f4f1e6';
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(p.angle);
      ctx.fillRect(-5, -cell / 2, 10, cell);
      ctx.restore();
    }
  }
}

// Four silhouettes, told apart at a glance: coupe, hatch, tourer, dart.
function drawCar(ctx, car) {
  const p = car.profile;
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(2, 4, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  // Body by silhouette.
  ctx.fillStyle = p.colour;
  ctx.strokeStyle = p.dark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (p.shape === 'hatch') {
    ctx.moveTo(24, -11); ctx.lineTo(10, -13); ctx.lineTo(-18, -13); ctx.lineTo(-24, -8);
    ctx.lineTo(-24, 8); ctx.lineTo(-18, 13); ctx.lineTo(10, 13); ctx.lineTo(24, 11); ctx.closePath();
  } else if (p.shape === 'tourer') {
    ctx.moveTo(26, -10); ctx.lineTo(14, -13); ctx.lineTo(-14, -13); ctx.lineTo(-26, -9);
    ctx.lineTo(-26, 9); ctx.lineTo(-14, 13); ctx.lineTo(14, 13); ctx.lineTo(26, 10); ctx.closePath();
  } else if (p.shape === 'dart') {
    ctx.moveTo(30, 0); ctx.lineTo(12, -11); ctx.lineTo(-20, -12); ctx.lineTo(-26, -6);
    ctx.lineTo(-26, 6); ctx.lineTo(-20, 12); ctx.lineTo(12, 11); ctx.closePath();
  } else { // coupe
    ctx.moveTo(27, -9); ctx.lineTo(8, -13); ctx.lineTo(-16, -12); ctx.lineTo(-25, -7);
    ctx.lineTo(-25, 7); ctx.lineTo(-16, 12); ctx.lineTo(8, 13); ctx.lineTo(27, 9); ctx.closePath();
  }
  ctx.fill(); ctx.stroke();
  // Windshield, roof and spoiler.
  ctx.fillStyle = '#18242e';
  ctx.beginPath(); ctx.ellipse(2, 0, 11, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.dark;
  if (p.shape === 'tourer') ctx.fillRect(-24, -13, 5, 26);
  else ctx.fillRect(-26, -12, 4, 24);
  // Headlights.
  ctx.fillStyle = '#fff6c8';
  ctx.fillRect(23, -9, 3, 4);
  ctx.fillRect(23, 5, 3, 4);
  // Number roundel on the roof.
  ctx.fillStyle = '#f4f1e6';
  ctx.beginPath(); ctx.arc(-2, 0, 6.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 9px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.index + 1), -2, 0.5);
  // Hit flash.
  if (car.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${Math.min(0.7, car.flash * 2)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Player marker: a small amber chevron above the car.
  if (car.isPlayer) {
    ctx.rotate(-car.angle);
    ctx.fillStyle = '#ffb020';
    ctx.beginPath();
    ctx.moveTo(0, -30); ctx.lineTo(-7, -40); ctx.lineTo(7, -40); ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawSpeedLines(ctx, player) {
  if (!player || Math.abs(player.speed) < 430) return;
  const strength = Math.min(1, (Math.abs(player.speed) - 430) / 200);
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.save();
  ctx.strokeStyle = `rgba(255,255,255,${0.35 * strength})`;
  ctx.lineWidth = 2;
  const cx = w / 2;
  const cy = h / 2;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + player.angle * 0.1;
    const r0 = Math.max(w, h) * 0.42;
    const r1 = r0 + 46 + strength * 40;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

// The whole loop at a glance, with a dot per car.
export function drawMinimap(canvas, cars) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const scale = Math.min((w - 16) / TRACK.worldWidth, (h - 16) / TRACK.worldHeight);
  const ox = (w - TRACK.worldWidth * scale) / 2;
  const oy = (h - TRACK.worldHeight * scale) / 2;
  ctx.beginPath();
  for (let i = 0; i < SAMPLES.length; i++) {
    const x = ox + SAMPLES[i].x * scale;
    const y = oy + SAMPLES[i].y * scale;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.strokeStyle = '#8fa89a';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.strokeStyle = '#f4f1e6';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (const car of cars) {
    ctx.fillStyle = car.profile.colour;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
}
