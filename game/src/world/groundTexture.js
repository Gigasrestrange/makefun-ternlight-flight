// Paints the land into one big texture: beaches, pasture, patchwork fields with hedges, rock, snow,
// lanes between the villages and the long evening shadows of trees and houses. RGB is surface
// colour, alpha is how much direct sun reaches the texel. A second, small texture carries the
// masks the shaders draw crisp detail from: farmland, sea depth and woods.
import { clamp, smoothstep } from '../math/scalar.js';
import { valueNoise } from '../math/noise.js';
import { fieldPatchColour } from './fields.js';
import { AIRFIELDS, airfieldLevelling } from './airfields.js';
import { SUN_DIRECTION } from './sky.js';

export const GROUND_TEXTURE_SIZE = 2048;
const CHART_SIZE = 256;

const LANE = [0.76, 0.69, 0.55];

function blend(colour, target, amount) {
  for (let c = 0; c < 3; c += 1) colour[c] += (target[c] - colour[c]) * amount;
}

function surfaceColour(h, steep, farm, forest, mown, x, z) {
  const broad = valueNoise(x / 95, z / 95), fine = valueNoise(x / 13, z / 13);
  if (h < 0.15) return [0.72, 0.68, 0.5];
  const colour = [0.33 + 0.15 * broad, 0.47 + 0.09 * broad, 0.2 + 0.05 * broad];
  blend(colour, [0.52, 0.47, 0.3], smoothstep(180, 470, h));
  blend(colour, [0.4 + 0.04 * fine, 0.55, 0.25], mown);
  blend(colour, [0.15, 0.28, 0.13], forest * 0.8);
  if (farm > 0.5) blend(colour, fieldPatchColour(x, z), 1);
  const tone = 0.42 + 0.16 * fine + 0.06 * Math.sin(h * 0.09);
  blend(colour, [tone * 1.1, tone * 0.97, tone * 0.86], smoothstep(0.09, 0.22, steep + (fine - 0.5) * 0.07));
  blend(colour, [0.95, 0.96, 1], smoothstep(500, 620, h + (broad - 0.5) * 170) * (1 - smoothstep(0.3, 0.52, steep)));
  blend(colour, [0.9, 0.82, 0.62], 1 - smoothstep(1.6, 3.0, h + (broad - 0.5) * 1.4));
  return colour.map((c) => c * (0.94 + 0.12 * fine));
}

// Paint the land. Returns the texture pixels, the mask pixels and a small lit chart for the minimap.
export function bakeGroundTexture(terrain, scenery) {
  const size = GROUND_TEXTURE_SIZE, pixels = new Uint8Array(size * size * 4);
  const texel = terrain.size / size, half = terrain.half;
  const steepness = terrain.normals.filter((_, k) => k % 3 === 1).map((y) => 1 - y);
  for (let j = 0; j < size; j += 1) {
    const z = (j + 0.5) * texel - half;
    for (let i = 0; i < size; i += 1) {
      const x = (i + 0.5) * texel - half, h = terrain.heightAt(x, z), k = (j * size + i) * 4;
      let colour = [0.4, 0.5, 0.45], shade = 1;
      if (h > -6) {
        let mown = 0;
        if (h > 2) for (const field of AIRFIELDS) mown = Math.max(mown, smoothstep(0.3, 0.75, airfieldLevelling(field, x, z)));
        colour = surfaceColour(h, terrain.sample(steepness, x, z), terrain.sample(terrain.farm, x, z), terrain.sample(terrain.forest, x, z), mown, x, z);
        shade = terrain.sample(terrain.shade, x, z);
      }
      for (let c = 0; c < 3; c += 1) pixels[k + c] = clamp(colour[c], 0, 1) * 255;
      pixels[k + 3] = shade * 255;
    }
  }
  const painter = { pixels, size, texel, half, terrain };
  paintLanes(painter, scenery);
  paintCastShadows(painter, scenery);
  return { size, pixels, masks: bakeMasks(terrain), chart: bakeChart(pixels, size, terrain) };
}

function texelIndex(painter, x, z) {
  const i = Math.floor((x + painter.half) / painter.texel), j = Math.floor((z + painter.half) / painter.texel);
  return i >= 0 && j >= 0 && i < painter.size && j < painter.size ? (j * painter.size + i) * 4 : -1;
}

// Dirt lanes wander from village to village and out to each airfield; trodden earth under each village.
function paintLanes(painter, scenery) {
  const v = scenery.villages, aprons = scenery.airfieldSites.map((site) => ({ x: site.apron[0], z: site.apron[2] }));
  const dab = (x, z, colour, strength) => {
    const k = texelIndex(painter, x, z);
    if (k >= 0 && painter.terrain.heightAt(x, z) > 1.5) for (let c = 0; c < 3; c += 1) painter.pixels[k + c] += (colour[c] * 255 - painter.pixels[k + c]) * strength;
  };
  for (const [from, to] of [[v[0], aprons[0]], [aprons[0], v[1]], [v[0], v[2]], [v[4], aprons[1]], [v[0], scenery.lighthouse]]) {
    const span = Math.hypot(to.x - from.x, to.z - from.z), nx = -(to.z - from.z) / span, nz = (to.x - from.x) / span;
    for (let d = 0; d <= span; d += 3) {
      const t = d / span, sway = Math.sin(t * Math.PI) * (Math.sin(t * 9 + from.x) * 90 + Math.sin(t * 23) * 30);
      for (const offset of [-3, 3]) dab(from.x + (to.x - from.x) * t + nx * (sway + offset), from.z + (to.z - from.z) * t + nz * (sway + offset), LANE, 0.8);
    }
  }
  for (const village of v) {
    const reach = village.radius * 0.8;
    for (let dz = -reach; dz <= reach; dz += painter.texel) {
      for (let dx = -reach; dx <= reach; dx += painter.texel) dab(village.x + dx, village.z + dz, [0.62, 0.58, 0.46], Math.max(0, 1 - Math.hypot(dx, dz) / reach) * 0.75);
    }
  }
}

// Every tree and building darkens a streak of ground away from the low sun.
function paintCastShadows(painter, scenery) {
  const flat = Math.hypot(SUN_DIRECTION[0], SUN_DIRECTION[2]);
  const ax = -SUN_DIRECTION[0] / flat, az = -SUN_DIRECTION[2] / flat, stretch = flat / SUN_DIRECTION[1];
  const casters = { pine: [15, 0], oak: [11, 2], house: [8, 4], church: [24, 4], hangar: [10, 12], tower: [20, 3], lighthouse: [40, 3], windmill: [22, 3] };
  for (const [kind, [height, width]] of Object.entries(casters)) {
    const list = scenery.instances[kind];
    for (let n = 0; n < list.length; n += 8) {
      const reach = Math.min(height * list[n + 3] * stretch, 90);
      for (let d = 2; d < reach; d += painter.texel * 0.7) {
        for (let w = -width; w <= width; w += painter.texel) {
          const k = texelIndex(painter, list[n] + ax * d - az * w, list[n + 2] + az * d + ax * w);
          if (k >= 0) painter.pixels[k + 3] = Math.min(painter.pixels[k + 3], 60 + (d / reach) * 110);
        }
      }
    }
  }
}

// One texel per grid vertex: red is farmland, green is height about sea level (30 m either way),
// blue is woodland. The land and sea shaders read it.
function bakeMasks(terrain) {
  const count = terrain.row * terrain.row, masks = new Uint8Array(count * 4);
  for (let k = 0; k < count; k += 1) {
    masks[k * 4] = terrain.farm[k] * 255;
    masks[k * 4 + 1] = clamp(terrain.heights[k] / 60 + 0.5, 0, 1) * 255;
    masks[k * 4 + 2] = terrain.forest[k] * 255;
    masks[k * 4 + 3] = 255;
  }
  return masks;
}

// A small, already-lit copy of the land for the minimap, with the sea painted in.
function bakeChart(pixels, size, terrain) {
  const chart = new Uint8ClampedArray(CHART_SIZE * CHART_SIZE * 4), stride = size / CHART_SIZE;
  for (let j = 0; j < CHART_SIZE; j += 1) {
    for (let i = 0; i < CHART_SIZE; i += 1) {
      const k = ((j * stride + stride / 2) * size + i * stride + stride / 2) * 4, o = (j * CHART_SIZE + i) * 4;
      const h = terrain.heightAt(((i + 0.5) / CHART_SIZE - 0.5) * terrain.size, ((j + 0.5) / CHART_SIZE - 0.5) * terrain.size);
      const light = 0.62 + 0.38 * (pixels[k + 3] / 255), deep = clamp(-h / 25, 0, 1);
      const land = h > 0 ? [pixels[k] * light, pixels[k + 1] * light, pixels[k + 2] * light] : [70 - 50 * deep, 150 - 90 * deep, 160 - 70 * deep];
      chart.set([land[0], land[1], land[2], 255], o);
    }
  }
  return chart;
}
