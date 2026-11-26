// The Tern's six steam gauges, back-lit amber: airspeed, attitude, altimeter, heading, engine
// revolutions and fuel. Faces are painted once and cached; needles and the horizon move live.
import { clamp, DEG } from '../math/scalar.js';
import { AMBER, CREAM, FONT, RED } from './drawing.js';

const faces = new Map();

/** A cached off-screen face, painted by `paint(ctx, radius)` the first time it is asked for. */
function cachedFace(key, radius, paint) {
  const id = `${key}:${Math.round(radius)}`;
  if (!faces.has(id)) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = Math.ceil(radius * 2 + 12);
    const ctx = canvas.getContext('2d');
    ctx.translate(canvas.width / 2, canvas.height / 2);
    paint(ctx, radius);
    faces.set(id, canvas);
  }
  return faces.get(id);
}

/** Bezel, dark dial and the warm glow of the panel lamps round its edge. */
function paintBezel(ctx, r) {
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  metal.addColorStop(0, '#8d949b'); metal.addColorStop(0.45, '#2a2f35'); metal.addColorStop(1, '#6f767d');
  ctx.beginPath(); ctx.arc(0, 0, r + 5, 0, Math.PI * 2); ctx.fillStyle = metal; ctx.fill();
  const dial = ctx.createRadialGradient(0, -r * 0.2, r * 0.1, 0, 0, r);
  dial.addColorStop(0, '#1c2228'); dial.addColorStop(0.75, '#0d1115'); dial.addColorStop(1, '#3a2a14');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = dial; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255, 190, 90, 0.55)'; ctx.stroke();
  for (const a of [45, 135, 225, 315]) {
    ctx.beginPath(); ctx.arc(Math.cos(a * DEG) * (r + 2.5), Math.sin(a * DEG) * (r + 2.5), 1.4, 0, Math.PI * 2); ctx.fillStyle = '#15181b'; ctx.fill();
  }
}

/** Angle on a dial (canvas radians) for a value on a scale { min, max, start, sweep } in degrees. */
function dialAngle(scale, value) {
  return (scale.start + ((clamp(value, scale.min, scale.max) - scale.min) / (scale.max - scale.min)) * scale.sweep) * DEG;
}

/** Paint a round scale: coloured arcs, ticks, numerals and the gauge's name. */
function paintScale(ctx, r, scale) {
  paintBezel(ctx, r);
  for (const arc of scale.arcs || []) {
    ctx.beginPath(); ctx.arc(0, 0, r * 0.9, dialAngle(scale, arc.from), dialAngle(scale, arc.to));
    ctx.lineWidth = r * 0.075; ctx.strokeStyle = arc.colour; ctx.stroke();
  }
  ctx.shadowColor = 'rgba(255, 180, 70, 0.9)'; ctx.shadowBlur = r * 0.12;
  for (let v = scale.min; v <= scale.max + 1e-6; v += scale.minor) {
    const major = Math.abs(v / scale.major - Math.round(v / scale.major)) < 1e-6, a = dialAngle(scale, v);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
    ctx.lineTo(Math.cos(a) * r * (major ? 0.78 : 0.86), Math.sin(a) * r * (major ? 0.78 : 0.86));
    ctx.lineWidth = major ? 2 : 1; ctx.strokeStyle = CREAM; ctx.stroke();
    if (major && (scale.sweep < 359 || v < scale.max)) {
      ctx.font = `700 ${Math.round(r * 0.25)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = CREAM;
      ctx.fillText(String(Math.round(v / (scale.divide || 1))), Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
    }
  }
  ctx.font = `700 ${Math.round(r * 0.17)}px ${FONT}`; ctx.fillStyle = AMBER; ctx.textAlign = 'center';
  ctx.fillText(scale.name, 0, scale.nameAt * r);
  ctx.shadowBlur = 0;
}

/** A tapered needle with a counterweight and a hub cap. */
function needle(ctx, r, angle, length, colour = CREAM, width = 0.055) {
  ctx.save();
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.18, -r * width); ctx.lineTo(r * length, 0); ctx.lineTo(-r * 0.18, r * width); ctx.closePath();
  ctx.fillStyle = colour; ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.085, 0, Math.PI * 2); ctx.fillStyle = '#23282d'; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = '#7b838a'; ctx.stroke();
}

/** A streak of light across the glass. */
function glassShine(ctx, r) {
  const shine = ctx.createLinearGradient(-r, -r, r * 0.3, r * 0.6);
  shine.addColorStop(0, 'rgba(255, 255, 255, 0.16)'); shine.addColorStop(0.45, 'rgba(255, 255, 255, 0.02)'); shine.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = shine; ctx.fill();
}

const AIRSPEED = { min: 0, max: 180, start: -90, sweep: 320, major: 20, minor: 10, name: 'KNOTS', nameAt: -0.26,
  arcs: [{ from: 46, to: 95, colour: '#f2efe6' }, { from: 49, to: 140, colour: '#37c871' }, { from: 140, to: 159, colour: '#f2c230' }, { from: 159, to: 162, colour: '#ff4a36' }] };
const ALTITUDE = { min: 0, max: 10, start: -90, sweep: 360, major: 1, minor: 0.2, name: 'ALT', nameAt: -0.3 };
const REVS = { min: 0, max: 28, start: 135, sweep: 270, major: 4, minor: 1, name: 'RPM x100', nameAt: 0.66,
  arcs: [{ from: 17, to: 24.5, colour: '#37c871' }, { from: 26, to: 28, colour: '#ff4a36' }] };
const FUEL = { min: 0, max: 120, start: 150, sweep: 240, major: 30, minor: 10, name: 'FUEL L', nameAt: 0.6,
  arcs: [{ from: 0, to: 15, colour: '#ff4a36' }, { from: 15, to: 30, colour: '#f2c230' }] };

function scaleGauge(ctx, x, y, r, key, scale, draw) {
  const face = cachedFace(key, r, (c, radius) => paintScale(c, radius, scale));
  ctx.drawImage(face, x - face.width / 2, y - face.height / 2);
  ctx.save();
  ctx.translate(x, y);
  draw();
  glassShine(ctx, r);
  ctx.restore();
}

function attitudeGauge(ctx, x, y, r, pitch, bank) {
  const face = cachedFace('bezel', r, paintBezel);
  ctx.drawImage(face, x - face.width / 2, y - face.height / 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.93, 0, Math.PI * 2); ctx.clip();
  ctx.rotate(-bank);
  const perDegree = r / 32, shift = clamp(pitch / DEG, -40, 40) * perDegree;
  const sky = ctx.createLinearGradient(0, shift - r * 1.6, 0, shift);
  sky.addColorStop(0, '#1d5fae'); sky.addColorStop(1, '#58a9e6');
  ctx.fillStyle = sky; ctx.fillRect(-r * 2, shift - r * 3, r * 4, r * 3);
  const earth = ctx.createLinearGradient(0, shift, 0, shift + r * 1.6);
  earth.addColorStop(0, '#9a6a34'); earth.addColorStop(1, '#5a3a1c');
  ctx.fillStyle = earth; ctx.fillRect(-r * 2, shift, r * 4, r * 3);
  ctx.strokeStyle = '#fdf9ec'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-r * 2, shift); ctx.lineTo(r * 2, shift); ctx.stroke();
  ctx.lineWidth = 1.2;
  for (const degrees of [-20, -10, 10, 20]) {
    const half = r * (Math.abs(degrees) === 20 ? 0.34 : 0.2), yy = shift - degrees * perDegree;
    ctx.beginPath(); ctx.moveTo(-half, yy); ctx.lineTo(half, yy); ctx.stroke();
  }
  ctx.rotate(bank);
  // Bank scale round the top and the fixed aircraft symbol.
  ctx.strokeStyle = CREAM; ctx.lineWidth = 1.5;
  for (const degrees of [-60, -30, -15, 0, 15, 30, 60]) {
    const a = (-90 + degrees) * DEG;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.93, Math.sin(a) * r * 0.93); ctx.lineTo(Math.cos(a) * r * (degrees % 30 ? 0.86 : 0.8), Math.sin(a) * r * (degrees % 30 ? 0.86 : 0.8)); ctx.stroke();
  }
  ctx.save(); ctx.rotate(-bank);
  ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(-r * 0.07, -r * 0.68); ctx.lineTo(r * 0.07, -r * 0.68); ctx.closePath(); ctx.fillStyle = AMBER; ctx.fill();
  ctx.restore();
  ctx.strokeStyle = AMBER; ctx.lineWidth = Math.max(2.5, r * 0.06); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(-r * 0.24, 0); ctx.lineTo(-r * 0.14, r * 0.1);
  ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.24, 0); ctx.lineTo(r * 0.14, r * 0.1); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, r * 0.04, 0, Math.PI * 2); ctx.fillStyle = AMBER; ctx.fill();
  ctx.lineCap = 'butt';
  glassShine(ctx, r);
  ctx.restore();
}

/** The compass card: painted once, turned under a fixed lubber line. */
function paintCompassCard(ctx, r) {
  ctx.shadowColor = 'rgba(255, 180, 70, 0.9)'; ctx.shadowBlur = r * 0.1;
  const names = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  for (let degrees = 0; degrees < 360; degrees += 10) {
    ctx.save();
    ctx.rotate(degrees * DEG);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.93); ctx.lineTo(0, -r * (degrees % 30 ? 0.86 : 0.8));
    ctx.lineWidth = degrees % 30 ? 1 : 2; ctx.strokeStyle = CREAM; ctx.stroke();
    if (degrees % 30 === 0) {
      const cardinal = names[degrees] !== undefined;
      ctx.font = `700 ${Math.round(r * (cardinal ? 0.3 : 0.21))}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = cardinal ? AMBER : CREAM;
      ctx.fillText(cardinal ? names[degrees] : String(degrees / 10), 0, -r * 0.62);
    }
    ctx.restore();
  }
}

function headingGauge(ctx, x, y, r, heading, bearing) {
  const face = cachedFace('bezel', r, paintBezel), card = cachedFace('card', r, paintCompassCard);
  ctx.drawImage(face, x - face.width / 2, y - face.height / 2);
  ctx.save();
  ctx.translate(x, y);
  ctx.save(); ctx.rotate(-heading); ctx.drawImage(card, -card.width / 2, -card.height / 2);
  if (bearing !== null) {
    ctx.rotate(bearing);
    ctx.beginPath(); ctx.moveTo(0, -r * 0.97); ctx.lineTo(-r * 0.1, -r * 0.8); ctx.lineTo(r * 0.1, -r * 0.8); ctx.closePath();
    ctx.fillStyle = '#ffb21f'; ctx.fill(); ctx.strokeStyle = '#3a2500'; ctx.lineWidth = 1; ctx.stroke();
  }
  ctx.restore();
  // The little aeroplane in the middle and the lubber line at the top.
  ctx.strokeStyle = AMBER; ctx.lineWidth = Math.max(2, r * 0.05); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.3); ctx.lineTo(0, r * 0.26); ctx.moveTo(-r * 0.26, -r * 0.02); ctx.lineTo(r * 0.26, -r * 0.02); ctx.moveTo(-r * 0.1, r * 0.22); ctx.lineTo(r * 0.1, r * 0.22); ctx.stroke();
  ctx.lineCap = 'butt';
  ctx.beginPath(); ctx.moveTo(0, -r * 0.78); ctx.lineTo(0, -r * 0.98); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5; ctx.stroke();
  glassShine(ctx, r);
  ctx.restore();
}

/**
 * Draw the six gauges in a row centred on (x, y), each of radius `r`, `gap` apart.
 * `data`: { speedKnots, pitch, bank, altitudeFeet, heading, bearing, rpm, fuelLitres, stallWarning }.
 */
export function drawGauges(ctx, x, y, r, gap, data) {
  const at = (n) => x + (n - 2.5) * gap;
  scaleGauge(ctx, at(0), y, r, 'airspeed', AIRSPEED, () => needle(ctx, r, dialAngle(AIRSPEED, data.speedKnots), 0.82, data.stallWarning ? RED : CREAM));
  attitudeGauge(ctx, at(1), y, r, data.pitch, data.bank);
  scaleGauge(ctx, at(2), y, r, 'altitude', ALTITUDE, () => {
    const feet = Math.max(0, data.altitudeFeet);
    ctx.fillStyle = '#05080a'; ctx.fillRect(-r * 0.36, r * 0.2, r * 0.72, r * 0.3);
    ctx.strokeStyle = 'rgba(255, 190, 90, 0.6)'; ctx.lineWidth = 1; ctx.strokeRect(-r * 0.36, r * 0.2, r * 0.72, r * 0.3);
    ctx.font = `700 ${Math.round(r * 0.24)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd98a';
    ctx.fillText(String(Math.round(feet / 10) * 10), 0, r * 0.36);
    // Short hand: thousands of feet. Long hand: hundreds.
    needle(ctx, r, dialAngle(ALTITUDE, (feet / 1000) % 10), 0.5, CREAM, 0.08);
    needle(ctx, r, dialAngle(ALTITUDE, (feet % 1000) / 100), 0.84);
  });
  headingGauge(ctx, at(3), y, r, data.heading, data.bearing);
  scaleGauge(ctx, at(4), y, r, 'revs', REVS, () => needle(ctx, r, dialAngle(REVS, data.rpm * 27), 0.8));
  scaleGauge(ctx, at(5), y, r, 'fuel', FUEL, () => needle(ctx, r, dialAngle(FUEL, data.fuelLitres), 0.8, data.fuelLitres < 15 ? RED : CREAM));
}
