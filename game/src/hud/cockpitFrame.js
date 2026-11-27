// The cockpit seen from the left seat: windscreen pillars, the padded glare shield catching the
// evening light, and the riveted panel the gauges sit in, with the yoke moving under the hands.
import { AMBER, box, disc, gradient, shape, text } from './drawing.js';

// Height of the panel's top edge at the middle of a sheet h tall.
export function panelTop(h) {
  return h * 0.672;
}

export function drawCockpitFrame(ctx, w, h, stickX, stickY) {
  const top = panelTop(h);
  // Windscreen pillars and header, each with a warm highlight on its inner edge.
  for (const [edge, inner, foot] of [[0, w * 0.075, w * 0.022], [w, w * 0.925, w * 0.978]]) {
    shape(ctx, [[edge, 0], [inner, 0], [foot, top + 20], [edge, top + 20]], '#14171a');
    shape(ctx, [[inner, h * 0.022], [foot, top + 6]], null, 'rgba(255, 190, 110, 0.55)');
  }
  ctx.fillStyle = '#14171a';
  ctx.fillRect(0, 0, w, h * 0.022);
  // Glare shield: a padded brow curving over the panel.
  ctx.beginPath();
  ctx.moveTo(0, top + 14);
  ctx.quadraticCurveTo(w * 0.5, top - 44, w, top + 14);
  ctx.strokeStyle = 'rgba(255, 180, 100, 0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.lineTo(w, top + 44);
  ctx.lineTo(0, top + 44);
  ctx.fillStyle = gradient(ctx, 0, top - 26, 0, top + 34, ['#3a2d22', '#191715', '#0b0b0c']);
  ctx.fill();
  // The panel face: brushed metal, a shadow under the brow, rivets, the maker's plate.
  ctx.fillStyle = gradient(ctx, 0, top + 30, 0, h, ['#39444b', '#1b2126']);
  ctx.fillRect(0, top + 34, w, h - top - 34);
  ctx.fillStyle = gradient(ctx, 0, top + 34, 0, top + 62, ['rgba(0, 0, 0, 0.55)', 'rgba(0, 0, 0, 0)']);
  ctx.fillRect(0, top + 34, w, 28);
  for (let x = 30; x < w; x += 118) for (const y of [top + 52, h - 14]) disc(ctx, x, y, 2.6, '#0c0f11', 'rgba(255, 255, 255, 0.2)', 1);
  box(ctx, w * 0.5 - 158, top + 44, 316, 24, 4, '#b9975a');
  text(ctx, 'TERN Mk II  ·  SALTMARROW AIR MAIL', w * 0.5, top + 57, 11, '#2a1d08', 'center', false, 800);
  ['#ff5b45', AMBER, '#86f7a4', '#9be9ff'].forEach((colour, i) => disc(ctx, w * 0.5 + 190 + i * 22, top + 56, 6, colour, '#0c0f11'));
  // The yoke's rim peeks over the bottom edge and moves with the stick.
  ctx.save();
  ctx.translate(w * 0.21 + stickX * 26, h + 26 - stickY * 14);
  ctx.rotate(stickX * 0.5);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, 74, Math.PI * 1.08, Math.PI * 1.92);
  ctx.strokeStyle = '#0d0f11';
  ctx.lineWidth = 15;
  ctx.stroke();
  ctx.restore();
  ctx.lineCap = 'butt';
}
