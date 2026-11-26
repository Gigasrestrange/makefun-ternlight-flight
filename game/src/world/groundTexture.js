// Paints the land into one big texture: beaches, shallows, pasture, patchwork fields with hedges,
// rock, snow, lanes between the villages and the long evening shadows of trees and houses.
// RGB is surface colour; alpha is how much direct sun reaches the texel.
import { clamp, smoothstep } from '../math/scalar.js';
import { hash2, valueNoise } from '../math/noise.js';
import { AIRFIELDS, airfieldLevelling } from './airfields.js';
import { SUN_DIRECTION } from './sky.js';

export const GROUND_TEXTURE_SIZE = 2048;
export const CHART_SIZE = 256;

const FIELD_COLOURS = [
  [0.83, 0.7, 0.33], [0.87, 0.79, 0.47], [0.41, 0.58, 0.22], [0.27, 0.45, 0.2],
  [0.52, 0.37, 0.25], [0.88, 0.77, 0.2], [0.5, 0.63, 0.3], [0.66, 0.6, 0.3],
];
const HEDGE = [0.17, 0.29, 0.13];
const LANE = [0.76, 0.69, 0.55];

/** The colour of the ploughed patch that holds (x, z): crop colour, furrows, and hedges at its edge. */
export function fieldPatchColour(x, z) {
  const u = x * 0.94 + z * 0.34, v = -x * 0.34 + z * 0.94;
  const row = Math.floor(v / 120);
  const width = 130 + 90 * hash2(row, 5);
  const shifted = (u + hash2(row, 77) * 200) / width;
  const column = Math.floor(shifted);
  const edge = Math.min((shifted - column) * width, (column + 1 - shifted) * width, v - row * 120, (row + 1) * 120 - v);
  if (edge < 5) return HEDGE;
  const pick = hash2(column * 7 + 3, row * 13 + 1);
  const crop = FIELD_COLOURS[Math.floor(pick * FIELD_COLOURS.length)];
  const furrow = pick * 8 % 1 > 0.45 ? 0.93 + 0.07 * Math.sin(v * 0.42) : 0.95 + 0.05 * Math.sin(u * 0.42);
  const tone = (0.9 + 0.2 * hash2(column, row)) * furrow;
  return [crop[0] * tone, crop[1] * tone, crop[2] * tone];
}

/** Surface colour of dry or drowned land at one texel. */
function surfaceColour(h, steep, farm, forest, mown, x, z) {
  const broad = valueNoise(x / 95, z / 95), fine = valueNoise(x / 13, z / 13);
  if (h < 0.15) {
    const depth = 1 - Math.exp(Math.min(h, 0) / 8);
    const surf = h > -0.9 ? 0.55 + 0.45 * fine : 0;
    return [
      0.5 + (0.03 - 0.5) * depth + surf * 0.45,
      0.76 + (0.17 - 0.76) * depth + surf * 0.22,
      0.68 + (0.29 - 0.68) * depth + surf * 0.3,
    ];
  }
  let r = 0.33 + 0.15 * broad, g = 0.47 + 0.09 * broad, b = 0.2 + 0.05 * broad;
  const high = smoothstep(180, 470, h);
  r += (0.5 - r) * high; g += (0.46 - g) * high; b += (0.3 - b) * high;
  if (mown > 0) { r += (0.4 + 0.04 * fine - r) * mown; g += (0.55 - g) * mown; b += (0.25 - b) * mown; }
  if (forest > 0) { const f = forest * 0.8; r += (0.15 - r) * f; g += (0.28 - g) * f; b += (0.13 - b) * f; }
  if (farm > 0.5) { const c = fieldPatchColour(x, z); r = c[0]; g = c[1]; b = c[2]; }
  const rock = smoothstep(0.09, 0.22, steep + (fine - 0.5) * 0.07);
  if (rock > 0) { const tone = 0.4 + 0.14 * fine; r += (tone * 1.06 - r) * rock; g += (tone * 0.98 - g) * rock; b += (tone * 0.9 - b) * rock; }
  const snow = smoothstep(500, 620, h + (broad - 0.5) * 170) * (1 - smoothstep(0.3, 0.52, steep));
  if (snow > 0) { r += (0.95 - r) * snow; g += (0.96 - g) * snow; b += (1 - b) * snow; }
  const sand = 1 - smoothstep(1.6, 3.0, h + (broad - 0.5) * 1.4);
  if (sand > 0) { r += (0.88 - r) * sand; g += (0.8 - g) * sand; b += (0.6 - b) * sand; }
  const grain = 0.94 + 0.12 * fine;
  return [r * grain, g * grain, b * grain];
}

/** Paint the whole land. Returns the texture pixels and a small lit chart for the minimap. */
export function bakeGroundTexture(terrain, scenery) {
  const size = GROUND_TEXTURE_SIZE, pixels = new Uint8Array(size * size * 4);
  const texel = terrain.size / size, half = terrain.half;
  const steepness = new Float32Array(terrain.row * terrain.row);
  for (let k = 0; k < steepness.length; k += 1) steepness[k] = 1 - terrain.normals[k * 3 + 1];
  for (let j = 0; j < size; j += 1) {
    const z = (j + 0.5) * texel - half;
    for (let i = 0; i < size; i += 1) {
      const x = (i + 0.5) * texel - half;
      const h = terrain.heightAt(x, z);
      let colour, shade = 1;
      if (h < -45) colour = [0.03, 0.17, 0.29];
      else {
        let mown = 0;
        if (h > 2) for (const field of AIRFIELDS) mown = Math.max(mown, smoothstep(0.3, 0.75, airfieldLevelling(field, x, z)));
        colour = surfaceColour(h, terrain.sample(steepness, x, z), terrain.sample(terrain.farm, x, z), terrain.sample(terrain.forest, x, z), mown, x, z);
        shade = terrain.sample(terrain.shade, x, z);
      }
      const k = (j * size + i) * 4;
      pixels[k] = clamp(colour[0], 0, 1) * 255;
      pixels[k + 1] = clamp(colour[1], 0, 1) * 255;
      pixels[k + 2] = clamp(colour[2], 0, 1) * 255;
      pixels[k + 3] = shade * 255;
    }
  }
  const painter = { pixels, size, texel, half, terrain };
  paintLanes(painter, scenery);
  paintVillageGreens(painter, scenery);
  paintCastShadows(painter, scenery);
  return { size, pixels, chart: bakeChart(pixels, size) };
}

function texelIndex(painter, x, z) {
  const i = Math.floor((x + painter.half) / painter.texel), j = Math.floor((z + painter.half) / painter.texel);
  return i >= 0 && j >= 0 && i < painter.size && j < painter.size ? (j * painter.size + i) * 4 : -1;
}

/** Blend a colour into the texel under (x, z). */
function dab(painter, x, z, colour, strength) {
  const k = texelIndex(painter, x, z);
  if (k < 0) return;
  for (let c = 0; c < 3; c += 1) painter.pixels[k + c] += (colour[c] * 255 - painter.pixels[k + c]) * strength;
}

/** Dirt lanes that wander from village to village and out to each airfield. */
function paintLanes(painter, scenery) {
  const v = scenery.villages, fields = scenery.airfieldSites;
  const routes = [
    [v[0], { x: fields[0].apron[0], z: fields[0].apron[2] }], [{ x: fields[0].apron[0], z: fields[0].apron[2] }, v[1]],
    [v[0], v[2]], [v[4], { x: fields[1].apron[0], z: fields[1].apron[2] }], [v[0], scenery.lighthouse],
  ];
  for (const [from, to] of routes) {
    const span = Math.hypot(to.x - from.x, to.z - from.z), nx = -(to.z - from.z) / span, nz = (to.x - from.x) / span;
    for (let d = 0; d <= span; d += 3) {
      const t = d / span, sway = Math.sin(t * Math.PI) * (Math.sin(t * 9 + from.x) * 90 + Math.sin(t * 23) * 30);
      const x = from.x + (to.x - from.x) * t + nx * sway, z = from.z + (to.z - from.z) * t + nz * sway;
      if (painter.terrain.heightAt(x, z) < 1.5) continue;
      for (const offset of [-3, 3]) dab(painter, x + nx * offset, z + nz * offset, LANE, 0.8);
    }
  }
}

/** Trodden earth and cobbles under each village and around the hangars. */
function paintVillageGreens(painter, scenery) {
  for (const village of scenery.villages) {
    const reach = village.radius * 0.8;
    for (let dz = -reach; dz <= reach; dz += painter.texel) {
      for (let dx = -reach; dx <= reach; dx += painter.texel) {
        const d = Math.hypot(dx, dz) / reach;
        if (d < 1 && painter.terrain.heightAt(village.x + dx, village.z + dz) > 1.5) dab(painter, village.x + dx, village.z + dz, [0.62, 0.58, 0.46], (1 - d) * 0.75);
      }
    }
  }
}

/** Long evening shadows: every tree and house darkens a streak of ground away from the sun. */
function paintCastShadows(painter, scenery) {
  const flat = Math.hypot(SUN_DIRECTION[0], SUN_DIRECTION[2]);
  const ax = -SUN_DIRECTION[0] / flat, az = -SUN_DIRECTION[2] / flat, stretch = flat / SUN_DIRECTION[1];
  const cast = (list, height, width) => {
    for (let n = 0; n < list.length; n += 8) {
      const reach = Math.min(height * list[n + 3] * stretch, 60);
      for (let d = 2; d < reach; d += painter.texel * 0.7) {
        for (let w = -width; w <= width; w += painter.texel) {
          const k = texelIndex(painter, list[n] + ax * d - az * w, list[n + 2] + az * d + ax * w);
          if (k >= 0) painter.pixels[k + 3] = Math.min(painter.pixels[k + 3], 70 + (d / reach) * 90);
        }
      }
    }
  };
  const { instances } = scenery;
  cast(instances.pine, 15, 0);
  cast(instances.oak, 11, 2);
  cast(instances.house, 8, 4);
  cast(instances.church, 24, 4);
  cast(instances.hangar, 10, 12);
  cast(instances.tower, 20, 3);
  cast(instances.lighthouse, 40, 3);
  cast(instances.windmill, 22, 3);
}

/** A small, already-lit copy of the land for the minimap. */
function bakeChart(pixels, size) {
  const chart = new Uint8ClampedArray(CHART_SIZE * CHART_SIZE * 4), stride = size / CHART_SIZE;
  for (let j = 0; j < CHART_SIZE; j += 1) {
    for (let i = 0; i < CHART_SIZE; i += 1) {
      const k = ((j * stride + stride / 2) * size + i * stride + stride / 2) * 4, o = (j * CHART_SIZE + i) * 4;
      const light = 0.62 + 0.38 * (pixels[k + 3] / 255);
      chart[o] = pixels[k] * light; chart[o + 1] = pixels[k + 1] * light; chart[o + 2] = pixels[k + 2] * light; chart[o + 3] = 255;
    }
  }
  return chart;
}
