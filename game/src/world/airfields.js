// The airstrips of the Saltmarrow Isles and the geometry of their runways.
import { DEG } from '../math/scalar.js';

export const AIRFIELDS = [
  { id: 'gullhaven', name: 'Gullhaven Field', x: -250, z: 2350, heading: 70 * DEG, length: 780, width: 36, elevation: 16 },
  { id: 'cinder', name: 'Cinder Strand', x: 3650, z: 3780, heading: 118 * DEG, length: 600, width: 30, elevation: 9 },
];

export function airfieldById(id) {
  return AIRFIELDS.find((field) => field.id === id);
}

export function runwayCoordinates(field, x, z) {
  const dx = x - field.x, dz = z - field.z;
  const sin = Math.sin(field.heading), cos = Math.cos(field.heading);
  return { along: dx * sin - dz * cos, across: dx * cos + dz * sin };
}

export function runwayPoint(field, along, across, height = 0) {
  const sin = Math.sin(field.heading), cos = Math.cos(field.heading);
  return [field.x + along * sin + across * cos, field.elevation + height, field.z - along * cos + across * sin];
}

export function isOnRunway(field, x, z, margin = 0) {
  const p = runwayCoordinates(field, x, z);
  return Math.abs(p.along) <= field.length / 2 + margin && Math.abs(p.across) <= field.width / 2 + margin;
}

export function runwayUnder(x, z, margin = 0) {
  for (const field of AIRFIELDS) if (isOnRunway(field, x, z, margin)) return field;
  return null;
}

export function airfieldLevelling(field, x, z) {
  const p = runwayCoordinates(field, x, z);
  const outside = Math.hypot(Math.max(Math.abs(p.along) - field.length / 2 - 140, 0), Math.max(Math.abs(p.across) - 150, 0));
  const t = Math.min(Math.max(1 - outside / 380, 0), 1);
  return t * t * (3 - 2 * t);
}
