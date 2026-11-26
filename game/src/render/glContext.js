// Thin WebGL2 helpers: compile a program, upload a mesh, attach per-instance data.
import { VERTEX_FLOATS } from '../model/meshBuilder.js';

export function createContext(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL 2, which this browser did not provide.');
  return gl;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const numbered = source.split('\n').map((line, i) => `${i + 1}: ${line}`).join('\n');
    throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}\n${numbered}`);
  }
  return shader;
}

/** Link a program and collect its uniform locations by name. Attributes use fixed slots. */
export function createProgram(gl, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  ['aPosition', 'aNormal', 'aColour', 'iPlace', 'iLook'].forEach((name, slot) => gl.bindAttribLocation(program, slot, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Program failed to link: ${gl.getProgramInfoLog(program)}`);
  const uniforms = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i += 1) {
    const name = gl.getActiveUniform(program, i).name.replace(/\[0\]$/, '');
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

/** Upload a mesh of ten-float vertices (position, normal, colour with glow). */
export function createMesh(gl, vertices) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  const stride = VERTEX_FLOATS * 4;
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, stride, 24);
  gl.bindVertexArray(null);
  return { vao, count: vertices.length / VERTEX_FLOATS, instances: 0 };
}

/** Give a mesh its instances: eight floats each (x, y, z, size, yaw, tint r, g, b). */
export function attachInstances(gl, mesh, records) {
  gl.bindVertexArray(mesh.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, records, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(3, 1);
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(4, 1);
  gl.bindVertexArray(null);
  mesh.instances = records.length / 8;
  return mesh;
}

export function drawMesh(gl, mesh) {
  gl.bindVertexArray(mesh.vao);
  if (mesh.instances) gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.count, mesh.instances);
  else gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

/** Set the uniforms every pass shares: camera matrices, eye position and the clock. */
export function useProgram(gl, shader, frame) {
  gl.useProgram(shader.program);
  const u = shader.uniforms;
  if (u.uViewProjection) gl.uniformMatrix4fv(u.uViewProjection, false, frame.viewProjection);
  if (u.uCamera) gl.uniform3fv(u.uCamera, frame.eye);
  if (u.uTime) gl.uniform1f(u.uTime, frame.time);
  return u;
}
