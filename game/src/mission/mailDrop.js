// Mail sacks: released from the Tern, they fall with the aircraft's speed and a little drag, and
// score by how near the middle of a drop zone they land.

export const ZONE_RADIUS = 70;
const BULLSEYE = 16;

/** A painted circle on the ground where a village waits for its mail. */
export function markDropZone(terrain, name, x, z) {
  return { name, x, y: Math.max(terrain.heightAt(x, z), 0), z, radius: ZONE_RADIUS, delivered: false, points: 0, miss: null };
}

/** Let a sack go from the aircraft's belly. */
export function releaseSack(aircraft) {
  const p = aircraft.position, v = aircraft.velocity, u = aircraft.up;
  return { position: [p[0] - u[0] * 1.2, p[1] - u[1] * 1.2, p[2] - u[2] * 1.2], velocity: [v[0], v[1] - 2, v[2]], spin: 0, landed: false };
}

/** Points for a sack that came down `miss` metres from a zone's centre. */
export function deliveryPoints(miss) {
  if (miss <= BULLSEYE) return 600;
  if (miss >= ZONE_RADIUS) return 0;
  return Math.round(150 + 350 * (1 - (miss - BULLSEYE) / (ZONE_RADIUS - BULLSEYE)));
}

/**
 * Fall every sack for one step. A sack that reaches the surface is scored against the nearest
 * open zone; `onLanded(sack, zone, miss)` hears about each one (zone is null for a lost sack).
 */
export function stepSacks(sacks, zones, terrain, dt, onLanded) {
  for (const sack of sacks) {
    if (sack.landed) continue;
    const v = sack.velocity, p = sack.position;
    const drag = Math.exp(-0.32 * dt);
    v[0] *= drag; v[2] *= drag;
    v[1] = v[1] * Math.exp(-0.1 * dt) - 9.81 * dt;
    p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt;
    sack.spin += dt * 5;
    const surface = Math.max(terrain.heightAt(p[0], p[2]), 0);
    if (p[1] > surface + 0.4) continue;
    p[1] = surface + 0.4;
    sack.landed = true;
    sack.inSea = terrain.heightAt(p[0], p[2]) < 0;
    let best = null, bestMiss = Infinity;
    for (const zone of zones) {
      const miss = Math.hypot(zone.x - p[0], zone.z - p[2]);
      if (!zone.delivered && miss < zone.radius && miss < bestMiss) { best = zone; bestMiss = miss; }
    }
    if (best) {
      best.delivered = true;
      best.miss = bestMiss;
      best.points = deliveryPoints(bestMiss);
    }
    onLanded(sack, best, bestMiss);
  }
}
