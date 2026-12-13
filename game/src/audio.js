// All sound is synthesized with WebAudio — no audio files, works offline.
// A soft sea-swell pad under the battle, plus short cues for every action.

let ctx = null;
let master = null;
let padNodes = null;

function ensureContext(game) {
  if (game.muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(game, freq, dur, type, gain, slideTo, delay) {
  const ac = ensureContext(game);
  if (!ac) return;
  const t0 = ac.currentTime + (delay || 0);
  const osc = ac.createOscillator();
  const env = ac.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  env.gain.setValueAtTime(gain || 0.15, t0);
  env.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(game, dur, gain, filterFreq) {
  const ac = ensureContext(game);
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq || 900;
  const env = ac.createGain();
  env.gain.value = gain || 0.12;
  src.connect(filter).connect(env).connect(master);
  src.start();
}

export function playSound(game, name) {
  if (game.muted || game.shotMode) return;
  switch (name) {
    case 'select': tone(game, 660, 0.07, 'triangle', 0.06); break;
    case 'move': noiseBurst(game, 0.14, 0.05, 500); break;
    case 'hit': tone(game, 180, 0.16, 'square', 0.10, 70); noiseBurst(game, 0.1, 0.08, 1400); break;
    case 'shoot': tone(game, 900, 0.14, 'sawtooth', 0.05, 300); break;
    case 'miss': tone(game, 420, 0.16, 'sine', 0.07, 240); break;
    case 'heal': tone(game, 523, 0.22, 'sine', 0.09); tone(game, 784, 0.3, 'sine', 0.09, null, 0.09); break;
    case 'ignite': noiseBurst(game, 0.4, 0.14, 700); tone(game, 140, 0.35, 'sawtooth', 0.06, 320); break;
    case 'flare': tone(game, 1200, 0.3, 'triangle', 0.10, 1800); break;
    case 'drag': tone(game, 300, 0.2, 'square', 0.06, 140); break;
    case 'wave': noiseBurst(game, 0.45, 0.13, 420); break;
    case 'mark': tone(game, 988, 0.12, 'triangle', 0.09); tone(game, 1319, 0.16, 'triangle', 0.09, null, 0.07); break;
    case 'smoke': noiseBurst(game, 0.3, 0.07, 1000); break;
    case 'summon': tone(game, 220, 0.5, 'sine', 0.10, 440); tone(game, 331, 0.5, 'sine', 0.07, 662, 0.08); break;
    case 'banish': tone(game, 880, 0.4, 'triangle', 0.10, 220); break;
    case 'down': tone(game, 330, 0.5, 'triangle', 0.12, 110); break;
    case 'tide': noiseBurst(game, 0.8, 0.10, 300); break;
    case 'turn': tone(game, 587, 0.12, 'triangle', 0.07); break;
    case 'upgrade': [523, 659, 784, 1047].forEach((f, i) => tone(game, f, 0.25, 'triangle', 0.09, null, i * 0.09)); break;
    case 'victory': [392, 523, 659, 784, 1047].forEach((f, i) => tone(game, f, 0.4, 'triangle', 0.11, null, i * 0.13)); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) => tone(game, f, 0.45, 'sine', 0.11, null, i * 0.16)); break;
    default: break;
  }
}

// Gentle two-oscillator sea pad; starts on first user gesture.
export function startAmbience(game) {
  const ac = ensureContext(game);
  if (!ac || padNodes) return;
  const gain = ac.createGain();
  gain.gain.value = 0.035;
  const lfo = ac.createOscillator();
  lfo.frequency.value = 0.08;
  const lfoGain = ac.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain).connect(gain.gain);
  const notes = [110, 164.8, 220];
  const oscs = notes.map((f) => {
    const o = ac.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    o.connect(gain);
    o.start();
    return o;
  });
  gain.connect(master);
  lfo.start();
  padNodes = { oscs, gain, lfo };
}

export function toggleMute(game) {
  game.muted = !game.muted;
  if (master) master.gain.value = game.muted ? 0 : 0.5;
  return game.muted;
}
