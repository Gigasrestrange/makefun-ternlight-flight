// The Tern's engine: two detuned saws and a square an octave down, chopped by the propeller's
// beat and breathed on by filtered noise. Pitch and loudness follow revolutions and throttle.

export function createEngineSound(context, output, noise) {
  const gain = context.createGain();
  gain.gain.value = 0;
  const tone = context.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 500;
  tone.Q.value = 1.2;
  const voices = [['sawtooth', 1, 0.5], ['sawtooth', 1.012, 0.4], ['square', 0.5, 0.45], ['triangle', 2.01, 0.2]].map(([type, ratio, level]) => {
    const oscillator = context.createOscillator(), mix = context.createGain();
    oscillator.type = type;
    mix.gain.value = level;
    oscillator.connect(mix).connect(tone);
    oscillator.start();
    return { oscillator, ratio };
  });
  // The propeller's beat: a slow tremolo at the blade rate.
  const chop = context.createGain(), beat = context.createOscillator(), depth = context.createGain();
  beat.type = 'sine';
  depth.gain.value = 0.28;
  beat.connect(depth).connect(chop.gain);
  beat.start();
  // Exhaust and prop wash.
  const wash = context.createBufferSource(), washBand = context.createBiquadFilter(), washGain = context.createGain();
  wash.buffer = noise; wash.loop = true;
  washBand.type = 'bandpass'; washBand.frequency.value = 260; washBand.Q.value = 0.8;
  washGain.gain.value = 0;
  wash.connect(washBand).connect(washGain).connect(chop);
  wash.start();
  tone.connect(chop).connect(gain).connect(output);

  return {
    /** `rpm` 0 to 1, `throttle` 0 to 1, `airspeed` in metres per second. */
    follow(rpm, throttle, airspeed) {
      const now = context.currentTime, pitch = 46 + rpm * 74 + airspeed * 0.12;
      for (const voice of voices) voice.oscillator.frequency.setTargetAtTime(pitch * voice.ratio, now, 0.08);
      beat.frequency.setTargetAtTime(6 + rpm * 22, now, 0.1);
      tone.frequency.setTargetAtTime(300 + rpm * 900 + throttle * 500, now, 0.1);
      washGain.gain.setTargetAtTime(rpm * 0.5, now, 0.1);
      gain.gain.setTargetAtTime(rpm > 0.02 ? 0.07 + rpm * 0.2 + throttle * 0.06 : 0, now, 0.12);
    },
  };
}
