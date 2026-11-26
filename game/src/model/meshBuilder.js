// Builds flat-shaded meshes from simple parts (boxes, beams, lofted hulls, wings, spheres).
// Every vertex is position (3), face normal (3) and colour with glow (4): ten floats.
import { identity, multiply, transformPoint } from '../math/mat4.js';

export const VERTEX_FLOATS = 10;

export class MeshBuilder {
  constructor() {
    this.data = [];
    this.matrix = identity();
    this.saved = [];
  }

  /** Apply a transform to everything added until the matching pop(). */
  push(matrix) {
    this.saved.push(this.matrix);
    this.matrix = multiply(this.matrix, matrix);
    return this;
  }

  pop() {
    this.matrix = this.saved.pop();
    return this;
  }

  /** One triangle, wound so its normal points away from `inside`. Colour is [r, g, b] or [r, g, b, glow]. */
  triangle(a, b, c, inside, colour) {
    const m = this.matrix;
    let p = transformPoint(m, a), q = transformPoint(m, b), r = transformPoint(m, c);
    const centre = transformPoint(m, inside);
    let nx = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]);
    let ny = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]);
    let nz = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-9) return;
    const outward = nx * ((p[0] + q[0] + r[0]) / 3 - centre[0]) + ny * ((p[1] + q[1] + r[1]) / 3 - centre[1]) + nz * ((p[2] + q[2] + r[2]) / 3 - centre[2]);
    if (outward < 0) { const t = q; q = r; r = t; nx = -nx; ny = -ny; nz = -nz; }
    for (const v of [p, q, r]) this.data.push(v[0], v[1], v[2], nx / length, ny / length, nz / length, colour[0], colour[1], colour[2], colour[3] || 0);
  }

  quad(a, b, c, d, inside, colour) {
    this.triangle(a, b, c, inside, colour);
    this.triangle(a, c, d, inside, colour);
  }

  /** A box centred at (x, y, z) with full sizes (sx, sy, sz). */
  box(x, y, z, sx, sy, sz, colour) {
    const hx = sx / 2, hy = sy / 2, hz = sz / 2, c = [x, y, z];
    const v = (i, j, k) => [x + i * hx, y + j * hy, z + k * hz];
    this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, 1, -1), v(-1, 1, -1), c, colour);
    this.quad(v(-1, -1, 1), v(1, -1, 1), v(1, 1, 1), v(-1, 1, 1), c, colour);
    this.quad(v(-1, -1, -1), v(-1, -1, 1), v(-1, 1, 1), v(-1, 1, -1), c, colour);
    this.quad(v(1, -1, -1), v(1, -1, 1), v(1, 1, 1), v(1, 1, -1), c, colour);
    this.quad(v(-1, 1, -1), v(1, 1, -1), v(1, 1, 1), v(-1, 1, 1), c, colour);
    this.quad(v(-1, -1, -1), v(1, -1, -1), v(1, -1, 1), v(-1, -1, 1), c, colour);
    return this;
  }

  /** A square strut from point `from` to point `to`. */
  beam(from, to, thickness, colour) {
    const axis = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const side = Math.abs(axis[1]) > Math.abs(axis[0]) + Math.abs(axis[2]) ? [1, 0, 0] : [0, 1, 0];
    let ux = axis[1] * side[2] - axis[2] * side[1], uy = axis[2] * side[0] - axis[0] * side[2], uz = axis[0] * side[1] - axis[1] * side[0];
    const ul = Math.hypot(ux, uy, uz) / (thickness / 2);
    ux /= ul; uy /= ul; uz /= ul;
    let wx = axis[1] * uz - axis[2] * uy, wy = axis[2] * ux - axis[0] * uz, wz = axis[0] * uy - axis[1] * ux;
    const wl = Math.hypot(wx, wy, wz) / (thickness / 2);
    wx /= wl; wy /= wl; wz /= wl;
    const corner = (base, i, j) => [base[0] + ux * i + wx * j, base[1] + uy * i + wy * j, base[2] + uz * i + wz * j];
    const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k += 1) {
      const a = ring[k], b = ring[(k + 1) % 4];
      this.quad(corner(from, a[0], a[1]), corner(from, b[0], b[1]), corner(to, b[0], b[1]), corner(to, a[0], a[1]), mid, colour);
    }
    this.quad(corner(from, -1, -1), corner(from, 1, -1), corner(from, 1, 1), corner(from, -1, 1), mid, colour);
    this.quad(corner(to, -1, -1), corner(to, 1, -1), corner(to, 1, 1), corner(to, -1, 1), mid, colour);
    return this;
  }

  /**
   * A hull lofted along z through elliptical sections [{ z, y, rx, ry }]. `colourFor(section,
   * side, sine)` picks each panel's colour; `sine` is the height of the panel on the section (-1 to 1).
   */
  loft(sections, sides, colourFor, arc = Math.PI * 2, capEnds = true) {
    const ring = (s) => {
      const points = [];
      for (let i = 0; i <= sides; i += 1) {
        const angle = arc === Math.PI * 2 ? (i / sides) * arc : (i / sides) * arc + (Math.PI - arc) / 2;
        points.push([Math.cos(angle) * s.rx + (s.x || 0), s.y + Math.sin(angle) * s.ry, s.z]);
      }
      return points;
    };
    for (let k = 0; k < sections.length - 1; k += 1) {
      const a = ring(sections[k]), b = ring(sections[k + 1]);
      const inside = [((sections[k].x || 0) + (sections[k + 1].x || 0)) / 2, (sections[k].y + sections[k + 1].y) / 2, (sections[k].z + sections[k + 1].z) / 2];
      for (let i = 0; i < sides; i += 1) {
        const mid = arc === Math.PI * 2 ? ((i + 0.5) / sides) * arc : ((i + 0.5) / sides) * arc + (Math.PI - arc) / 2;
        this.quad(a[i], a[i + 1], b[i + 1], b[i], inside, colourFor(k, i, Math.sin(mid)));
      }
    }
    if (capEnds) {
      for (const end of [0, sections.length - 1]) {
        const s = sections[end], points = ring(s), centre = [s.x || 0, s.y, s.z];
        const inside = [centre[0], centre[1], centre[2] + (end === 0 ? 1 : -1)];
        for (let i = 0; i < sides; i += 1) this.triangle(centre, points[i], points[i + 1], inside, colourFor(end === 0 ? 0 : sections.length - 2, i, 0));
      }
    }
    return this;
  }

  /** An upright round tower or cone from height y0 (radius r0) to y1 (radius r1). */
  spire(x, z, y0, y1, r0, r1, sides, colour) {
    const inside = [x, (y0 + y1) / 2, z];
    for (let i = 0; i < sides; i += 1) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const low0 = [x + Math.cos(a0) * r0, y0, z + Math.sin(a0) * r0], low1 = [x + Math.cos(a1) * r0, y0, z + Math.sin(a1) * r0];
      const top0 = [x + Math.cos(a0) * r1, y1, z + Math.sin(a0) * r1], top1 = [x + Math.cos(a1) * r1, y1, z + Math.sin(a1) * r1];
      this.quad(low0, low1, top1, top0, inside, colour);
      if (r1 > 0.01) this.triangle([x, y1, z], top0, top1, inside, colour);
    }
    return this;
  }

  /**
   * A wing through stations [{ x, y, z, chord, thick }] along the span: z is the leading edge.
   * `colourFor(station)` picks the colour of the panel that starts at that station.
   */
  wing(stations, colourFor) {
    const profile = [[0, 0], [0.1, 0.55], [0.38, 0.62], [1, 0.06], [0.38, -0.3], [0.1, -0.38]];
    const loop = (s) => profile.map(([along, height]) => [s.x, s.y + height * s.thick, s.z + along * s.chord]);
    for (let k = 0; k < stations.length - 1; k += 1) {
      const a = loop(stations[k]), b = loop(stations[k + 1]);
      const s = stations[k], t = stations[k + 1];
      const inside = [(s.x + t.x) / 2, (s.y + t.y) / 2 + (s.thick + t.thick) * 0.06, (s.z + t.z) / 2 + (s.chord + t.chord) * 0.2];
      for (let i = 0; i < profile.length; i += 1) {
        const j = (i + 1) % profile.length;
        this.quad(a[i], a[j], b[j], b[i], inside, colourFor(k));
      }
    }
    for (const end of [0, stations.length - 1]) {
      const s = stations[end], points = loop(s), centre = [s.x, s.y + s.thick * 0.1, s.z + s.chord * 0.4];
      const inside = [s.x + (end === 0 ? 1 : -1) * 0.5 * Math.sign(stations[stations.length - 1].x - stations[0].x || 1), centre[1], centre[2]];
      for (let i = 0; i < points.length; i += 1) this.triangle(centre, points[i], points[(i + 1) % points.length], inside, colourFor(end === 0 ? 0 : stations.length - 2));
    }
    return this;
  }

  /** A faceted ball of radius 1 squashed to (sx, sy, sz) about (x, y, z). `detail` 0 is 20 faces, 1 is 80. */
  ball(x, y, z, sx, sy, sz, detail, colourFor) {
    const t = (1 + Math.sqrt(5)) / 2;
    const corners = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
      .map((f) => f.map((i) => corners[i]));
    const unit = (p) => { const l = Math.hypot(p[0], p[1], p[2]); return [p[0] / l, p[1] / l, p[2] / l]; };
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    for (let d = 0; d < detail; d += 1) {
      faces = faces.flatMap(([a, b, c]) => { const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
    }
    for (const face of faces) {
      const [a, b, c] = face.map(unit);
      const place = (p) => [x + p[0] * sx, y + p[1] * sy, z + p[2] * sz];
      this.triangle(place(a), place(b), place(c), [x, y, z], colourFor((a[1] + b[1] + c[1]) / 3));
    }
    return this;
  }

  /** A hoop of major radius 1 in the xy plane (its axis along z) with a tube of radius `tube`. */
  hoop(tube, segments, sides, colour) {
    const point = (i, j) => {
      const a = (i / segments) * Math.PI * 2, b = (j / sides) * Math.PI * 2;
      const r = 1 + Math.cos(b) * tube;
      return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * tube];
    };
    for (let i = 0; i < segments; i += 1) {
      const a = ((i + 0.5) / segments) * Math.PI * 2, inside = [Math.cos(a), Math.sin(a), 0];
      for (let j = 0; j < sides; j += 1) this.quad(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), inside, colour);
    }
    return this;
  }

  build() {
    return new Float32Array(this.data);
  }
}
