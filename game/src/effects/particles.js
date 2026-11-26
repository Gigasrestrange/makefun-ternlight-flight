// A small pool of particles (smoke, sparks, spray, dust) and the named bursts the game fires.

const FLOATS = 9;

export function createParticles(capacity = 900) {
  return { capacity, items: [], buffer: new Float32Array(capacity * FLOATS), count: 0 };
}

/** Add one particle. `colour` is [r, g, b, opacity]; `glow` 1 makes it add light instead of cover. */
export function emit(pool, particle) {
  if (pool.items.length >= pool.capacity) pool.items.shift();
  pool.items.push({ age: 0, growth: 0, gravity: 0, drag: 0.6, glow: 0, ...particle, position: particle.position.slice(), velocity: particle.velocity.slice() });
}

/** Age, move and retire particles, then pack the survivors for the renderer. */
export function stepParticles(pool, dt) {
  const kept = [];
  for (const item of pool.items) {
    item.age += dt;
    if (item.age >= item.life) continue;
    const slow = Math.exp(-item.drag * dt);
    for (let c = 0; c < 3; c += 1) {
      item.velocity[c] *= slow;
      item.position[c] += item.velocity[c] * dt;
    }
    item.velocity[1] -= item.gravity * dt;
    kept.push(item);
  }
  pool.items = kept;
  let n = 0;
  for (const item of kept) {
    const t = item.age / item.life, fade = Math.min(1, t * 8) * (1 - t);
    pool.buffer.set([item.position[0], item.position[1], item.position[2], item.size + item.growth * item.age, item.colour[0], item.colour[1], item.colour[2], item.colour[3] * fade, item.glow], n * FLOATS);
    n += 1;
  }
  pool.count = n;
}

const jitter = (amount) => (Math.random() - 0.5) * 2 * amount;

/** Golden sparks flung outward when a beacon ring is threaded. */
export function ringBurst(pool, ring, colour = [1, 0.8, 0.3]) {
  for (let i = 0; i < 70; i += 1) {
    const a = Math.random() * Math.PI * 2, r = ring.radius;
    const side = [ring.axis[2], 0, -ring.axis[0]];
    const position = [ring.position[0] + side[0] * Math.cos(a) * r, ring.position[1] + Math.sin(a) * r, ring.position[2] + side[2] * Math.cos(a) * r];
    emit(pool, { position, velocity: [side[0] * Math.cos(a) * 14 + ring.axis[0] * 30 + jitter(6), Math.sin(a) * 14 + jitter(6), side[2] * Math.cos(a) * 14 + ring.axis[2] * 30 + jitter(6)], life: 0.8 + Math.random() * 0.9, size: 2.4, colour: [colour[0], colour[1], colour[2], 0.9], glow: 1, drag: 1.4 });
  }
}

/** Fire, smoke and flung earth where the aircraft came to grief; a tall splash if it was the sea. */
export function crashBurst(pool, position, surface) {
  const wet = surface === 'water';
  for (let i = 0; i < 90; i += 1) {
    const up = 8 + Math.random() * (wet ? 34 : 22);
    if (wet) emit(pool, { position: [position[0] + jitter(5), 0.5, position[2] + jitter(5)], velocity: [jitter(12), up, jitter(12)], life: 1.2 + Math.random() * 1.2, size: 3 + Math.random() * 4, growth: 3, colour: [0.9, 0.96, 1, 0.75], gravity: 22, drag: 0.5 });
    else {
      emit(pool, { position: [position[0] + jitter(3), position[1] + 1, position[2] + jitter(3)], velocity: [jitter(16), up, jitter(16)], life: 0.5 + Math.random() * 0.8, size: 2.5 + Math.random() * 3, growth: 4, colour: [1, 0.45 + Math.random() * 0.3, 0.12, 0.42], glow: 1, drag: 2 });
      if (i % 2) emit(pool, { position: [position[0] + jitter(4), position[1] + 1, position[2] + jitter(4)], velocity: [jitter(10), up * 0.6, jitter(10)], life: 1.5 + Math.random() * 1.5, size: 1.2, colour: [0.35, 0.28, 0.2, 1], gravity: 16, drag: 0.4 });
    }
  }
}

/** A column of dark smoke from a wreck or a wounded engine. */
export function smokePuff(pool, position, velocity, strength = 1) {
  emit(pool, { position: [position[0] + jitter(0.6), position[1] + jitter(0.4), position[2] + jitter(0.6)], velocity: [velocity[0] + jitter(1.8), velocity[1] + 5 + Math.random() * 4, velocity[2] + jitter(1.8)], life: 2.6 + Math.random() * 1.8, size: 1.4, growth: 1.9 * strength, colour: [0.13, 0.12, 0.12, 0.4 * Math.min(strength, 1.2)], drag: 0.35 });
}

/** Tyre smoke and dust kicked up at touchdown or on a rough roll. */
export function dustPuff(pool, position, paved, speed) {
  const colour = paved ? [0.86, 0.86, 0.9, 0.5] : [0.62, 0.52, 0.36, 0.5];
  for (let i = 0; i < 2; i += 1) emit(pool, { position: [position[0] + jitter(1.4), position[1] + 0.3, position[2] + jitter(1.4)], velocity: [jitter(2), 1 + Math.random() * 1.5, jitter(2)], life: 0.9 + Math.random() * 0.8, size: 1.4, growth: 3 + speed * 0.05, colour, drag: 1.2 });
}

/** A splash where a mail sack or the wheels meet the water, or a puff where a sack meets the ground. */
export function landingPuff(pool, position, wet) {
  for (let i = 0; i < 16; i += 1) emit(pool, { position: position.slice(), velocity: [jitter(5), 4 + Math.random() * 7, jitter(5)], life: 0.7 + Math.random() * 0.6, size: 1.2, growth: 2.5, colour: wet ? [0.9, 0.96, 1, 0.7] : [0.7, 0.6, 0.42, 0.6], gravity: 14, drag: 0.8 });
}
