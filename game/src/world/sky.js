// The golden-hour sky of the Saltmarrow Isles: where the sun stands and what colour it throws.
import { DEG } from '../math/scalar.js';

/** Compass bearing and elevation of the low evening sun. */
export const SUN_BEARING = 284 * DEG;
export const SUN_ELEVATION = 17 * DEG;

/** Unit vector pointing from the ground toward the sun. */
export const SUN_DIRECTION = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION),
  Math.sin(SUN_ELEVATION),
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION),
];

export const SUN_COLOUR = [1.0, 0.86, 0.66];
export const SKY_AMBIENT = [0.44, 0.52, 0.66];
export const GROUND_BOUNCE = [0.36, 0.3, 0.24];

/** Fog thickness per metre: the far isles fade into the evening haze. */
export const HAZE_DENSITY = 1 / 11000;
