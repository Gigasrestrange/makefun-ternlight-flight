// Scalar helpers and the unit conversions the instruments use.

export const DEG = Math.PI / 180;
export const KNOTS_PER_MS = 1.94384;
export const FEET_PER_M = 3.28084;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}


export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function damp(current, target, rate, dt) {
  return target + (current - target) * Math.exp(-rate * dt);
}


export function compassDegrees(heading) {
  const d = Math.round(((heading / DEG) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
