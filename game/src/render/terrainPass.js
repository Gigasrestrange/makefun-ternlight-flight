// The land: the height grid as one indexed mesh, coloured by the baked ground texture, faceted by
// screen-space normals, lit by the low sun and faded into the haze.
import { createProgram, useProgram } from './glContext.js';
import { HEADER, LIGHTING, NOISE, SKY } from './shaderLibrary.js';

const VERTEX = `${HEADER}
layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProjection;
out vec3 vWorld;
out vec3 vNormal;
void main() {
  vWorld = aPosition;
  vNormal = aNormal;
  gl_Position = uViewProjection * vec4(aPosition, 1.0);
}`;

const FRAGMENT = `${HEADER}${NOISE}${SKY}${LIGHTING}
in vec3 vWorld;
in vec3 vNormal;
uniform sampler2D uGround;
uniform vec3 uCamera;
out vec4 fragColour;
void main() {
  vec4 ground = texture(uGround, vWorld.xz / LAND_SIZE + 0.5);
  vec3 facet = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (facet.y < 0.0) facet = -facet;
  vec3 normal = normalize(mix(normalize(vNormal), facet, 0.5));
  float range = length(vWorld - uCamera);
  float grain = valueNoise(vWorld.xz * 0.21) * 0.6 + valueNoise(vWorld.xz * 1.1) * 0.4;
  vec3 albedo = ground.rgb * mix(1.0, 0.8 + 0.4 * grain, exp(-range / 700.0));
  vec3 colour = lightSurface(albedo, normal, ground.a, 0.0);
  fragColour = vec4(applyHaze(colour, vWorld, uCamera, 1.0), 1.0);
}`;

/** Upload the height grid as an indexed mesh and the ground texture with mipmaps. */
export function createTerrainPass(gl, terrain, groundTexture) {
  const shader = createProgram(gl, VERTEX, FRAGMENT);
  const row = terrain.row, cells = row - 1;
  const vertices = new Float32Array(row * row * 6);
  for (let j = 0; j < row; j += 1) {
    for (let i = 0; i < row; i += 1) {
      const k = j * row + i;
      vertices.set([i * terrain.step - terrain.half, terrain.heights[k], j * terrain.step - terrain.half, terrain.normals[k * 3], terrain.normals[k * 3 + 1], terrain.normals[k * 3 + 2]], k * 6);
    }
  }
  const indices = new Uint32Array(cells * cells * 6);
  let n = 0;
  for (let j = 0; j < cells; j += 1) {
    for (let i = 0; i < cells; i += 1) {
      const a = j * row + i, b = a + 1, c = a + row, d = c + 1;
      indices[n++] = a; indices[n++] = c; indices[n++] = b;
      indices[n++] = b; indices[n++] = c; indices[n++] = d;
    }
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, groundTexture.size, groundTexture.size, 0, gl.RGBA, gl.UNSIGNED_BYTE, groundTexture.pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
  if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

  return {
    groundTexture: texture,
    draw(frame) {
      const u = useProgram(gl, shader, frame);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(u.uGround, 0);
      gl.bindVertexArray(vao);
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_INT, 0);
    },
  };
}
