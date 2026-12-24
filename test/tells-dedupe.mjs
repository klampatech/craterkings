// Bead 22 — the HUD tells must exist EXACTLY ONCE.
//
// Regression guard for the improvement-cycle repetition loop: beads 15..20
// ("cycle-6" .. "cycle-11") each appended a byte-identical copy of the same
// five HUD tells, so `client/js/game.js` carried six copies of the ssburst /
// chargeflash / yourturn / shield-shimmer draw blocks and `client/style.css`
// carried six copies of the `.low` rule and its `@keyframes ckLow`. Nothing
// broke, every suite stayed green, and the game drew every tell six times.
//
// This is a STATIC source check — it needs no server and no browser, so it can
// run in the in-process suite. It fails loudly on a duplicated tell.
//
// Usage:  node test/tells-dedupe.mjs
//         CK_ROOT=/path/to/other/checkout node test/tells-dedupe.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.CK_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAME = path.join(ROOT, 'client/js/game.js');
const CSS = path.join(ROOT, 'client/style.css');

const issues = [];
let checks = 0;
function fail(where, msg) { issues.push(`[${where}] ${msg}`); }
function ok() { checks++; }

for (const f of [GAME, CSS]) {
  if (!fs.existsSync(f)) { console.log(`❌ missing ${f}`); process.exit(1); }
}
const game = fs.readFileSync(GAME, 'utf8');
const css = fs.readFileSync(CSS, 'utf8');

// ---- Rule 1: every tell kind is DRAWN exactly once ------------------------
// A tell is drawn by an `if (this.tell && this.tell.kind === 'X')` block.
// Two such blocks with the same X means the tell renders twice per frame.
function countsByKind(src, re) {
  const out = {};
  for (const m of src.matchAll(re)) out[m[1]] = (out[m[1]] || 0) + 1;
  return out;
}
const draws = countsByKind(game, /this\.tell\.kind === '(\w+)'/g);
for (const [kind, n] of Object.entries(draws)) {
  if (n !== 1) fail('game.js', `tell '${kind}' is drawn ${n}× — a HUD tell must be drawn exactly once`);
  else ok();
}

// ---- Rule 2: every tell kind is ASSIGNED at most once ---------------------
// `this.tell = { kind: 'X' }` sets the tell. A second assignment of the same
// kind is a copy-paste of the same tell.
const assigns = countsByKind(game, /this\.tell = \{ kind: '(\w+)'/g);
for (const [kind, n] of Object.entries(assigns)) {
  if (n > 1) fail('game.js', `tell '${kind}' is assigned ${n}× — a HUD tell must be assigned once`);
  else ok();
}

// ---- Rule 3: every keyframe is DEFINED exactly once ------------------------
const keyframes = countsByKind(css, /@keyframes (ck\w+)/g);
for (const [name, n] of Object.entries(keyframes)) {
  if (n !== 1) fail('style.css', `@keyframes ${name} is defined ${n}× — a keyframe must be defined exactly once`);
  else ok();
}

// ---- Rule 4: no CSS rule line using a keyframe is repeated ----------------
// Two different selectors may share one keyframe; the SAME rule twice is a
// copy-paste. Count exact duplicate rule lines that reference `ck*`.
const ruleLines = css.split('\n')
  .map((l) => l.trim())
  .filter((l) => l.includes('animation: ck') && l.includes('{'));
const seenRules = new Map();
for (const l of ruleLines) seenRules.set(l, (seenRules.get(l) || 0) + 1);
for (const [l, n] of seenRules) {
  if (n > 1) fail('style.css', `rule repeated ${n}×: ${l}`);
  else ok();
}

// ---- Rule 5: no two ADJACENT lines are identical --------------------------
// The copy-paste signature of this repo: a block appended verbatim right
// after itself. Identical adjacent lines are always a bug.
for (const [label, src] of [['game.js', game], ['style.css', css]]) {
  const lines = src.split('\n');
  let hits = 0;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i - 1].trim() && lines[i - 1] === lines[i]) {
      hits++;
      fail(label, `line ${i + 1} is a verbatim copy of line ${i}: ${lines[i].trim().slice(0, 90)}`);
    }
  }
  if (!hits) ok();
}

// ---- Report ---------------------------------------------------------------
if (issues.length) {
  console.log(`❌ TELL DUPLICATION FOUND — ${issues.length} issue(s):`);
  let shown = 0;
  for (const i of issues) { console.log('  • ' + i); if (++shown >= 25) { console.log(`  ... and ${issues.length - shown} more`); break; } }
  console.log('\nEvery HUD tell must exist exactly once. A duplicated block is the\nsignature of the improvement-cycle repetition loop — delete the copy, do not\nweaken this test.');
  process.exit(1);
}
console.log(`✅ TELL DEDUPE PASSED — ${draws ? Object.keys(draws).length : 0} tell kinds, ${Object.keys(keyframes).length} keyframes, each exactly once (${checks} checks)`);
process.exit(0);
