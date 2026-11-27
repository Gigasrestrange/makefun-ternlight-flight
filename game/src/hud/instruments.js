// The Tern's six steam gauges, back-lit amber: airspeed, attitude, altimeter, heading, engine
// revolutions and fuel. Faces are painted once and cached; needles, horizon and card move live.
import { clamp, DEG } from '../math/scalar.js';
import { AMBER, CREAM, RED, disc, gradient, shape, text } from './drawing.js';

const faces = new Map();

// An off-screen face of radius r, painted by `paint(ctx, r)` the first time it is asked for.
function face(key, r, paint) {
  const id = `${key}:${Math.round(r)}`;
  if (!faces.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(r * 2 + 14);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    paint(ctx, r);
    faces.set(id, canvas);
  }
  return faces.get(id);
}

const polar = (angle, radius) => [Math.cos(angle) * radius, Math.sin(angle) * radius];

// Brushed bezel with four screws, a dark dial, and the warm rim-light of the panel lamps.
function paintBezel(ctx, r) {
  disc(ctx, 0, 0, r + 6, gradient(ctx, -r, -r, r, r, ['#a0a6ab', '#2a2f35', '#7f868c']));
  const dial = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
  [[0, '#20262c'], [0.72, '#0c1013'], [1, '#5a3c14']].forEach(([stop, colour]) => dial.addColorStop(stop, colour));
  disc(ctx, 0, 0, r, dial, 'rgba(255, 190, 90, 0.7)');
  for (const a of [45, 135, 225, 315]) disc(ctx, ...polar(a * DEG, r + 3), 1.5, '#15181b');
}

// Angle on a dial for a value on a scale { min, max, start, sweep } (degrees, clockwise from east).
function dialAngle(scale, value) {
  return (scale.start + ((clamp(value, scale.min, scale.max) - scale.min) / (scale.max - scale.min)) * scale.sweep) * DEG;
}

// Paint a round scale: coloured arcs, glowing ticks and numerals, and the gauge's name.
function paintScale(ctx, r, scale) {
  paintBezel(ctx, r);
  for (const [from, to, colour] of scale.arcs || []) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.9, dialAngle(scale, from), dialAngle(scale, to));
    ctx.lineWidth = r * 0.08;
    ctx.strokeStyle = colour;
    ctx.stroke();
  }
  ctx.shadowColor = 'rgba(255, 170, 60, 0.95)';
  ctx.shadowBlur = r * 0.14;
  for (let v = scale.min; v <= scale.max + 1e-6; v += scale.minor) {
    const major = Math.abs(v / scale.major - Math.round(v / scale.major)) < 1e-6, a = dialAngle(scale, v);
    shape(ctx, [polar(a, r * 0.95), polar(a, r * (major ? 0.77 : 0.86))], null, CREAM, major ? 2.2 : 1);
    if (major && (scale.sweep < 359 || v < scale.max)) text(ctx, String(Math.round(v)), ...polar(a, r * 0.58), r * 0.27, CREAM, 'center');
  }
  text(ctx, scale.name, 0, scale.nameAt * r, r * 0.17, AMBER, 'center');
  ctx.shadowBlur = 0;
}

// A tapered needle with a counterweight and a hub cap.
function needle(ctx, r, angle, length, colour = CREAM, width = 0.06) {
  ctx.save();
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 3;
  ctx.shadowOffsetY = 1.5;
  shape(ctx, [[-r * 0.18, -r * width], [r * length, 0], [-r * 0.18, r * width]], colour);
  ctx.restore();
  disc(ctx, 0, 0, r * 0.09, '#23282d', '#7b838a', 1);
}

// Stamp a cached face at (x, y), run `live` with the origin at its centre, then lay glass over it.
function gauge(ctx, x, y, r, stamp, live) {
  ctx.drawImage(stamp, x - stamp.width / 2, y - stamp.height / 2);
  ctx.save();
  ctx.translate(x, y);
  live();
  disc(ctx, 0, 0, r, gradient(ctx, -r, -r, r * 0.3, r * 0.6, ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.02)', 'rgba(255, 255, 255, 0)']));
  ctx.restore();
}

const SCALES = {
  airspeed: { min: 0, max: 180, start: -90, sweep: 320, major: 20, minor: 10, name: 'KNOTS', nameAt: -0.26, arcs: [[46, 95, '#f2efe6'], [49, 140, '#37c871'], [140, 159, '#f2c230'], [159, 163, '#ff4a36']] },
  altitude: { min: 0, max: 10, start: -90, sweep: 360, major: 1, minor: 0.2, name: 'ALT FT', nameAt: -0.3 },
  revs: { min: 0, max: 28, start: 135, sweep: 270, major: 4, minor: 1, name: 'RPM x100', nameAt: 0.66, arcs: [[17, 24.5, '#37c871'], [26, 28, '#ff4a36']] },
  fuel: { min: 0, max: 120, start: 150, sweep: 240, major: 30, minor: 10, name: 'FUEL L', nameAt: 0.6, arcs: [[0, 15, '#ff4a36'], [15, 30, '#f2c230']] },
};

function scaleGauge(ctx, x, y, r, key, live) {
  gauge(ctx, x, y, r, face(key, r, (c, radius) => paintScale(c, radius, SCALES[key])), () => live(SCALES[key]));
}

// The artificial horizon: sky and earth roll and pitch behind a fixed amber aircraft.
function attitudeGauge(ctx, x, y, r, pitch, bank) {
  gauge(ctx, x, y, r, face('bezel', r, paintBezel), () => {
    ctx.save();
    disc(ctx, 0, 0, r * 0.93);
    ctx.clip();
    ctx.rotate(-bank);
    const shift = clamp(pitch / DEG, -40, 40) * (r / 32);
    ctx.fillStyle = gradient(ctx, 0, shift - r * 1.6, 0, shift, ['#1d5fae', '#6db6ee']);
    ctx.fillRect(-r * 2, shift - r * 3, r * 4, r * 3);
    ctx.fillStyle = gradient(ctx, 0, shift, 0, shift + r * 1.6, ['#a8733a', '#5a3a1c']);
    ctx.fillRect(-r * 2, shift, r * 4, r * 3);
    for (const degrees of [-20, -10, 0, 10, 20]) {
      const half = degrees ? r * (Math.abs(degrees) === 20 ? 0.34 : 0.2) : r * 2, yy = shift - degrees * (r / 32);
      shape(ctx, [[-half, yy], [half, yy]], null, '#fdf9ec', degrees ? 1.2 : 2);
    }
    shape(ctx, [[0, -r * 0.8], [-r * 0.08, -r * 0.66], [r * 0.08, -r * 0.66]], AMBER);
    ctx.rotate(bank);
    for (const degrees of [-60, -30, 0, 30, 60]) shape(ctx, [polar((degrees - 90) * DEG, r * 0.93), polar((degrees - 90) * DEG, r * 0.8)], null, CREAM, 1.5);
    ctx.restore();
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) shape(ctx, [[side * r * 0.6, 0], [side * r * 0.24, 0], [side * r * 0.14, r * 0.1]], null, AMBER, Math.max(2.5, r * 0.07));
    ctx.lineCap = 'butt';
    disc(ctx, 0, 0, r * 0.045, AMBER);
  });
}

// The compass card: painted once, turned under a fixed lubber line.
function paintCard(ctx, r) {
  ctx.shadowColor = 'rgba(255, 170, 60, 0.95)';
  ctx.shadowBlur = r * 0.12;
  for (let degrees = 0; degrees < 360; degrees += 10) {
    ctx.save();
    ctx.rotate(degrees * DEG);
    shape(ctx, [[0, -r * 0.93], [0, -r * (degrees % 30 ? 0.86 : 0.8)]], null, CREAM, degrees % 30 ? 1 : 2);
    if (degrees % 90 === 0) text(ctx, 'NESW'[degrees / 90], 0, -r * 0.6, r * 0.32, AMBER, 'center');
    else if (degrees % 30 === 0) text(ctx, String(degrees / 10), 0, -r * 0.62, r * 0.22, CREAM, 'center');
    ctx.restore();
  }
}

function headingGauge(ctx, x, y, r, heading, bearing) {
  gauge(ctx, x, y, r, face('bezel', r, paintBezel), () => {
    const card = face('card', r, paintCard);
    ctx.save();
    ctx.rotate(-heading);
    ctx.drawImage(card, -card.width / 2, -card.height / 2);
    // The amber bug rides the card at the bearing of the next goal.
    ctx.rotate(bearing === null ? 0 : bearing);
    if (bearing !== null) shape(ctx, [[0, -r * 0.97], [-r * 0.11, -r * 0.8], [r * 0.11, -r * 0.8]], '#ffb21f', '#3a2500', 1);
    ctx.restore();
    ctx.lineCap = 'round';
    shape(ctx, [[0, -r * 0.3], [0, r * 0.26]], null, AMBER, Math.max(2, r * 0.06));
    shape(ctx, [[-r * 0.26, -r * 0.02], [r * 0.26, -r * 0.02]], null, AMBER, Math.max(2, r * 0.06));
    shape(ctx, [[-r * 0.1, r * 0.22], [r * 0.1, r * 0.22]], null, AMBER, Math.max(2, r * 0.06));
    ctx.lineCap = 'butt';
    shape(ctx, [[0, -r * 0.78], [0, -r * 0.98]], null, '#ffffff', 2.5);
  });
}

// Draw the six gauges in a row centred on (x, y), each of radius `r`, `gap` apart. `data`:
// { speedKnots, pitch, bank, altitudeFeet, heading, bearing, rpm, fuelLitres, stallWarning }.
export function drawGauges(ctx, x, y, r, gap, data) {
  const at = (n) => x + (n - 2.5) * gap;
  scaleGauge(ctx, at(0), y, r, 'airspeed', (scale) => needle(ctx, r, dialAngle(scale, data.speedKnots), 0.82, data.stallWarning ? RED : CREAM));
  attitudeGauge(ctx, at(1), y, r, data.pitch, data.bank);
  scaleGauge(ctx, at(2), y, r, 'altitude', (scale) => {
    const feet = Math.max(0, data.altitudeFeet);
    ctx.fillStyle = '#05080a';
    ctx.fillRect(-r * 0.38, r * 0.2, r * 0.76, r * 0.3);
    text(ctx, String(Math.round(feet / 10) * 10), 0, r * 0.36, r * 0.25, '#ffd98a', 'center');
    // Short hand: thousands of feet. Long hand: hundreds.
    needle(ctx, r, dialAngle(scale, (feet / 1000) % 10), 0.5, CREAM, 0.09);
    needle(ctx, r, dialAngle(scale, (feet % 1000) / 100), 0.84);
  });
  headingGauge(ctx, at(3), y, r, data.heading, data.bearing);
  scaleGauge(ctx, at(4), y, r, 'revs', (scale) => needle(ctx, r, dialAngle(scale, data.rpm * 27), 0.8));
  scaleGauge(ctx, at(5), y, r, 'fuel', (scale) => needle(ctx, r, dialAngle(scale, data.fuelLitres), 0.8, data.fuelLitres < 15 ? RED : CREAM));
}
