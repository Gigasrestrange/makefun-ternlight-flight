// GLSL shared by every pass, so land, sea, sky and aircraft sit in one light: the evening sky,
// the haze that fades distance into it, and sun-and-sky lighting under drifting cloud shadow.
import { GROUND_BOUNCE, HAZE_DENSITY, SKY_AMBIENT, SUN_COLOUR, SUN_DIRECTION } from '../world/sky.js';
import { TERRAIN_SIZE } from '../world/terrain.js';

const vec3 = (v) => `vec3(${v.map((n) => n.toFixed(4)).join(', ')})`;

export const HEADER = `#version 300 es
precision highp float;
precision highp int;
const vec3 SUN = ${vec3(SUN_DIRECTION)};
const vec3 SUN_COLOUR = ${vec3(SUN_COLOUR)};
const vec3 SKY_AMBIENT = ${vec3(SKY_AMBIENT)};
const vec3 GROUND_BOUNCE = ${vec3(GROUND_BOUNCE)};
const float HAZE = ${HAZE_DENSITY.toFixed(8)};
const float LAND_SIZE = ${TERRAIN_SIZE.toFixed(1)};
uniform float uTime;
uniform vec3 uCamera;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float cloudNoise(vec2 p) {
  return valueNoise(p) * 0.5 + valueNoise(p * 2.1 + 7.3) * 0.3 + valueNoise(p * 4.3 - 3.1) * 0.2;
}

// The sky: amber toward the low sun, lilac away from it, deep blue overhead.
vec3 skyColour(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  float toSun = max(dot(normalize(vec3(d.x, max(d.y, 0.0) * 0.6, d.z)), SUN), 0.0);
  vec3 horizon = mix(vec3(0.66, 0.64, 0.8), vec3(1.0, 0.66, 0.32), pow(toSun, 1.5));
  vec3 middle = mix(vec3(0.36, 0.53, 0.82), vec3(0.74, 0.66, 0.68), toSun * toSun);
  vec3 colour = mix(mix(horizon, middle, smoothstep(0.0, 0.2, h)), vec3(0.12, 0.27, 0.6), smoothstep(0.12, 0.85, h));
  return colour + vec3(1.0, 0.45, 0.12) * pow(toSun, 8.0) * 0.35 * (1.0 - smoothstep(0.0, 0.4, h));
}
vec3 applyHaze(vec3 colour, vec3 world, float strength) {
  vec3 ray = world - uCamera;
  float range = length(ray);
  vec3 level = normalize(vec3(ray.x, abs(ray.y) * 0.25 + range * 0.02, ray.z));
  return mix(colour, skyColour(level), 1.0 - exp(-range * HAZE * strength));
}

// Cloud shadows drift over land and sea; 1 in sun, about 0.45 under a cloud.
float cloudShade(vec2 p) {
  return 1.0 - 0.55 * smoothstep(0.5, 0.66, cloudNoise(p / 1700.0 + vec2(uTime * 0.008, uTime * 0.003)));
}
vec3 lightSurface(vec3 albedo, vec3 normal, float sunlight, float glow) {
  float facing = max(dot(normal, SUN), 0.0);
  vec3 ambient = mix(GROUND_BOUNCE, SKY_AMBIENT, normal.y * 0.5 + 0.5);
  return albedo * (ambient + SUN_COLOUR * facing * sunlight * 1.5) * (1.0 - glow) + albedo * glow * 1.25;
}
`;
