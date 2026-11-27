// Everything that stands on the land: woods, villages, a lighthouse, windmills, hangars, boats,
// the evening clouds, and every lamp lit at dusk (runway lights, windows, the lighthouse).
// Placement is seeded, so the isles are the same on every flight.
import { seededRandom, hash2 } from '../math/noise.js';
import { DEG } from '../math/scalar.js';
import { AIRFIELDS, airfieldLevelling, runwayPoint } from './airfields.js';
import { TERRAIN_CELLS, TERRAIN_STEP, TERRAIN_SIZE } from './terrain.js';

const VILLAGES = [
  { name: 'Saltmarrow Quay', x: -1500, z: 3050, houses: 46 },
  { name: 'Pennywhistle', x: 1300, z: -200, houses: 38 },
  { name: 'Tarn Hollow', x: -4250, z: -700, houses: 30 },
  { name: 'Thimble Rock', x: 3350, z: -4450, houses: 24 },
  { name: 'Emberfoot', x: 3900, z: 3050, houses: 22 },
];
const LIGHTHOUSE_SPOT = [500, 3750];
const WINDMILL_SPOTS = [[-2300, 2050], [-2650, 2350], [1500, 900], [2900, -300], [-3500, 900]];
const ROOFS = [[0.72, 0.3, 0.2], [0.62, 0.24, 0.18], [0.3, 0.36, 0.46], [0.78, 0.5, 0.22], [0.5, 0.2, 0.2]];
const WARM = [1, 0.82, 0.5], WHITE = [1, 0.95, 0.85], RED = [1, 0.2, 0.12], GREEN = [0.3, 1, 0.45];

// Walk outward from (x, z) to the nearest ground between two heights that is nearly level.
function groundNear(terrain, x, z, low, high) {
  for (let radius = 0; radius < 1500; radius += 30) {
    for (let k = 0; k < 14; k += 1) {
      const px = x + Math.cos(k * 0.449) * radius, pz = z + Math.sin(k * 0.449) * radius, h = terrain.heightAt(px, pz);
      if (h > low && h < high && terrain.normalAt(px, pz)[1] > 0.985) return [px, h, pz];
    }
  }
  return [x, Math.max(terrain.heightAt(x, z), 1), z];
}

// Place everything. Returns instance lists by model name (x, y, z, size, yaw, tint), the lamps
// (as particle records), the villages and landmarks, and `obstacleAt(x, z)`: the height above
// ground of whatever an aircraft could strike there.
export function placeScenery(terrain) {
  const random = seededRandom(20261126), half = TERRAIN_SIZE / 2;
  const lists = { pine: [], oak: [], house: [], church: [], hangar: [], tower: [], lighthouse: [], windmill: [], boat: [], cloud: [] };
  const lamps = [], obstacles = new Float32Array(TERRAIN_CELLS * TERRAIN_CELLS);
  const cell = (x, z) => {
    const i = Math.floor((x + half) / TERRAIN_STEP), j = Math.floor((z + half) / TERRAIN_STEP);
    return i >= 0 && j >= 0 && i < TERRAIN_CELLS && j < TERRAIN_CELLS ? j * TERRAIN_CELLS + i : -1;
  };
  const put = (kind, p, size, yaw, tint, height) => {
    lists[kind].push(p[0], p[1], p[2], size, yaw, tint[0], tint[1], tint[2]);
    if (height && cell(p[0], p[2]) >= 0) obstacles[cell(p[0], p[2])] = Math.max(obstacles[cell(p[0], p[2])], height);
  };
  const lamp = (p, lift, size, colour, strength = 0.9) => lamps.push(p[0], p[1] + lift, p[2], size, colour[0], colour[1], colour[2], strength, 1);

  const villages = VILLAGES.map((village) => {
    const [x, y, z] = groundNear(terrain, village.x, village.z, 3.5, 90);
    return { name: village.name, x, y, z, radius: 90 + village.houses * 3.2, houses: village.houses };
  });
  for (const village of villages) {
    const lane = random() * Math.PI, placed = [[village.x, village.z]];
    put('church', [village.x, village.y, village.z], 1, lane, [1, 1, 1], 30);
    for (let n = 0, tries = 0; n < village.houses && tries < 900; tries += 1) {
      const angle = random() * Math.PI * 2, reach = 26 + Math.sqrt(random()) * village.radius;
      const x = village.x + Math.cos(angle) * reach, z = village.z + Math.sin(angle) * reach, h = terrain.heightAt(x, z);
      if (h < 2.5 || terrain.normalAt(x, z)[1] < 0.97 || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 21)) continue;
      placed.push([x, z]);
      put('house', [x, h, z], 0.85 + random() * 0.5, lane + (random() < 0.5 ? 0 : Math.PI / 2) + (random() - 0.5) * 0.3, ROOFS[Math.floor(random() * ROOFS.length)], 10);
      if (n % 2 === 0) lamp([x, h, z], 4, 5, WARM, 0.75);
      n += 1;
    }
  }

  // Woods: a jittered lattice thinned by the forest mask, pines on the high ground.
  const spacing = 27;
  for (let gz = -half + spacing; gz < half - spacing; gz += spacing) {
    for (let gx = -half + spacing; gx < half - spacing; gx += spacing) {
      const x = gx + (random() - 0.5) * spacing, z = gz + (random() - 0.5) * spacing;
      const wooded = terrain.sample(terrain.forest, x, z);
      const chance = wooded > 0.35 ? 0.62 * wooded : terrain.sample(terrain.farm, x, z) > 0.3 ? 0.006 : 0.022;
      if (random() > chance) continue;
      const h = terrain.heightAt(x, z);
      if (h < 3.2 || h > 560 || terrain.normalAt(x, z)[1] < 0.8) continue;
      if (villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.radius - 30) || AIRFIELDS.some((field) => airfieldLevelling(field, x, z) > 0.25)) continue;
      const pine = h > 150 + hash2(Math.floor(x / 300), Math.floor(z / 300)) * 160 || hash2(Math.floor(x / 420) + 9, Math.floor(z / 420)) > 0.7;
      const size = 0.8 + random() * 0.75, shade = 0.82 + random() * 0.36;
      put(pine ? 'pine' : 'oak', [x, h - 0.4, z], size, random() * 6.28, pine ? [0.8 * shade, shade, 0.9 * shade] : [shade, shade * (0.9 + random() * 0.2), 0.75 * shade], (pine ? 17 : 13) * size);
    }
  }

  // Each airfield: two hangars and a control tower by the apron, and the runway's lights.
  const airfieldSites = AIRFIELDS.map((field) => {
    const side = field.id === 'gullhaven' ? -1 : 1, end = field.length / 2, edge = field.width / 2 + 1;
    const tower = runwayPoint(field, -40, side * 118);
    put('tower', tower, 1, -field.heading, [1, 1, 1], 24);
    lamp(tower, 25.5, 9, RED);
    for (const along of [40, 96]) put('hangar', runwayPoint(field, along, side * 128), 1, -field.heading + (side > 0 ? Math.PI : 0), [1, 1, 1], 12);
    for (let along = -end; along <= end; along += 40) for (const across of [-edge, edge]) lamp(runwayPoint(field, along, across), 0.6, 1.5, WHITE);
    for (const way of [-1, 1]) {
      for (let across = -edge; across <= edge; across += 4.2) lamp(runwayPoint(field, way * end, across), 0.6, 1.6, GREEN);
      // Approach bars lead in from each end; four slope lights sit left of the touchdown marks.
      for (let bar = 1; bar <= 5; bar += 1) for (let across = -8; across <= 8; across += 4) lamp(runwayPoint(field, way * (end + bar * 55), across), 0.8, 1.9, WARM);
      for (let n = 0; n < 4; n += 1) lamp(runwayPoint(field, way * (end - 130), -way * (edge + 9 + n * 3.5)), 0.8, 1.9, n < 2 ? RED : WHITE);
    }
    return { field, side, apron: runwayPoint(field, 30, side * 78) };
  });

  const cape = groundNear(terrain, LIGHTHOUSE_SPOT[0], LIGHTHOUSE_SPOT[1], 2.5, 9);
  put('lighthouse', cape, 1, 0, [1, 1, 1], 46);
  lamp(cape, 36, 26, WARM, 1);
  const lighthouse = { name: 'Marrow Light', x: cape[0], y: cape[1], z: cape[2] };
  const windmills = WINDMILL_SPOTS.map(([wx, wz], index) => {
    const [x, y, z] = groundNear(terrain, wx, wz, 6, 90), yaw = 68 * DEG + index * 0.2;
    put('windmill', [x, y, z], 1, yaw, [1, 1, 1], 30);
    return { x, y, z, yaw, phase: index * 1.3 };
  });

  // Boats ride at anchor off each village, a lantern at each masthead.
  for (const anchor of [...villages, lighthouse]) {
    for (let n = 0, tries = 0; n < 4 && tries < 200; tries += 1) {
      const angle = random() * 6.28, reach = 150 + random() * 900;
      const x = anchor.x + Math.cos(angle) * reach, z = anchor.z + Math.sin(angle) * reach, depth = terrain.heightAt(x, z);
      if (depth > -4 || depth < -40) continue;
      const size = 0.9 + random() * 0.6;
      put('boat', [x, 0, z], size, random() * 6.28, ROOFS[Math.floor(random() * ROOFS.length)]);
      lamp([x, 0, z], 9.5 * size, 3, WARM, 0.7);
      n += 1;
    }
  }

  // Clouds: flat-bottomed rows of puffs drifting above the ridge line.
  for (let n = 0; n < 44; n += 1) {
    const cx = (random() - 0.5) * 30000, cz = (random() - 0.5) * 30000, cy = 1150 + random() * 700;
    const puffs = 5 + Math.floor(random() * 6), spread = 260 + random() * 320;
    for (let p = 0; p < puffs; p += 1) {
      const middle = 1 - Math.abs(p / (puffs - 1) - 0.5) * 1.2;
      put('cloud', [cx + (p / (puffs - 1) - 0.5) * spread * 2.6 + (random() - 0.5) * 80, cy + middle * 70, cz + (random() - 0.5) * spread * 0.8], (130 + random() * 110) * (0.6 + middle * 0.7), random() * 6.28, [1, 1, 1]);
    }
  }

  const instances = {};
  for (const name of Object.keys(lists)) instances[name] = new Float32Array(lists[name]);
  return {
    instances, lamps: new Float32Array(lamps), villages, lighthouse, windmills, airfieldSites,
    obstacleAt: (x, z) => (cell(x, z) >= 0 ? obstacles[cell(x, z)] : 0),
  };
}
