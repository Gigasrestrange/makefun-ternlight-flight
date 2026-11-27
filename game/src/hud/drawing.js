// The HUD's palette, type and the few 2D primitives everything on it is drawn with.

export const FONT = '"Trebuchet MS", "Segoe UI", "DejaVu Sans", Verdana, sans-serif';
export const AMBER = '#ffc457', CYAN = '#9be9ff', CREAM = '#f6f0e0', RED = '#ff5b45', GREEN = '#86f7a4';
export const DIM = 'rgba(246, 240, 224, 0.72)', INK = 'rgba(8, 16, 24, 0.6)', NIGHT = 'rgba(8, 16, 24, 0.92)';

// Text. `edge` strokes a dark outline so it reads over bright sky and dark forest alike.
export function text(ctx, string, x, y, size, colour = CREAM, align = 'left', edge = false, weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (edge) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, size * 0.22);
    ctx.strokeStyle = 'rgba(4, 10, 16, 0.75)';
    ctx.strokeText(string, x, y);
  }
  ctx.fillStyle = colour;
  ctx.fillText(string, x, y);
}

// Trace a rounded rectangle; fill and stroke it when colours are given.
export function box(ctx, x, y, w, h, r, fill, rim, rimWidth = 1.5) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (rim) { ctx.lineWidth = rimWidth; ctx.strokeStyle = rim; ctx.stroke(); }
}

// The backing of every HUD block: a dark glass plate with a thin warm rim.
export function plate(ctx, x, y, w, h, rim = 'rgba(255, 214, 140, 0.4)', fill = INK) {
  box(ctx, x, y, w, h, 9, fill, rim);
}

// A polygon or polyline through `points` ([x, y] pairs), filled and/or stroked.
export function shape(ctx, points, fill, stroke, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (fill) { ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}

export function disc(ctx, x, y, r, fill, stroke, width = 1.5) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}

// A top-to-bottom (or, with `across`, left-to-right) gradient through the given colours.
export function gradient(ctx, x0, y0, x1, y1, colours) {
  const fill = ctx.createLinearGradient(x0, y0, x1, y1);
  colours.forEach((colour, i) => fill.addColorStop(i / (colours.length - 1), colour));
  return fill;
}

// Thousands separated by a comma.
export function grouped(value) {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
