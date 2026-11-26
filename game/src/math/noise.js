// Seeded randomness and value noise: the same isles, forests and fields on every load.

/** A small seeded generator (mulberry32) returning numbers in [0, 1). */
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A repeatable hash of an integer lattice point, in [0, 1). */
export function hash2(ix, iz) {
  let h = Math.imul(ix, 374761393) + Math.imul(iz, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1). */
export function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

/** Fractal noise: `octaves` layers of value noise, result in [0, 1). */
export function fractalNoise(x, z, octaves) {
  let sum = 0, amplitude = 0.5, total = 0;
  for (let i = 0; i < octaves; i += 1) {
    sum += valueNoise(x, z) * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    x = x * 2.03 + 17.1;
    z = z * 2.03 - 9.7;
  }
  return sum / total;
}

/** Ridged fractal noise: sharp crests where the layers cross their midline, in [0, 1). */
export function ridgedNoise(x, z, octaves) {
  let sum = 0, amplitude = 0.5, total = 0;
  for (let i = 0; i < octaves; i += 1) {
    const n = 1 - Math.abs(valueNoise(x, z) * 2 - 1);
    sum += n * n * amplitude;
    total += amplitude;
    amplitude *= 0.5;
    x = x * 2.07 + 31.3;
    z = z * 2.07 + 5.9;
  }
  return sum / total;
}
