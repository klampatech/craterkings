// Bead 10 — every weapon: what it says AND what it looks like.
// One visual signature per item (shared/data.js ITEM_VISUALS: shape + hue +
// particle) and one scene per kind so the five kinds are visibly separable:
//   projectile  -> flies: glyph at the head + trail particles behind
//   placed      -> rests on the ground with its own idle/armed animation
//   walker      -> walks on sine legs and detonates with its own burst
//   strike      -> instant burst (rays + core), never a shared flash
//   utility     -> shows its effect (rope, jet, flash, plank, chips, flame,
//                   cloth, swing arc, sparks)
// The loadout/fighter-card icons are regenerated from these glyphs so the
// icon and the in-game look are the same art (test/weapon-visuals.mjs).
import { ITEM_VISUALS } from '../../shared/data.js';
import { trailParticle } from './shotfx.js';

const C = (c, hue, l = 55, a = 1) => `hsla(${hue}, 80%, ${l}%, ${a})`;

// per-shape glyph, drawn centred at (0,0), facing +x, before the caller's
// rotation/translate. Compact: each is 3-8 lines of canvas.
const SHAPE = {
  rocket: (c, s, t) => { c.fillStyle = C(c, s.hue); c.beginPath(); c.ellipse(6, 0, 14, 5, 0, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 35); c.beginPath(); c.moveTo(-6, -5); c.lineTo(-12, -9); c.lineTo(-4, -2); c.fill(); c.beginPath(); c.moveTo(-6, 5); c.lineTo(-12, 9); c.lineTo(-4, 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(16, 0, 2.5, 0, 7); c.fill(); },
  // Bead 00b: lobber is a lobbing shot — ball on a curved tracer arc.
  arc: (c, s, t) => { c.strokeStyle = C(c, s.hue, 60, 0.7); c.lineWidth = 2; c.beginPath(); c.moveTo(-16, 8); c.quadraticCurveTo(0, -14, 16, 6); c.stroke(); c.fillStyle = C(c, s.hue); c.beginPath(); c.arc(16, 6, 5, 0, 7); c.fill(); },
  // Bead 00b (shot-weapon-icon): cataclysm is a ground shockwave ring (a
  // flattening arc + radiating crack), NOT three dots — so it never collides
  // with hailburst's falling-pellet cluster by silhouette.
  cata: (c, s, t) => { c.strokeStyle = C(c, s.hue, 55); c.lineWidth = 3; c.beginPath(); c.ellipse(0, 6, 13, 4, 0, 0, 7); c.stroke(); c.strokeStyle = C(c, s.hue, 75); c.lineWidth = 2; for (let i = 0; i < 5; i++) { const a = -1.2 + i * 0.6; c.beginPath(); c.moveTo(Math.cos(a) * 5, 6 + Math.sin(a) * 2); c.lineTo(Math.cos(a) * 13, 6 + Math.sin(a) * 5); c.stroke(); } c.fillStyle = C(c, s.hue, 60); c.beginPath(); c.arc(0, 4, 3, 0, 7); c.fill(); },
  // Bead 00b: hailburst is a run of falling pellets (ice), distinct from cata's ring.
  cluster: (c, s, t) => { for (let i = 0; i < 3; i++) { c.fillStyle = C(c, s.hue, 55 - i * 8); c.beginPath(); c.arc(-9 + i * 9, -8 + i * 8 + Math.sin(t * 6 + i) * 2, 5 - i, 0, 7); c.fill(); } },
  // Bead 00b: peelOutBomb is a peeled crescent (skin pulled back) with the
  // bomb core — a crescent silhouette, not an arc-with-ball.
  peel: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.moveTo(-12, 6); c.quadraticCurveTo(-2, -12, 12, 2); c.quadraticCurveTo(-2, -4, -12, 6); c.closePath(); c.fill(); c.fillStyle = C(c, s.hue, 70); c.beginPath(); c.arc(-2, 0, 3, 0, 7); c.fill(); },
  flask: (c, s, t) => { c.fillStyle = C(c, s.hue, 45, 0.9); c.beginPath(); c.arc(0, 4, 9, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 70); c.fillRect(-3, -12, 6, 10); c.fillStyle = '#fff'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-3 + i * 3, 2 - ((t * 20 + i * 4) % 12), 1.4, 0, 7); c.fill(); } },
  seeker: (c, s, t) => { c.fillStyle = C(c, s.hue); c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 75); c.lineWidth = 2; c.beginPath(); c.moveTo(-7, -4); c.lineTo(-14, -8); c.moveTo(-7, 4); c.lineTo(-14, 8); c.stroke(); c.fillStyle = '#ff0'; c.beginPath(); c.arc(-16, 0, 2 + Math.sin(t * 10) * 0.6, 0, 7); c.fill(); },
  charge: (c, s, t) => { c.strokeStyle = C(c, s.hue, 70, 0.8); c.lineWidth = 2; c.beginPath(); c.arc(0, 0, 10 + Math.sin(t * 6) * 1.5, 0, 7); c.stroke(); c.fillStyle = C(c, s.hue, 60); c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); },
  spread: (c, s, t) => { for (let i = 0; i < 3; i++) { c.fillStyle = C(c, s.hue, 55 - i * 6); c.beginPath(); c.arc(i * 8, (i - 1) * 6 + Math.sin(t * 8 + i) * 1.5, 4 - i * 0.5, 0, 7); c.fill(); } },
  // Bead 00b: chillCloud is frost crystals (angular), toxinRun is a dripping
  // gas cloud (round) — distinct silhouettes, not both overlapping circles.
  cloud: (c, s, t) => { c.strokeStyle = C(c, s.hue, 70); c.lineWidth = 2; for (let i = 0; i < 3; i++) { const a = i * 2.09; const cx = Math.cos(a) * 7, cy = Math.sin(a) * 7 - 2; for (let k = 0; k < 3; k++) { const ka = k * 2.09 + t; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(ka) * 6, cy + Math.sin(ka) * 6); c.stroke(); } } c.fillStyle = C(c, s.hue, 80); c.beginPath(); c.arc(0, -2, 2.5, 0, 7); c.fill(); },
  toxin: (c, s, t) => { c.fillStyle = C(c, s.hue, 55, 0.5); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-8 + i * 8, -6 + ((t * 18 + i * 5) % 16), 5 - i * 0.8, 0, 7); c.fill(); } },
  fuse: (c, s, t) => { c.strokeStyle = C(c, s.hue, 40); c.lineWidth = 3; c.beginPath(); c.moveTo(-12, 4); c.lineTo(6, -2); c.stroke(); c.fillStyle = '#ff0'; c.beginPath(); c.arc(8 + Math.sin(t * 14) * 1.5, -3, 2.6 + Math.sin(t * 18) * 0.7, 0, 7); c.fill(); },
  mine: (c, s, t) => { c.fillStyle = C(c, s.hue, 40); c.beginPath(); c.ellipse(0, 4, 10, 4, 0, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 65); c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); c.fillStyle = t % 0.6 < 0.3 ? '#f00' : '#fff'; c.beginPath(); c.arc(0, -4, 1.8, 0, 7); c.fill(); },
  turret: (c, s, t) => { c.fillStyle = C(c, s.hue, 35); c.fillRect(-9, 2, 18, 5); c.fillStyle = C(c, s.hue); c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 75); c.lineWidth = 2; c.beginPath(); c.moveTo(4, -2); c.lineTo(14, -4 + Math.sin(t * 9)); c.stroke(); },
  idol: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.moveTo(-8, 8); c.lineTo(-5, -6); c.lineTo(0, -10); c.lineTo(5, -6); c.lineTo(8, 8); c.fill(); c.fillStyle = C(c, s.hue, 75, 0.6 + Math.sin(t * 4) * 0.3); c.beginPath(); c.arc(0, -2, 3, 0, 7); c.fill(); },
  magnet: (c, s, t) => { c.strokeStyle = C(c, s.hue); c.lineWidth = 4; c.beginPath(); c.arc(0, 2, 8, Math.PI, 0); c.stroke(); c.strokeStyle = C(c, s.hue, 80, 0.5 + Math.sin(t * 12) * 0.4); c.lineWidth = 1.5; c.beginPath(); c.moveTo(-8, 2); c.lineTo(-8, -4 - Math.sin(t * 12) * 2); c.moveTo(8, 2); c.lineTo(8, -4 - Math.sin(t * 12) * 2); c.stroke(); },
  // Bead 00b: woolWalker is a woolly quadruped (body + 4 legs + wool tuft),
  // not a two-legged blob.
  walker: (c, s, t) => { c.fillStyle = C(c, s.hue, 55); c.beginPath(); c.ellipse(0, -1, 10, 6, 0, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 35); c.lineWidth = 2; for (let i = 0; i < 4; i++) { const p = Math.sin(t * 10 + i * 1.5); c.beginPath(); c.moveTo(-7 + i * 5, 4); c.lineTo(-7 + i * 5 + p * 3, 11); c.stroke(); } c.fillStyle = C(c, s.hue, 70); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-4 + i * 4, -6, 2.5, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(6, -3, 1.6, 0, 7); c.fill(); },
  // Bead 00b: skyWool is a wool canopy (scalloped dome + tufts), not a balloon.
  skywalker: (c, s, t) => { c.fillStyle = C(c, s.hue, 60, 0.9); c.beginPath(); c.moveTo(-12, 2); c.quadraticCurveTo(-9, -8, -4, -6); c.quadraticCurveTo(0, -12, 4, -6); c.quadraticCurveTo(9, -8, 12, 2); c.closePath(); c.fill(); c.fillStyle = C(c, s.hue, 75); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-6 + i * 6, -4 + Math.sin(t * 6 + i) * 1.5, 2, 0, 7); c.fill(); } },
  ferret: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.ellipse(0, 2, 10, 4, 0, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 60); c.beginPath(); c.arc(8, 0, 4, 0, 7); c.fill(); c.fillStyle = '#6b4a2f'; c.beginPath(); c.ellipse(-10, 6, 6, 2.5, 0, 0, 7); c.fill(); },
  spider: (c, s, t) => { c.strokeStyle = C(c, s.hue, 45); c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { const a = i * 0.7 + Math.sin(t * 9 + i) * 0.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); c.stroke(); c.beginPath(); c.moveTo(0, 0); c.lineTo(-Math.cos(a) * 10, Math.sin(a) * 10); c.stroke(); } c.fillStyle = C(c, s.hue); c.beginPath(); c.arc(0, 0, 5, 0, 7); c.fill(); },
  beast: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.ellipse(0, 0, 10, 6, 0, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 35); c.beginPath(); c.arc(9, -4, 4, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 30); c.lineWidth = 2; for (let i = 0; i < 2; i++) { const p = Math.sin(t * 12 + i * Math.PI); c.beginPath(); c.moveTo(-5 + i * 10, 5); c.lineTo(-5 + i * 10 + p * 5, 11); c.stroke(); } },
  // Bead 00b: barrageRun is a run of shells in sequence (staggered).
  barrage: (c, s, t) => { for (let i = 0; i < 4; i++) { const d = ((t * 30 + i * 30) % 60); c.fillStyle = C(c, s.hue, 55 - i * 6); c.beginPath(); c.ellipse(-16 + d, -6 + i * 4, 5, 2.5, 0, 0, 7); c.fill(); } },
  ember: (c, s, t) => { c.fillStyle = C(c, s.hue, 50, 0.8); c.beginPath(); c.ellipse(0, 4, 12, 4, 0, 0, 7); c.fill(); c.fillStyle = C(c, s.hue, 70); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(-6 + i * 6, -2 - ((t * 16 + i * 5) % 10), 2.4, 0, 7); c.fill(); } },
  cracker: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 75); c.lineWidth = 2; c.beginPath(); c.moveTo(5, 0); c.lineTo(13, 0); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(14, 0, 1.6 + Math.sin(t * 16) * 0.6, 0, 7); c.fill(); },
  monolith: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.fillRect(-5, -14, 10, 24); c.fillStyle = C(c, s.hue, 70, 0.7); c.fillRect(-5, -14, 10, 3); c.fillStyle = C(c, s.hue, 60, 0.5 + Math.sin(t * 5) * 0.3); c.fillRect(-2, -8, 4, 10); },
  grapple: (c, s, t) => { c.strokeStyle = C(c, s.hue, 60); c.lineWidth = 2; c.beginPath(); c.moveTo(-14, 8); c.quadraticCurveTo(0, 8 - 14 * Math.min(1, t), 8, 0); c.stroke(); c.strokeStyle = C(c, s.hue, 80); c.beginPath(); c.arc(8, 0, 4, -0.6, 2.2); c.stroke(); },
  boost: (c, s, t) => { c.fillStyle = C(c, s.hue, 55); c.beginPath(); c.moveTo(-6, -5); c.lineTo(6, 0); c.lineTo(-6, 5); c.fill(); c.fillStyle = C(c, s.hue, 80, 0.7); c.beginPath(); c.arc(-8 - (t * 20 % 8), 0, 3, 0, 7); c.fill(); },
  blink: (c, s, t) => { const k = 0.5 + Math.sin(t * 10) * 0.5; c.fillStyle = C(c, s.hue, 70, k); for (let i = 0; i < 6; i++) { const a = i * 1.05 + t; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); c.lineTo(Math.cos(a + 0.3) * 6, Math.sin(a + 0.3) * 6); c.fill(); } },
  plank: (c, s, t) => { c.fillStyle = C(c, s.hue, 40); c.fillRect(-14, -3, 28, 6); c.fillStyle = C(c, s.hue, 25); c.fillRect(-14, -3, 3, 6); c.fillRect(11, -3, 3, 6); c.strokeStyle = C(c, s.hue, 60, 0.6); c.lineWidth = 1; c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke(); },
  // Bead 00b: tunnelDrill is a drill bit (helical flute + tip), not a box.
  drill: (c, s, t) => { c.fillStyle = C(c, s.hue, 45); c.beginPath(); c.moveTo(-12, -5); c.lineTo(6, -5); c.lineTo(12, 0); c.lineTo(6, 5); c.lineTo(-12, 5); c.closePath(); c.fill(); c.strokeStyle = C(c, s.hue, 75); c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-10 + i * 6, -5); c.lineTo(-4 + i * 6, 5); c.stroke(); } c.fillStyle = '#8a6a4a'; c.beginPath(); c.arc(-12, 0, 2, 0, 7); c.fill(); },
  torch: (c, s, t) => { c.strokeStyle = C(c, s.hue, 35); c.lineWidth = 3; c.beginPath(); c.moveTo(-8, 8); c.lineTo(2, -2); c.stroke(); c.fillStyle = C(c, s.hue, 60); c.beginPath(); c.arc(4, -4, 5 + Math.sin(t * 12) * 1, 0, 7); c.fill(); c.fillStyle = '#ff0'; c.beginPath(); c.arc(4, -6, 2.4, 0, 7); c.fill(); },
  // Bead 00b: glideCloth is a scalloped canopy (wing), not an arc-with-ball.
  glide: (c, s, t) => { c.fillStyle = C(c, s.hue, 60, 0.9); c.beginPath(); c.moveTo(-13, 3); c.quadraticCurveTo(-8, -7, -3, -4); c.quadraticCurveTo(0, -10, 3, -4); c.quadraticCurveTo(8, -7, 13, 3); c.closePath(); c.fill(); },
  bat: (c, s, t) => { c.strokeStyle = C(c, s.hue, 45); c.lineWidth = 3; c.beginPath(); c.moveTo(-10, 8); c.lineTo(6, -4); c.stroke(); c.fillStyle = C(c, s.hue, 60); c.beginPath(); c.arc(8, -5, 5, 0, 7); c.fill(); c.strokeStyle = C(c, s.hue, 80, 0.6); c.lineWidth = 1.5; c.beginPath(); c.arc(8, -5, 8, -1, 1); c.stroke(); },
  prod: (c, s, t) => { c.strokeStyle = C(c, s.hue, 45); c.lineWidth = 3; c.beginPath(); c.moveTo(-10, 6); c.lineTo(8, -4); c.stroke(); c.strokeStyle = C(c, s.hue, 80); c.lineWidth = 1.5; c.beginPath(); c.moveTo(8, -4); c.lineTo(12, -8 + Math.sin(t * 14) * 2); c.moveTo(8, -4); c.lineTo(13, -2); c.stroke(); },
};

export function itemSig(id) { return ITEM_VISUALS[id]; }

export function drawItemGlyph(c, sig, t) { const g = SHAPE[sig.shape]; if (g) g(c, sig, t); }

// One tile per item: the scene for its kind, animated by t (seconds).
export function drawItemScene(c, sig, kind, t) {
  const g = SHAPE[sig.shape];
  c.save();
  if (kind === 'projectile') {
    for (let i = 0; i < 3; i++) trailParticle(c, sig, -10 - i * 14, Math.sin(t * 5 + i) * 3, t, 1);
    c.translate(14, 0); c.rotate(-0.35);
    if (g) g(c, sig, t);
  } else if (kind === 'placed') {
    c.translate(0, 6);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(0, 8, 14, 4, 0, 0, 7); c.fill();
    if (g) g(c, sig, t);
  } else if (kind === 'walker') {
    c.translate(0, Math.abs(Math.sin(t * 10)) * -2);
    if (g) g(c, sig, t);
    trailParticle(c, sig, -12, 8, t, 0.8);
  } else if (kind === 'strike') {
    c.strokeStyle = C(c, sig.hue, 70); c.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = i * 0.785 + t * 2; c.beginPath(); c.moveTo(Math.cos(a) * 4, Math.sin(a) * 4); c.lineTo(Math.cos(a) * 14, Math.sin(a) * 14); c.stroke(); }
    c.fillStyle = C(c, sig.hue, 65); c.beginPath(); c.arc(0, 0, 5 + Math.sin(t * 8) * 1.2, 0, 7); c.fill();
    if (g) { c.globalAlpha = 0.5; g(c, sig, t); c.globalAlpha = 1; }
  } else { // utility
    if (g) g(c, sig, t);
    trailParticle(c, sig, -14, 6, t, 0.7);
  }
  c.restore();
}

// Standalone icon render (same glyph, centred) for regenerating the
// loadout / fighter-card icons so icon == in-game look.
export function drawItemIcon(c, sig) {
  const g = SHAPE[sig.shape];
  c.save(); c.translate(0, 2); if (g) g(c, sig, 0.3); c.restore();
}