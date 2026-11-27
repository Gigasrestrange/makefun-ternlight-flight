// The sky: evening gradient, the sun's disc and glow, and high cirrus catching the last light.
// One triangle behind everything; each pixel's ray comes from the camera's own axes.
import { createMesh, createProgram, drawMesh, useProgram } from './glContext.js';
import { HEADER } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec2 aCorner;
uniform mat3 uAxes;
uniform vec2 uSpread;
out vec3 vRay;
void main() {
  vRay = uAxes * vec3(aCorner * uSpread, 1.0);
  gl_Position = vec4(aCorner, 1.0, 1.0);
}`;

const FRAGMENT = `${HEADER}
in vec3 vRay;
out vec4 fragColour;
void main() {
  vec3 d = normalize(vRay);
  vec3 colour = skyColour(d);
  float toSun = max(dot(d, SUN), 0.0);
  if (d.y > 0.0) {
    vec2 sheet = mat2(0.8, 0.6, -0.6, 0.8) * d.xz / (d.y + 0.12);
    float streaks = cloudNoise(vec2(sheet.x * 0.5 + uTime * 0.004, sheet.y * 1.7));
    float cirrus = smoothstep(0.52, 0.86, streaks) * smoothstep(0.02, 0.18, d.y) * (1.0 - smoothstep(0.3, 0.62, d.y)) * 0.7;
    colour = mix(colour, mix(vec3(1.0, 0.86, 0.84), vec3(1.0, 0.7, 0.42), pow(toSun, 3.0)), cirrus);
  } else {
    colour = mix(colour, vec3(0.3, 0.4, 0.52), smoothstep(0.0, -0.3, d.y));
  }
  colour += vec3(1.0, 0.62, 0.28) * (pow(toSun, 700.0) * 0.9 + pow(toSun, 90.0) * 0.3 + pow(toSun, 12.0) * 0.12);
  colour = mix(colour, vec3(1.0, 0.95, 0.78), smoothstep(0.9993, 0.99962, toSun));
  fragColour = vec4(colour, 1.0);
}`;

export function createSkyPass(gl) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const corner = createMesh(gl, new Float32Array([-1, -1, 3, -1, -1, 3]), [2]);
  return {
    draw(frame, camera) {
      const u = useProgram(gl, shader, frame), spread = Math.tan(camera.fieldOfView / 2);
      gl.uniformMatrix3fv(u.uAxes, false, [...camera.right, ...camera.up, ...camera.forward]);
      gl.uniform2f(u.uSpread, spread * frame.aspect, spread);
      gl.depthMask(false);
      drawMesh(gl, corner);
      gl.depthMask(true);
    },
  };
}
