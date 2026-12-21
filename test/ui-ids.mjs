// Regression test: no element id may appear twice on any screen.
//
// A duplicate id broke the title screen on `main`: the lobby's "Start match" button and
// the title's "Press any key to start" both used id="btnStart", so getElementById()
// resolved to the title button and the lobby's click handler overwrote the title's.
// The title button then sent `startMatch` into a void and the game never started.
//
// Run:  node test/ui-ids.mjs
// Exits non-zero if any screen has a duplicate id.
import puppeteer from 'puppeteer-core';

const URL = process.env.CK_URL || 'http://localhost:3702';

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-gpu', '--window-size=1600,900'],
  defaultViewport: { width: 1600, height: 900 },
});

const failures = [];
const warnings = [];

try {
  const page = await browser.newPage();
  await page.goto(URL, { waitUntil: 'networkidle0', timeout: 20000 });
  await page.waitForSelector('#title:not(.hidden)');

  // Every screen in the DOM is present at once (they are shown/hidden with .hidden),
  // so one pass over the document covers them all.
  //
  // HTML duplicate ids are FATAL: getElementById() returns the first, so a later
  // handler silently replaces an earlier one (that is how the title screen's start
  // button stopped working).
  // SVG <defs> duplicate ids (the injected background patterns) are only a warning:
  // url(#id) resolves to the first definition, which is harmless when they are all
  // identical — but it is still a latent bug. See CK-014.
  const dupes = await page.evaluate(() => {
    const seen = new Map();
    for (const el of document.querySelectorAll('[id]')) {
      seen.set(el.id, (seen.get(el.id) || 0) + 1);
    }
    return [...seen.entries()]
      .filter(([, n]) => n > 1)
      .map(([id, n]) => {
        const els = [...document.querySelectorAll(`#${CSS.escape(id)}`)];
        const inSvg = els.some(e => e.ownerSVGElement || e.closest('svg'));
        return { id, n, inSvg, tags: els.map(e => e.tagName.toLowerCase()) };
      });
  });

  for (const d of dupes) {
    if (d.inSvg) warnings.push(`SVG defs id "${d.id}" appears ${d.n}× (${d.tags.join(', ')}) — url(#${d.id}) resolves to the first`);
    else failures.push(`id "${d.id}" appears ${d.n}× — ${d.tags.join(' and ')}`);
  }

  // Also check that every id referenced by the client actually exists.
  const missing = await page.evaluate(() => {
    const ids = new Set([...document.querySelectorAll('[id]')].map(e => e.id));
    const wanted = [
      'title', 'menu', 'settings', 'browser', 'createRoom', 'room', 'select', 'loadout', 'game',
      'btnStart', 'btnQuick', 'btnPractice', 'btnBrowse', 'btnCreate', 'nameInput',
      'quickMode', 'quickSize', 'queueStatus', 'roomList', 'charGrid', 'charDetail',
      'loadoutSlots', 'btnSubmitLoadout', 'gameCanvas', 'weaponBar', 'powerWrap',
      'powerMeter', 'powerNeedle', 'powerVal', 'angleVal', 'angleNeedle', 'timerBox',
      'roundBox', 'turnTimeline', 'staminaFill', 'btnFire', 'btnMoveL', 'btnMoveR',
      'btnSkipTurn', 'aimHint', 'tauntBox', 'results', 'finalStats', 'winnerText',
    ];
    return wanted.filter(id => !ids.has(id));
  });
  for (const id of missing) failures.push(`expected element #${id} is missing from the page`);
} finally {
  await browser.close();
}

for (const w of warnings) console.log('  ⚠ ' + w);

if (failures.length) {
  console.log(`❌ ${failures.length} id problem(s):`);
  for (const f of failures) console.log('  • ' + f);
  process.exit(1);
}
console.log('✅ no duplicate or missing element ids');
