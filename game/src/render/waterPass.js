// The sea: one great sheet at height zero. Depth from the land's mask gives turquoise shallows
// and lines of surf at the shore; rippled normals mirror the sky; the low sun lays a glittering
// road across it; cloud shadows drift over.
import { createMesh, createProgram, drawMesh, useProgram } from './glContext.js';
import { HEADER } from './shaderLibrary.js';

const REACH = 60000;

const VERTEX = `${HEADER}
layout(location = 0) in vec2 aCorner;
uniform mat4 uViewProjection;
out vec3 vWorld;
void main() {
  vWorld = vec3(aCorner.x + uCamera.x, 0.0, aCorner.y + uCamera.z);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`;

const FRAGMENT = `${HEADER}
in vec3 vWorld;
uniform sampler2D uMasks;
out vec4 fragColour;
void main() {
  vec3 view = uCamera - vWorld;
  float range = length(view), t = uTime;
  view /= range;
  vec2 p = vWorld.xz, uv = p / LAND_SIZE + 0.5;
  // Depth in metres under this point (30 m and more reads as deep; open ocean beyond the chart).
  float inside = step(abs(uv.x - 0.5), 0.5) * step(abs(uv.y - 0.5), 0.5);
  float depth = mix(30.0, max((0.5 - texture(uMasks, uv).g) * 60.0, 0.0), inside);
  float calm = 1.0 / (1.0 + range / 900.0);
  vec2 ripple = vec2(valueNoise(p * 0.11 + vec2(t * 0.35, t * 0.12)), valueNoise(p * 0.11 + vec2(t * 0.12, 5.0 - t * 0.3))) - 0.5;
  ripple += 0.7 * (vec2(valueNoise(p * 0.37 - vec2(t * 0.5, 0.0)), valueNoise(p * 0.37 + vec2(9.0, t * 0.45))) - 0.5);
  ripple += 0.25 * vec2(sin(p.x * 0.021 + p.y * 0.008 + t * 0.6), cos(p.y * 0.017 - p.x * 0.006 + t * 0.5));
  vec3 normal = normalize(vec3(ripple.x, 1.0 / (0.1 + 0.9 * calm), ripple.y));
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(normal, view), 0.0), 5.0);
  vec3 mirrored = reflect(-view, normal);
  mirrored.y = abs(mirrored.y);
  float shade = cloudShade(p);
  vec3 body = mix(vec3(0.16, 0.6, 0.58), vec3(0.03, 0.2, 0.33), 1.0 - exp(-depth / 6.0)) * (0.55 + 0.45 * shade);
  vec3 colour = mix(body, skyColour(mirrored), fresnel);
  float glint = max(dot(mirrored, SUN), 0.0);
  float sparkle = step(0.78, valueNoise(p * 0.5 + t * 1.4)) * calm;
  colour += vec3(1.0, 0.72, 0.4) * (pow(glint, 300.0) * 1.6 + pow(glint, 30.0) * (0.2 + sparkle)) * shade;
  // Surf: bands of foam that roll in over the last couple of metres of depth.
  float surf = smoothstep(2.6, 0.2, depth) * smoothstep(0.35, 0.75, sin(depth * 3.4 + t * 1.5 + valueNoise(p * 0.08) * 6.0) * 0.5 + 0.5 + (0.6 - depth * 0.4));
  colour = mix(colour, vec3(0.95, 0.93, 0.88) * (0.6 + 0.4 * shade), clamp(surf, 0.0, 1.0) * 0.85);
  fragColour = vec4(applyHaze(colour, vWorld, 1.0), 1.0);
}`;

export function createWaterPass(gl) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const sheet = createMesh(gl, new Float32Array([-REACH, -REACH, -REACH, REACH, REACH, -REACH, REACH, -REACH, -REACH, REACH, REACH, REACH]), [2]);
  return {
    draw(frame) {
      useProgram(gl, shader, frame);
      gl.disable(gl.CULL_FACE);
      drawMesh(gl, sheet);
      gl.enable(gl.CULL_FACE);
    },
  };
}
