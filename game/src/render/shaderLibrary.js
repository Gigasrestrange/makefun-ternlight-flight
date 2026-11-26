// GLSL shared by every pass, so land, sea, sky and aircraft sit in one light: the sky gradient,
// the haze that fades distance into it, the sun-and-sky lighting, and a small noise.
import { GROUND_BOUNCE, HAZE_DENSITY, SKY_AMBIENT, SUN_COLOUR, SUN_DIRECTION } from '../world/sky.js';
import { TERRAIN_SIZE } from '../world/terrain.js';

const vec3 = (v) => `vec3(${v.map((n) => n.toFixed(4)).join(', ')})`;

export const HEADER = `#version 300 es
precision highp float;
const vec3 SUN = ${vec3(SUN_DIRECTION)};
const vec3 SUN_COLOUR = ${vec3(SUN_COLOUR)};
const vec3 SKY_AMBIENT = ${vec3(SKY_AMBIENT)};
const vec3 GROUND_BOUNCE = ${vec3(GROUND_BOUNCE)};
const float HAZE = ${HAZE_DENSITY.toFixed(8)};
const float LAND_SIZE = ${TERRAIN_SIZE.toFixed(1)};
`;

export const NOISE = `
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
`;

export const SKY = `
vec3 skyColour(vec3 d) {
  float h = clamp(d.y, 0.0, 1.0);
  float toSun = max(dot(normalize(vec3(d.x, max(d.y, 0.0), d.z)), SUN), 0.0);
  vec3 horizon = mix(vec3(0.74, 0.76, 0.84), vec3(1.0, 0.8, 0.56), toSun * toSun);
  vec3 colour = mix(horizon, vec3(0.45, 0.65, 0.86), smoothstep(0.0, 0.24, h));
  colour = mix(colour, vec3(0.15, 0.35, 0.68), smoothstep(0.14, 0.9, h));
  colour += vec3(1.0, 0.48, 0.16) * pow(toSun, 5.0) * 0.3 * (1.0 - smoothstep(0.0, 0.5, h));
  colour += vec3(1.0, 0.76, 0.46) * pow(toSun, 40.0) * 0.28;
  return colour;
}
vec3 applyHaze(vec3 colour, vec3 world, vec3 eye, float strength) {
  vec3 ray = world - eye;
  float range = length(ray);
  float veil = 1.0 - exp(-range * HAZE * strength);
  vec3 level = normalize(vec3(ray.x, abs(ray.y) * 0.25 + range * 0.015, ray.z));
  return mix(colour, skyColour(level), veil);
}
`;

export const LIGHTING = `
vec3 lightSurface(vec3 albedo, vec3 normal, float sunlight, float glow) {
  float facing = max(dot(normal, SUN), 0.0);
  vec3 ambient = mix(GROUND_BOUNCE, SKY_AMBIENT, normal.y * 0.5 + 0.5);
  return albedo * (ambient + SUN_COLOUR * facing * sunlight * 1.08) * (1.0 - glow) + albedo * glow * 1.25;
}
`;
