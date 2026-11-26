// The sound desk: one Web Audio context, started only after the first key or click, a master
// volume with a mute switch, and the voices (engine, wind, music, effects) that plug into it.
import { createEngineSound } from './engineSound.js';
import { createWindSound } from './windSound.js';
import { createMusicPad } from './musicPad.js';
import { createSoundEffects } from './soundEffects.js';

const VOLUME = 0.8;

/** Two seconds of white noise, shared by the wind, the engine's breath and the bangs. */
function noiseBuffer(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

export function createAudio() {
  const audio = { context: null, muted: false, engine: null, wind: null, music: null, effects: null };

  /** Open the context and build every voice. Safe to call again; it only starts once. */
  audio.start = () => {
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (audio.context || !Context) return;
    const context = new Context();
    const master = context.createGain();
    master.gain.value = audio.muted ? 0 : VOLUME;
    const limiter = context.createDynamicsCompressor();
    master.connect(limiter).connect(context.destination);
    const noise = noiseBuffer(context);
    audio.context = context;
    audio.master = master;
    audio.engine = createEngineSound(context, master, noise);
    audio.wind = createWindSound(context, master, noise);
    audio.music = createMusicPad(context, master);
    audio.effects = createSoundEffects(context, master, noise);
  };

  audio.toggleMute = () => {
    audio.muted = !audio.muted;
    if (audio.master) audio.master.gain.setTargetAtTime(audio.muted ? 0 : VOLUME, audio.context.currentTime, 0.05);
    return audio.muted;
  };

  /**
   * Follow the flight each frame: `flight` is { rpm, throttle, airspeed, stalled, stallWarning,
   * flying, quiet } where `quiet` hushes the engine and wind (title music, pause, wreck).
   */
  audio.follow = (flight) => {
    if (!audio.context) return;
    audio.engine.follow(flight.quiet ? 0 : flight.rpm, flight.throttle, flight.airspeed);
    audio.wind.follow(flight.quiet ? 0 : flight.airspeed, flight.stalled);
    audio.effects.stallHorn(flight.stallWarning && !flight.quiet);
    audio.music.follow(flight.flying ? 0.5 : 1);
  };

  /** Play a one-shot effect by name; silent until the context has started. */
  audio.play = (name, amount = 1) => {
    if (audio.context && audio.effects[name]) audio.effects[name](amount);
  };
  return audio;
}
