// Wind over the airframe: band-passed noise that rises in pitch and loudness with airspeed and
// shudders when the wing stalls.

export function createWindSound(context, output, noise) {
  const source = context.createBufferSource(), band = context.createBiquadFilter(), gain = context.createGain();
  source.buffer = noise;
  source.loop = true;
  band.type = 'bandpass';
  band.frequency.value = 500;
  band.Q.value = 0.6;
  gain.gain.value = 0;
  const shudder = context.createOscillator(), shudderDepth = context.createGain();
  shudder.frequency.value = 13;
  shudderDepth.gain.value = 0;
  shudder.connect(shudderDepth).connect(gain.gain);
  shudder.start();
  source.connect(band).connect(gain).connect(output);
  source.start();
  return {
    /** `airspeed` in metres per second; `stalled` adds the buffet. */
    follow(airspeed, stalled) {
      const now = context.currentTime, force = Math.min(1, (airspeed / 85) ** 2);
      band.frequency.setTargetAtTime(350 + airspeed * 16, now, 0.2);
      gain.gain.setTargetAtTime(force * 0.42, now, 0.2);
      shudderDepth.gain.setTargetAtTime(stalled ? 0.12 : 0, now, 0.1);
    },
  };
}
