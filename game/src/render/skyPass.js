// The sky: a gradient from warm horizon to deep blue, the sun's disc and bloom, and high cirrus
// streaks catching the evening light. Drawn as one triangle behind everything.
import { createProgram, useProgram } from './glContext.js';
import { HEADER, NOISE, SKY } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec2 aCorner;
uniform mat4 uInverseViewProjection;
uniform vec3 uCamera;
out vec3 vRay;
void main() {
  vec4 far = uInverseViewProjection * vec4(aCorner, 1.0, 1.0);
  vRay = far.xyz / far.w - uCamera;
  gl_Position = vec4(aCorner, 1.0, 1.0);
}`;

const FRAGMENT = `${HEADER}${NOISE}${SKY}
in vec3 vRay;
uniform float uTime;
out vec4 fragColour;
void main() {
  vec3 d = normalize(vRay);
  vec3 colour = skyColour(d);
  float toSun = dot(d, SUN);
  if (d.y > 0.0) {
    vec2 sheet = mat2(0.8, 0.6, -0.6, 0.8) * d.xz / (d.y + 0.12);
    float streaks = cloudNoise(vec2(sheet.x * 0.5 + uTime * 0.004, sheet.y * 1.7));
    float cirrus = smoothstep(0.56, 0.9, streaks) * smoothstep(0.02, 0.2, d.y) * (1.0 - smoothstep(0.3, 0.62, d.y)) * 0.55;
    vec3 lit = mix(vec3(1.0, 0.95, 0.9), vec3(1.0, 0.8, 0.6), pow(max(toSun, 0.0), 4.0));
    colour = mix(colour, lit, cirrus);
  } else {
    colour = mix(colour, vec3(0.3, 0.44, 0.55), smoothstep(0.0, -0.3, d.y));
  }
  colour += vec3(1.0, 0.72, 0.4) * (pow(max(toSun, 0.0), 500.0) * 0.5 + pow(max(toSun, 0.0), 70.0) * 0.12);
  colour = mix(colour, vec3(1.0, 0.97, 0.86), smoothstep(0.99935, 0.9996, toSun));
  fragColour = vec4(colour, 1.0);
}`;

export function createSkyPass(gl) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindVertexArray(null);
  return {
    draw(frame) {
      const u = useProgram(gl, shader, frame);
      gl.uniformMatrix4fv(u.uInverseViewProjection, false, frame.inverseViewProjection);
      gl.depthMask(false);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
    },
  };
}
