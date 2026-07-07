// src/lib/feedback.js
// Cross-browser haptic + sound feedback for staff actions on the web app.
// Mirrors mobile lib/feedback.ts. Uses navigator.vibrate (Android Chrome) and
// Web Audio API for short tones. Silent fallback elsewhere.

let _ctx = null;
const getCtx = () => {
  if (typeof window === 'undefined') return null;
  if (_ctx) return _ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    _ctx = new Ctx();
    return _ctx;
  } catch {
    return null;
  }
};

function tone(freq, duration = 110, type = 'sine', volume = 0.16) {
  const ctx = getCtx();
  if (!ctx) return;
  try {
    if (ctx.state === 'suspended') ctx.resume?.();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain).connect(ctx.destination);
    const t = ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration / 1000);
    osc.start(t);
    osc.stop(t + duration / 1000);
  } catch {
    /* swallow */
  }
}

function chord(notes) {
  // notes: [{freq, delay, dur, type, vol}]
  const ctx = getCtx();
  if (!ctx) return;
  notes.forEach(({ freq, delay = 0, dur = 110, type = 'sine', vol = 0.14 }) => {
    setTimeout(() => tone(freq, dur, type, vol), delay);
  });
}

function vibrate(pattern) {
  try { navigator?.vibrate?.(pattern); } catch { /* swallow */ }
}

export const feedback = {
  /** ✓ check-in, save, member added, scan accepted */
  success() {
    chord([
      { freq: 880, delay: 0,   dur: 90,  vol: 0.18 },
      { freq: 1320, delay: 90, dur: 140, vol: 0.16 },
    ]);
    vibrate(60);
  },
  /** ⚠ at-limit, override needed */
  warning() {
    chord([
      { freq: 660, delay: 0,   dur: 110, type: 'square', vol: 0.10 },
      { freq: 660, delay: 160, dur: 110, type: 'square', vol: 0.10 },
    ]);
    vibrate([40, 60, 40]);
  },
  /** ✗ scan rejected, mutation failed */
  error() {
    chord([
      { freq: 220, delay: 0,   dur: 160, type: 'sawtooth', vol: 0.12 },
      { freq: 165, delay: 180, dur: 220, type: 'sawtooth', vol: 0.12 },
    ]);
    vibrate([80, 50, 80]);
  },
  /** Light selection blip */
  tap() {
    tone(740, 50, 'triangle', 0.10);
  },
  /** Medium press feedback */
  press() {
    tone(540, 70, 'sine', 0.14);
    vibrate(20);
  },
  /** Scanner accepted barcode/QR */
  scan() {
    chord([
      { freq: 1080, delay: 0, dur: 60,  vol: 0.18 },
      { freq: 1620, delay: 60, dur: 90, vol: 0.18 },
    ]);
    vibrate(50);
  },
  /** Heavy admin-override / big confirmation */
  heavy() {
    chord([
      { freq: 440, delay: 0,   dur: 80,  vol: 0.18 },
      { freq: 660, delay: 80,  dur: 80,  vol: 0.18 },
      { freq: 880, delay: 160, dur: 140, vol: 0.18 },
    ]);
    vibrate([30, 30, 60]);
  },
  /** Toggle/select — tiny click */
  select() {
    tone(960, 35, 'square', 0.06);
  },
};

export default feedback;
