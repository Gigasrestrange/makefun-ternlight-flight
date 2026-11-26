// Draws the particle pool as soft round sprites: smoke covers, sparks and fire add light.
import { createProgram, useProgram } from './glContext.js';
import { HEADER } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in float aSize;
layout(location = 2) in vec4 aColour;
layout(location = 3) in float aGlow;
uniform mat4 uViewProjection;
uniform float uPixelScale;
out vec4 vColour;
out float vGlow;
void main() {
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
  gl_PointSize = clamp(aSize * uPixelScale / max(gl_Position.w, 0.1), 1.0, 220.0);
  vColour = aColour;
  vGlow = aGlow;
}`;

const FRAGMENT = `${HEADER}
in vec4 vColour;
in float vGlow;
out vec4 fragColour;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float alpha = vColour.a * (1.0 - smoothstep(0.35, 1.0, d));
  fragColour = vec4(vColour.rgb * alpha, alpha * (1.0 - vGlow));
}`;

export function createParticlePass(gl) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const vao = gl.createVertexArray(), buffer = gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 36, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 36, 16);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 36, 32);
  gl.bindVertexArray(null);
  return {
    draw(frame, pool) {
      if (!pool.count) return;
      const u = useProgram(gl, shader, frame);
      gl.uniform1f(u.uPixelScale, frame.pixelScale);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, pool.buffer.subarray(0, pool.count * 9), gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.drawArrays(gl.POINTS, 0, pool.count);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    },
  };
}
