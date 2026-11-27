// A pool of particles and the named effects the game fires: ring sparks, crash fire and splash,
// engine smoke, tyre dust, and the vapour trails that stream from the wingtips.

const FLOATS = 9;
const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;
const around = (p, amount, lift = 0) => [p[0] + jitter(amount), p[1] + lift, p[2] + jitter(amount)];

export function createParticles(capacity = 2600) {
  return { capacity, items: [], buffer: new Float32Array(capacity * FLOATS), count: 0 };
}

// Add one particle. `look`: { life, size, growth, colour [r, g, b, opacity], glow, gravity, drag }.
export function emit(pool, position, velocity, look) {
  if (pool.items.length >= pool.capacity) pool.items.shift();
  pool.items.push({ age: 0, growth: 0, gravity: 0, drag: 0.6, glow: 0, ...look, position: position.slice(), velocity: velocity.slice() });
}

// Age, move and retire particles, then pack the survivors for the renderer.
export function stepParticles(pool, dt) {
  pool.items = pool.items.filter((item) => (item.age += dt) < item.life);
  pool.count = pool.items.length;
  pool.items.forEach((item, n) => {
    const slow = Math.exp(-item.drag * dt), t = item.age / item.life, p = item.position;
    for (let c = 0; c < 3; c += 1) p[c] += (item.velocity[c] *= slow) * dt;
    item.velocity[1] -= item.gravity * dt;
    pool.buffer.set([p[0], p[1], p[2], item.size + item.growth * item.age, item.colour[0], item.colour[1], item.colour[2], item.colour[3] * Math.min(1, item.age * 14) * (1 - t), item.glow], n * FLOATS);
  });
}

// Sparks flung outward and onward when a ring is threaded.
export function ringBurst(pool, ring, colour) {
  const side = [ring.axis[2], 0, -ring.axis[0]];
  for (let i = 0; i < 70; i += 1) {
    const a = Math.random() * Math.PI * 2, out = [side[0] * Math.cos(a), Math.sin(a), side[2] * Math.cos(a)];
    emit(pool, out.map((o, c) => ring.position[c] + o * ring.radius), out.map((o, c) => o * 14 + ring.axis[c] * 30 + jitter(6)), { life: 0.8 + Math.random() * 0.9, size: 2.4, colour: [...colour, 0.9], glow: 1, drag: 1.4 });
  }
}

// Fire and flung earth where the aircraft came to grief; a tall splash if it was the sea.
export function crashBurst(pool, position, wet) {
  for (let i = 0; i < 90; i += 1) {
    const up = 8 + Math.random() * (wet ? 34 : 22);
    if (wet) emit(pool, around(position, 5), [jitter(12), up, jitter(12)], { life: 1.2 + Math.random() * 1.2, size: 3 + Math.random() * 4, growth: 3, colour: [0.9, 0.96, 1, 0.75], gravity: 22, drag: 0.5 });
    else {
      emit(pool, around(position, 3, 1), [jitter(16), up, jitter(16)], { life: 0.5 + Math.random() * 0.8, size: 2.5 + Math.random() * 3, growth: 4, colour: [1, 0.45 + Math.random() * 0.3, 0.12, 0.42], glow: 1, drag: 2 });
      emit(pool, around(position, 4, 1), [jitter(10), up * 0.6, jitter(10)], { life: 1.5 + Math.random() * 1.5, size: 1.2, colour: [0.35, 0.28, 0.2, 1], gravity: 16, drag: 0.4 });
    }
  }
}

// Dark smoke from a wreck or a wounded engine.
export function smokePuff(pool, position, velocity, strength) {
  emit(pool, around(position, 0.6), [velocity[0] + jitter(1.8), velocity[1] + 5 + Math.random() * 4, velocity[2] + jitter(1.8)], { life: 2.6 + Math.random() * 1.8, size: 1.4, growth: 1.9 * strength, colour: [0.13, 0.12, 0.12, 0.4 * Math.min(strength, 1.2)], drag: 0.35 });
}

// A low puff at the surface: tyre smoke, field dust, or spray where something meets the water.
export function groundPuff(pool, position, colour, count, vigour) {
  for (let i = 0; i < count; i += 1) emit(pool, around(position, 1.4, 0.3), [jitter(2 + vigour), 1 + Math.random() * (1.5 + vigour * 2), jitter(2 + vigour)], { life: 0.8 + Math.random() * 0.8, size: 1.3, growth: 3, colour, gravity: vigour * 4, drag: 1.1 });
}
export const DUST = [0.62, 0.52, 0.36, 0.5], TYRE_SMOKE = [0.86, 0.86, 0.9, 0.5], SPRAY = [0.9, 0.96, 1, 0.7];

// One puff of wingtip vapour; laid every step, they draw a ribbon that shows speed and turn.
export function vapour(pool, position, strength) {
  emit(pool, position, [0, 0, 0], { life: 2.4, size: 0.5, growth: 0.22, colour: [1, 1, 1, 0.8 * strength], glow: 0.45, drag: 0 });
}
