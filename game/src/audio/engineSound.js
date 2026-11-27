// The Tern's engine in four layers: the firing note (two detuned saws), a sub an octave down, the
// exhaust (noise chopped at the firing rate, so it burbles at idle and roars at power) and the
// propeller's blade beat. Pitch, brightness and loudness follow revolutions and throttle.

export function createEngineSound(context, output, noise) {
  const out = context.createGain(), body = context.createBiquadFilter(), now = () => context.currentTime;
  out.gain.value = 0;
  body.type = 'lowpass';
  body.Q.value = 1.4;
  const voice = (type, level) => {
    const oscillator = context.createOscillator(), mix = context.createGain();
    oscillator.type = type;
    mix.gain.value = level;
    oscillator.connect(mix).connect(body);
    oscillator.start();
    return oscillator;
  };
  // Each entry: the oscillator and its pitch as a multiple of the firing note.
  const voices = [[voice('sawtooth', 0.42), 1], [voice('sawtooth', 0.34), 1.011], [voice('sine', 0.6), 0.5], [voice('triangle', 0.16), 2.02]];
  // Exhaust: band-passed noise whose loudness is driven by an oscillator at the firing rate.
  const exhaust = context.createBufferSource(), exhaustBand = context.createBiquadFilter(), pulse = context.createGain(), firing = voice('square', 0);
  exhaust.buffer = noise;
  exhaust.loop = true;
  exhaustBand.type = 'bandpass';
  exhaustBand.Q.value = 0.9;
  pulse.gain.value = 0.5;
  firing.connect(pulse.gain);
  exhaust.connect(exhaustBand).connect(pulse).connect(out);
  exhaust.start();
  // Propeller: a slow tremolo on everything at the blade-pass rate.
  const blades = context.createOscillator(), depth = context.createGain(), chop = context.createGain();
  depth.gain.value = 0.22;
  blades.connect(depth).connect(chop.gain);
  blades.start();
  body.connect(chop).connect(out).connect(output);

  return {
    // `rpm` 0 to 1, `throttle` 0 to 1, `airspeed` in metres per second.
    follow(rpm, throttle, airspeed) {
      const note = 42 + rpm * 68 + airspeed * 0.1;
      for (const [oscillator, ratio] of voices) oscillator.frequency.setTargetAtTime(note * ratio, now(), 0.08);
      firing.frequency.setTargetAtTime(note * 0.5, now(), 0.08);
      blades.frequency.setTargetAtTime(5 + rpm * 19, now(), 0.1);
      body.frequency.setTargetAtTime(260 + rpm * 700 + throttle * 700, now(), 0.12);
      exhaustBand.frequency.setTargetAtTime(180 + rpm * 500, now(), 0.12);
      out.gain.setTargetAtTime(rpm > 0.02 ? 0.06 + rpm * 0.17 + throttle * 0.07 : 0, now(), 0.15);
    },
  };
}
