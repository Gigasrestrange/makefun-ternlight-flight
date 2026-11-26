// Everything that stands on the land: woods, villages, a lighthouse, windmills, hangars, boats
// and the evening clouds. Placement is seeded, so the isles are the same on every flight.
import { seededRandom, hash2 } from '../math/noise.js';
import { DEG } from '../math/scalar.js';
import { AIRFIELDS, airfieldLevelling, runwayPoint } from './airfields.js';
import { TERRAIN_CELLS, TERRAIN_STEP, TERRAIN_SIZE } from './terrain.js';

/** Villages of the isles; each is snapped to buildable ground near its charted spot. */
export const VILLAGES = [
  { name: 'Saltmarrow Quay', x: -1500, z: 3050, houses: 46 },
  { name: 'Pennywhistle', x: 1300, z: -200, houses: 38 },
  { name: 'Tarn Hollow', x: -4250, z: -700, houses: 30 },
  { name: 'Thimble Rock', x: 3350, z: -4450, houses: 24 },
  { name: 'Emberfoot', x: 3900, z: 3050, houses: 22 },
];
const LIGHTHOUSE_SPOT = { x: 500, z: 3750 };
const WINDMILL_SPOTS = [[-2300, 2050], [-2650, 2350], [1500, 900], [2900, -300], [-3500, 900]];

const ROOFS = [[0.72, 0.3, 0.2], [0.62, 0.24, 0.18], [0.3, 0.36, 0.46], [0.78, 0.5, 0.22], [0.5, 0.2, 0.2]];
const WALLS = [[0.95, 0.92, 0.84], [0.9, 0.86, 0.76], [0.84, 0.8, 0.72], [0.96, 0.9, 0.78]];

/** Walk outward from (x, z) to the nearest dry, fairly level ground. */
function buildableNear(terrain, x, z, minHeight = 3.5) {
  for (let radius = 0; radius < 1500; radius += 40) {
    for (let k = 0; k < 12; k += 1) {
      const px = x + Math.cos(k * 0.5236) * radius, pz = z + Math.sin(k * 0.5236) * radius;
      const h = terrain.heightAt(px, pz);
      if (h > minHeight && h < 90 && terrain.normalAt(px, pz)[1] > 0.985) return [px, h, pz];
    }
  }
  return [x, Math.max(terrain.heightAt(x, z), 1), z];
}

/** Walk from (x, z) toward open water and return the last dry point: a cape for the lighthouse. */
function shoreNear(terrain, x, z) {
  let best = [x, terrain.heightAt(x, z), z];
  for (let radius = 0; radius < 1200; radius += 25) {
    for (let k = 0; k < 16; k += 1) {
      const px = x + Math.cos(k * 0.3927) * radius, pz = z + Math.sin(k * 0.3927) * radius;
      const h = terrain.heightAt(px, pz);
      if (h > 2.5 && h < 9) return [px, h, pz];
    }
  }
  return best;
}

/** One instance record: position, uniform scale, yaw and tint, as the instanced pass reads it. */
function instance(list, x, y, z, size, yaw, tint) {
  list.push(x, y, z, size, yaw, tint[0], tint[1], tint[2]);
}

/**
 * Place everything. Returns instance lists by model name, the villages and landmarks as charted,
 * and `obstacleAt(x, z)`: the height above ground of whatever an aircraft could strike there.
 */
export function placeScenery(terrain) {
  const random = seededRandom(20261126);
  const lists = { pine: [], oak: [], house: [], church: [], hangar: [], tower: [], lighthouse: [], windmill: [], boat: [], cloud: [], haystack: [] };
  const obstacles = new Float32Array(TERRAIN_CELLS * TERRAIN_CELLS);
  const half = TERRAIN_SIZE / 2;
  const raise = (x, z, height) => {
    const i = Math.floor((x + half) / TERRAIN_STEP), j = Math.floor((z + half) / TERRAIN_STEP);
    if (i >= 0 && j >= 0 && i < TERRAIN_CELLS && j < TERRAIN_CELLS) obstacles[j * TERRAIN_CELLS + i] = Math.max(obstacles[j * TERRAIN_CELLS + i], height);
  };

  const villages = VILLAGES.map((village) => {
    const [x, y, z] = buildableNear(terrain, village.x, village.z);
    return { name: village.name, x, y, z, houses: village.houses, radius: 90 + village.houses * 3.2 };
  });
  const nearVillage = (x, z, margin) => villages.some((v) => Math.hypot(v.x - x, v.z - z) < v.radius + margin);

  for (const village of villages) {
    const lane = random() * Math.PI;
    instance(lists.church, village.x, village.y, village.z, 1, lane, WALLS[0]);
    raise(village.x, village.z, 30);
    const placed = [[village.x, village.z]];
    for (let n = 0, tries = 0; n < village.houses && tries < 900; tries += 1) {
      const angle = random() * Math.PI * 2, reach = 26 + Math.sqrt(random()) * village.radius;
      const x = village.x + Math.cos(angle) * reach, z = village.z + Math.sin(angle) * reach;
      const h = terrain.heightAt(x, z);
      if (h < 2.5 || terrain.normalAt(x, z)[1] < 0.97 || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 21)) continue;
      placed.push([x, z]);
      const roof = ROOFS[Math.floor(random() * ROOFS.length)];
      instance(lists.house, x, h, z, 0.85 + random() * 0.5, lane + (random() < 0.5 ? 0 : Math.PI / 2) + (random() - 0.5) * 0.3, roof);
      raise(x, z, 10);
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
      if (h < 3.2 || h > 560 || terrain.normalAt(x, z)[1] < 0.8 || nearVillage(x, z, -30)) continue;
      if (AIRFIELDS.some((field) => airfieldLevelling(field, x, z) > 0.25)) continue;
      const pine = h > 150 + hash2(Math.floor(x / 300), Math.floor(z / 300)) * 160 || hash2(Math.floor(x / 420) + 9, Math.floor(z / 420)) > 0.7;
      const size = 0.8 + random() * 0.75;
      const shade = 0.82 + random() * 0.36;
      if (pine) instance(lists.pine, x, h - 0.4, z, size, random() * 6.28, [0.8 * shade, shade, 0.9 * shade]);
      else instance(lists.oak, x, h - 0.4, z, size, random() * 6.28, [shade, shade * (0.9 + random() * 0.2), 0.75 * shade]);
      raise(x, z, (pine ? 17 : 13) * size);
    }
  }

  // Each airfield: two hangars and a control tower beside the apron.
  const airfieldSites = AIRFIELDS.map((field) => {
    const side = field.id === 'gullhaven' ? -1 : 1;
    const tower = runwayPoint(field, -40, side * 118);
    instance(lists.tower, tower[0], tower[1], tower[2], 1, -field.heading, [1, 1, 1]);
    raise(tower[0], tower[2], 24);
    for (const along of [40, 96]) {
      const p = runwayPoint(field, along, side * 128);
      instance(lists.hangar, p[0], p[1], p[2], 1, -field.heading + (side > 0 ? Math.PI : 0), [1, 1, 1]);
      raise(p[0], p[2], 12);
    }
    return { field, side, apron: runwayPoint(field, 30, side * 78) };
  });

  const cape = shoreNear(terrain, LIGHTHOUSE_SPOT.x, LIGHTHOUSE_SPOT.z);
  instance(lists.lighthouse, cape[0], cape[1], cape[2], 1, 0, [1, 1, 1]);
  raise(cape[0], cape[2], 46);
  const lighthouse = { name: 'Marrow Light', x: cape[0], y: cape[1], z: cape[2], lampHeight: 41 };

  const windmills = WINDMILL_SPOTS.map(([wx, wz], index) => {
    const [x, y, z] = buildableNear(terrain, wx, wz, 6);
    const yaw = 68 * DEG + index * 0.2;
    instance(lists.windmill, x, y, z, 1, yaw, [1, 1, 1]);
    raise(x, z, 30);
    return { x, y, z, yaw, phase: index * 1.3 };
  });

  // Haystacks dot the ploughed land; boats ride at anchor off each village.
  for (let n = 0; n < 2600; n += 1) {
    const x = (random() - 0.5) * TERRAIN_SIZE * 0.9, z = (random() - 0.5) * TERRAIN_SIZE * 0.9;
    if (lists.haystack.length < 260 * 8 && terrain.sample(terrain.farm, x, z) > 0.8) {
      instance(lists.haystack, x, terrain.heightAt(x, z), z, 0.8 + random() * 0.5, random() * 6.28, [1, 0.95 + random() * 0.1, 0.9]);
    }
  }
  const boats = [];
  for (const anchor of [...villages, lighthouse]) {
    for (let n = 0, tries = 0; n < 4 && tries < 200; tries += 1) {
      const angle = random() * 6.28, reach = 150 + random() * 900;
      const x = anchor.x + Math.cos(angle) * reach, z = anchor.z + Math.sin(angle) * reach;
      const depth = terrain.heightAt(x, z);
      if (depth > -4 || depth < -40) continue;
      instance(lists.boat, x, 0, z, 0.9 + random() * 0.6, random() * 6.28, ROOFS[Math.floor(random() * ROOFS.length)]);
      boats.push([x, z]);
      n += 1;
    }
  }

  // Clouds: flat-bottomed clusters of puffs drifting above the ridge line.
  for (let n = 0; n < 44; n += 1) {
    const cx = (random() - 0.5) * 30000, cz = (random() - 0.5) * 30000, cy = 1050 + random() * 700;
    const puffs = 5 + Math.floor(random() * 6), spread = 260 + random() * 320;
    for (let p = 0; p < puffs; p += 1) {
      const glow = 0.95 + random() * 0.05, middle = 1 - Math.abs(p / (puffs - 1) - 0.5) * 1.2;
      instance(lists.cloud, cx + (p / (puffs - 1) - 0.5) * spread * 2.6 + (random() - 0.5) * 80, cy + middle * 70, cz + (random() - 0.5) * spread * 0.8, (130 + random() * 110) * (0.6 + middle * 0.7), random() * 6.28, [glow, glow, glow]);
    }
  }

  const instances = {};
  for (const name of Object.keys(lists)) instances[name] = new Float32Array(lists[name]);
  return {
    instances, villages, lighthouse, windmills, boats, airfieldSites,
    obstacleAt(x, z) {
      const i = Math.floor((x + half) / TERRAIN_STEP), j = Math.floor((z + half) / TERRAIN_STEP);
      return i >= 0 && j >= 0 && i < TERRAIN_CELLS && j < TERRAIN_CELLS ? obstacles[j * TERRAIN_CELLS + i] : 0;
    },
  };
}
