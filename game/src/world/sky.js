// The golden-hour sky of the Saltmarrow Isles: where the low sun stands and the light it throws.
import { DEG } from '../math/scalar.js';

export const SUN_BEARING = 284 * DEG;
export const SUN_ELEVATION = 10 * DEG;

// Unit vector from the ground toward the sun.
export const SUN_DIRECTION = [
  Math.sin(SUN_BEARING) * Math.cos(SUN_ELEVATION),
  Math.sin(SUN_ELEVATION),
  -Math.cos(SUN_BEARING) * Math.cos(SUN_ELEVATION),
];

export const SUN_COLOUR = [1.12, 0.8, 0.5];
export const SKY_AMBIENT = [0.44, 0.5, 0.68];
export const GROUND_BOUNCE = [0.4, 0.31, 0.27];

// Haze thickness per metre: the far isles fade into the evening.
export const HAZE_DENSITY = 1 / 10000;
