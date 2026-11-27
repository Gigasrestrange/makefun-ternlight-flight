// Wind over the airframe in two bands of noise: a low rush that swells with airspeed and a thin
// hiss in the struts that comes in at speed. A stalled wing makes both shudder.

export function createWindSound(context, output, noise) {
  const band = (type, q) => {
    const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
    source.buffer = noise;
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(output);
    source.start(0, Math.random());
    return { filter, gain };
  };
  const rush = band('bandpass', 0.5), hiss = band('highpass', 0.3);
  const shudder = context.createOscillator(), depth = context.createGain();
  shudder.frequency.value = 13;
  depth.gain.value = 0;
  shudder.connect(depth).connect(rush.gain.gain);
  shudder.start();
  return {
    // `airspeed` in metres per second; `stalled` adds the buffet.
    follow(airspeed, stalled) {
      const now = context.currentTime, force = Math.min(1, (airspeed / 85) ** 2);
      rush.filter.frequency.setTargetAtTime(300 + airspeed * 14, now, 0.2);
      rush.gain.gain.setTargetAtTime(force * 0.4, now, 0.2);
      hiss.filter.frequency.setTargetAtTime(5200 - airspeed * 20, now, 0.2);
      hiss.gain.gain.setTargetAtTime(force * force * 0.1, now, 0.3);
      depth.gain.setTargetAtTime(stalled ? 0.14 : 0, now, 0.1);
    },
  };
}
