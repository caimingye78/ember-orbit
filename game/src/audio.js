// Ember Orbit — synthesised WebAudio sound effects, no audio files.
// Every cue is a short oscillator or filtered-noise burst, built lazily
// on the first user gesture so browsers allow the AudioContext.

export function createAudio() {
  return { ctx: null, master: null, muted: false };
}

function ensure(audio) {
  if (audio.ctx) return audio.ctx;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  audio.ctx = new Ctx();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = 0.32;
  audio.master.connect(audio.ctx.destination);
  return audio.ctx;
}

function tone(audio, freqA, freqB, dur, type, vol) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqA, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqB), now + dur);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noise(audio, dur, vol, freq) {
  const ctx = ensure(audio);
  if (!ctx || audio.muted) return;
  const now = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(audio.master);
  src.start(now);
}

export function playCue(audio, cue) {
  if (!audio.ctx && cue !== 'shoot') {
    // First gesture may be a shot; build the context on it too.
    ensure(audio);
  }
  switch (cue) {
    case 'shoot':
      tone(audio, 880, 320, 0.07, 'square', 0.10);
      break;
    case 'catch':
      tone(audio, 660, 1320, 0.12, 'sine', 0.16);
      break;
    case 'kill':
      noise(audio, 0.18, 0.22, 1400);
      tone(audio, 220, 55, 0.16, 'triangle', 0.14);
      break;
    case 'hit':
      noise(audio, 0.35, 0.3, 700);
      tone(audio, 160, 40, 0.3, 'sawtooth', 0.18);
      break;
    case 'near':
      tone(audio, 1400, 1800, 0.06, 'sine', 0.10);
      break;
    case 'overdrive':
      tone(audio, 220, 880, 0.5, 'sawtooth', 0.14);
      tone(audio, 440, 1760, 0.5, 'sine', 0.10);
      break;
    case 'wave':
      tone(audio, 392, 392, 0.1, 'triangle', 0.12);
      tone(audio, 523, 523, 0.14, 'triangle', 0.12);
      break;
    case 'dash':
      noise(audio, 0.12, 0.12, 3200);
      break;
    default:
      break;
  }
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  return audio.muted;
}
