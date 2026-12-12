// All sound is synthesised with WebAudio: no audio files, nothing to
// load. A soft night pad under everything, and small bright cues for
// lanterns, the key, the gate, chalk, the echo pulse and a moth catch.
let context = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  startNightPad();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() { return muted; }

function tone({ freq, end, type = 'sine', seconds = 0.25, gain = 0.18, delay = 0 }) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(end, start + seconds);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function startNightPad() {
  // Two detuned triangles a fifth apart, breathing very slowly: the
  // sound of a garden at night that is mostly, but not entirely, asleep.
  for (const freq of [196, 294]) {
    const osc = context.createOscillator();
    const amp = context.createGain();
    const lfo = context.createOscillator();
    const lfoGain = context.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    amp.gain.value = 0.028;
    lfo.frequency.value = 0.07 + freq / 4000;
    lfoGain.gain.value = 0.014;
    lfo.connect(lfoGain).connect(amp.gain);
    osc.connect(amp).connect(master);
    osc.start();
    lfo.start();
  }
}

export const sfx = {
  step() { tone({ freq: 140, end: 90, type: 'triangle', seconds: 0.07, gain: 0.035 }); },
  lantern() {
    tone({ freq: 880, seconds: 0.35, gain: 0.14 });
    tone({ freq: 1318, seconds: 0.45, gain: 0.1, delay: 0.07 });
  },
  key() {
    tone({ freq: 1568, type: 'square', seconds: 0.12, gain: 0.06 });
    tone({ freq: 2093, type: 'square', seconds: 0.3, gain: 0.06, delay: 0.1 });
  },
  oil() { tone({ freq: 520, end: 780, seconds: 0.22, gain: 0.1 }); },
  chalk() { tone({ freq: 2400, end: 1800, type: 'sawtooth', seconds: 0.06, gain: 0.03 }); },
  pulse() { tone({ freq: 660, end: 220, seconds: 0.7, gain: 0.12 }); },
  gateLocked() { tone({ freq: 196, type: 'square', seconds: 0.16, gain: 0.07 }); },
  gateOpen() {
    [523, 659, 784, 1046].forEach((freq, i) =>
      tone({ freq, seconds: 0.5, gain: 0.13, delay: i * 0.09 }));
  },
  caught() {
    tone({ freq: 740, end: 185, type: 'sawtooth', seconds: 0.55, gain: 0.14 });
    tone({ freq: 110, type: 'square', seconds: 0.4, gain: 0.08, delay: 0.05 });
  },
  mothNear() { tone({ freq: 1180, end: 1560, seconds: 0.18, gain: 0.045 }); },
  levelClear() {
    [659, 784, 988, 1318].forEach((freq, i) =>
      tone({ freq, seconds: 0.55, gain: 0.13, delay: i * 0.11 }));
  },
  victory() {
    [523, 659, 784, 1046, 1318, 1568].forEach((freq, i) =>
      tone({ freq, seconds: 0.8, gain: 0.14, delay: i * 0.14 }));
  },
};
