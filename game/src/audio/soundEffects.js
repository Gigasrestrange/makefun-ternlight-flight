// One-shot sounds, all synthesised: the chime of a threaded ring, the stall horn, the thump of
// the wheels, a crash, a splash, the click of switches and the fanfare of a finished sortie.

export function createSoundEffects(context, output, noise) {
  /** A single enveloped tone. */
  function tone(type, from, to, at, length, level) {
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0004, at + length);
    oscillator.connect(envelope).connect(output);
    oscillator.start(at);
    oscillator.stop(at + length + 0.05);
  }

  /** A burst of filtered noise whose filter sweeps from one frequency to another. */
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

  // The stall horn runs all the time and is gated open while the wing is near its limit.
  const horn = context.createOscillator(), hornGate = context.createGain(), hornPulse = context.createOscillator(), hornDepth = context.createGain();
  horn.type = 'square';
  horn.frequency.value = 430;
  hornGate.gain.value = 0;
  hornPulse.type = 'square';
  hornPulse.frequency.value = 5;
  hornDepth.gain.value = 0;
  hornPulse.connect(hornDepth).connect(hornGate.gain);
  horn.connect(hornGate).connect(output);
  horn.start();
  hornPulse.start();

  return {
    stallHorn(on) {
      hornDepth.gain.setTargetAtTime(on ? 0.035 : 0, context.currentTime, 0.02);
      hornGate.gain.setTargetAtTime(on ? 0.035 : 0, context.currentTime, 0.02);
    },
    /** Three rising bell notes: a beacon lit. */
    chime() {
      const at = context.currentTime;
      [659.25, 830.61, 987.77, 1318.5].forEach((frequency, i) => {
        tone('sine', frequency, frequency, at + i * 0.07, 0.9, 0.16);
        tone('triangle', frequency * 2, frequency * 2, at + i * 0.07, 0.4, 0.04);
      });
    },
    /** A falling pair: a ring missed or a sack lost. */
    miss() {
      const at = context.currentTime;
      tone('triangle', 330, 220, at, 0.35, 0.16);
      tone('triangle', 247, 165, at + 0.16, 0.45, 0.16);
    },
    /** Wheels meeting the ground; `amount` 0 to 1 is how hard. */
    thump(amount) {
      tone('sine', 130, 38, context.currentTime, 0.32, 0.5 + 0.4 * amount);
      burst('lowpass', 900, 120, 0.25, 0.25 + 0.3 * amount);
      if (amount < 0.7) burst('bandpass', 2600, 1800, 0.18, 0.08);
    },
    crash() {
      tone('sine', 90, 24, context.currentTime, 1.1, 0.9);
      burst('lowpass', 3200, 70, 1.6, 0.95);
      burst('bandpass', 1400, 300, 0.5, 0.5);
    },
    splash() {
      burst('bandpass', 700, 2400, 0.9, 0.5);
      burst('lowpass', 500, 90, 0.7, 0.4);
    },
    /** A dull knock: something has hurt the airframe. */
    knock() {
      tone('square', 160, 60, context.currentTime, 0.2, 0.25);
      burst('lowpass', 1500, 200, 0.2, 0.35);
    },
    click() {
      tone('square', 1200, 700, context.currentTime, 0.05, 0.08);
    },
    /** The sack leaving its hook. */
    release() {
      tone('triangle', 520, 180, context.currentTime, 0.22, 0.18);
      burst('highpass', 3000, 5000, 0.12, 0.05);
    },
    /** A short rising fanfare for a completed sortie. */
    fanfare() {
      const at = context.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((frequency, i) => tone('triangle', frequency, frequency, at + i * 0.13, i === 4 ? 1.6 : 0.5, 0.2));
    },
  };
}
