// Bead 01c — loadout bars are data-driven: assert a known item's bar fractions.
import { ITEMS } from '../shared/data.js';
let fail = 0;
const ok = (c, m) => { console.log((c ? '  ✓ ' : '  ✗ ') + m); if (!c) fail++; };
const sr = ITEMS.siegeRocket;
ok(!!sr.desc, `siegeRocket has desc: "${sr.desc}"`);
// bar fractions as the client computes them: dmg/260, delay/500 (clamped to 100).
ok(Math.round(Math.min(100, sr.dmg / 260 * 100)) === Math.round(140 / 260 * 100), `siegeRocket dmg bar ${Math.round(Math.min(100, sr.dmg / 260 * 100))}%`);
ok(Math.round(Math.min(100, sr.delay / 500 * 100)) === Math.round(150 / 500 * 100), `siegeRocket delay bar ${Math.round(Math.min(100, sr.delay / 500 * 100))}%`);
// every item carries a desc (data, not hardcoded UI).
const miss = Object.values(ITEMS).filter(i => !i.desc);
ok(miss.length === 0, `all items have desc (missing: ${miss.length})`);
console.log(fail === 0 ? '\n✅ LOADOUT BARS OK' : `\n❌ ${fail} FAILURES`);
process.exit(fail === 0 ? 0 : 1);