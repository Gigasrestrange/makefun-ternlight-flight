// Scalar helpers and the unit conversions the instruments use.

export const DEG = Math.PI / 180;
export const KNOTS_PER_MS = 1.94384;
export const FEET_PER_M = 3.28084;

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Move `current` toward `target` with an exponential ease that is frame-rate independent. */
export function damp(current, target, rate, dt) {
  return target + (current - target) * Math.exp(-rate * dt);
}

/** Wrap an angle in radians to (-PI, PI]. */
export function wrapAngle(angle) {
  let a = (angle + Math.PI) % (2 * Math.PI);
  if (a <= 0) a += 2 * Math.PI;
  return a - Math.PI;
}

/** A compass heading in whole degrees, 1 to 360, from radians clockwise from north. */
export function compassDegrees(heading) {
  const d = Math.round(((heading / DEG) % 360 + 360) % 360);
  return d === 0 ? 360 : d;
}
