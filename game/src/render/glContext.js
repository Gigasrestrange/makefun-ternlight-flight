// Thin WebGL2 helpers: compile a program, upload vertex data, bind a texture, set shared uniforms.

export function createContext(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('This game needs WebGL 2, which this browser did not provide.');
  return gl;
}

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Shader failed to compile: ${gl.getShaderInfoLog(shader)}`);
  return shader;
}

// Link a program and collect its uniform locations by name. Attributes use layout slots.
export function createProgram(gl, vertexSource, fragmentSource) {
  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Program failed to link: ${gl.getProgramInfoLog(program)}`);
  const uniforms = {};
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i += 1) {
    const name = gl.getActiveUniform(program, i).name;
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

// Feed interleaved floats to attribute slots: `sizes` [3, 3, 4] is position, normal, colour.
// `perInstance` makes the attributes step once an instance, starting at slot `firstSlot`.
function feed(gl, data, sizes, firstSlot = 0, perInstance = false, usage = gl.STATIC_DRAW) {
  const buffer = gl.createBuffer(), stride = sizes.reduce((sum, size) => sum + size, 0) * 4;
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  let offset = 0;
  sizes.forEach((size, i) => {
    gl.enableVertexAttribArray(firstSlot + i);
    gl.vertexAttribPointer(firstSlot + i, size, gl.FLOAT, false, stride, offset);
    if (perInstance) gl.vertexAttribDivisor(firstSlot + i, 1);
    offset += size * 4;
  });
  return { buffer, floats: stride / 4 };
}

// A drawable: vertices laid out by `sizes`, with optional per-instance records (two vec4 each).
export function createMesh(gl, vertices, sizes = [3, 3, 4], instances = null, usage = gl.STATIC_DRAW) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const fed = feed(gl, vertices, sizes, 0, false, usage);
  if (instances) feed(gl, instances, [4, 4], sizes.length, true);
  gl.bindVertexArray(null);
  return { vao, buffer: fed.buffer, count: vertices.length / fed.floats, instances: instances ? instances.length / 8 : 0 };
}

export function drawMesh(gl, mesh, mode = gl.TRIANGLES, count = mesh.count) {
  gl.bindVertexArray(mesh.vao);
  if (mesh.instances) gl.drawArraysInstanced(mode, 0, count, mesh.instances);
  else gl.drawArrays(mode, 0, count);
}

export function createTexture(gl, size, pixels, mipmaps) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  if (mipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = mipmaps && gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  return texture;
}

// Make a program current and set what every pass shares: camera, clock and the land's textures.
export function useProgram(gl, shader, frame) {
  gl.useProgram(shader.program);
  const u = shader.uniforms;
  if (u.uViewProjection) gl.uniformMatrix4fv(u.uViewProjection, false, frame.viewProjection);
  if (u.uCamera) gl.uniform3fv(u.uCamera, frame.eye);
  if (u.uTime) gl.uniform1f(u.uTime, frame.time);
  if (u.uGround) gl.uniform1i(u.uGround, 0);
  if (u.uMasks) gl.uniform1i(u.uMasks, 1);
  return u;
}
