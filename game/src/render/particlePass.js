// Soft round sprites: the particle pool (smoke covers, sparks and fire add light) and the lamps
// of the isles at dusk (runway lights, windows, the lighthouse), which twinkle a little.
import { createMesh, createProgram, drawMesh, useProgram } from './glContext.js';
import { HEADER } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in float aSize;
layout(location = 2) in vec4 aColour;
layout(location = 3) in float aGlow;
uniform mat4 uViewProjection;
uniform float uPixelScale;
uniform float uTwinkle;
out vec4 vColour;
out float vGlow;
void main() {
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
  gl_PointSize = clamp(aSize * uPixelScale / max(gl_Position.w, 0.1), 2.0 + uTwinkle * 2.5, 220.0);
  float flicker = 1.0 - uTwinkle * 0.25 * (0.5 + 0.5 * sin(uTime * 7.0 + aPosition.x * 1.7 + aPosition.z));
  float veil = exp(-gl_Position.w * HAZE * 0.5);
  vColour = vec4(aColour.rgb, aColour.a * flicker * mix(1.0, veil, uTwinkle));
  vGlow = aGlow;
}`;

const FRAGMENT = `${HEADER}
in vec4 vColour;
in float vGlow;
out vec4 fragColour;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float alpha = vColour.a * (1.0 - smoothstep(0.25, 1.0, d));
  fragColour = vec4(vColour.rgb * alpha, alpha * (1.0 - vGlow));
}`;

const LAYOUT = [3, 1, 4, 1];

export function createParticlePass(gl, lamps) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const lampMesh = createMesh(gl, lamps, LAYOUT);
  let poolMesh = null;
  return {
    draw(frame, pool) {
      const u = useProgram(gl, shader, frame);
      gl.uniform1f(u.uPixelScale, frame.pixelScale);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(u.uTwinkle, 1);
      drawMesh(gl, lampMesh, gl.POINTS);
      if (!poolMesh) poolMesh = createMesh(gl, pool.buffer, LAYOUT, null, gl.DYNAMIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, poolMesh.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, pool.buffer.subarray(0, pool.count * 9));
      gl.uniform1f(u.uTwinkle, 0);
      if (pool.count) drawMesh(gl, poolMesh, gl.POINTS, pool.count);
    },
  };
}
