// A soft music pad: four slow chords of detuned triangle waves under a drifting filter, with a
// bell note picked out of each chord. Quiet enough to fly under.

/** The progression, as frequencies in hertz: A minor 9, F major 7, C major 9, G 6. */
const CHORDS = [
  [110, 164.81, 196, 246.94, 261.63],
  [87.31, 130.81, 174.61, 220, 329.63],
  [130.81, 164.81, 196, 293.66, 392],
  [98, 146.83, 196, 246.94, 329.63],
];
const BAR_SECONDS = 9;

export function createMusicPad(context, output) {
  const gain = context.createGain(), filter = context.createBiquadFilter();
  gain.gain.value = 0;
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const drift = context.createOscillator(), driftDepth = context.createGain();
  drift.frequency.value = 0.07;
  driftDepth.gain.value = 350;
  drift.connect(driftDepth).connect(filter.frequency);
  drift.start();
  filter.connect(gain).connect(output);

  /** Swell one chord in and out, overlapping the next. */
  function playChord(chord, at) {
    chord.forEach((frequency, i) => {
      for (const detune of [-6, 6]) {
        const oscillator = context.createOscillator(), envelope = context.createGain();
        oscillator.type = i === 0 ? 'sine' : 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = detune;
        envelope.gain.setValueAtTime(0, at);
        envelope.gain.linearRampToValueAtTime(0.055, at + 3);
        envelope.gain.linearRampToValueAtTime(0, at + BAR_SECONDS + 3);
        oscillator.connect(envelope).connect(filter);
        oscillator.start(at);
        oscillator.stop(at + BAR_SECONDS + 3.2);
      }
    });
    // The bell: one high note of the chord, struck softly a little after the swell.
    const bell = context.createOscillator(), ring = context.createGain();
    bell.type = 'sine';
    bell.frequency.value = chord[3 + Math.floor(Math.random() * 2)] * 2;
    ring.gain.setValueAtTime(0, at + 2);
    ring.gain.linearRampToValueAtTime(0.06, at + 2.03);
    ring.gain.exponentialRampToValueAtTime(0.0005, at + 6);
    bell.connect(ring).connect(gain);
    bell.start(at + 2);
    bell.stop(at + 6.2);
  }

  let bar = 0, nextBar = context.currentTime + 0.2;
  return {
    /** Keep the chords scheduled a little ahead; `level` 0 to 1 sets how present the pad is. */
    follow(level) {
      const now = context.currentTime;
      while (nextBar < now + 1.5) {
        playChord(CHORDS[bar % CHORDS.length], Math.max(nextBar, now));
        bar += 1;
        nextBar += BAR_SECONDS;
      }
      gain.gain.setTargetAtTime(0.75 * level, now, 0.8);
    },
  };
}
