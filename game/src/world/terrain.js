// The land itself: a seeded height field of four isles, with the masks (forest, farmland, sun
// shadow) every other system reads. Physics and rendering share this one grid.
import { clamp, smoothstep } from '../math/scalar.js';
import { fractalNoise, ridgedNoise } from '../math/noise.js';
import { AIRFIELDS, airfieldLevelling } from './airfields.js';
import { SUN_DIRECTION } from './sky.js';

export const TERRAIN_CELLS = 384;
export const TERRAIN_STEP = 32;
export const TERRAIN_SIZE = TERRAIN_CELLS * TERRAIN_STEP;
const HALF = TERRAIN_SIZE / 2;
const ROW = TERRAIN_CELLS + 1;
export const SEA_FLOOR = -70;

export const ISLES = [
  { name: 'Marrow', x: -700, z: -500, radius: 4300, lift: 1 },
  { name: 'Cinder', x: 4100, z: 3300, radius: 1550, lift: 0.8 },
  { name: 'Little Gannet', x: -4350, z: 4150, radius: 1050, lift: 0.6 },
  { name: 'The Thimble', x: 4000, z: -4000, radius: 1250, lift: 0.75 },
];
const MARROW_RANGE = { x: -1500, z: -2300, spread: 2050 };
// Two cuts in the land, each along a line: an arm of the sea, and a canyon through the range.
const WHISTLE_SOUND = { ax: 4500, az: -150, bx: 1050, bz: -700, width: 400 };
const TERN_GAP = { ax: 450, az: -1050, bx: -3600, bz: -2060, width: 150 };
const CINDER_CONE ={ x: 4700, z: 2650, radius: 950, height: 470 };

// Distance from (x, z) to a cut's centre line, in widths; `taper` narrows the cut toward its far end.
function fromCut(cut, x, z, taper = 0) {
  const sx = cut.bx - cut.ax, sz = cut.bz - cut.az;
  const t = clamp(((x - cut.ax) * sx + (z - cut.az) * sz) / (sx * sx + sz * sz), 0, 1);
  return Math.hypot(x - cut.ax - sx * t, z - cut.az - sz * t) / (cut.width * (1 - taper * t));
}

function landfall(x, z) {
  const wx = x + (fractalNoise(x / 1700 + 11, z / 1700 + 3, 3) - 0.5) * 1700;
  const wz = z + (fractalNoise(x / 1700 - 7, z / 1700 + 19, 3) - 0.5) * 1700;
  let e = -1;
  for (const isle of ISLES) {
    const d = Math.hypot(wx - isle.x, wz - isle.z) / isle.radius;
    e = Math.max(e, (1 - d * d) * isle.lift);
  }
  e -= 1.5 * (1 - smoothstep(0.12, 1.9, fromCut(WHISTLE_SOUND, wx, wz, 0.44)));
  return Math.max(e, -1);
}

function mountainMask(x, z) {
  const dx = x - MARROW_RANGE.x, dz = z - MARROW_RANGE.z;
  return Math.exp(-(dx * dx + dz * dz) / (MARROW_RANGE.spread * MARROW_RANGE.spread));
}

function naturalHeight(x, z) {
  const e = landfall(x, z);
  if (e <= 0) return Math.max(SEA_FLOOR, e * 95 - 0.4);
  const rolling = 0.3 + 62 * Math.pow(e, 0.8) * (0.45 + fractalNoise(x / 1100, z / 1100, 4)) + 7 * fractalNoise(x / 210 + 5, z / 210, 3);
  const coast = smoothstep(0.02, 0.3, e);
  const crags = Math.pow(ridgedNoise(x / 1500 + 2.5, z / 1500 + 8.1, 5), 1.35);
  // Tern Gap: the crags fall away to a narrow floor along the canyon's line.
  const gap = 0.07 + 0.93 * smoothstep(0.7, 4.2, fromCut(TERN_GAP, x, z) + (fractalNoise(x / 260, z / 260, 2) - 0.5) * 1.2);
  const range = mountainMask(x, z) * smoothstep(0.0, 0.55, e) * (crags * 1180 + 60) * gap;
  const cd = Math.hypot(x - CINDER_CONE.x, z - CINDER_CONE.z) / CINDER_CONE.radius;
  let cone = cd < 1 ? Math.pow(1 - cd, 1.25) * CINDER_CONE.height * coast : 0;
  if (cd < 0.16) cone -= (0.16 - cd) * 900 * coast;
  return rolling + range + cone;
}

export function landHeight(x, z) {
  let h = naturalHeight(x, z);
  for (const field of AIRFIELDS) {
    const t = airfieldLevelling(field, x, z);
    if (t > 0) h += (field.elevation - h) * t;
  }
  return h;
}

export function createTerrain() {
  const heights = new Float32Array(ROW * ROW);
  for (let j = 0; j < ROW; j += 1) {
    for (let i = 0; i < ROW; i += 1) heights[j * ROW + i] = landHeight(i * TERRAIN_STEP - HALF, j * TERRAIN_STEP - HALF);
  }
  const terrain = { heights, row: ROW, step: TERRAIN_STEP, size: TERRAIN_SIZE, half: HALF };
  terrain.normals = gridNormals(heights);
  terrain.shade = sunShadow(heights);
  const masks = landMasks(terrain);
  terrain.forest = masks.forest;
  terrain.farm = masks.farm;
  terrain.heightAt = (x, z) => heightAt(terrain, x, z);
  terrain.normalAt = (x, z) => normalAt(terrain, x, z);
  terrain.sample = (layer, x, z) => sampleLayer(layer, x, z);
  return terrain;
}

function heightAt(terrain, x, z) {
  const gx = (x + HALF) / TERRAIN_STEP, gz = (z + HALF) / TERRAIN_STEP;
  if (gx < 0 || gz < 0 || gx >= TERRAIN_CELLS || gz >= TERRAIN_CELLS) return SEA_FLOOR;
  const i = Math.floor(gx), j = Math.floor(gz);
  const fx = gx - i, fz = gz - j;
  const h = terrain.heights, k = j * ROW + i;
  const a = h[k], b = h[k + 1], c = h[k + ROW], d = h[k + ROW + 1];
  return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

function sampleLayer(layer, x, z) {
  const gx = clamp((x + HALF) / TERRAIN_STEP, 0, TERRAIN_CELLS - 0.001), gz = clamp((z + HALF) / TERRAIN_STEP, 0, TERRAIN_CELLS - 0.001);
  const i = Math.floor(gx), j = Math.floor(gz);
  const fx = gx - i, fz = gz - j, k = j * ROW + i;
  return (layer[k] * (1 - fx) + layer[k + 1] * fx) * (1 - fz) + (layer[k + ROW] * (1 - fx) + layer[k + ROW + 1] * fx) * fz;
}

function normalAt(terrain, x, z) {
  const gx = clamp(Math.round((x + HALF) / TERRAIN_STEP), 0, TERRAIN_CELLS), gz = clamp(Math.round((z + HALF) / TERRAIN_STEP), 0, TERRAIN_CELLS);
  const k = (gz * ROW + gx) * 3;
  return [terrain.normals[k], terrain.normals[k + 1], terrain.normals[k + 2]];
}

function gridNormals(heights) {
  const normals = new Float32Array(ROW * ROW * 3);
  for (let j = 0; j < ROW; j += 1) {
    for (let i = 0; i < ROW; i += 1) {
      const left = heights[j * ROW + Math.max(i - 1, 0)], right = heights[j * ROW + Math.min(i + 1, ROW - 1)];
      const up = heights[Math.max(j - 1, 0) * ROW + i], down = heights[Math.min(j + 1, ROW - 1) * ROW + i];
      const nx = left - right, nz = up - down, ny = 2 * TERRAIN_STEP;
      const l = Math.hypot(nx, ny, nz), k = (j * ROW + i) * 3;
      normals[k] = nx / l; normals[k + 1] = ny / l; normals[k + 2] = nz / l;
    }
  }
  return normals;
}

function sunShadow(heights) {
  const shade = new Float32Array(ROW * ROW);
  const flat = Math.hypot(SUN_DIRECTION[0], SUN_DIRECTION[2]);
  const sx = SUN_DIRECTION[0] / flat, sz = SUN_DIRECTION[2] / flat, rise = SUN_DIRECTION[1] / flat * TERRAIN_STEP;
  for (let j = 0; j < ROW; j += 1) {
    for (let i = 0; i < ROW; i += 1) {
      const base = Math.max(heights[j * ROW + i], 0) + 1.5;
      let light = 1;
      for (let s = 1; s < 150; s += 1) {
        const x = Math.round(i + sx * s), z = Math.round(j + sz * s);
        if (x < 0 || z < 0 || x >= ROW || z >= ROW) break;
        const clearance = base + rise * s - heights[z * ROW + x];
        light = Math.min(light, 0.5 + clearance / (s * 3.2));
        if (light <= 0) break;
      }
      shade[j * ROW + i] = clamp(light, 0, 1);
    }
  }
  return shade;
}

function landMasks(terrain) {
  const forest = new Float32Array(ROW * ROW), farm = new Float32Array(ROW * ROW);
  for (let j = 0; j < ROW; j += 1) {
    for (let i = 0; i < ROW; i += 1) {
      const k = j * ROW + i, h = terrain.heights[k];
      if (h < 3) continue;
      const x = i * TERRAIN_STEP - HALF, z = j * TERRAIN_STEP - HALF;
      const steep = 1 - terrain.normals[k * 3 + 1];
      let cleared = 0;
      for (const field of AIRFIELDS) cleared = Math.max(cleared, airfieldLevelling(field, x, z));
      const open = 1 - smoothstep(0.02, 0.3, cleared);
      const tilled = smoothstep(0.4, 0.47, fractalNoise(x / 1400 + 50, z / 1400 + 7, 3));
      farm[k] = tilled * (1 - smoothstep(0.012, 0.03, steep)) * smoothstep(4, 8, h) * (1 - smoothstep(70, 95, h)) * open;
      const wooded = smoothstep(0.47, 0.6, fractalNoise(x / 650 - 31, z / 650 + 77, 4) + mountainMask(x, z) * 0.12);
      forest[k] = wooded * (1 - farm[k]) * (1 - smoothstep(0.2, 0.32, steep)) * smoothstep(3, 9, h) * (1 - smoothstep(430, 540, h)) * open;
    }
  }
  return { forest, farm };
}
