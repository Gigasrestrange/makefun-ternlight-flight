// The head-up display: heading tape, speed and altitude tapes with boxed readouts, the mission
// card, score, engine and airframe bars, warnings, and the marker that points at the next goal.
import { clamp, compassDegrees, DEG } from '../math/scalar.js';
import { AMBER, CREAM, CYAN, GREEN, RED, grouped, label, meterBar, plate, roundedPath } from './drawing.js';

const COMPASS_NAMES = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };

/** The heading tape across the top, with the boxed heading under its centre mark. */
function headingTape(ctx, cx, y, heading) {
  const width = 460, degrees = heading / DEG, perDegree = width / 100;
  plate(ctx, cx - width / 2, y, width, 40, 8);
  ctx.save();
  roundedPath(ctx, cx - width / 2 + 2, y, width - 4, 40, 8);
  ctx.clip();
  for (let d = Math.floor((degrees - 52) / 5) * 5; d <= degrees + 52; d += 5) {
    const x = cx + (d - degrees) * perDegree, wrapped = ((d % 360) + 360) % 360;
    ctx.fillStyle = CREAM;
    ctx.fillRect(x - 1, y + 28, 2, wrapped % 10 ? 6 : 12);
    if (wrapped % 45 === 0) label(ctx, COMPASS_NAMES[wrapped], x, y + 14, { size: 19, weight: 800, colour: AMBER, align: 'center', edge: false });
    else if (wrapped % 30 === 0) label(ctx, String(wrapped).padStart(3, '0'), x, y + 15, { size: 15, weight: 700, align: 'center', edge: false });
  }
  ctx.restore();
  ctx.beginPath(); ctx.moveTo(cx, y + 46); ctx.lineTo(cx - 9, y + 58); ctx.lineTo(cx + 9, y + 58); ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  plate(ctx, cx - 82, y + 58, 164, 40, 8, AMBER);
  label(ctx, 'HDG', cx - 68, y + 79, { size: 17, weight: 800, colour: AMBER, edge: false, spacing: 1 });
  label(ctx, `${String(compassDegrees(heading)).padStart(3, '0')}°`, cx + 70, y + 79, { size: 28, weight: 800, align: 'right', edge: false });
}

/** A vertical tape with a boxed readout: `side` -1 puts the ticks on the right edge (speed), +1 on the left (altitude). */
function verticalTape(ctx, x, cy, side, name, unit, value, step, perUnit, text, danger, bands = []) {
  const width = 104, height = 280, top = cy - height / 2;
  plate(ctx, x, top, width, height, 8);
  ctx.save();
  roundedPath(ctx, x, top + 2, width, height - 4, 8);
  ctx.clip();
  const edge = side < 0 ? x + width : x;
  for (const band of bands) {
    ctx.fillStyle = band.colour;
    const y0 = cy - (band.to - value) * perUnit, y1 = cy - (band.from - value) * perUnit;
    ctx.fillRect(side < 0 ? edge - 7 : edge, y0, 7, y1 - y0);
  }
  const reach = height / 2 / perUnit;
  for (let v = Math.floor((value - reach) / step) * step; v <= value + reach; v += step) {
    if (v < 0) continue;
    const y = cy - (v - value) * perUnit, major = Math.round(v / step) % 2 === 0;
    ctx.fillStyle = CREAM;
    ctx.fillRect(side < 0 ? edge - (major ? 16 : 9) : edge, y - 1, major ? 16 : 9, 2);
    if (major) label(ctx, grouped(v), side < 0 ? edge - 22 : edge + 22, y, { size: 16, weight: 600, align: side < 0 ? 'right' : 'left', edge: false, colour: 'rgba(246, 240, 224, 0.82)' });
  }
  ctx.restore();
  plate(ctx, x - 8, cy - 27, width + 16, 54, 8, danger ? RED : AMBER, 'rgba(6, 12, 18, 0.92)');
  label(ctx, text, x + width - 2, cy + 1, { size: 34, weight: 800, align: 'right', colour: danger ? RED : CREAM, edge: false });
  label(ctx, name, x + 4, top - 14, { size: 19, weight: 800, colour: AMBER, spacing: 2 });
  label(ctx, unit, x + width - 4, top - 14, { size: 15, weight: 700, align: 'right', colour: CYAN });
}

/** Mission name, what to do now, range to it and the clock. */
function missionCard(ctx, x, y, data) {
  plate(ctx, x, y, 356, 98, 10);
  label(ctx, data.missionName.toUpperCase(), x + 16, y + 20, { size: 15, weight: 800, colour: AMBER, spacing: 2, edge: false });
  label(ctx, data.clock, x + 340, y + 20, { size: 17, weight: 700, align: 'right', colour: CYAN, edge: false });
  label(ctx, data.objective, x + 16, y + 50, { size: 23, weight: 800, edge: false });
  label(ctx, data.rangeText, x + 16, y + 79, { size: 16, weight: 600, colour: 'rgba(246, 240, 224, 0.85)', edge: false });
}

function scoreCard(ctx, x, y, data) {
  plate(ctx, x, y, 190, 58, 10);
  label(ctx, 'SCORE', x + 14, y + 20, { size: 14, weight: 800, colour: AMBER, spacing: 2, edge: false });
  label(ctx, grouped(data.score), x + 176, y + 34, { size: 30, weight: 800, align: 'right', edge: false });
}

/** Throttle, fuel and hull bars plus the small state lamps under them. */
function systemsBlock(ctx, x, y, data) {
  plate(ctx, x, y, 292, 124, 10);
  meterBar(ctx, x + 14, y + 22, 264, 'THR', data.throttle, `${Math.round(data.throttle * 100)}%`, '#ffb54a');
  meterBar(ctx, x + 14, y + 49, 264, 'FUEL', data.fuelFraction, `${data.fuelLitres.toFixed(0)} L`, data.fuelLitres < 12 ? RED : '#7fe0ff');
  meterBar(ctx, x + 14, y + 76, 264, 'HULL', data.hull / 100, `${Math.round(data.hull)}%`, data.hull < 40 ? RED : '#86f7a4');
  const lamps = [['FLAPS', data.flaps > 0.5, AMBER], ['BRAKE', data.brake, RED], ['GROUND', data.onGround, GREEN], ['MOUSE', data.mouseYoke, CYAN]];
  lamps.forEach(([name, lit, colour], i) => {
    const lx = x + 14 + i * 68;
    roundedPath(ctx, lx, y + 95, 62, 20, 5);
    ctx.fillStyle = lit ? colour : 'rgba(255, 255, 255, 0.08)';
    ctx.fill();
    label(ctx, name, lx + 31, y + 106, { size: 11, weight: 800, align: 'center', colour: lit ? '#101418' : 'rgba(246, 240, 224, 0.5)', edge: false, spacing: 0.5 });
  });
}

/** Big centre-screen warnings, most urgent first. */
function warnings(ctx, cx, y, data, time) {
  const list = [];
  if (data.stalled) list.push(['STALL — NOSE DOWN', RED]);
  else if (data.stallWarning) list.push(['STALL WARNING', AMBER]);
  if (data.pullUp) list.push(['PULL UP', RED]);
  if (data.overspeed) list.push(['OVERSPEED — EASE OFF', RED]);
  if (data.fuelLitres <= 0) list.push(['ENGINE OUT — GLIDE', RED]);
  else if (data.fuelLitres < 12) list.push(['LOW FUEL', AMBER]);
  list.slice(0, 2).forEach(([text, colour], i) => {
    if (colour === RED && Math.sin(time * 12) < -0.3) return;
    label(ctx, text, cx, y + i * 40, { size: 30, weight: 800, align: 'center', colour, spacing: 3 });
  });
}

/** A bracket round the goal when it is in view; an arrow at the screen's edge when it is not. */
function goalMarker(ctx, w, h, goal) {
  if (!goal) return;
  const margin = 70;
  const onScreen = goal.depth > 0 && Math.abs(goal.x) < 1 && Math.abs(goal.y) < 1;
  if (onScreen) {
    const x = (goal.x * 0.5 + 0.5) * w, y = (1 - (goal.y * 0.5 + 0.5)) * h;
    const size = clamp(goal.pixels, 16, 240);
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2.5;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * size, y + sy * (size - 12)); ctx.lineTo(x + sx * size, y + sy * size); ctx.lineTo(x + sx * (size - 12), y + sy * size);
      ctx.stroke();
    }
    label(ctx, `${goal.label}  ${goal.rangeText}`, x, y - size - 16, { size: 17, weight: 800, align: 'center', colour: AMBER, spacing: 1 });
    return;
  }
  let dx = goal.x, dy = -goal.y;
  if (goal.depth <= 0) { dx = -dx; dy = Math.abs(dy) + 0.4; }
  const length = Math.hypot(dx, dy) || 1, angle = Math.atan2(dy, dx);
  const x = clamp(w / 2 + (dx / length) * w * 0.6, margin, w - margin), y = clamp(h / 2 + (dy / length) * h * 0.6, margin + 70, h - margin - 90);
  ctx.save();
  ctx.translate(x, y); ctx.rotate(angle);
  ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-10, -15); ctx.lineTo(-3, 0); ctx.lineTo(-10, 15); ctx.closePath();
  ctx.fillStyle = AMBER; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(4, 10, 16, 0.8)'; ctx.stroke();
  ctx.restore();
  label(ctx, `${goal.label} ${goal.rangeText}`, clamp(x, 120, w - 120), y + 32, { size: 15, weight: 800, align: 'center', colour: AMBER });
}

/** Short messages that rise and fade under the heading box: ring scores, damage, deliveries. */
function notices(ctx, cx, y, list) {
  list.forEach((item, i) => {
    const fade = clamp(item.life, 0, 1);
    ctx.globalAlpha = fade;
    label(ctx, item.text, cx, y + i * 30, { size: 22, weight: 800, align: 'center', colour: item.tone === 'good' ? GREEN : item.tone === 'bad' ? RED : CREAM });
  });
  ctx.globalAlpha = 1;
}

/**
 * Draw the flight HUD over a w-by-h view. `data` carries the readings (see hud.js); `tapeLift`
 * raises the side tapes when the cockpit panel fills the bottom of the screen.
 */
export function drawFlightHud(ctx, w, h, data, time, tapeLift = 0) {
  headingTape(ctx, w / 2, 16, data.heading);
  const cy = h * 0.46 - tapeLift;
  verticalTape(ctx, 34, cy, -1, 'SPD', 'KT', data.speedKnots, 10, 3.2, String(Math.round(data.speedKnots)), data.stallWarning || data.overspeed,
    [{ from: 0, to: data.stallKnots, colour: 'rgba(255, 80, 60, 0.85)' }, { from: 159, to: 400, colour: 'rgba(255, 80, 60, 0.85)' }]);
  verticalTape(ctx, w - 138, cy, 1, 'ALT', 'FT', data.altitudeFeet, 100, 0.34, grouped(data.altitudeFeet), data.pullUp);
  const climb = Math.round(data.climbFeetPerMinute / 10) * 10;
  label(ctx, `${climb >= 0 ? '▲' : '▼'} ${grouped(Math.abs(climb))} FPM`, w - 34, cy + 164, { size: 16, weight: 700, align: 'right', colour: climb < -1200 ? RED : CYAN });
  label(ctx, `AGL ${grouped(data.heightFeet)} FT`, w - 34, cy + 188, { size: 15, weight: 700, align: 'right', colour: 'rgba(246, 240, 224, 0.85)' });
  label(ctx, `G ${data.loadFactor.toFixed(1)}`, 34, cy + 164, { size: 16, weight: 700, colour: CYAN });
  missionCard(ctx, 24, 18, data);
  scoreCard(ctx, w - 214, 18, data);
  systemsBlock(ctx, 24, h - 148 - (tapeLift ? 0 : 0), data);
  goalMarker(ctx, w, h, data.goal);
  notices(ctx, w / 2, 150, data.notices);
  warnings(ctx, w / 2, h * 0.3, data, time);
}
