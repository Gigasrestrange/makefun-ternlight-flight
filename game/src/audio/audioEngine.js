// The sound desk: one Web Audio context, opened only after the first key or click. A master
// volume with a mute switch, a soft echo that gives chimes and music some air, and the voices
// (engine, wind, music, effects) that plug into them. Every sound is synthesised here in code.
import { createEngineSound } from './engineSound.js';
import { createWindSound } from './windSound.js';
import { createMusicPad } from './musicPad.js';
import { createSoundEffects } from './soundEffects.js';

const VOLUME = 0.8;

export function createAudio() {
  const audio = { context: null, muted: false };

  // Open the context and build every voice. Safe to call again; it only starts once.
  audio.start = () => {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (audio.context || !Context) return;
    const context = new Context(), master = context.createGain();
    master.gain.value = audio.muted ? 0 : VOLUME;
    master.connect(context.createDynamicsCompressor()).connect(context.destination);
    // The echo: a filtered delay feeding itself, so each note leaves a fading tail.
    const echo = context.createDelay(1), tail = context.createGain(), soften = context.createBiquadFilter();
    echo.delayTime.value = 0.37;
    tail.gain.value = 0.42;
    soften.type = 'lowpass';
    soften.frequency.value = 2400;
    echo.connect(soften).connect(tail).connect(echo);
    tail.connect(master);
    // Two seconds of white noise, shared by the wind, the exhaust and the bangs.
    const noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
    Object.assign(audio, {
      context, master,
      engine: createEngineSound(context, master, noise),
      wind: createWindSound(context, master, noise),
      music: createMusicPad(context, master, echo),
      effects: createSoundEffects(context, master, echo, noise),
    });
  };

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.setTargetAtTime(audio.muted ? 0 : VOLUME, audio.context.currentTime, 0.05);
  };

  // Follow the flight each frame: `flight` is { rpm, throttle, airspeed, stalled, stallWarning,
  // flying, quiet }; `quiet` hushes engine and wind (title, pause, wreck) and lets the music rise.
  audio.follow = (flight) => {
    if (!audio.context) return;
    audio.engine.follow(flight.quiet ? 0 : flight.rpm, flight.throttle, flight.airspeed);
    audio.wind.follow(flight.quiet ? 0 : flight.airspeed, flight.stalled);
    audio.effects.stallHorn(flight.stallWarning && !flight.quiet);
    audio.music.follow(flight.flying ? 0.55 : 1);
  };

  // Play a one-shot effect by name; silent until the context has started.
  audio.play = (name, amount = 1) => {
    if (audio.context) audio.effects[name](amount);
  };
  return audio;
}
