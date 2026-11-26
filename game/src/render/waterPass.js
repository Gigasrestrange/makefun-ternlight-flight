// The sea: one great sheet at height zero. Rippled normals mirror the sky, the sun lays a
// glittering road across it, and near the shore it thins so the painted shallows show through.
import { createProgram, useProgram } from './glContext.js';
import { HEADER, NOISE, SKY } from './shaderLibrary.js';

const REACH = 60000;

const VERTEX = `${HEADER}
layout(location = 0) in vec2 aCorner;
uniform mat4 uViewProjection;
uniform vec3 uCamera;
out vec3 vWorld;
void main() {
  vWorld = vec3(aCorner.x + uCamera.x, 0.0, aCorner.y + uCamera.z);
  gl_Position = uViewProjection * vec4(vWorld, 1.0);
}`;

const FRAGMENT = `${HEADER}${NOISE}${SKY}
in vec3 vWorld;
uniform vec3 uCamera;
uniform float uTime;
out vec4 fragColour;
void main() {
  vec3 view = uCamera - vWorld;
  float range = length(view);
  view /= range;
  vec2 p = vWorld.xz;
  float calm = 1.0 / (1.0 + range / 900.0);
  float t = uTime;
  // Two layers of small ripples, a long swell under them; all flatten with distance.
  vec2 ripple = vec2(
    valueNoise(p * 0.11 + vec2(t * 0.35, t * 0.12)) - valueNoise(p * 0.11 + vec2(0.9 + t * 0.35, t * 0.12)),
    valueNoise(p * 0.11 + vec2(t * 0.12, -t * 0.3)) - valueNoise(p * 0.11 + vec2(t * 0.12, 0.9 - t * 0.3)));
  ripple += 0.7 * vec2(
    valueNoise(p * 0.37 - vec2(t * 0.5, 0.0)) - valueNoise(p * 0.37 + vec2(0.8 - t * 0.5, 0.0)),
    valueNoise(p * 0.37 + vec2(0.0, t * 0.45)) - valueNoise(p * 0.37 + vec2(0.0, 0.8 + t * 0.45)));
  ripple += 0.5 * vec2(sin(p.x * 0.021 + p.y * 0.008 + t * 0.6), cos(p.y * 0.017 - p.x * 0.006 + t * 0.5));
  float chop = 0.05 + 0.3 * calm;
  vec3 normal = normalize(vec3(ripple.x * chop, 1.0, ripple.y * chop));
  float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(normal, view), 0.0), 5.0);
  vec3 mirrored = reflect(-view, normal);
  mirrored.y = abs(mirrored.y);
  vec3 deep = vec3(0.04, 0.27, 0.4);
  vec3 colour = mix(deep, skyColour(mirrored), fresnel);
  float glint = max(dot(mirrored, SUN), 0.0);
  float sparkle = step(0.8, valueNoise(p * 0.5 + t * 1.4)) * calm;
  colour += vec3(1.0, 0.82, 0.55) * (pow(glint, 300.0) * 1.5 + pow(glint, 40.0) * (0.16 + sparkle * 0.7));
  float alpha = max(mix(0.6, 1.0, fresnel), smoothstep(2500.0, 7000.0, range));
  fragColour = vec4(applyHaze(colour, vWorld, uCamera, 1.0), alpha);
}`;

export function createWaterPass(gl) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-REACH, -REACH, -REACH, REACH, REACH, -REACH, REACH, -REACH, -REACH, REACH, REACH, REACH]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return {
    draw(frame) {
      useProgram(gl, shader, frame);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.disable(gl.BLEND);
    },
  };
}
