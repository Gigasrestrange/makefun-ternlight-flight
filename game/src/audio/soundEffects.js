// One-shot sounds, all synthesised: the bell chime of a threaded ring, the stall horn, the thump
// of the wheels, a crash, a splash, switch clicks and the fanfare of a finished sortie.

export function createSoundEffects(context, output, echo, noise) {
  // A single enveloped tone gliding from one pitch to another; `wet` also sends it to the echo.
  function tone(type, from, to, delay, length, level, wet = false) {
    const at = context.currentTime + delay, oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0004, at + length);
    oscillator.connect(envelope).connect(output);
    if (wet) envelope.connect(echo);
    oscillator.start(at);
    oscillator.stop(at + length + 0.05);
  }

  // A burst of noise through a filter that sweeps from one frequency to another.
  function burst(type, from, to, length, level) {
    const at = context.currentTime, source = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain();
    source.buffer = noise;
    filter.type = type;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + length);
    envelope.gain.setValueAtTime(level, at);
    envelope.gain.exponentialRampToValueAtTime(0.0004, at + length);
    source.connect(filter).connect(envelope).connect(output);
    source.start(at, Math.random());
    source.stop(at + length + 0.05);
  }

  // A bell: a pure note, an octave shimmer and the slightly sour upper partial of struck metal.
  function bell(frequency, delay, level) {
    tone('sine', frequency, frequency, delay, 1.4, level, true);
    tone('sine', frequency * 2, frequency * 2, delay, 0.7, level * 0.3, true);
    tone('sine', frequency * 2.76, frequency * 2.74, delay, 0.35, level * 0.18);
  }

  // The stall horn sounds all the time behind a gate that opens while the wing is near its limit.
  const horn = context.createOscillator(), gate = context.createGain(), pulse = context.createOscillator(), depth = context.createGain();
  horn.type = 'triangle';
  horn.frequency.value = 520;
  pulse.type = 'square';
  pulse.frequency.value = 5;
  gate.gain.value = depth.gain.value = 0;
  pulse.connect(depth).connect(gate.gain);
  horn.connect(gate).connect(output);
  horn.start();
  pulse.start();

  return {
    stallHorn(on) {
      for (const gain of [gate.gain, depth.gain]) gain.setTargetAtTime(on ? 0.05 : 0, context.currentTime, 0.02);
    },
    // Four soft bells climbing a major chord: a beacon lit, a sack on target.
    chime: () => [659.25, 830.61, 987.77, 1318.5].forEach((frequency, i) => bell(frequency, i * 0.08, 0.13)),
    // A falling pair: a ring missed or a sack lost.
    miss() {
      tone('triangle', 330, 220, 0, 0.35, 0.16);
      tone('triangle', 247, 165, 0.16, 0.45, 0.16);
    },
    // Wheels meeting the ground; `amount` 0 to 1 is how hard. A light one chirps.
    thump(amount) {
      tone('sine', 130, 38, 0, 0.32, 0.5 + 0.4 * amount);
      burst('lowpass', 900, 120, 0.25, 0.25 + 0.3 * amount);
      if (amount < 0.7) burst('bandpass', 2600, 1800, 0.18, 0.08);
    },
    crash() {
      tone('sine', 90, 24, 0, 1.1, 0.9);
      burst('lowpass', 3200, 70, 1.6, 0.95);
      burst('bandpass', 1400, 300, 0.5, 0.5);
    },
    splash() {
      tone('sine', 110, 40, 0, 0.4, 0.6);
      burst('bandpass', 700, 2400, 0.9, 0.5);
      burst('lowpass', 500, 90, 0.7, 0.4);
    },
    // A dull knock: something has hurt the airframe.
    knock() {
      tone('square', 160, 60, 0, 0.2, 0.25);
      burst('lowpass', 1500, 200, 0.2, 0.35);
    },
    click: () => tone('square', 1200, 700, 0, 0.05, 0.07),
    // The sack leaving its hook.
    release() {
      tone('triangle', 520, 180, 0, 0.22, 0.18);
      burst('highpass', 3000, 5000, 0.12, 0.05);
    },
    // Bells up a major scale to the octave: the sortie is complete.
    fanfare: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, i) => bell(frequency, i * 0.14, 0.16)),
  };
}
