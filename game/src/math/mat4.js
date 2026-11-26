// 4x4 matrices as column-major Float32Array(16), the layout WebGL uniforms take.

export function identity() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}

/** View matrix of a camera at `eye` with unit axes right, up and forward (the way it looks). */
export function viewFromAxes(eye, right, up, forward) {
  const m = new Float32Array(16);
  m[0] = right[0]; m[4] = right[1]; m[8] = right[2];
  m[1] = up[0]; m[5] = up[1]; m[9] = up[2];
  m[2] = -forward[0]; m[6] = -forward[1]; m[10] = -forward[2];
  m[12] = -(right[0] * eye[0] + right[1] * eye[1] + right[2] * eye[2]);
  m[13] = -(up[0] * eye[0] + up[1] * eye[1] + up[2] * eye[2]);
  m[14] = forward[0] * eye[0] + forward[1] * eye[1] + forward[2] * eye[2];
  m[15] = 1;
  return m;
}

/** Model matrix placing a body whose local axes are +x right, +y up, -z forward. */
export function modelFromAxes(position, right, up, forward, size = 1) {
  const m = new Float32Array(16);
  m[0] = right[0] * size; m[1] = right[1] * size; m[2] = right[2] * size;
  m[4] = up[0] * size; m[5] = up[1] * size; m[6] = up[2] * size;
  m[8] = -forward[0] * size; m[9] = -forward[1] * size; m[10] = -forward[2] * size;
  m[12] = position[0]; m[13] = position[1]; m[14] = position[2];
  m[15] = 1;
  return m;
}

export function multiply(a, b) {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      m[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
  }
  return m;
}

export function translation(x, y, z) {
  const m = identity();
  m[12] = x; m[13] = y; m[14] = z;
  return m;
}

export function scaling(x, y, z) {
  const m = identity();
  m[0] = x; m[5] = y; m[10] = z;
  return m;
}

export function rotationX(angle) {
  const m = identity();
  const c = Math.cos(angle), s = Math.sin(angle);
  m[5] = c; m[6] = s; m[9] = -s; m[10] = c;
  return m;
}

export function rotationY(angle) {
  const m = identity();
  const c = Math.cos(angle), s = Math.sin(angle);
  m[0] = c; m[2] = -s; m[8] = s; m[10] = c;
  return m;
}

export function rotationZ(angle) {
  const m = identity();
  const c = Math.cos(angle), s = Math.sin(angle);
  m[0] = c; m[1] = s; m[4] = -s; m[5] = c;
  return m;
}

/** Multiply any number of matrices left to right. */
export function compose(...matrices) {
  let m = matrices[0];
  for (let i = 1; i < matrices.length; i += 1) m = multiply(m, matrices[i]);
  return m;
}

export function transformPoint(m, p) {
  return [
    m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
    m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
    m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14],
  ];
}

export function transformDirection(m, d) {
  return [
    m[0] * d[0] + m[4] * d[1] + m[8] * d[2],
    m[1] * d[0] + m[5] * d[1] + m[9] * d[2],
    m[2] * d[0] + m[6] * d[1] + m[10] * d[2],
  ];
}

/** Project a world point to clip space; returns [x, y, w] with x and y in -1..1 when w > 0. */
export function projectPoint(viewProjection, p) {
  const m = viewProjection;
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  return [x / Math.abs(w || 1e-6), y / Math.abs(w || 1e-6), w];
}

export function invert(a) {
  const m = new Float32Array(16);
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3], a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11], a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  const d = det ? 1 / det : 0;
  m[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d;
  m[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d;
  m[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d;
  m[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
  m[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d;
  m[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d;
  m[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d;
  m[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
  m[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d;
  m[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d;
  m[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d;
  m[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
  m[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d;
  m[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d;
  m[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d;
  m[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
  return m;
}
