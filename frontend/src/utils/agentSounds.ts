/** Subtle Web Audio API chimes for 4-agent UI feedback (no external assets required). */

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, delay = 0, type: OscillatorType = 'sine', gainPeak = 0.04) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playScanTone() {
  playTone(580, 0.08, 0, 'sine', 0.025);
}

export function playAllowChime() {
  playTone(523.25, 0.12, 0, 'sine', 0.035);
  playTone(659.25, 0.18, 0.09, 'sine', 0.035);
}

export function playBlockAlert() {
  playTone(340, 0.14, 0, 'triangle', 0.04);
  playTone(255, 0.22, 0.11, 'triangle', 0.04);
}
