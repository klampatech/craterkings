// Regression test: the razor super shot must never hang the server.
//
// The razor's blast radius grew without bound — it doubled every simulation
// step after the projectile was 4 seconds old, and the terrain carve that
// follows is a nested cell loop over that radius. A single super shot could
// therefore pin the server's event loop at 100% CPU until the process was
// killed; the whole match stalled and the server stopped answering signals.
//
// The dangerous work runs in a child process, because on the unpatched sim it
// never returns. The child is given a hard timeout, so the bug shows up as a
// failed assertion instead of a hung test run.
//
// Usage: node test/razor-blast.mjs
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const child = join(here, 'razor-blast', 'child.mjs');

const issues = [];
let checks = 0;
const ok = () => { checks++; };

let out;
try {
  out = execFileSync(process.execPath, [child], {
    timeout: 20000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (e) {
  if (e.killed || e.signal === 'SIGTERM') {
    issues.push('the razor super shot hung the simulation for 20s — its blast radius grows without bound');
    console.log('❌ the razor super shot HUNG the simulation');
    console.log('   the blast radius doubles every simulation step and the terrain carve over it never ends');
    process.exit(1);
  }
  console.error('child failed:', e.stderr || e.message);
  process.exit(1);
}

const r = JSON.parse(out.trim().split('\n').pop());

// 1. the flight itself must be quick
if (r.elapsedMs > 5000) issues.push(`the razor super shot took ${r.elapsedMs}ms`);
else ok();

// 2. the blast radius must stay bounded
if (!(r.maxR <= r.RAZOR_MAX_RADIUS)) issues.push(`blast radius ${r.maxR} exceeds the cap ${r.RAZOR_MAX_RADIUS}`);
else ok();

// 3. the carve must not run away — an absurd radius has to return promptly
if (r.carveElapsedMs > 2000) issues.push(`carving with an absurd radius took ${r.carveElapsedMs}ms`);
else ok();

// 4. the crater must be a crater, not a continent
if (r.craterCells > 20000) issues.push(`the blast carved ${r.craterCells} cells — the radius ran away`);
else ok();

console.log(`  flight: ${r.elapsedMs}ms, blast radius: ${r.maxR} (cap ${r.RAZOR_MAX_RADIUS}), crater: ${r.craterCells} cells`);
console.log(`  absurd-radius carve (1e38 / Infinity / NaN): ${r.carveElapsedMs}ms`);

if (issues.length) {
  console.log(`\n❌ ${issues.length} FAILURE(S)`);
  for (const i of issues) console.log(`  • ${i}`);
  process.exit(1);
}
console.log(`\n✅ the razor super shot is bounded and the server cannot hang on it (${checks} checks)`);
