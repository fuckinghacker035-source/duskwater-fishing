// Duskwater sound: tiny WebAudio synth — splashes, reel clicks, a bite bell.
// No audio files, no network; the context starts on the first user gesture.

let ctx = null;
let master = null;

export function wakeAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, type = 'sine', gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain, filterFreq, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  castWhoosh() { noiseBurst(0.35, 0.12, 1800); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.28, big ? 0.35 : 0.2, big ? 900 : 1400); tone(320, 0.18, 'sine', 0.06, 140); },
  nibble() { tone(880, 0.07, 'triangle', 0.1); },
  bite() { tone(1320, 0.12, 'triangle', 0.22); tone(1760, 0.16, 'triangle', 0.2, null, 0.09); },
  hook() { tone(520, 0.14, 'square', 0.08, 880); noiseBurst(0.2, 0.2, 1100); },
  reelClick() { tone(2400, 0.02, 'square', 0.03); },
  strain() { tone(140, 0.25, 'sawtooth', 0.05, 110); },
  snap() { noiseBurst(0.12, 0.3, 3000); tone(900, 0.3, 'sine', 0.12, 220); },
  catchJingle(rare = false) {
    const notes = rare ? [659, 784, 988, 1319, 1568] : [523, 659, 784, 1047];
    notes.forEach((n, i) => tone(n, 0.28, 'triangle', 0.18, null, i * 0.11));
  },
  coin() { tone(1568, 0.09, 'square', 0.07); tone(2093, 0.22, 'square', 0.07, null, 0.07); },
  buy() { tone(784, 0.1, 'triangle', 0.14); tone(1047, 0.18, 'triangle', 0.14, null, 0.08); },
  denied() { tone(220, 0.18, 'square', 0.08, 185); },
};
