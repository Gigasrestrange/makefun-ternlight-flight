// Beacon rings: hoops of light hung in the air. Lays a course over the land and tells when the
// aircraft has threaded a ring, clipped past it, or not reached it yet.
import { normalize } from '../math/vec3.js';

export const RING_RADIUS = 34;

function highestGroundNear(terrain, x, z, reach) {
  let top = 0;
  for (let dz = -reach; dz <= reach; dz += reach / 3) {
    for (let dx = -reach; dx <= reach; dx += reach / 3) top = Math.max(top, terrain.heightAt(x + dx, z + dz));
  }
  return top;
}

export function layRingCourse(terrain, waypoints, start, kind = 'beacon') {
  // A waypoint is [x, z, clearance, reach]: the ring hangs `clearance` above the highest ground
  // within `reach` metres (a small reach lets a ring sit down between canyon walls).
  const points = waypoints.map(([x, z, clearance, reach = 220]) => [x, highestGroundNear(terrain, x, z, reach) + clearance, z]);
  return points.map((position, index) => {
    const before = index === 0 ? start : points[index - 1];
    const after = index === points.length - 1 ? position : points[index + 1];
    const axis = normalize([after[0] - before[0], 0, after[2] - before[2]]);
    return { position, axis, radius: RING_RADIUS, kind, state: 'waiting', index };
  });
}

export function hangRing(terrain, x, z, clearance, toward, kind) {
  const position = [x, highestGroundNear(terrain, x, z, 220) + clearance, z];
  return { position, axis: normalize([toward[0] - x, 0, toward[2] - z]), radius: RING_RADIUS, kind, state: 'waiting', index: 0 };
}

export function ringCrossing(ring, from, to) {
  const a = ring.axis, p = ring.position;
  const before = (from[0] - p[0]) * a[0] + (from[1] - p[1]) * a[1] + (from[2] - p[2]) * a[2];
  const after = (to[0] - p[0]) * a[0] + (to[1] - p[1]) * a[1] + (to[2] - p[2]) * a[2];
  if (before === after || (before < 0) === (after < 0)) return null;
  const t = before / (before - after);
  const miss = Math.hypot(from[0] + (to[0] - from[0]) * t - p[0], from[1] + (to[1] - from[1]) * t - p[1], from[2] + (to[2] - from[2]) * t - p[2]);
  return { through: miss <= ring.radius, miss };
}

export function ringPoints(miss, radius) {
  return 200 + Math.round(100 * Math.max(0, 1 - miss / (radius * 0.8)));
}
