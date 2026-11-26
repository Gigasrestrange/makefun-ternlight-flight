// Sun glare on the lens: a warm bloom where the sun stands and a few ghosts strung toward the
// centre of the view, drawn only while the sun is in frame and not behind a ridge.
import { projectPoint } from '../math/mat4.js';
import { SUN_DIRECTION } from '../world/sky.js';

/** `strength` 0 to 1 is how clearly the sun is seen (0 when hidden by land). */
export function drawLensFlare(ctx, w, h, frame, strength) {
  if (strength <= 0.01) return;
  const e = frame.eye;
  const p = projectPoint(frame.viewProjection, [e[0] + SUN_DIRECTION[0] * 5000, e[1] + SUN_DIRECTION[1] * 5000, e[2] + SUN_DIRECTION[2] * 5000]);
  if (p[2] <= 0 || Math.abs(p[0]) > 1.25 || Math.abs(p[1]) > 1.25) return;
  const x = (p[0] * 0.5 + 0.5) * w, y = (1 - (p[1] * 0.5 + 0.5)) * h;
  const edge = Math.max(0, 1 - Math.max(Math.abs(p[0]), Math.abs(p[1])) * 0.55) * strength;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const bloom = ctx.createRadialGradient(x, y, 0, x, y, w * 0.2);
  bloom.addColorStop(0, `rgba(255, 226, 170, ${0.3 * edge})`);
  bloom.addColorStop(0.25, `rgba(255, 170, 90, ${0.09 * edge})`);
  bloom.addColorStop(1, 'rgba(255, 140, 60, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, w, h);
  const ghosts = [[0.45, 26, '255, 190, 120'], [0.8, 14, '160, 220, 255'], [1.25, 44, '255, 150, 110'], [1.6, 20, '170, 255, 210']];
  for (const [along, radius, colour] of ghosts) {
    const gx = x + (w / 2 - x) * along, gy = y + (h / 2 - y) * along;
    const ghost = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    ghost.addColorStop(0, `rgba(${colour}, 0)`);
    ghost.addColorStop(0.75, `rgba(${colour}, ${0.1 * edge})`);
    ghost.addColorStop(1, `rgba(${colour}, 0)`);
    ctx.fillStyle = ghost;
    ctx.beginPath(); ctx.arc(gx, gy, radius, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** A soft darkening toward the corners that frames the view. */
export function drawVignette(ctx, w, h) {
  const shade = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.6);
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
  shade.addColorStop(1, 'rgba(6, 10, 20, 0.42)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);
}
