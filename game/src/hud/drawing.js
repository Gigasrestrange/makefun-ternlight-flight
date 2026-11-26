// Shared 2D drawing helpers and the HUD's palette and type.

export const FONT = '"Trebuchet MS", "Segoe UI", "DejaVu Sans", Verdana, sans-serif';
export const AMBER = '#ffc457';
export const CYAN = '#9be9ff';
export const CREAM = '#f6f0e0';
export const RED = '#ff5b45';
export const GREEN = '#86f7a4';
export const INK = 'rgba(8, 16, 24, 0.66)';
export const VERMILION = '#d8452a';

/** Text with a dark edge so it reads over bright sky and dark forest alike. */
export function label(ctx, text, x, y, { size = 16, weight = 600, colour = CREAM, align = 'left', edge = true, italic = false, spacing = 0 } = {}) {
  ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacing}px`;
  if (edge) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(2.5, size * 0.2);
    ctx.strokeStyle = 'rgba(4, 10, 16, 0.72)';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

export function roundedPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A translucent dark plate with a thin bright rim: the backing of every HUD block. */
export function plate(ctx, x, y, w, h, r = 8, rim = 'rgba(255, 214, 140, 0.35)', fill = INK) {
  roundedPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = rim;
  ctx.stroke();
}

/** A horizontal gauge bar with a label and a value, coloured by how full it is. */
export function meterBar(ctx, x, y, w, name, fraction, text, colour) {
  label(ctx, name, x, y, { size: 14, weight: 700, colour: AMBER, spacing: 1 });
  const bx = x + 58, bw = w - 58 - 62;
  roundedPath(ctx, bx, y - 7, bw, 14, 4);
  ctx.fillStyle = 'rgba(6, 12, 18, 0.7)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.stroke();
  const filled = Math.max(0, Math.min(1, fraction)) * (bw - 4);
  if (filled > 1) {
    roundedPath(ctx, bx + 2, y - 5, filled, 10, 3);
    ctx.fillStyle = colour;
    ctx.fill();
  }
  label(ctx, text, x + w, y, { size: 15, weight: 700, align: 'right' });
}

/** Thousands separated by a comma. */
export function grouped(value) {
  return Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
