// Aurora Sheet — generated sound: sliding rumble, stone clacks, sweeping, chimes. No audio files.
let ctx = null;
let master = null;
let slideGain = null;
let enabled = true;

function ensureContext() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Looping filtered noise = stone on pebbled ice.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.82 + white * 0.18;
    data[i] = last * 2.4;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  slideGain = ctx.createGain();
  slideGain.gain.value = 0;
  src.connect(filter).connect(slideGain).connect(master);
  src.start();
  return ctx;
}

export function setSoundEnabled(on) {
  enabled = on;
  if (!on && slideGain) slideGain.gain.value = 0;
  return enabled;
}
export function soundEnabled() { return enabled; }

/** Call every frame with the fastest stone speed and sweep intensity. */
export function updateSlide(speed, sweeping) {
  if (!enabled || !ctx || !slideGain) return;
  const target = Math.min(0.5, speed * 0.055) + (sweeping ? 0.1 : 0);
  slideGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
}

function blip(freq, dur, gain, type = 'sine', slideTo = null) {
  if (!enabled || !ensureContext()) return;
  if (ctx.state === 'suspended') ctx.resume();
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur);
}

export function playRelease() { blip(220, 0.18, 0.12, 'triangle', 330); }
export function playClack(strength) {
  const v = Math.min(1, strength / 4);
  blip(1900 + Math.random() * 500, 0.09, 0.22 * v, 'square');
  blip(620, 0.14, 0.16 * v, 'triangle', 380);
}
export function playScore() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.35, 0.14), i * 110)); }
export function playWin() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => setTimeout(() => blip(f, 0.45, 0.15), i * 150)); }
export function unlockAudio() { if (enabled && ensureContext() && ctx.state === 'suspended') ctx.resume(); }
