// Crater Kings — shot visuals (bead 09).
//
// Every shot (keys 1–3: Shot 1, Shot 2, Super Shot) carries its own visual
// signature in shared/data.js — SHOT_VISUALS for the two basic shots,
// SS_VISUALS for the twelve super shots — and each signature drives three
// distinct pieces of art:
//   flight glyph + trail particle (drawFlight / drawTrail)
//   muzzle flash from the model's own weapon (drawFlash, consumed by
//     client/js/models.js via o.flash)
//   impact: scorch + debris (drawImpact)
// No two shots share a shape, hue or particle, so no two look alike in the
// air, at the muzzle or on the ground.
import { CHARACTERS, SHOT_VISUALS, SS_VISUALS } from '../../shared/data.js';

const TAU = Math.PI * 2;

const hsl = (hue, s, l, a = 1) => `hsla(${hue},${s}%,${l}%,${a})`;

// Particle kinds: puff (soft cloud), dot (fast spark with tail), shard
// (angular chip), zig (electrical zigzag), ring (expanding ring), gem
// (faceted crystal). Each signature names one.
const PARTICLE = {
  smoke:  { kind: 'puff',  col: '#C9CED6' },
  spark:  { kind: 'dot',   col: '#FFD166' },
  ice:    { kind: 'shard', col: '#AEE6FF' },
  ember:  { kind: 'dot',   col: '#FF6B35' },
  gas:    { kind: 'puff',  col: '#7CB342' },
  dirt:   { kind: 'dot',   col: '#8A5A2B' },
  wool:   { kind: 'puff',  col: '#F7FAFC' },
  bot:    { kind: 'dot',   col: '#3DA5D9' },
  arc:    { kind: 'zig',   col: '#5CE1FF' },
  shove:  { kind: 'ring',  col: '#FFC300' },
  sat:    { kind: 'dot',   col: '#00E5FF' },
  frost:  { kind: 'gem',   col: '#AEE6FF' },
  thor:   { kind: 'zig',   col: '#FFD93D' },
  pellet: { kind: 'dot',   col: '#C9CED6' },
  flame:  { kind: 'dot',   col: '#FF6B35' },
  leaf:   { kind: 'dot',   col: '#7CB342' },
  peel:   { kind: 'dot',   col: '#F4C95D' },
  holy:   { kind: 'puff',  col: '#FFF3D6' },
  zap:    { kind: 'zig',   col: '#FFD93D' },
  glow:   { kind: 'ring',  col: '#FFD93D' },
  dust:   { kind: 'puff',  col: '#C9A066' },
  debris: { kind: 'shard', col: '#8D99AE' },
  slab:   { kind: 'shard', col: '#9AA5AE' },
  ruin:   { kind: 'shard', col: '#6B5B3E' },
  rope:   { kind: 'dot',   col: '#8A5A2B' },
  jet:    { kind: 'dot',   col: '#7EC8E3' },
  flash:  { kind: 'ring',  col: '#C77DFF' },
  splinter:{ kind: 'shard',col: '#8A5A2B' },
  chip:   { kind: 'shard', col: '#8D99AE' },
  silk:   { kind: 'puff',  col: '#F7F3FF' },
  thwack: { kind: 'shard', col: '#9AA5AE' },
  web:    { kind: 'dot',   col: '#F7F3FF' },
  blink:  { kind: 'dot',   col: '#FF3333' },
  shell:  { kind: 'dot',   col: '#8D99AE' },
  refract:{ kind: 'gem',   col: '#7EC8E3' },
  horn:   { kind: 'dot',   col: '#F4EBD0' },
  pod:    { kind: 'dot',   col: '#3E7C59' },
  blade:  { kind: 'shard', col: '#C9CED6' },
};

// Flight silhouettes — one per shape name, drawn around (0,0) pointing +x.
function flightShape(c, sig, z, t) {
  const hue = sig.hue;
  switch (sig.shape) {
    case 'shell': // brass capsule with fins
      c.fillStyle = hsl(hue, 70, 55);
      c.beginPath(); c.roundRect(-7 * z, -2.5 * z, 14 * z, 5 * z, 2.5 * z); c.fill();
      c.fillStyle = hsl(hue, 60, 35);
      c.beginPath(); c.moveTo(-7 * z, -2.5 * z); c.lineTo(-10 * z, -5 * z); c.lineTo(-7 * z, 0); c.closePath();
      c.moveTo(-7 * z, 2.5 * z); c.lineTo(-10 * z, 5 * z); c.lineTo(-7 * z, 0); c.closePath(); c.fill();
      c.fillStyle = hsl(hue, 90, 75);
      c.beginPath(); c.arc(6 * z, 0, 1.6 * z, 0, TAU); c.fill();
      break;
    case 'ball': // iron ball with a lit fuse
      c.fillStyle = hsl(hue, 12, 38);
      c.beginPath(); c.arc(0, 0, 5 * z, 0, TAU); c.fill();
      c.fillStyle = hsl(hue, 20, 55);
      c.beginPath(); c.arc(-1.5 * z, -1.5 * z, 1.8 * z, 0, TAU); c.fill();
      c.strokeStyle = '#5A4632'; c.lineWidth = 1.4 * z;
      c.beginPath(); c.moveTo(2 * z, -4 * z); c.quadraticCurveTo(5 * z, -7 * z, 4 * z, -9 * z); c.stroke();
      c.fillStyle = hsl(45, 95, 65);
      c.beginPath(); c.arc(4 * z, -9 * z, (1.6 + Math.sin(t * 20) * 0.5) * z, 0, TAU); c.fill();
      break;
    case 'triple-shell': // three giant shells in a spread
      for (const f of [-0.3, 0, 0.3]) {
        c.save(); c.rotate(f);
        c.fillStyle = hsl(hue, 70, 50);
        c.beginPath(); c.roundRect(-6 * z, -2.6 * z, 12 * z, 5.2 * z, 2.6 * z); c.fill();
        c.fillStyle = hsl(hue, 90, 70);
        c.beginPath(); c.arc(6 * z, 0, 1.8 * z, 0, TAU); c.fill();
        c.restore();
      }
      break;
    case 'prism-ray': // precise laser: faceted ray with a bright tip
      c.fillStyle = hsl(hue, 80, 60);
      c.beginPath(); c.moveTo(-9 * z, -1.6 * z); c.lineTo(6 * z, -1.6 * z); c.lineTo(9 * z, 0); c.lineTo(6 * z, 1.6 * z); c.lineTo(-9 * z, 1.6 * z); c.closePath(); c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(7 * z, 0, 2 * z, 0, TAU); c.fill();
      break;
    case 'burrow-erupt': // drill nose + dirt spray
      c.fillStyle = hsl(hue, 40, 45);
      c.beginPath(); c.moveTo(-6 * z, -3 * z); c.lineTo(8 * z, 0); c.lineTo(-6 * z, 3 * z); c.closePath(); c.fill();
      c.strokeStyle = hsl(hue, 50, 30); c.lineWidth = 1.4 * z;
      c.beginPath(); c.moveTo(-4 * z, -2 * z); c.lineTo(0, 0); c.moveTo(-1 * z, -2 * z); c.lineTo(3 * z, 0); c.stroke();
      break;
    case 'triple-horn': // three horn cones
      for (const f of [-0.35, 0, 0.35]) {
        c.save(); c.rotate(f);
        c.fillStyle = hsl(hue, 60, 60);
        c.beginPath(); c.moveTo(-5 * z, -2.4 * z); c.lineTo(8 * z, 0); c.lineTo(-5 * z, 2.4 * z); c.closePath(); c.fill();
        c.restore();
      }
      break;
    case 'pod-fan': // nine missiles in a fan
      for (let i = 0; i < 9; i++) {
        const a = (i - 4) * 0.16;
        c.save(); c.rotate(a);
        c.fillStyle = hsl(hue, 55, 45);
        c.beginPath(); c.roundRect(2 * z, -1 * z, 7 * z, 2 * z, 1 * z); c.fill();
        c.fillStyle = hsl(hue, 90, 70);
        c.beginPath(); c.arc(9 * z, 0, 1 * z, 0, TAU); c.fill();
        c.restore();
      }
      break;
    case 'boomerang': // V-shaped blade
      c.strokeStyle = hsl(hue, 70, 60); c.lineWidth = 3 * z; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-6 * z, -5 * z); c.quadraticCurveTo(4 * z, 0, -6 * z, 5 * z); c.stroke();
      c.fillStyle = hsl(hue, 90, 75);
      c.beginPath(); c.arc(2 * z, 0, 1.8 * z, 0, TAU); c.fill();
      break;
    case 'swarm-bots': // three homing mine-bots with blinking eyes
      for (let i = 0; i < 3; i++) {
        const a = (i - 1) * 0.5;
        c.save(); c.rotate(a);
        c.fillStyle = hsl(hue, 60, 50);
        c.beginPath(); c.arc(3 * z, 0, 3 * z, 0, TAU); c.fill();
        c.fillStyle = Math.sin(t * 12 + i * 2) > 0 ? '#FF3333' : '#331111';
        c.beginPath(); c.arc(4.5 * z, -1 * z, 1 * z, 0, TAU); c.fill();
        c.restore();
      }
      break;
    case 'radial-bolt': // radial lightning star
      c.strokeStyle = hsl(hue, 90, 65); c.lineWidth = 1.8 * z; c.lineCap = 'round';
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = k * TAU / 8 + t * 3;
        c.moveTo(Math.cos(a) * 3 * z, Math.sin(a) * 3 * z);
        c.lineTo(Math.cos(a) * 8 * z, Math.sin(a) * 8 * z);
      }
      c.stroke();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(0, 0, 2.4 * z, 0, TAU); c.fill();
      break;
    case 'repulse-ring': // expanding shove ring
      const r = 4 * z + (t * 30 % 10) * z;
      c.strokeStyle = hsl(hue, 80, 60); c.lineWidth = 2.4 * z;
      c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 1 * z;
      c.beginPath(); c.arc(0, 0, r * 0.6, 0, TAU); c.stroke();
      break;
    case 'orbital-ray': // sustained beam with a sat cap
      c.fillStyle = hsl(hue, 80, 55);
      c.beginPath(); c.roundRect(-8 * z, -2 * z, 16 * z, 4 * z, 2 * z); c.fill();
      c.fillStyle = hsl(hue, 90, 75);
      c.beginPath(); c.arc(-8 * z, 0, 3 * z, 0, TAU); c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(8 * z, 0, 1.6 * z, 0, TAU); c.fill();
      break;
    case 'glacier-ring': // frost ring with crystals
      c.strokeStyle = hsl(hue, 70, 70); c.lineWidth = 2 * z;
      c.beginPath(); c.arc(0, 0, 6 * z, 0, TAU); c.stroke();
      c.fillStyle = hsl(hue, 80, 85);
      for (let i = 0; i < 3; i++) {
        const a = t * 2 + i * TAU / 3;
        c.beginPath();
        c.moveTo(Math.cos(a) * 6 * z, Math.sin(a) * 6 * z);
        c.lineTo(Math.cos(a) * 9 * z - 1.4 * z, Math.sin(a) * 9 * z);
        c.lineTo(Math.cos(a) * 9 * z, Math.sin(a) * 9 * z + 1.4 * z);
        c.closePath(); c.fill();
      }
      break;
    case 'sky-beam': // sky beam with a cloud cap
      c.fillStyle = hsl(hue, 60, 45);
      c.beginPath(); c.ellipse(0, -6 * z, 8 * z, 3 * z, 0, 0, TAU); c.fill();
      c.fillStyle = hsl(hue, 90, 70);
      c.beginPath(); c.roundRect(-2 * z, -4 * z, 4 * z, 10 * z, 2 * z); c.fill();
      c.fillStyle = '#FFFFFF';
      c.beginPath(); c.arc(0, 6 * z, 2 * z, 0, TAU); c.fill();
      break;
    default:
      c.fillStyle = hsl(hue, 70, 55);
      c.beginPath(); c.arc(0, 0, 5 * z, 0, TAU); c.fill();
  }
}

// Trail particle — one per signature particle name.
function trailParticle(c, sig, x, y, t, z) {
  const p = PARTICLE[sig.particle] || { kind: 'dot', col: '#FFD166' };
  const a = 0.75 - (t % 0.5);
  c.globalAlpha = Math.max(0.15, a);
  switch (p.kind) {
    case 'puff':
      c.fillStyle = p.col;
      c.beginPath(); c.arc(x, y, (3 + (t * 6 % 3)) * z, 0, TAU); c.fill();
      break;
    case 'dot':
      c.fillStyle = p.col;
      c.beginPath(); c.arc(x, y, 2 * z, 0, TAU); c.fill();
      c.globalAlpha *= 0.5;
      c.beginPath(); c.arc(x - 4 * z, y, 3 * z, 0, TAU); c.fill();
      break;
    case 'shard':
      c.fillStyle = p.col;
      c.save(); c.translate(x, y); c.rotate(t * 4);
      c.beginPath(); c.moveTo(-2.4 * z, 0); c.lineTo(0, -1.6 * z); c.lineTo(2.4 * z, 0); c.lineTo(0, 1.6 * z); c.closePath(); c.fill();
      c.restore();
      break;
    case 'zig':
      c.strokeStyle = p.col; c.lineWidth = 1.4 * z; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x - 4 * z, y);
      c.lineTo(x - 2 * z, y - 2.4 * z); c.lineTo(x, y); c.lineTo(x + 2 * z, y - 2.4 * z); c.lineTo(x + 4 * z, y);
      c.stroke();
      break;
    case 'ring':
      c.strokeStyle = p.col; c.lineWidth = 1.6 * z;
      c.beginPath(); c.arc(x, y, (2 + (t * 8 % 4)) * z, 0, TAU); c.stroke();
      break;
    case 'gem':
      c.fillStyle = p.col;
      c.save(); c.translate(x, y); c.rotate(t * 5);
      c.beginPath(); c.moveTo(0, -2.6 * z); c.lineTo(2 * z, 0); c.lineTo(0, 2.6 * z); c.lineTo(-2 * z, 0); c.closePath(); c.fill();
      c.restore();
      break;
    default:
      c.fillStyle = p.col;
      c.beginPath(); c.arc(x, y, 2 * z, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

/** Muzzle flash from the model's own weapon: star burst in the shot's hue. */
export function drawFlash(c, sig, z) {
  const hue = sig.hue;
  c.fillStyle = hsl(hue, 95, 68);
  c.strokeStyle = hsl(hue, 60, 30);
  c.lineWidth = 1.2 * z;
  c.beginPath();
  const R = sig.shape === 'ball' ? 5 * z : 7 * z;
  for (let k = 0; k < 6; k++) {
    const a = k * Math.PI / 3;
    c.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    c.lineTo(Math.cos(a + Math.PI / 6) * R * 0.4, Math.sin(a + Math.PI / 6) * R * 0.4);
  }
  c.closePath(); c.fill(); c.stroke();
}

/** Impact: scorch + debris in the shot's hue/particle. */
export function drawImpact(c, sig, x, y, t, z) {
  const hue = sig.hue;
  const k = Math.min(1, t / 0.6);
  c.globalAlpha = 0.5 * (1 - k * 0.6);
  c.fillStyle = hsl(hue, 45, 16);
  c.beginPath(); c.ellipse(x, y, 16 * z * (0.6 + k * 0.6), 6 * z * (0.6 + k * 0.6), 0, 0, TAU); c.fill();
  c.globalAlpha = 1 - k * 0.5;
  const p = PARTICLE[sig.particle] || { kind: 'dot', col: '#FFD166' };
  c.fillStyle = p.col;
  for (let i = 0; i < 7; i++) {
    const a = i * TAU / 7 + 0.4;
    const d = (6 + k * 22) * z;
    c.beginPath(); c.arc(x + Math.cos(a) * d, y - Math.abs(Math.sin(a)) * d * 0.5 - k * 4 * z, (2.2 - i * 0.15) * z, 0, TAU); c.fill();
  }
  c.globalAlpha = 1;
}

export function shotSig(weapon, ch) {
  const base = weapon === 'ss' ? SS_VISUALS[ch.ss.id] : (SHOT_VISUALS[weapon] || SHOT_VISUALS.s1);
  // per-character hue offset: every (character, shot) pair is visually unique
  const idx = Object.keys(CHARACTERS).indexOf(ch.id);
  return { ...base, hue: (base.hue + idx * 30) % 360 };
}
export { flightShape, trailParticle };