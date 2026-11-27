// A calm, evolving music pad: slow chords of detuned voices that swell and overlap under a
// drifting filter, each with one bell note sent through the echo. The order of the chords and
// the choice of bell change every pass, so the evening never quite repeats.

// Frequencies in hertz: A minor 9, F major 7, C major 9, G 6, D minor 9, E minor 7.
const CHORDS = [
  [110, 164.81, 196, 246.94, 261.63], [87.31, 130.81, 174.61, 220, 329.63], [130.81, 164.81, 196, 293.66, 392],
  [98, 146.83, 196, 246.94, 329.63], [73.42, 146.83, 174.61, 220, 329.63], [82.41, 123.47, 196, 246.94, 293.66],
];
const BAR = 9;

export function createMusicPad(context, output, echo) {
  const level = context.createGain(), filter = context.createBiquadFilter();
  level.gain.value = 0;
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const drift = context.createOscillator(), sweep = context.createGain();
  drift.frequency.value = 0.05;
  sweep.gain.value = 420;
  drift.connect(sweep).connect(filter.frequency);
  drift.start();
  filter.connect(level).connect(output);
  level.connect(echo);

  // One note with a slow swell and release.
  function note(type, frequency, detune, at, attack, length, peak, target) {
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    oscillator.detune.value = detune;
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(peak, at + attack);
    envelope.gain.exponentialRampToValueAtTime(0.0004, at + length);
    oscillator.connect(envelope).connect(target);
    oscillator.start(at);
    oscillator.stop(at + length + 0.1);
  }

  let bar = 0, nextBar = context.currentTime + 0.2;
  return {
    // Keep the chords scheduled a little ahead; `presence` 0 to 1 sets how forward the pad is.
    follow(presence) {
      const now = context.currentTime;
      while (nextBar < now + 1.5) {
        const at = Math.max(nextBar, now), pass = Math.floor(bar / CHORDS.length);
        const chord = CHORDS[(bar * (pass % 2 ? 5 : 1) + pass) % CHORDS.length];
        chord.forEach((frequency, i) => {
          for (const detune of [-7, 7]) note(i ? 'triangle' : 'sine', frequency, detune, at, 3.5, BAR + 4, 0.05, filter);
        });
        // The bell: a high note of the chord, struck softly a little after the swell.
        note('sine', chord[2 + ((bar * 7 + pass) % 3)] * 2, 0, at + 2 + (bar % 3), 0.03, 4.5, 0.05, level);
        bar += 1;
        nextBar += BAR;
      }
      level.gain.setTargetAtTime(0.7 * presence, now, 0.8);
    },
  };
}
