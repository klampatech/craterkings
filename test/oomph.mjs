// Bead 00g — oomph: per-character weapon identity + power-as-damage-dial.
// Deterministic, no server: asserts the CURVE, not the feel.
import { CHARACTERS, ITEMS, WEAPONS } from '../shared/data.js';
import { dmgMult, bandMult } from '../shared/sim.js';

let fails = 0;
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { fails++; console.log('  ✗ ' + m); };

// (a) full > half > quarter for the same shot, same angle, same target.
const dm = (p) => dmgMult(p);
const shot = (id, key, power, band) => Math.round(WEAPONS[id][key] * band * dm(power));
for (const id of Object.keys(CHARACTERS)) {
  const f = shot(id, 's2', 100, 1), h = shot(id, 's2', 50, 1), q = shot(id, 's2', 25, 1);
  if (f > h && h > q) ok(`${id}: s2 full ${f} > half ${h} > quarter ${q}`);
  else bad(`${id}: power dial not monotonic (${f}/${h}/${q})`);
}

// (b) full-power true-angle S2 removes 35-41% of a same-tier target's HP.
for (const [id, ch] of Object.entries(CHARACTERS)) {
  const pct = (WEAPONS[id].s2 / ch.hp) * 100;
  if (pct >= 35 && pct <= 41) ok(`${id}: charged S2 = ${pct.toFixed(1)}% of own HP`);
  else bad(`${id}: charged S2 = ${pct.toFixed(1)}% (want 35-41)`);
}

// (c) each of the 12 characters has a distinct s2Dmg.
const s2s = Object.values(WEAPONS).map(w => w.s2);
if (new Set(s2s).size === 12) ok('12 distinct s2Dmg');
else bad(`s2Dmg not distinct: ${new Set(s2s).size}/12`);

// (d) outside the true-angle band the x0.6 band factor stacks on the power factor.
for (const [id, ch] of Object.entries(CHARACTERS)) {
  const lo = ch.aim.s2[0], hi = ch.aim.s2[1];
  const outside = lo < 0 ? lo - 5 : hi + 5;
  const b = bandMult(ch, 's2', outside);
  const dmgOut = Math.round(WEAPONS[id].s2 * b * dm(100));
  const dmgIn = Math.round(WEAPONS[id].s2 * 1 * dm(100));
  if (b === 0.6 && dmgOut < dmgIn) ok(`${id}: off-band stacks x0.6 (${dmgOut} < ${dmgIn})`);
  else bad(`${id}: off-band factor ${b}`);
}

// (e) no item out-damages a fully-charged S2 at equal power.
const maxItem = Math.max(...Object.values(ITEMS).map(i => i.dmg || 0));
for (const id of Object.keys(CHARACTERS)) {
  if (maxItem < WEAPONS[id].s2) ok(`${id}: top item ${maxItem} < charged S2 ${WEAPONS[id].s2}`);
  else bad(`${id}: item ${maxItem} >= charged S2 ${WEAPONS[id].s2}`);
}

console.log(fails ? `\n❌ OOMPH: ${fails} fails` : '\n✅ OOMPH: power dial + per-character weapons verified');
process.exit(fails ? 1 : 0);