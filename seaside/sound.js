// A few soft blips made in code. Silent until the first touch, and whenever sound is off.
let ctx = null, on = true;
export const setSound = (v) => { on = v; };
// iPhones say 'interrupted' after a call or an app switch, others say 'suspended'.
export function wake() { try { ctx ||= new (globalThis.AudioContext || globalThis.webkitAudioContext)(); if (ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); } catch { ctx = null; } }
function note(f, at = 0, len = 0.09, vol = 0.05, type = 'triangle') {
  if (!on || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len);
}
const scale = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];
export const play = {
  tile: (n) => note(scale[n % 10] * (1 + Math.floor(n / 10) % 2 * 0.5), 0, 0.08, 0.04),
  rub: () => note(196, 0, 0.06, 0.03),
  joined: () => [523, 659, 784].forEach((f, i) => note(f, i * 0.08, 0.16)),
  build: () => { note(180, 0, 0.1, 0.09, 'square'); note(440, 0.07, 0.12); },
  good: () => { note(660, 0, 0.1); note(880, 0.07, 0.14); },
  bad: () => { note(220, 0, 0.14, 0.05, 'sawtooth'); note(185, 0.1, 0.18, 0.04, 'sawtooth'); },
  count: (k) => note(300 + 500 * k, 0, 0.05, 0.025),
  best: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(f, i * 0.1, 0.22, 0.06)),
};
