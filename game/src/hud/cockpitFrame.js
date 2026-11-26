// The cockpit seen from the left seat: windscreen pillars, the padded glare shield and the
// riveted instrument panel the gauges sit in.
import { AMBER, label, roundedPath } from './drawing.js';

/** Height of the panel's top edge at the middle of a view h tall. */
export function panelTop(h) {
  return h * 0.672;
}

export function drawCockpitFrame(ctx, w, h, time, stickX, stickY) {
  const top = panelTop(h);
  // Windscreen pillars and the header bar.
  ctx.fillStyle = '#14171a';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.075, 0); ctx.lineTo(w * 0.022, top + 20); ctx.lineTo(0, top + 20); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * 0.925, 0); ctx.lineTo(w * 0.978, top + 20); ctx.lineTo(w, top + 20); ctx.closePath(); ctx.fill();
  ctx.fillRect(0, 0, w, h * 0.022);
  ctx.strokeStyle = 'rgba(255, 196, 120, 0.45)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(w * 0.075, h * 0.022); ctx.lineTo(w * 0.022, top + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.925, h * 0.022); ctx.lineTo(w * 0.978, top + 6); ctx.stroke();

  // Glare shield: a padded brow curving over the panel.
  const brow = ctx.createLinearGradient(0, top - 26, 0, top + 34);
  brow.addColorStop(0, '#2a2622'); brow.addColorStop(0.35, '#191715'); brow.addColorStop(1, '#0b0b0c');
  ctx.beginPath();
  ctx.moveTo(0, top + 14); ctx.quadraticCurveTo(w * 0.5, top - 44, w, top + 14); ctx.lineTo(w, top + 44); ctx.lineTo(0, top + 44); ctx.closePath();
  ctx.fillStyle = brow; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, top + 14); ctx.quadraticCurveTo(w * 0.5, top - 44, w, top + 14);
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.55)'; ctx.lineWidth = 2; ctx.stroke();

  // The panel face.
  const face = ctx.createLinearGradient(0, top + 30, 0, h);
  face.addColorStop(0, '#2b343a'); face.addColorStop(1, '#161b1f');
  ctx.fillStyle = face; ctx.fillRect(0, top + 34, w, h - top - 34);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)'; ctx.fillRect(0, top + 34, w, 6);
  for (let x = 30; x < w; x += 118) {
    for (const y of [top + 52, h - 14]) {
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fillStyle = '#0c0f11'; ctx.fill();
      ctx.beginPath(); ctx.arc(x - 0.7, y - 0.7, 1.1, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255, 255, 255, 0.25)'; ctx.fill();
    }
  }
  // Maker's plate and a row of annunciator lamps.
  roundedPath(ctx, w * 0.5 - 158, top + 44, 316, 24, 4);
  ctx.fillStyle = '#b9975a'; ctx.fill();
  label(ctx, 'TERN Mk II  ·  SALTMARROW AIR MAIL', w * 0.5, top + 57, { size: 11, weight: 800, align: 'center', colour: '#2a1d08', edge: false, spacing: 0.6 });
  const lamps = ['#ff5b45', AMBER, '#86f7a4', '#9be9ff'];
  lamps.forEach((colour, i) => {
    const lit = Math.sin(time * 1.3 + i * 2.1) > -0.6 || i > 1;
    ctx.beginPath(); ctx.arc(w * 0.5 + 190 + i * 22, top + 56, 6, 0, Math.PI * 2);
    ctx.fillStyle = lit ? colour : '#30363b'; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#0c0f11'; ctx.stroke();
  });
  // The yoke's hub peeks over the bottom edge and moves with the stick.
  const yx = w * 0.21 + stickX * 26, yy = h + 26 - stickY * 14;
  ctx.save();
  ctx.translate(yx, yy); ctx.rotate(stickX * 0.5);
  ctx.lineWidth = 15; ctx.lineCap = 'round'; ctx.strokeStyle = '#0d0f11';
  ctx.beginPath(); ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.beginPath(); ctx.arc(0, 0, 79, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'butt';
}
