// The patchwork of ploughed fields, written twice from the same numbers: in JavaScript for the
// baked ground texture and the chart, and in GLSL so the land shader can redraw every hedge and
// furrow crisp at any range. Both use one integer hash, so the two always agree.
import { hash2 } from '../math/noise.js';

const CROPS = [
  [0.83, 0.7, 0.33], [0.87, 0.79, 0.47], [0.41, 0.58, 0.22], [0.27, 0.45, 0.2],
  [0.52, 0.37, 0.25], [0.88, 0.77, 0.2], [0.5, 0.63, 0.3], [0.66, 0.6, 0.3],
];
const HEDGE = [0.15, 0.26, 0.12];
const vec3 = (v) => `vec3(${v.join(', ')})`;

// Colour of the patch holding (x, z): rows of fields of uneven width, hedged all round.
export function fieldPatchColour(x, z) {
  const u = x * 0.94 + z * 0.34, v = -x * 0.34 + z * 0.94;
  const row = Math.floor(v / 120), width = 130 + 90 * hash2(row, 5);
  const shifted = (u + hash2(row, 77) * 200) / width, column = Math.floor(shifted);
  const edge = Math.min((shifted - column) * width, (column + 1 - shifted) * width, v - row * 120, (row + 1) * 120 - v);
  if (edge < 5) return HEDGE;
  const pick = hash2(column * 7 + 3, row * 13 + 1), crop = CROPS[Math.floor(pick * 8)];
  const tone = (0.9 + 0.2 * hash2(column, row)) * (0.93 + 0.07 * Math.sin(((pick * 8) % 1 > 0.45 ? v : u) * 0.42));
  return crop.map((c) => c * tone);
}

// The same patches for the land shader; `range` fades the close-up furrows with distance.
export const FIELDS_GLSL = `
const vec3 CROPS[8] = vec3[8](${CROPS.map(vec3).join(', ')});
float latticeHash(int ix, int iz) {
  uint h = uint(ix) * 374761393u + uint(iz) * 668265263u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h ^ (h >> 16u)) / 4294967296.0;
}
vec3 fieldColour(vec2 p, float range) {
  float u = p.x * 0.94 + p.y * 0.34, v = -p.x * 0.34 + p.y * 0.94;
  int row = int(floor(v / 120.0));
  float width = 130.0 + 90.0 * latticeHash(row, 5);
  float shifted = (u + latticeHash(row, 77) * 200.0) / width;
  int column = int(floor(shifted));
  float edge = min(min(fract(shifted), 1.0 - fract(shifted)) * width, min(v - float(row) * 120.0, float(row + 1) * 120.0 - v));
  float pick = latticeHash(column * 7 + 3, row * 13 + 1);
  float along = fract(pick * 8.0) > 0.45 ? v : u;
  float furrows = 0.93 + 0.07 * sin(along * 0.42) + 0.1 * exp(-range / 420.0) * sin(along * 2.6);
  vec3 crop = CROPS[int(pick * 8.0)] * (0.9 + 0.2 * latticeHash(column, row)) * furrows;
  float soft = 0.6 + range * 0.004;
  return mix(${vec3(HEDGE)}, crop, smoothstep(5.0 - soft, 5.0 + soft, edge));
}
`;
