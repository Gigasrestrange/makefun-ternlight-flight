// The head-up display: heading tape, speed and altitude tapes with boxed readouts, the mission
// card, score, throttle, fuel and hull bars, warnings, and the marker that points at the next goal.
import { clamp, compassDegrees, DEG } from '../math/scalar.js';
import { AMBER, CREAM, CYAN, DIM, GREEN, NIGHT, RED, box, grouped, plate, shape, text } from './drawing.js';

const COMPASS = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

// The heading tape across the top, with the boxed heading under its centre mark.
function headingTape(ctx, cx, y, heading) {
  const width = 460, degrees = heading / DEG;
  plate(ctx, cx - width / 2, y, width, 40);
  ctx.save();
  ctx.clip();
  for (let d = Math.floor((degrees - 52) / 5) * 5; d <= degrees + 52; d += 5) {
    const x = cx + (d - degrees) * (width / 100), wrapped = ((d % 360) + 360) % 360;
    ctx.fillStyle = CREAM;
    ctx.fillRect(x - 1, y + 28, 2, wrapped % 10 ? 6 : 12);
    if (wrapped % 45 === 0) text(ctx, COMPASS[wrapped], x, y + 14, 19, AMBER, 'center', false, 800);
    else if (wrapped % 30 === 0) text(ctx, String(wrapped).padStart(3, '0'), x, y + 15, 15, CREAM, 'center');
  }
  ctx.restore();
  shape(ctx, [[cx, y + 46], [cx - 9, y + 58], [cx + 9, y + 58]], AMBER);
  plate(ctx, cx - 84, y + 58, 168, 42, AMBER, NIGHT);
  text(ctx, 'HDG', cx - 70, y + 80, 18, AMBER, 'left', false, 800);
  text(ctx, `${String(compassDegrees(heading)).padStart(3, '0')}°`, cx + 72, y + 80, 30, CREAM, 'right', false, 800);
}

// A vertical tape with a boxed readout. `side` -1 puts the ticks on its right edge (speed, on
// the left of the screen), +1 on its left edge (altitude). `bands` are red ranges [from, to].
function tape(ctx, x, cy, side, name, unit, value, step, perUnit, danger, bands = []) {
  const width = 104, height = 280, top = cy - height / 2, edge = side < 0 ? x + width : x;
  plate(ctx, x, top, width, height);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = 'rgba(255, 80, 60, 0.85)';
  for (const [from, to] of bands) ctx.fillRect(side < 0 ? edge - 7 : edge, cy - (to - value) * perUnit, 7, (to - from) * perUnit);
  const reach = height / 2 / perUnit;
  for (let v = Math.max(0, Math.floor((value - reach) / step) * step); v <= value + reach; v += step) {
    const y = cy - (v - value) * perUnit, major = Math.round(v / step) % 2 === 0, length = major ? 16 : 9;
    ctx.fillStyle = CREAM;
    ctx.fillRect(side < 0 ? edge - length : edge, y - 1, length, 2);
    if (major) text(ctx, grouped(v), edge + side * 22, y, 16, DIM, side < 0 ? 'right' : 'left', false, 600);
  }
  ctx.restore();
  plate(ctx, x - 8, cy - 28, width + 16, 56, danger ? RED : AMBER, NIGHT);
  text(ctx, grouped(value), x + width - 2, cy + 1, 36, danger ? RED : CREAM, 'right', false, 800);
  text(ctx, name, x + 4, top - 15, 21, AMBER, 'left', true, 800);
  text(ctx, unit, x + width - 4, top - 15, 15, CYAN, 'right', true);
}

// A labelled bar: throttle, fuel, hull.
function meter(ctx, x, y, name, fraction, value, colour) {
  text(ctx, name, x, y, 14, AMBER, 'left', false, 800);
  box(ctx, x + 58, y - 7, 144, 14, 4, 'rgba(6, 12, 18, 0.7)', 'rgba(255, 255, 255, 0.28)', 1);
  if (fraction > 0.01) box(ctx, x + 60, y - 5, clamp(fraction, 0, 1) * 140, 10, 3, colour);
  text(ctx, value, x + 264, y, 15, CREAM, 'right');
}

// Throttle, fuel and hull bars and four state lamps.
function systems(ctx, x, y, data) {
  plate(ctx, x, y, 292, 124);
  meter(ctx, x + 14, y + 22, 'THR', data.throttle, `${Math.round(data.throttle * 100)}%`, '#ffb54a');
  meter(ctx, x + 14, y + 49, 'FUEL', data.fuelLitres / data.tankLitres, `${data.fuelLitres.toFixed(0)} L`, data.fuelLitres < 12 ? RED : '#7fe0ff');
  meter(ctx, x + 14, y + 76, 'HULL', data.hull / 100, `${Math.round(data.hull)}%`, data.hull < 40 ? RED : GREEN);
  [['FLAPS', data.flaps, AMBER], ['BRAKE', data.brake, RED], ['GROUND', data.onGround, GREEN], ['MOUSE', data.mouseYoke, CYAN]].forEach(([name, lit, colour], i) => {
    box(ctx, x + 14 + i * 68, y + 95, 62, 20, 5, lit ? colour : 'rgba(255, 255, 255, 0.08)');
    text(ctx, name, x + 45 + i * 68, y + 106, 11, lit ? '#101418' : 'rgba(246, 240, 224, 0.5)', 'center', false, 800);
  });
}

// A bracket round the goal when it is in view; an arrow at the screen's edge when it is not.
function goalMarker(ctx, w, h, goal) {
  const caption = `${goal.label}  ${goal.rangeText}`;
  if (goal.depth > 0 && Math.abs(goal.x) < 1 && Math.abs(goal.y) < 1) {
    const x = (goal.x * 0.5 + 0.5) * w, y = (0.5 - goal.y * 0.5) * h, size = clamp(goal.pixels, 16, 240);
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) shape(ctx, [[x + sx * size, y + sy * (size - 12)], [x + sx * size, y + sy * size], [x + sx * (size - 12), y + sy * size]], null, AMBER, 2.5);
    text(ctx, caption, x, y - size - 16, 17, AMBER, 'center', true, 800);
    return;
  }
  // Behind the aircraft the projection flips: point the arrow the way to turn.
  const dx = goal.depth > 0 ? goal.x : -goal.x, dy = goal.depth > 0 ? -goal.y : Math.abs(goal.y) + 0.4, length = Math.hypot(dx, dy) || 1;
  const x = clamp(w / 2 + (dx / length) * w * 0.6, 70, w - 70), y = clamp(h / 2 + (dy / length) * h * 0.6, 140, h - 160);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(dy, dx));
  shape(ctx, [[24, 0], [-10, -15], [-3, 0], [-10, 15]], AMBER, 'rgba(4, 10, 16, 0.8)');
  ctx.restore();
  text(ctx, caption, clamp(x, 120, w - 120), y + 32, 15, AMBER, 'center', true, 800);
}

// Big centre-screen warnings, most urgent first; red ones flash.
function warnings(ctx, cx, y, data, time) {
  const list = [];
  if (data.stalled) list.push(['STALL — NOSE DOWN', RED]);
  else if (data.stallWarning) list.push(['STALL WARNING', AMBER]);
  if (data.pullUp) list.push(['PULL UP', RED]);
  if (data.overspeed) list.push(['OVERSPEED — EASE OFF', RED]);
  if (data.fuelLitres <= 0) list.push(['ENGINE OUT — GLIDE', RED]);
  else if (data.fuelLitres < 12) list.push(['LOW FUEL', AMBER]);
  list.slice(0, 2).forEach(([message, colour], i) => {
    if (colour !== RED || Math.sin(time * 12) > -0.3) text(ctx, message, cx, y + i * 40, 30, colour, 'center', true, 800);
  });
}

// Draw the flight HUD over a w-by-h sheet from the frame's readings (see readings.js).
export function drawFlightHud(ctx, w, h, data, time) {
  headingTape(ctx, w / 2, 16, data.heading);
  const cy = h * 0.46, climb = Math.round(data.climbFeetPerMinute / 10) * 10;
  tape(ctx, 34, cy, -1, 'SPD', 'KT', data.speedKnots, 10, 3.2, data.stallWarning || data.overspeed, [[0, data.stallKnots], [159, 400]]);
  tape(ctx, w - 138, cy, 1, 'ALT', 'FT', data.altitudeFeet, 100, 0.34, data.pullUp);
  text(ctx, `${climb >= 0 ? '▲' : '▼'} ${grouped(Math.abs(climb))} FPM`, w - 34, cy + 164, 16, climb < -1200 ? RED : CYAN, 'right', true);
  text(ctx, `AGL ${grouped(data.heightFeet)} FT`, w - 34, cy + 188, 15, DIM, 'right', true);
  text(ctx, `G ${data.loadFactor.toFixed(1)}`, 34, cy + 164, 16, CYAN, 'left', true);
  // Mission card: sortie, clock, what to do now and how far it is.
  plate(ctx, 24, 18, 356, 98);
  text(ctx, data.missionName.toUpperCase(), 40, 38, 15, AMBER, 'left', false, 800);
  text(ctx, data.clock, 364, 38, 17, CYAN, 'right');
  text(ctx, data.objective, 40, 68, 23, CREAM, 'left', false, 800);
  if (data.goal) text(ctx, `${data.goal.label.charAt(0)}${data.goal.label.slice(1).toLowerCase()} ${data.goal.rangeText} away`, 40, 97, 16, DIM, 'left', false, 600);
  plate(ctx, w - 214, 18, 190, 58);
  text(ctx, 'SCORE', w - 200, 38, 14, AMBER, 'left', false, 800);
  text(ctx, grouped(data.score), w - 38, 52, 30, CREAM, 'right', false, 800);
  systems(ctx, 24, h - 148, data);
  if (data.goal) goalMarker(ctx, w, h, data.goal);
  // Notices rise and fade under the heading box: ring scores, damage, deliveries, tips.
  data.notices.forEach((item, i) => {
    ctx.globalAlpha = clamp(item.life, 0, 1);
    text(ctx, item.text, w / 2, 150 + i * 30, item.tone === 'info' || item.tone === 'tip' ? 19 : 22, { good: GREEN, bad: RED, tip: CYAN }[item.tone] || CREAM, 'center', true, 800);
  });
  ctx.globalAlpha = 1;
  warnings(ctx, w / 2, h * 0.3, data, time);
}
