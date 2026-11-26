// The airstrips of the Saltmarrow Isles and the geometry of their runways.
import { DEG } from '../math/scalar.js';

/** Each strip: centre, compass heading of its main direction, size in metres and elevation. */
export const AIRFIELDS = [
  { id: 'gullhaven', name: 'Gullhaven Field', x: -250, z: 2350, heading: 70 * DEG, length: 780, width: 36, elevation: 16 },
  { id: 'cinder', name: 'Cinder Strand', x: 3650, z: 3780, heading: 118 * DEG, length: 600, width: 30, elevation: 9 },
];

export function airfieldById(id) {
  return AIRFIELDS.find((field) => field.id === id);
}

/** Position of (x, z) in runway coordinates: metres along the heading and metres to its right. */
export function runwayCoordinates(field, x, z) {
  const dx = x - field.x, dz = z - field.z;
  const sin = Math.sin(field.heading), cos = Math.cos(field.heading);
  return { along: dx * sin - dz * cos, across: dx * cos + dz * sin };
}

/** World position of a point given in runway coordinates. */
export function runwayPoint(field, along, across, height = 0) {
  const sin = Math.sin(field.heading), cos = Math.cos(field.heading);
  return [field.x + along * sin + across * cos, field.elevation + height, field.z - along * cos + across * sin];
}

export function isOnRunway(field, x, z, margin = 0) {
  const p = runwayCoordinates(field, x, z);
  return Math.abs(p.along) <= field.length / 2 + margin && Math.abs(p.across) <= field.width / 2 + margin;
}

/** The strip whose paved surface holds (x, z), or null. */
export function runwayUnder(x, z, margin = 0) {
  for (const field of AIRFIELDS) if (isOnRunway(field, x, z, margin)) return field;
  return null;
}

/** 1 on the levelled airfield, falling to 0 at its grassy edge: how much the land is flattened. */
export function airfieldLevelling(field, x, z) {
  const p = runwayCoordinates(field, x, z);
  const outside = Math.hypot(Math.max(Math.abs(p.along) - field.length / 2 - 140, 0), Math.max(Math.abs(p.across) - 150, 0));
  const t = Math.min(Math.max(1 - outside / 380, 0), 1);
  return t * t * (3 - 2 * t);
}

export function nearestAirfield(x, z) {
  let best = AIRFIELDS[0], bestDistance = Infinity;
  for (const field of AIRFIELDS) {
    const d = Math.hypot(field.x - x, field.z - z);
    if (d < bestDistance) { best = field; bestDistance = d; }
  }
  return best;
}
