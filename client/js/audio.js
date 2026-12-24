// client/js/audio.js — bead 06: a coherent, low-volume procedural event layer
// (Worms' per-event feedback). No assets; WebAudio synthesis, initialized on
// the first user gesture so autoplay policy is respected.
let ctx = null, master = null, muted = false;
function ensure() {
  if (ctx) return ctx;
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.12; // low volume
  master.connect(ctx.destination);
  return ctx;
}
function blip(freq, dur, type = 'square', vol = 1, slide = 0) {
  const c = ensure(); if (!c || muted) return;
  if (c.state === 'suspended') c.resume();
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, c.currentTime + dur);
  g.gain.value = vol;
  g.gain.setValueAtTime(vol, c.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
  o.connect(g); g.connect(master);
  o.start(); o.stop(c.currentTime + dur);
}
function noise(dur, vol = 1, lp = 800) {
  const c = ensure(); if (!c || muted) return;
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master);
  s.start();
}
export const audio = {
  unlock() { ensure(); },
  fire() { blip(220, 0.12, 'square', 0.8, -120); },
  impact() { noise(0.15, 0.7, 900); },
  boom() { noise(0.4, 0.9, 500); blip(70, 0.3, 'sine', 0.9, -30); },
  turn() { blip(660, 0.09, 'triangle', 0.6); blip(880, 0.09, 'triangle', 0.5); },
  death() { blip(300, 0.5, 'sawtooth', 0.7, -220); noise(0.5, 0.6, 400); },
  crate() { blip(520, 0.08, 'triangle', 0.6); blip(780, 0.1, 'triangle', 0.5); },
  setMuted(m) { muted = m; },
};